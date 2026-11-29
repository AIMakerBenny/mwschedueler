import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {pathToFileURL,fileURLToPath} from 'node:url';
import path from 'node:path';
import os from 'node:os';
import {launchCalendarBrowser} from './calendar-browser-realtime.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const dir=mkdtempSync(path.join(os.tmpdir(),'mws-ui-interactions-'));
const file=path.join(dir,'month.html');
let browser;
try{
  const result=spawnSync(process.execPath,[fileURLToPath(new URL('./qa-calendar-month-viewport-v2-browser.mjs',import.meta.url))],{env:{...process.env,MWS_MONTH_FIXTURE:file},encoding:'utf8'});
  assert.equal(result.status,0,result.stderr);
  const fixture=readFileSync(file,'utf8').replace('</style>',read('assets/ui-interactions-v1.css')+'</style>').replace('</body>','<script>'+read('assets/ui-interactions-v1.js')+'</script></body>');
  writeFileSync(file,fixture);
  browser=await launchCalendarBrowser(dir);
  const inspect=String.raw`(()=>{
    const $=s=>document.querySelector(s),card=$('[data-evid="qa-5-0"]'),next=$('[data-evid="qa-6-0"]');
    const rect=el=>{const r=el.getBoundingClientRect();return [r.left,r.top,r.width,r.height]};
    return {card:rect(card),neighbor:rect(next),grid:rect($('#calendarGrid')),width:card.offsetWidth,height:card.offsetHeight,scale:getComputedStyle(card).scale,shadow:getComputedStyle(card).boxShadow,hover:matchMedia('(hover:hover) and (pointer:fine)').matches};
  })()`;
  const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  // Wait for the animation to settle rather than sampling an exact string
  // on a single potentially delayed compositor frame.
  async function settleScale(expected){
    let value;
    for(let i=0;i<40;i++){
      value=await browser.evaluate(inspect);
      if(expected==='none'?value.scale==='none':Math.abs(Number(value.scale)-expected)<0.0001)return value;
      await pause(25);
    }
    assert.fail('Scale did not settle: '+JSON.stringify({expected,value}));
  }
  for(const [w,h,mobile] of [[1366,768,false],[1920,1080,false],[2560,1440,false],[2560,1080,false],[390,844,true],[844,390,true]]){
    await browser.navigate(pathToFileURL(file).href+'?size='+w+'x'+h,w,h,mobile);
    await pause(100);
    const before=await browser.evaluate(inspect);
    assert(before.width>0&&before.height>0,JSON.stringify(before));
    if(!mobile){
      const [x,y,width,height]=before.card;
      await browser.movePoint(x+width/2,y+height/2);await pause(190);
      const hover=await settleScale(1.02);
      assert.equal(hover.width,before.width);assert.equal(hover.height,before.height);
      assert.deepEqual(hover.neighbor,before.neighbor);assert.deepEqual(hover.grid,before.grid);
      await browser.mouseDown(x+width/2,y+height/2);await pause(190);
      await settleScale(.98);
      await browser.mouseUp(x+width/2,y+height/2);
      await browser.movePoint(2,2);await pause(190);
      await settleScale('none');
      // Profile a second real-pointer sequence separately from the geometry
      // checks above. Capture intermediate scale values and frame intervals,
      // including the return to rest, rather than just the final screenshot.
      await browser.startRenderTrace();
      let motionTrace,motionFrames;
      try{
        await browser.evaluate(`(()=>{const card=document.querySelector('[data-evid="qa-5-0"]'),p={samples:[],phase:'hover',running:true,last:performance.now()};window.qaCalendarMotion=p;const tick=t=>{if(!p.running)return;const scale=getComputedStyle(card).scale;p.samples.push({phase:p.phase,ms:t-p.last,scale:scale==='none'?1:Number(scale),hover:card.matches(':hover'),active:card.matches(':active')});p.last=t;requestAnimationFrame(tick)};requestAnimationFrame(tick);return true})()`);
        await browser.movePoint(x+width/2,y+height/2);await pause(250);
        await browser.evaluate("window.qaCalendarMotion.phase='press'");
        await browser.mouseDown(x+width/2,y+height/2);await pause(250);
        await browser.evaluate("window.qaCalendarMotion.phase='release'");
        await browser.mouseUp(x+width/2,y+height/2);await pause(250);
        await browser.evaluate("window.qaCalendarMotion.phase='exit'");
        await browser.movePoint(2,2);await pause(250);
        motionFrames=await browser.evaluate(`(()=>{const p=window.qaCalendarMotion;p.running=false;delete window.qaCalendarMotion;return p.samples})()`);
      }finally{motionTrace=await browser.stopRenderTrace()}
      assert(!motionTrace.dataLoss,'Calendar motion trace lost events');
      const summarize=phase=>{const rows=motionFrames.filter(f=>f.phase===phase);return {frames:rows.length,minScale:Math.min(...rows.map(f=>f.scale)),maxScale:Math.max(...rows.map(f=>f.scale)),maxFrameMs:Math.max(...rows.map(f=>f.ms)),over33ms:rows.filter(f=>f.ms>33.4).length,intermediate:rows.filter(f=>Math.abs(f.scale-1)>0.0001&&Math.abs(f.scale-1.02)>0.0001&&Math.abs(f.scale-.98)>0.0001).length}};
      const phases=Object.fromEntries(['hover','press','release','exit'].map(phase=>[phase,summarize(phase)]));
      assert(motionFrames.every(f=>Number.isFinite(f.scale))&&Object.values(phases).every(p=>p.frames>0),'Missing calendar motion frames '+JSON.stringify(phases));
      assert(Object.values(phases).every(p=>p.intermediate>0),'Calendar card motion snapped to endpoint '+JSON.stringify(phases));
      await settleScale('none');
      const final=await browser.evaluate(inspect);
      assert.deepEqual(final.neighbor,before.neighbor);assert.deepEqual(final.grid,before.grid);
      console.log('CALENDAR_CARD_MOTION_PROFILE',JSON.stringify({w,h,phases,renderTrace:motionTrace}));
    }else{
      assert(!before.hover,'Mobile must not inherit mouse hover treatment');
    }
    console.log('UI_INTERACTIONS_VIEWPORT_OK',w,h,JSON.stringify({mobile,grid:before.grid,card:before.card}));
  }
  // Profile the anchored detail panel using the real Web Animations controller.
  // Keep the calendar grid fixed and make close/reopen races part of the test.
  for(const [w,h,mobile] of [[1366,768,false],[1920,1080,false],[2560,1440,false],[390,844,true]]){
    await browser.navigate(pathToFileURL(file).href+'?detail-motion='+w,w,h,mobile);
    await pause(150);
    await browser.startRenderTrace();
    let detailMotion,detailTrace;
    try{
      detailMotion=await browser.evaluate(`(async()=>{
        const q=s=>document.querySelector(s),card=q('[data-evid="qa-5-0"]'),panel=q('#calendarEventDetailsV1'),grid=q('#calendarGrid'),bounds=()=>[grid.offsetLeft,grid.offsetTop,grid.offsetWidth,grid.offsetHeight],before=JSON.stringify(bounds());
        const sample=async duration=>{const frames=[],end=performance.now()+duration;let last=performance.now();while(performance.now()<end){const t=await new Promise(requestAnimationFrame),s=getComputedStyle(panel);frames.push({ms:t-last,opacity:Number(s.opacity),hidden:panel.hidden,translate:s.translate,left:panel.style.left,top:panel.style.top});last=t}return frames};
        const summary=frames=>({count:frames.length,intermediate:frames.filter(f=>!f.hidden&&f.opacity>.001&&f.opacity<.999).length,maxFrameMs:Math.max(...frames.map(f=>f.ms)),over33ms:frames.filter(f=>f.ms>33.4).length,anchors:new Set(frames.filter(f=>!f.hidden).map(f=>f.left+','+f.top)).size});
        card.click();const opening=await sample(320),open=window.mwsCalendarDetailsV1.isOpen()&&!panel.hidden&&!panel.inert&&getComputedStyle(panel).opacity==='1';
        window.mwsCalendarDetailsV1.close();const inertOnClose=panel.inert&&panel.getAttribute('aria-hidden')==='true';const closing=await sample(220),closed=panel.hidden&&panel.inert&&!window.mwsCalendarDetailsV1.isOpen();
        card.click();await sample(60);window.mwsCalendarDetailsV1.close();await sample(40);card.click();await sample(320);
        const reopened=window.mwsCalendarDetailsV1.isOpen()&&!panel.hidden&&!panel.inert&&getComputedStyle(panel).opacity==='1';
        window.mwsCalendarDetailsV1.close();await sample(220);
        return {opening:summary(opening),closing:summary(closing),open,closed,inertOnClose,reopened,gridStable:before===JSON.stringify(bounds())};
      })()`);
    }finally{detailTrace=await browser.stopRenderTrace()}
    assert(!detailTrace.dataLoss,'Detail motion trace lost events');
    assert(detailMotion.open&&detailMotion.closed&&detailMotion.inertOnClose&&detailMotion.reopened&&detailMotion.gridStable,'Detail motion state regression '+JSON.stringify(detailMotion));
    assert(detailMotion.opening.intermediate>0&&detailMotion.closing.intermediate>0,'Detail panel snapped to endpoint '+JSON.stringify(detailMotion));
    console.log('CALENDAR_DETAIL_MOTION_PROFILE',JSON.stringify({w,h,mobile,detailMotion,detailTrace}));
  }
  // Exercise actual common control rules in isolation from specialized views.
  // This local fixture never uses user data or a Worker.
  const controlsFile=path.join(dir,'controls.html');
  writeFileSync(controlsFile,'<!doctype html><meta charset="utf-8"><style>'+read('assets/app-core.css')+read('assets/mawang-premium-v1621.css')+read('assets/ui-interactions-v1.css')+'</style><body class="mws-premium" data-theme="neon"><section class="section active" id="qaControls"><button class="primary" id="qaPrimary">저장</button><button class="secondary" id="qaSecondary">취소</button><button class="secondary" id="qaDisabled" disabled>비활성</button><input id="qaInput" aria-invalid="true"><input id="qaCheckbox" type="checkbox"></section></body>');
  await browser.navigate(pathToFileURL(controlsFile).href,1366,768,false);
  const controls=await browser.evaluate(`(()=>{const q=id=>document.getElementById(id),s=id=>getComputedStyle(q(id));q('qaInput').focus();return {primaryFlat:s('qaPrimary').backgroundImage==='none',secondaryFlat:s('qaSecondary').backgroundImage==='none',distinct:s('qaPrimary').backgroundColor!==s('qaSecondary').backgroundColor,disabled:s('qaDisabled').cursor==='not-allowed',inputFlat:s('qaInput').boxShadow==='none',checkbox:s('qaCheckbox').accentColor!=='auto'}})()`);
  assert(Object.values(controls).every(Boolean),'Shared controls '+JSON.stringify(controls));
  console.log('SHARED_CONTROL_MATERIAL_OK',JSON.stringify(controls));
  // Return to the actual calendar fixture for its existing reduced-motion test.
  await browser.setReducedMotion(true);
  await browser.navigate(pathToFileURL(file).href+'?reduced',1366,768,false);
  const before=await browser.evaluate(inspect);const [x,y,w,h]=before.card;
  await browser.movePoint(x+w/2,y+h/2);await pause(190);
  assert.equal((await browser.evaluate(inspect)).scale,'none');
  console.log('UI_INTERACTIONS_REDUCED_OK');
}finally{await browser?.close();rmSync(dir,{recursive:true,force:true})}

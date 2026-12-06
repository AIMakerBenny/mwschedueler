import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFileSync,mkdtempSync,rmSync,mkdirSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import os from 'node:os';
import {launchCalendarBrowser} from './calendar-browser-realtime.mjs';
import {ROSTER,ROLE_NAMES,TIERS,rosterContactName} from '../assets/operation-m-model-v1.js';
const root=fileURLToPath(new URL('../',import.meta.url));
const html=readFileSync(path.join(root,'index.html'),'utf8');
assert.equal((html.match(/data-tab="operationM"/g)||[]).length,1);
assert.equal((html.match(/id="operationM"/g)||[]).length,1);
const contacts=[...ROSTER,...ROLE_NAMES].map((n,i)=>({id:'p'+i,name:n==='리냐_LIN…'?'리냐_LINA':n==='카노미☆'?'카노':rosterContactName(n),image:'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="100" height="100"%3E%3Crect width="100" height="100" fill="blue"/%3E%3C/svg%3E'}));
const motionScript=html.match(/<script id="mws-motion-preference">[\s\S]*?<\/script>/)?.[0];assert(motionScript,'production motion preference missing');
const fixture='<!doctype html><html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;--panel:#151822;--panel2:#282b38;--input:#242735;--border:#434653;--text:#eee;--muted:#aaa;--accent:#6855e8;background:#10111a;color:var(--text);font:14px system-ui}*{box-sizing:border-box}button{font:inherit}</style><link rel="stylesheet" href="/assets/operation-m-v1.css"><style>.main{padding:16px 22px;min-width:0}body{display:grid;grid-template-columns:clamp(160px,13vw,240px) minmax(0,1fr)} .qa-sidebar{background:#181922;min-height:100vh}.topbar{height:42px;margin-bottom:10px}#mwsAccessTools{position:fixed;bottom:10px;right:10px;height:28px;width:220px} @media(max-width:760px){body{display:block}.qa-sidebar{display:none}.main{padding:8px}}</style>'+motionScript+'<select id="mwsScreenMotion" hidden><option value="full">full</option><option value="reduced">reduced</option><option value="system">system</option></select><aside class="qa-sidebar"></aside><main class="main"><div class="topbar"><h1 id="pageTitle">오퍼 M</h1></div><section id="operationM" class="section active"></section></main><div id="mwsAccessTools"></div><script>let data={contacts:'+JSON.stringify(contacts)+',miniGames:{}};let saves=0;document.body.dataset.mwsMode="public";window.mwsV55EgressReport=()=>({loadedParts:["miniGames"],manifest:{parts:{miniGames:1}}});window.mwsV55SaveNow=async()=>{saves++;return true};window.saveData=()=>{};</script><script type="module" src="/assets/operation-m-v1.js"></script></html>';
let requests=[];const server=createServer((req,res)=>{const route=new URL(req.url,'http://localhost').pathname;requests.push(route);if(route==='/fixture'){res.setHeader('content-type','text/html; charset=utf-8');res.end(fixture);return}if(!/^\/assets\/operation-m-[a-z0-9-]+\.(js|css|avif|webp)$/.test(route)){res.writeHead(404).end();return}try{const content=readFileSync(path.join(root,'.'+route));res.setHeader('content-type',route.endsWith('.webp')?'image/webp':route.endsWith('.avif')?'image/avif':route.endsWith('.css')?'text/css':'application/javascript');res.end(content)}catch{res.writeHead(404).end()}});
const dir=mkdtempSync(path.join(os.tmpdir(),'opm-'));let b;
const captures=process.env.MWS_OPERATION_M_CAPTURE;if(captures)mkdirSync(captures,{recursive:true});
async function capture(label,w,h){if(!captures)return;const data=await b.captureScreenshot();writeFileSync(path.join(captures,label+'-'+w+'x'+h+'.jpg'),Buffer.from(data,'base64'));if(w===1366&&['shuffle-motion','draw-motion','flip-motion','guided','portrait-forge','portrait-sealed','rank-flight'].includes(label))console.log('OPERATION_M_VISUAL_'+label+' '+data)}
try{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/fixture';b=await launchCalendarBrowser(dir);
// Verify the real command view before entering the preserved legacy simulation.
for(const [w,h] of [[1366,768],[1600,900],[1715,894],[1726,892],[1766,831],[1913,901],[1920,1080],[2560,1440],[2560,1080],[3440,1440],[3840,2160],[390,844]]){
 await b.navigate(url,w,h);
 const command=await b.evaluate(`(async()=>{const q=s=>document.querySelector(s);for(let i=0;i<100&&!q('.op-command-grid');i++)await new Promise(r=>setTimeout(r,20));const cards=[...document.querySelectorAll('.op-squad-card')];await Promise.all(cards.flatMap(c=>[...c.querySelectorAll('img')].map(img=>img.decode())));const profiles=cards.flatMap(c=>[...c.querySelectorAll('.op-agent-row')]).every(row=>{const n=row.dataset.opAgent,c=data.contacts.find(p=>p.name===(n==='리냐_LIN…'?'리냐_LINA':n==='양지팡'?'양지랖':n==='카노미☆'?'카노':n)),img=row.querySelector('.op-portrait img');return !!c&&!!img&&img.getAttribute('src')===c.image&&getComputedStyle(img).objectFit==='cover'&&!row.querySelector('.op-agent-portrait')});const roster=cards.map(c=>[c.dataset.opConfirmedTeam,[...c.querySelectorAll('[data-op-agent]')].map(x=>x.dataset.opAgent)]);const actual=JSON.stringify(roster);const unique=new Set(roster.flatMap(x=>x[1])).size;const intact=cards.every(c=>c.querySelector('img').naturalWidth===512);const limit=q('#mwsAccessTools').getBoundingClientRect().top,footer=q('.op-command-footer').getBoundingClientRect(),grid=q('.op-command-grid').getBoundingClientRect(),box=q('.op-command-overview').getBoundingClientRect();const fits=cards.every(c=>{const r=c.getBoundingClientRect(),roster=c.querySelector('.op-squad-roster').getBoundingClientRect(),hero=c.querySelector('.op-commander-art').getBoundingClientRect(),title=c.querySelector('.op-squad-title').getBoundingClientRect();return roster.bottom<=r.bottom+1&&[...c.querySelectorAll('.op-agent-row')].every(b=>{const x=b.getBoundingClientRect(),n=b.querySelector('strong');return x.height>=(innerWidth<=480?44:23)&&x.bottom<=roster.bottom+1&&n.scrollWidth<=n.clientWidth+1})&&(innerWidth<800||hero.right<=title.left+1)&&!!c.querySelector('.op-armor-frame')});return {actual,unique,intact,profiles,fits,limit,footer:footer.bottom,gridHeight:grid.height,boxHeight:box.height,overflow:document.documentElement.scrollWidth>innerWidth+1,oldHidden:!q('[data-op-action=tab-tier]')}})()`);
 assert.equal(command.unique,20);assert(command.intact&&command.profiles&&command.oldHidden&&!command.overflow&&command.fits,JSON.stringify(command));if(w>=1366){assert(command.footer<=command.limit+2&&command.gridHeight>=command.boxHeight*.72,JSON.stringify({w,h,command}));}
 assert.deepEqual(JSON.parse(command.actual),[['mudok',['마왕0216','김웰로','다키','베베리','물초코']],['gosegu',['뽀린걸','깡담비','박재박','거대별','햇비']],['cheonyang',['리냐_LIN…','난워니','유키라','최또','스위데']],['wakgood',['카푸','고여름_','양지팡','카린야','카노미☆']]]);
 if(w<=480){const targets=await b.evaluate(`(()=>[...document.querySelectorAll('.op-agent-row')].map(b=>{const r=b.getBoundingClientRect();return {name:b.getAttribute('aria-label'),height:r.height,width:r.width,font:parseFloat(getComputedStyle(b.querySelector('strong')).fontSize)}}))()`);assert(targets.length===20&&targets.every(t=>t.height>=44&&t.width>=44&&t.font>=12),'Mobile roster targets '+JSON.stringify(targets));}
 await capture('command',w,h);if(process.env.MWS_OPERATION_M_CAPTURE&&w===1766)console.log('OPERATION_M_TACTICAL_SCREENSHOT '+await b.captureScreenshot());
 if(w===1366||w===390){
  const credits=await b.evaluate(`(async()=>{const q=s=>document.querySelector(s);q('[data-op-action=tab-credits]').click();const img=q('.op-credits-image');for(let i=0;i<100&&(!img?.complete||!img.src);i++)await new Promise(r=>setTimeout(r,20));return {selected:q('[data-op-action=tab-credits]').getAttribute('aria-pressed')==='true',draftInactive:q('[data-op-action=tab-draft]').getAttribute('aria-pressed')==='false',noDraft:!q('.op-tabs')&&!q('[data-op-action=draft]'),path:img?.getAttribute('src'),visible:img?.naturalWidth>0?!img.hidden&&q('.op-credits-fallback').hidden:img?.hidden&&!q('.op-credits-fallback').hidden,thanks:q('.op-credits-thanks')?.textContent.includes('진심으로 감사드립니다'),names:q('.op-credits-fallback')?.textContent.includes('하루나데브'),overflow:document.documentElement.scrollWidth>innerWidth+1}})()`);
  assert(credits.selected&&credits.draftInactive&&credits.noDraft&&credits.path==='assets/operation-m-team-credits.webp'&&credits.visible&&credits.thanks&&credits.names&&!credits.overflow,JSON.stringify(credits));
  await b.evaluate("document.querySelector('[data-op-action=tab-command]').click()");assert.equal(await b.evaluate("document.querySelectorAll('.op-squad-card').length"),4);
 }

 const detail=await b.evaluate(`(()=>{const q=s=>document.querySelector(s);q('[data-op-squad=mudok]').click();const team=q('.op-squad-detail h2')?.textContent,all=[...document.querySelectorAll('.op-agent-tile')],tiles=all.length,boxes=all.map(e=>e.getBoundingClientRect()),grid=q('.op-team-agent-grid').getBoundingClientRect(),formation=boxes.every((r,i)=>Math.abs(r.width-boxes[0].width)<2&&r.left>=grid.left-1&&r.right<=grid.right+1&&r.bottom<=grid.bottom+1&&all[i].querySelector('.op-armor-frame')&&all[i].querySelector('.op-agent-tile-plaque'))&&boxes.every(r=>Math.abs(r.height-boxes[0].height)<2)&&boxes.every(r=>{const row=boxes.filter(b=>Math.abs(b.top-r.top)<2);return Math.abs((Math.min(...row.map(b=>b.left))+Math.max(...row.map(b=>b.right)))/2-(grid.left+grid.right)/2)<12});q('.op-agent-tile').click();return {team,tiles,formation,agent:q('.op-agent-detail h2')?.textContent,fields:q('.op-dossier-fields')?.textContent,publicUpload:!!q('[data-op-agent-upload]'),detailBottom:q('.op-agent-detail').getBoundingClientRect().bottom,internal:(()=>{const R=s=>q(s).getBoundingClientRect(),p=R('.op-dossier-portrait'),d=R('.op-dossier-command'),im=R('.op-dossier-command .op-commander-art'),label=R('.op-command-nameplate'),s=R('.op-dossier-squad');return im.bottom<=d.bottom+1&&label.bottom<=d.bottom+1&&label.top>=d.top-1&&p.bottom<=s.top+1&&[...document.querySelectorAll('.op-agent-switch')].length===5})(),limit:q('#mwsAccessTools').getBoundingClientRect().top,overflow:document.documentElement.scrollWidth>innerWidth+1}})()`);
 assert.equal(detail.team,'머독 팀');assert.equal(detail.tiles,5);assert(detail.formation,JSON.stringify({w,h,detail}));assert.equal(detail.agent,'마왕');assert(detail.fields.includes('에스카')&&detail.fields.includes('머독 팀')&&!detail.publicUpload&&!detail.overflow&&detail.internal,JSON.stringify(detail));if(w>=1366)assert(detail.detailBottom<=detail.limit+2,JSON.stringify(detail));await capture('agent',w,h);
 const switching=await b.evaluate(`(()=>{const q=s=>document.querySelector(s),frame=q('.op-dossier-portrait .op-armor-frame'),banner=q('.op-dossier-command'),switches=[...document.querySelectorAll('.op-agent-switch')],nav=q('.op-detail-nav');q('[data-op-step=next]').click();const next=q('.op-agent-detail h2').textContent==='김웰로'&&document.activeElement.dataset.opStep==='next';q('[data-op-step=prev]').click();const prev=q('.op-agent-detail h2').textContent==='마왕'&&document.activeElement.dataset.opStep==='prev';const current=q('.op-agent-switch.is-current');current.focus();current.dispatchEvent(new KeyboardEvent('keydown',{key:'End',bubbles:true,cancelable:true}));const end=q('.op-agent-detail h2').textContent==='물초코'&&document.activeElement.classList.contains('is-current');document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'Home',bubbles:true,cancelable:true}));const home=q('.op-agent-detail h2').textContent==='마왕'&&document.activeElement.classList.contains('is-current');const same=q('.op-agent-switch.is-current');same.click();return {next,prev,end,home,unchanged:same===q('.op-agent-switch.is-current'),stableFrame:frame===q('.op-dossier-portrait .op-armor-frame')&&banner===q('.op-dossier-command')&&nav===q('.op-detail-nav')&&switches.every((x,i)=>x===document.querySelectorAll('.op-agent-switch')[i]),frameOpacity:getComputedStyle(frame).opacity==='1',noFrameAnimation:frame.getAnimations().length===0}})()`);assert(Object.values(switching).every(Boolean),JSON.stringify(switching));
 const upload=await b.evaluate(`(async()=>{const q=s=>document.querySelector(s),before=JSON.stringify(data.contacts);document.body.dataset.mwsMode='admin';window.__mwsAppReadyV130=true;window.mwsOperationM.render();const field=q('[data-op-agent-upload]');const canvas=document.createElement('canvas');canvas.width=20;canvas.height=20;canvas.getContext('2d').fillRect(0,0,20,20);const blob=await new Promise(r=>canvas.toBlob(r,'image/png'));const dt=new DataTransfer();dt.items.add(new File([blob],'agent.png',{type:'image/png'}));field.files=dt.files;field.dispatchEvent(new Event('change',{bubbles:true}));for(let i=0;i<100&&!q('.op-art-notice');i++)await new Promise(r=>setTimeout(r,20));const saved=data.miniGames.operationMArtV1?.players?.[0];return {saved:saves===1,isolated:JSON.stringify(data.contacts)===before&&saved?.id==='마왕0216'&&!saved?.contactId,notice:q('.op-art-notice')?.textContent,image:!!q('.op-dossier-portrait img')}})()`);
 assert(upload.saved&&upload.isolated&&upload.image&&upload.notice==='요원 사진 저장 완료',JSON.stringify(upload));
 await b.evaluate("document.querySelector('[data-op-action=tab-draft]').click();document.querySelector('[data-op-action=tab-command]').click()");
 assert.equal(await b.evaluate("document.querySelectorAll('.op-agent-row').length"),20);
 const portraitIsolation=await b.evaluate(`(()=>{const q=s=>document.querySelector(s),n='마왕0216',c=data.contacts.find(x=>x.name===n),art=data.miniGames.operationMArtV1.players.find(p=>p.id===n),img=q('.op-agent-row[data-op-agent="'+n+'"] img');return !!img&&img.getAttribute('src')===c.image&&img.getAttribute('src')!==art.image})()`);assert(portraitIsolation,'Dedicated agent artwork leaked into confirmed roster');
 console.log('OPERATION_M_CONFIRMED_COMMAND_OK',w,h,JSON.stringify({command,detail,upload}));
}

 // Settings use the browser top layer, retain edits in memory until explicit save,
 // and delegate unconfirmed requests to the existing shared recovery pipeline.
 await b.navigate(url,1366,768);
 const adminSettings=await b.evaluate(`(async()=>{
  const q=s=>document.querySelector(s),click=s=>q(s).click(),wait=async f=>{for(let i=0;i<100&&!f();i++)await new Promise(r=>setTimeout(r,20));if(!f())throw Error('settings wait timeout')};
  await wait(()=>q('.op-command-grid'));
  document.body.dataset.mwsMode='admin';window.__mwsAppReadyV130=true;window.mwsOperationM.render();click('[data-op-action=open-config]');
  const open=!!q('.op-config[open]'),before=JSON.stringify(data),trigger=q('[data-op-config="role:1"]');
  const close=q('[data-op-action=close-config]');close.focus();close.dispatchEvent(new KeyboardEvent('keydown',{key:'Tab',shiftKey:true,bubbles:true,cancelable:true}));
  const tabTrap=document.activeElement.dataset.opAgentUpload==='카노미☆';
  trigger.click();const picker=!!q('.op-picker')&&q('.op-config-main').inert&&document.activeElement===q('[data-op-search]');
  const search=q('[data-op-search]');search.value='천양';search.dispatchEvent(new Event('input',{bubbles:true}));click('[data-op-link]');
  const focusRestored=document.activeElement.dataset.opConfig==='role:1',unchanged=JSON.stringify(data)===before;
  const canvas=document.createElement('canvas');canvas.width=30;canvas.height=30;canvas.getContext('2d').fillRect(5,5,20,20);
  const blob=await new Promise(r=>canvas.toBlob(r,'image/png'));const assign=file=>{const dt=new DataTransfer();dt.items.add(file);const node=q('.op-config [data-op-agent-upload="마왕0216"]');node.files=dt.files;node.dispatchEvent(new Event('change',{bubbles:true}))};
  q('.op-config-scroll').scrollTop=9999;const scrollBefore=q('.op-config-scroll').scrollTop;
  assign(new File([blob],'agent.png',{type:'image/png'}));await wait(()=>q('.op-art-config-entry.is-edited img')&&!q('[data-op-action=save-config]').disabled);
  const staged=JSON.stringify(data)===before&&saves===0&&!!q('.op-art-config-entry.is-edited img'),scrollStable=Math.abs(q('.op-config-scroll').scrollTop-scrollBefore)<40;
  assign(new File(['invalid'],'bad.txt',{type:'text/plain'}));await wait(()=>q('.op-config-footer [role=status]').textContent.includes('12MB'));
  const invalidPreserved=!!q('.op-art-config-entry.is-edited img')&&JSON.stringify(data)===before;
  window.mwsOperationM.refresh();const refreshStable=!!q('.op-art-config-entry.is-edited img')&&q('.op-config[open]');
  click('[data-op-action=close-config]');const confirm=!!q('.op-config-confirm')&&q('.op-config-main').inert;
  click('[data-op-action=keep-config]');const kept=!!q('.op-art-config-entry.is-edited img');
  click('[data-op-action=close-config]');click('[data-op-action=discard-config]');
  const discarded=!q('.op-config')&&JSON.stringify(data)===before&&saves===0&&document.activeElement.dataset.opAction==='open-config';
  click('[data-op-action=open-config]');const noOp=q('[data-op-action=save-config]').disabled;assign(new File([blob],'agent.png',{type:'image/png'}));
  await wait(()=>q('.op-art-config-entry.is-edited img')&&!q('[data-op-action=save-config]').disabled);
  window.mwsV55SaveNow=async()=>{saves++;return false};click('[data-op-action=save-config]');
  await wait(()=>q('.op-config-footer [role=status]')?.textContent.includes('온라인 저장 미확인'));
  const failure=!!q('.op-config[open]')&&!!q('.op-art-config-entry.is-edited img')&&saves===1&&q('[data-op-config="role:1"]').disabled;
  window.mwsV55SaveNow=async()=>{saves++;return true};click('[data-op-action=save-config]');await wait(()=>!q('.op-config'));
  const record=data.miniGames.operationMArtV1?.players?.[0];
  const retry=saves===2&&record?.id==='마왕0216'&&!record.contactId&&JSON.stringify(data.contacts)===JSON.stringify(JSON.parse(before).contacts);
  click('[data-op-squad=mudok]');click('.op-agent-tile');const image=!!q('.op-dossier-portrait img');
  document.body.dataset.mwsMode='public';window.mwsOperationM.render();
  const publicSafe=!q('[data-op-action=open-config]')&&!q('[data-op-agent-upload]')&&!!q('.op-dossier-portrait img');
  document.body.dataset.mwsMode='admin';window.mwsOperationM.render();click('[data-op-action=open-config]');click('[data-op-art-remove="마왕0216"]');
  const removeStaged=!!q('.op-art-config-entry.is-edited .op-profile-portrait img')&&data.miniGames.operationMArtV1.players.length===1&&saves===2;
  click('[data-op-action=save-config]');await wait(()=>!q('.op-config'));
  const removed=data.miniGames.operationMArtV1.players.length===0&&q('.op-dossier-portrait img')?.getAttribute('src')===data.contacts[0].image&&saves===3;
  return {open,tabTrap,picker,focusRestored,unchanged,staged,scrollStable,invalidPreserved,refreshStable:!!refreshStable,confirm,kept,discarded,noOp,failure,retry,image,publicSafe,removeStaged,removed};
 })()`);
 assert(Object.values(adminSettings).every(Boolean),JSON.stringify(adminSettings));console.log('OPERATION_M_ADMIN_SETTINGS_OK',JSON.stringify(adminSettings));
 await capture('settings-saved-agent',1366,768);

 // Capture actual staged artwork and confirmation UI, plus narrow settings navigation.
 await b.navigate(url,1726,892);
 await b.evaluate(`(async()=>{const q=s=>document.querySelector(s);for(let i=0;i<100&&!q('.op-command-grid');i++)await new Promise(r=>setTimeout(r,20));document.body.dataset.mwsMode='admin';window.__mwsAppReadyV130=true;window.mwsOperationM.render();q('[data-op-action=open-config]').click();const canvas=document.createElement('canvas');canvas.width=80;canvas.height=80;const cx=canvas.getContext('2d');cx.fillStyle='#abcee0';cx.fillRect(15,10,50,65);const blob=await new Promise(r=>canvas.toBlob(r,'image/png')),dt=new DataTransfer();dt.items.add(new File([blob],'preview.png',{type:'image/png'}));const field=q('.op-config [data-op-agent-upload="마왕0216"]');field.files=dt.files;field.dispatchEvent(new Event('change',{bubbles:true}));for(let i=0;i<100&&!q('.op-art-config-entry.is-edited img');i++)await new Promise(r=>setTimeout(r,20));if(!q('.op-art-config-entry.is-edited img'))throw Error('missing preview');await new Promise(r=>setTimeout(r,200));})()`);
 const desktopSettings=await b.evaluate(`(()=>{const q=s=>document.querySelector(s),a=q('.op-config-links').getBoundingClientRect(),b=q('.op-config-art').getBoundingClientRect(),d=q('.op-config').getBoundingClientRect(),footer=q('.op-config-footer').getBoundingClientRect();return {sideBySide:b.left>=a.right-1,withinViewport:d.top>=0&&d.bottom<=innerHeight+1&&d.right<=innerWidth+1,footerVisible:footer.bottom<=d.bottom,frameBehind:getComputedStyle(q('.op-config>.op-armor-frame')).zIndex==='0'}})()`);assert(Object.values(desktopSettings).every(Boolean),JSON.stringify(desktopSettings));
 await capture('settings-staged',1726,892);
 await b.evaluate("document.querySelector('[data-op-action=close-config]').click()");await capture('settings-discard',1726,892);
 await b.evaluate("document.querySelector('[data-op-action=discard-config]').click()");
 await b.navigate(url,390,844);
 const mobileSettings=await b.evaluate(`(async()=>{const q=s=>document.querySelector(s);for(let i=0;i<100&&!q('.op-command-grid');i++)await new Promise(r=>setTimeout(r,20));document.body.dataset.mwsMode='admin';window.__mwsAppReadyV130=true;window.mwsOperationM.render();q('[data-op-action=open-config]').click();const scroll=q('.op-config-scroll'),d=q('.op-config').getBoundingClientRect();q('[data-op-action=config-jump-art]').click();await new Promise(r=>setTimeout(r,600));const art=q('.op-config-art').getBoundingClientRect(),s=scroll.getBoundingClientRect();return {jump:scroll.scrollTop>0&&Math.abs(art.top-s.top)<30,inside:d.left>=0&&d.right<=innerWidth+1&&d.bottom<=innerHeight+1,locked:getComputedStyle(document.documentElement).overflow==='hidden'}})()`);
 assert(Object.values(mobileSettings).every(Boolean),JSON.stringify(mobileSettings));await capture('settings-art-mobile',390,844);
 console.log('OPERATION_M_SETTINGS_LAYOUT_OK',JSON.stringify({desktopSettings,mobileSettings}));
 await b.evaluate("document.querySelector('[data-op-action=close-config]').click()");



 // Real pointer hit testing and app-level reduced-motion setting. No layout movement on hover.
 await b.navigate(url,1726,892);
 const point=await b.evaluate(`(async()=>{const q=s=>document.querySelector(s);for(let i=0;i<100&&!q('.op-agent-row');i++)await new Promise(r=>setTimeout(r,20));const b=q('.op-agent-row'),r=b.getBoundingClientRect();window.__opHoverBounds=[r.x,r.y,r.width,r.height];return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
 await b.movePoint(point.x,point.y);
 // Wait for the actual arrow transition to reach its intended displacement
 // rather than sampling at a fixed wall-clock instant on a busy runner.
 const arrowSettled=await b.evaluate(`(async()=>{const arrow=document.querySelector('.op-agent-row .op-tac-arrow'),deadline=performance.now()+1000;while(performance.now()<deadline){const x=Math.abs(new DOMMatrix(getComputedStyle(arrow).transform).m41);if(x>=2.5)return true;await new Promise(r=>setTimeout(r,16))}return false})()`);
 assert(arrowSettled,'Hover arrow did not reach the existing 2.5px displacement within one second');
 const hover=await b.evaluate(`(()=>{const b=document.querySelector('.op-agent-row'),r=b.getBoundingClientRect(),old=window.__opHoverBounds,a=b.querySelector('.op-tac-arrow'),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {stable:[r.x,r.y,r.width,r.height].every((n,i)=>Math.abs(n-old[i])<.5),hit:b.contains(hit),arrow:Math.abs(new DOMMatrix(getComputedStyle(a).transform).m41)>=2.5,frame:getComputedStyle(b.closest('.op-squad-card').querySelector('.op-armor-frame')).opacity==='1'}})()`);
 assert(Object.values(hover).every(Boolean),JSON.stringify({hover,diagnostics:await b.evaluate(`(()=>{const r=document.querySelector('#operationM'),b=r.querySelector('.op-agent-row'),a=b.querySelector('.op-tac-arrow');return {pointer:r.dataset.opPointer,hover:b.matches(':hover'),fine:matchMedia('(pointer:fine)').matches,mode:document.documentElement.dataset.mwsMotion,shift:getComputedStyle(a).getPropertyValue('--op-arrow-shift'),transform:getComputedStyle(a).transform}})()`)}));await capture('command-hover',1726,892);
 await b.clickPoint(point.x,point.y);
 const motion=await b.evaluate(`(()=>{const q=s=>document.querySelector(s),frame=q('.op-dossier-portrait .op-armor-frame'),panel=q('.op-agent-detail');if(!frame||!panel)throw Error('pointer click did not open dossier');const front=q('.op-agent-identity h2'),foreground=front.getAnimations().length>0,frameStatic=frame.getAnimations().length===0;const setting=q('#mwsScreenMotion');setting.value='reduced';setting.dispatchEvent(new Event('change'));const stopped=front.getAnimations().length===0;q('[data-op-step=next]').click();const reduced=q('.op-agent-identity h2').getAnimations().length===0&&q('.op-dossier-portrait .op-armor-frame')===frame&&getComputedStyle(q('.op-agent-detail')).getPropertyValue('--op-arrow-shift').trim()==='0px';setting.value='full';setting.dispatchEvent(new Event('change'));return {foreground,frameStatic,stopped,reduced}})()`);
 assert(Object.values(motion).every(Boolean),JSON.stringify(motion));console.log('OPERATION_M_STABLE_INTERACTION_OK',JSON.stringify({hover,motion}));


 // A real pointer must hit the commander itself, not a title pseudo-element.
 await b.navigate(url,1726,892);
 const heroPoint=await b.evaluate(`(async()=>{const q=s=>document.querySelector(s);for(let i=0;i<100&&!q('.op-squad-hit');i++)await new Promise(r=>setTimeout(r,20));const art=q('.op-squad-hero .op-commander-art'),r=art.getBoundingClientRect(),hit=q('.op-squad-hit'),rect=hit.getBoundingClientRect(),img=art.querySelector('img');window.__heroBounds=[rect.x,rect.y,rect.width,rect.height];window.__heroScale=new DOMMatrix(getComputedStyle(img).transform).a;window.__pointerWrites=0;window.__pointerObserver=new MutationObserver(records=>window.__pointerWrites+=records.length);window.__pointerObserver.observe(q('#operationM'),{attributes:true,attributeFilter:['data-op-pointer']});return{x:r.left+r.width*.5,y:r.top+r.height*.5}})()`);
 await b.movePoint(heroPoint.x,heroPoint.y);await new Promise(r=>setTimeout(r,300));
 for(let i=0;i<12;i++)await b.movePoint(heroPoint.x+i%4,heroPoint.y+i%3);
 const heroHover=await b.evaluate(`(()=>{const q=s=>document.querySelector(s),hit=q('.op-squad-hit'),r=hit.getBoundingClientRect(),a=q('.op-squad-hero .op-commander-art img'),depth=q('.op-tactical-depth');return{hit:document.elementFromPoint(${heroPoint.x},${heroPoint.y})===hit,stable:[r.x,r.y,r.width,r.height].every((n,i)=>Math.abs(n-window.__heroBounds[i])<.5),lift:new DOMMatrix(getComputedStyle(a).transform).a-window.__heroScale>.045,scan:parseFloat(getComputedStyle(depth.querySelector('.op-tactical-scan')).opacity)>.8,depth:depth.children.length===5&&getComputedStyle(depth).pointerEvents==='none',pointerWrites:window.__pointerWrites<=1}})()`);
 assert(Object.values(heroHover).every(Boolean),JSON.stringify(heroHover));await capture('commander-hover',1726,892);
 await b.clickPoint(heroPoint.x,heroPoint.y);assert.equal(await b.evaluate("document.querySelector('.op-squad-detail h2')?.textContent"),'머독 팀');await capture('team-depth',1726,892);
 console.log('OPERATION_M_COMMANDER_HIT_OK',JSON.stringify(heroHover));

 // Explicit IDs are authoritative even with renamed, duplicate or missing contacts.
 await b.navigate(url,1726,892);
 const profileSources=await b.evaluate(`(async()=>{const q=s=>document.querySelector(s),row=n=>q('.op-agent-row[data-op-agent="'+n+'"]'),src=n=>row(n).querySelector('img')?.getAttribute('src'),wait=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));for(let i=0;i<100&&!row('양지팡');i++)await new Promise(r=>setTimeout(r,20));
 const key='mws.operationM.simulation.v1',baseline=JSON.parse(localStorage.getItem(key)),cfg={links:{...baseline.links},roles:[...baseline.roles]};
 if(row('양지팡').querySelector('strong').textContent!=='양지랖'||!src('양지팡')||row('카노미☆').querySelector('strong').textContent!=='카노'||!src('카노미☆'))throw Error('Actual-name initial roster failed');
 const a=data.contacts.find(c=>c.id===cfg.links['양지팡']),b=data.contacts.find(c=>c.id===cfg.links['카노미☆']),other=data.contacts.find(c=>c.id===cfg.links['김웰로']),origA=a.image,origB=b.image,origOther=other.image,oldA=a.name,oldB=b.name;
 data.miniGames.operationMV1=cfg;
 a.name='양지랖_새로운닉네임';b.name='카노';a.image=origA.replace('blue','red');b.image=origB.replace('blue','green');data.contacts.push({...a,id:'duplicate-profile',name:oldA,image:origA});
 window.mwsOperationM.refresh();await wait();const renamed=src('양지팡')===a.image&&src('카노미☆')===b.image&&row('양지팡').querySelector('strong').textContent===a.name&&row('카노미☆').querySelector('strong').textContent===b.name;
 const frame=q('.op-armor-frame');q('[data-op-squad=wakgood]').click();const tiles=[...document.querySelectorAll('.op-agent-tile')],team=tiles.find(x=>x.dataset.opAgent==='양지팡').querySelector('img').getAttribute('src')===a.image;
 tiles.find(x=>x.dataset.opAgent==='양지팡').click();const detail=q('.op-dossier-portrait img').getAttribute('src')===a.image&&q('.op-agent-identity h2').textContent===a.name&&q('.op-agent-switch[data-op-agent="카노미☆"] img').getAttribute('src')===b.image&&q('.op-agent-switch[data-op-agent="카노미☆"] strong').textContent===b.name;
 const shell=q('.op-shell');a.image='';a.avatar=origA;window.mwsOperationM.refresh();await wait();const avatarRefresh=q('.op-dossier-portrait img').getAttribute('src')===origA&&q('.op-shell')===shell;
 a.name='연결 이름 수정';window.mwsOperationM.refresh();await wait();const liveRename=q('.op-agent-identity h2').textContent===a.name&&q('.op-agent-switch.is-current strong').textContent===a.name&&q('.op-shell')===shell;
 delete a.avatar;window.mwsOperationM.refresh();await wait();const missing=!q('.op-dossier-portrait img')&&q('.op-instrument-caption').textContent==='연락처 사진 없음';
 a.image=origA.replace('blue','red');window.mwsOperationM.refresh();await wait();
 document.body.dataset.mwsMode='admin';window.__mwsAppReadyV130=true;window.mwsOperationM.render();q('[data-op-action=open-config]').click();
 const left=q('[data-op-config="양지팡"] img'),right=q('.op-art-config-slot:has([data-op-agent-upload="양지팡"]) img'),preview=left.getAttribute('src')===a.image&&right.getAttribute('src')===a.image&&q('.op-art-config-slot:has([data-op-agent-upload="양지팡"]) small').textContent==='연락처 프로필';
 const groups=[...document.querySelectorAll('.op-link-team')].map(x=>[...x.querySelectorAll('[data-op-config]')].map(y=>y.dataset.opConfig).join(',')).join('|')===[...document.querySelectorAll('.op-art-config-team')].map(x=>[...x.querySelectorAll('[data-op-agent-upload]')].map(y=>y.dataset.opAgentUpload).join(',')).join('|');
 q('[data-op-action=close-config]').click();document.body.dataset.mwsMode='public';window.mwsOperationM.render();q('[data-op-action=tab-command]').click();
 // Explicitly reconnect two valid slots, without any name guessing.
 cfg.links['양지팡']=other.id;cfg.links['김웰로']=a.id;other.image=origOther.replace('blue','orange');window.mwsOperationM.refresh();await wait();const explicit=src('양지팡')===other.image&&src('김웰로')===a.image;
 cfg.links={...baseline.links};data.contacts.pop();a.name=oldA;b.name=oldB;a.image=origA;b.image=origB;other.image=origOther;window.mwsOperationM.refresh();await wait();const restored=src('양지팡')===origA;
 return {renamed,team,detail,avatarRefresh,liveRename,missing,preview,groups,explicit,restored,saves:saves===0}})()`);
 assert(Object.values(profileSources).every(Boolean),JSON.stringify(profileSources));console.log('OPERATION_M_LINKED_PROFILE_SOURCES_OK',JSON.stringify(profileSources));

 // Data refresh must preserve live command nodes; all member lists use contact photos.
 await b.navigate(url,1726,892);
 const incremental=await b.evaluate(`(async()=>{const q=s=>document.querySelector(s),wait=()=>new Promise(r=>setTimeout(r,30));for(let i=0;i<100&&!q('.op-agent-row');i++)await wait();
 const shell=q('.op-shell'),frame=q('.op-armor-frame'),row=q('[data-op-agent="마왕0216"]'),other=q('[data-op-agent="김웰로"] img'),old=row.querySelector('img'),c=data.contacts.find(x=>x.name==='마왕0216');
 row.focus();c.image=c.image.replace('blue','red');window.mwsOperationM.refresh();window.mwsOperationM.render();window.dispatchEvent(new CustomEvent('mws:app-ready',{detail:{scope:'public'}}));await wait();
 const overview=shell===q('.op-shell')&&frame===q('.op-armor-frame')&&row===q('[data-op-agent="마왕0216"]')&&other===q('[data-op-agent="김웰로"] img')&&row.querySelector('img')!==old&&document.activeElement===row&&row.querySelector('img').getAttribute('src')===c.image;
 q('[data-op-squad=mudok]').click();const tiles=[...document.querySelectorAll('.op-agent-tile')],teamProfiles=tiles.every(tile=>tile.querySelector('img')?.getAttribute('src')===data.contacts.find(x=>x.name===tile.dataset.opAgent)?.image);
 const canvas=document.createElement('canvas');canvas.width=20;canvas.height=20;canvas.getContext('2d').fillRect(0,0,20,20);const art=canvas.toDataURL('image/png');
 data.miniGames.operationMArtV1={players:[{id:'마왕0216',image:art}]};window.mwsOperationM.refresh();tiles[0].click();
 const detailFrame=q('.op-dossier-portrait .op-armor-frame'),switches=[...document.querySelectorAll('.op-agent-switch')],custom=q('.op-dossier-portrait img')?.getAttribute('src')===art,profileSwitch=switches.every(x=>x.querySelector('img')?.getAttribute('src')===data.contacts.find(p=>p.name===x.dataset.opAgent)?.image);
 data.miniGames.operationMArtV1={players:[]};window.mwsOperationM.refresh();await wait();
 const fallback=q('.op-dossier-portrait img')?.getAttribute('src')===c.image,stable=detailFrame===q('.op-dossier-portrait .op-armor-frame')&&switches.every((x,i)=>x===document.querySelectorAll('.op-agent-switch')[i]);
 const box=q('.op-dossier-portrait').getBoundingClientRect(),inside=q('.op-portrait-instrument').getBoundingClientRect(),comm=q('.op-dossier-command').getBoundingClientRect(),safe=inside.left-box.left>=12&&inside.top-box.top>=12&&box.right-inside.right>=12&&box.bottom-inside.bottom>=12,primary=box.width>comm.width&&box.height>comm.height,clean=!q('.op-instrument-label')&&!q('.op-instrument-caption').textContent;
 return {overview,teamProfiles,custom,profileSwitch,fallback,stable,safe,primary,clean,saves:saves===0}})()`);
 assert(Object.values(incremental).every(Boolean),JSON.stringify(incremental));console.log('OPERATION_M_INCREMENTAL_REFRESH_OK',JSON.stringify(incremental));await capture('profile-dossier',1726,892);
 // Last-card completion must never destroy an open reset confirmation. While open,
 // neither auto-draw, repeated render, refresh, nor keyboard rank shortcuts can act.
 await b.navigate(url,1726,892);
 await b.evaluate("localStorage.removeItem('mws.operationM.simulation.v1')");
 await b.navigate(url,1726,892);
 const modalRace=await b.evaluate(`(async()=>{const q=s=>document.querySelector(s),click=s=>q(s).click(),wait=ms=>new Promise(r=>setTimeout(r,ms)),key='mws.operationM.simulation.v1',saved=()=>JSON.stringify(JSON.parse(localStorage.getItem(key)).tiers);for(let i=0;i<100&&!q('.op-command-grid');i++)await wait(20);
 click('[data-op-action=tab-draft]');click('[data-op-action=tab-tier]');click('[data-op-action=start-guided]');
 click('[data-op-action=reset]');const modal=q('.op-reset-dialog'),prior=saved();window.mwsOperationM.render();window.mwsOperationM.refresh();await wait(1800);
 const shuffleHeld=modal===q('.op-reset-dialog[open]')&&saved()===prior&&!q('[data-op-current]');
 modal.close('cancel');await wait(900);const resumed=!!q('.op-deck-phase-reveal')&&!q('.op-reset-dialog');
 click('[data-op-action=choose-mode]');click('[data-op-action=start-list]');for(let i=0;i<19;i++){click('.op-pool .op-player');click('.op-tier-row[data-tier=S] .op-tier-label')}
 click('[data-op-action=choose-mode]');click('[data-op-action=start-guided]');click('[data-op-action=skip-guided]');click('[data-op-action=skip-guided]');
 click('[data-op-assign=D]');click('[data-op-action=reset]');const finalModal=q('.op-reset-dialog'),finalTiers=saved();data.contacts[0].image=data.contacts[0].image.replace('blue','green');window.mwsOperationM.refresh();window.mwsOperationM.render();window.dispatchEvent(new KeyboardEvent('keydown',{key:'1',bubbles:true}));await wait(1400);
 const finalHeld=finalModal===q('.op-reset-dialog[open]')&&saved()===finalTiers&&Object.keys(JSON.parse(finalTiers)).length===20;
 finalModal.close('cancel');await wait(50);const cancelPreserved=saved()===finalTiers&&!!q('.op-tier-workspace');
 click('[data-op-action=reset]');q('.op-reset-dialog').close('reset');await wait(50);
 return {shuffleHeld,resumed,finalHeld,cancelPreserved,resetClears:Object.keys(JSON.parse(saved())).length===0}})()`);
 assert(Object.values(modalRace).every(Boolean),JSON.stringify(modalRace));console.log('OPERATION_M_MODAL_RACE_OK',JSON.stringify(modalRace));


 // Category and internal-tab navigation must preserve the live logical deck,
 // including a partially drawn card, a paused session and a committed rank.
 await b.navigate(url,1726,892);
 await b.evaluate("localStorage.removeItem('mws.operationM.simulation.v1')");
 await b.navigate(url,1726,892);
 const continuity=await b.evaluate(`(async()=>{
 const q=s=>document.querySelector(s),click=s=>q(s).click(),skip=()=>click('[data-op-action=skip-guided]'),wait=ms=>new Promise(r=>setTimeout(r,ms)),root=q('#operationM'),key='mws.operationM.simulation.v1',tiers=()=>JSON.parse(localStorage.getItem(key)).tiers,card=()=>q('[data-op-current]')?.dataset.opCurrent;
 const navigate=tab=>{root.classList.toggle('active',tab==='operationM');window.dispatchEvent(new CustomEvent('mws:workspace-tab-v1',{detail:{tab}}))};
 for(let i=0;i<100&&!q('.op-command-grid');i++)await wait(20);
 click('[data-op-action=tab-draft]');click('[data-op-action=tab-tier]');click('[data-op-action=start-guided]');
 navigate('calendar');await wait(1800);navigate('operationM');skip();const first=card(),shuffleRestored=!!first&&!!q('.op-deck-phase-reveal');
 const live=q('[data-op-current]');navigate('operationM');const duplicateEnter=live===q('[data-op-current]');
 click('[data-op-action=toggle-pause]');navigate('contacts');const firstContact=data.contacts.find(x=>x.name===(first==='리냐_LIN…'?'리냐_LINA':first==='양지팡'?'양지랖':first==='카노미☆'?'카노':first));firstContact.image=firstContact.image.replace('blue','green');firstContact.name='변경된 연락처 닉네임';window.mwsOperationM.refresh();navigate('operationM');
 const pauseRestored=card()===first&&window.mwsOperationM.motionReport().paused&&q('[data-op-current] img').getAttribute('src')===firstContact.image&&q('[data-op-current] .op-player-name').textContent===firstContact.name;
 click('[data-op-action=tab-roster]');click('[data-op-action=tab-tier]');const internal=card()===first&&window.mwsOperationM.motionReport().paused;
 click('[data-op-action=toggle-pause]');click('[data-op-assign=S]');navigate('calendar');await wait(1200);navigate('operationM');skip();const committed=tiers()[first]==='S'&&card()!==first&&!!card();
 const seen=[first];while(q('.op-deck-phase-reveal')&&seen.length<20){const n=card();if(seen.includes(n))throw Error('duplicate '+n);seen.push(n);click('[data-op-assign=A]');if(q('.op-deck-phase-confirm'))skip();if(q('.op-deck-phase-draw,.op-deck-phase-flip'))skip()}
 const complete=seen.length===20&&Object.keys(tiers()).length===20&&!!q('.op-tier-workspace');
 click('[data-op-action=tab-command]');click('[data-op-squad=mudok]');
 // The randomized first draw may have been MaWang, whose linked contact
 // was deliberately renamed earlier. Verify the selected stable identity
 // and current displayed name rather than an obsolete fixed nickname.
 const agent=q('.op-agent-tile'),agentKey=agent.dataset.opAgent,agentLabel=agent.querySelector('strong').textContent;
 agent.click();const beforeDossier=q('.op-agent-detail [data-op-dossier-for]')?.dataset.opDossierFor===agentKey&&q('.op-agent-detail h2')?.textContent===agentLabel;
 navigate('calendar');navigate('operationM');
 const dossier=beforeDossier&&q('.op-agent-detail [data-op-dossier-for]')?.dataset.opDossierFor===agentKey&&q('.op-agent-detail h2')?.textContent===agentLabel;
 return {shuffleRestored,duplicateEnter,pauseRestored,internal,committed,complete,dossier,unique:new Set(seen).size===20,saves:saves===0}
 })()`);
 assert(Object.values(continuity).every(Boolean),JSON.stringify(continuity));console.log('OPERATION_M_SESSION_CONTINUITY_OK',JSON.stringify(continuity));await b.evaluate("localStorage.removeItem('mws.operationM.simulation.v1')");

// The command-only job makes visual artifacts available without waiting for the long simulation suite.
if(process.env.MWS_COMMAND_ONLY==='1'){
 // 11 desktop viewport sizes × sidebar pinned/hidden × three zoom values.
 let matrixCount=0;
 for(const [w,h] of [[1366,768],[1600,900],[1715,894],[1726,892],[1766,831],[1913,901],[1920,1080],[2560,1440],[2560,1080],[3440,1440],[3840,2160]]){
  await b.navigate(url,w,h);
  for(const [sidebar,zoom] of [[true,.85],[true,1],[true,1.15],[false,.85],[false,1],[false,1.15]]){
   const layout=await b.evaluate(`(async()=>{
    const q=s=>document.querySelector(s),wait=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))),within=(a,b)=>b.left>=a.left-3&&b.right<=a.right+3&&b.top>=a.top-3&&b.bottom<=a.bottom+3;
    for(let i=0;i<100&&!q('.op-command-overview');i++)await new Promise(r=>setTimeout(r,20));
    document.body.style.gridTemplateColumns=${sidebar?"'clamp(160px,13vw,240px) minmax(0,1fr)'":"'minmax(0,1fr)'"};
    q('.qa-sidebar').style.display=${sidebar?"'block'":"'none'"};q('.main').style.zoom=${zoom};window.dispatchEvent(new Event('resize'));await wait();
    const p=q('.op-command-overview'),r=p.getBoundingClientRect(),limit=q('#mwsAccessTools').getBoundingClientRect().top,footer=q('.op-command-footer').getBoundingClientRect(),cards=[...p.querySelectorAll('.op-squad-card')];
    const overview=cards.length===4&&cards.every(c=>{const x=c.getBoundingClientRect(),roster=c.querySelector('.op-squad-roster');return x.bottom<=footer.top+2&&x.right<=r.right+2&&c.querySelectorAll('.op-agent-row').length===5&&within(x,roster.getBoundingClientRect())&&[...roster.querySelectorAll('.op-agent-row')].every(b=>within(roster.getBoundingClientRect(),b.getBoundingClientRect()))})&&(!p.classList.contains('op-command-fit')||footer.bottom<=limit+3)&&document.documentElement.scrollWidth<=innerWidth+2;
    q('[data-op-squad=mudok]').click();await wait();const team=q('.op-squad-detail'),g=q('.op-team-agent-grid').getBoundingClientRect(),tiles=[...document.querySelectorAll('.op-agent-tile')].map(x=>x.getBoundingClientRect());
    const formation=tiles.length===5&&tiles.every(x=>within(g,x)&&Math.abs(x.width-tiles[0].width)<3&&Math.abs(x.height-tiles[0].height)<3);
    const teamFits=formation&&(!team.classList.contains('op-detail-fit')||team.getBoundingClientRect().bottom<=limit+4)&&document.documentElement.scrollWidth<=innerWidth+2;
    q('.op-agent-tile').click();await wait();const agent=q('.op-agent-detail'),d=q('.op-dossier-command').getBoundingClientRect(),portrait=q('.op-dossier-portrait').getBoundingClientRect(),squad=q('.op-dossier-squad').getBoundingClientRect(),frame=q('.op-dossier-portrait .op-armor-frame');
    const agentFits=within(d,q('.op-dossier-command .op-command-nameplate').getBoundingClientRect())&&portrait.bottom<=squad.top+2&&(!agent.classList.contains('op-detail-fit')||agent.getBoundingClientRect().bottom<=limit+4)&&document.documentElement.scrollWidth<=innerWidth+2;
    q('[data-op-step=next]').click();const stable=frame===q('.op-dossier-portrait .op-armor-frame')&&q('.op-agent-detail h2').textContent==='김웰로'&&frame.getAnimations().length===0;
    q('[data-op-action=command-team-back]').click();q('[data-op-action=command-back]').click();await wait();
    return {overview,teamFits,agentFits,stable,root:p.clientWidth||r.width,limit};
   })()`);
   assert(layout.overview&&layout.teamFits&&layout.agentFits&&layout.stable,JSON.stringify({w,h,sidebar,zoom,layout}));
   matrixCount++;console.log('OPERATION_M_COMMAND_MATRIX_OK',JSON.stringify({w,h,sidebar,zoom,layout}));
   if(w===1913)await capture('command-sidebar-'+sidebar+'-zoom-'+zoom,w,h);
  }
 }
 assert.equal(matrixCount,66);console.log('OPERATION_M_COMMAND_MATRIX_TOTAL',matrixCount);
 // Rapid visual pass of every archive view, independently of the long motion suite.
 for(const [w,h] of [[1366,768],[1726,892],[1913,901],[2560,1440],[390,844]]){
  await b.navigate(url,w,h);
  await b.evaluate("document.querySelector('[data-op-squad=mudok]').click()");
  await capture('team-v17',w,h);
  await b.evaluate("document.querySelector('.op-agent-tile').click()");
  if(w===1726)console.log('OPERATION_M_AGENT_SCREENSHOT '+await b.captureScreenshot());
  await b.evaluate("document.querySelector('[data-op-action=tab-draft]').click()");
  const inspect=async(sel)=>b.evaluate(`(async()=>{await new Promise(r=>setTimeout(r,330));const q=s=>document.querySelector(s),v=q(${JSON.stringify(sel)}),r=v.getBoundingClientRect(),limit=q('#mwsAccessTools').getBoundingClientRect().top;return {logo:!!q('.op-page-label .op-command-emblem'),top:r.top,bottom:r.bottom,limit,overflow:document.documentElement.scrollWidth>innerWidth+1,buttons:[...v.querySelectorAll('button')].filter(b=>b.getBoundingClientRect().width>0).length}})()`);
  const roster=await inspect('.op-roster');assert(roster.logo&&!roster.overflow&&roster.buttons>=21,JSON.stringify(roster));
  if(w>=1366)assert(roster.bottom<=roster.limit+5,JSON.stringify({w,h,roster}));
  const portraits=await b.evaluate(`(async()=>{const cards=[...document.querySelectorAll('.op-coach')];await Promise.all(cards.map(c=>c.querySelector('img').decode()));return cards.map(c=>({name:c.querySelector('strong').textContent,src:c.querySelector('img').getAttribute('src'),frame:!!c.querySelector('.op-armor-frame'),color:getComputedStyle(c).getPropertyValue('--team').trim()}))})()`);
  const expected={'우왁굳':['wakgood','#b454f2'],'천양':['cheonyang','#ffb326'],'머독':['mudok','#f0444d'],'고세구!':['gosegu','#268df8']};for(const c of portraits){const e=expected[c.name];assert(e&&c.src.includes('commander-'+e[0]+'.avif?v=18')&&c.color===e[1]&&c.frame,JSON.stringify(c))}
  await capture('roster-v17',w,h);if(w===1726)console.log('OPERATION_M_ROSTER_SCREENSHOT '+await b.captureScreenshot());
  await b.evaluate("document.querySelector('[data-op-action=tab-tier]').click()");const choice=await inspect('.op-mode-choice');assert(choice.logo&&!choice.overflow&&choice.buttons===2,JSON.stringify(choice));await capture('choice-v17',w,h);
  await b.evaluate("document.querySelector('[data-op-action=start-guided]').click();document.querySelector('[data-op-action=skip-guided]').click();document.querySelector('[data-op-action=skip-guided]').click()");
  const guided=await inspect('.op-guided');assert(guided.logo&&!guided.overflow&&guided.buttons>=10,JSON.stringify(guided));await capture('guided-v17',w,h);
  await b.evaluate("document.querySelector('[data-op-action=choose-mode]').click();document.querySelector('[data-op-action=start-list]').click()");const board=await inspect('.op-tier-workspace');assert(board.logo&&!board.overflow&&board.buttons>=25,JSON.stringify(board));await capture('board-v17',w,h);
  await b.evaluate("document.querySelector('[data-op-action=tab-result]').click()");const results=await inspect('.op-teams');assert(results.logo&&!results.overflow,JSON.stringify(results));await capture('results-v17',w,h);
  await b.evaluate("document.body.dataset.mwsMode='admin';window.__mwsAppReadyV130=true;window.mwsOperationM.render();document.querySelector('[data-op-action=open-config]').click()");const config=await inspect('.op-config');assert(config.logo&&!config.overflow&&config.buttons>=25,JSON.stringify(config));await capture('config-v17',w,h);
  console.log('OPERATION_M_ALL_VIEWS_OK',JSON.stringify({w,h,roster,choice,guided,board,results,config,portraits}));
 }
 assert(!requests.some(x=>x.startsWith('/api/')));console.log('OPERATION_M_COMMAND_VISUAL_OK');
}else{
for(const [w,h] of [[1366,768],[1726,892],[1715,894],[1920,1080],[2560,1440],[2560,1080],[3440,1440],[3840,2160],[390,844]]){
 await b.navigate(url,w,h);await b.evaluate("document.querySelector('[data-op-action=tab-draft]').click()");await b.evaluate("localStorage.removeItem('mws.operationM.simulation.v1')");await b.navigate(url,w,h);await b.evaluate("document.querySelector('[data-op-action=tab-draft]').click()");
 const init=await b.evaluate(`(async()=>{const r=document.querySelector('#operationM');await Promise.all([...r.querySelectorAll('.op-roster img')].map(i=>i.decode()));return {coaches:r.querySelectorAll('.op-coach').length,count:r.querySelectorAll('.op-roster-grid .op-player').length,images:r.querySelectorAll('.op-roster-grid img').length,settings:r.querySelectorAll('[data-op-action=open-config]').length,overflow:document.documentElement.scrollWidth>innerWidth+1}})()`);assert.deepEqual(init,{coaches:4,count:20,images:20,settings:0,overflow:false});
 const faces=await b.evaluate(`(()=>{const cards=[...document.querySelectorAll('.op-roster-grid .op-card')];return {count:cards.length,neutral:cards.every(c=>c.dataset.rarity==='neutral'&&!c.querySelector('.op-chip')),layers:cards.every(c=>c.querySelector('.op-card-front .op-portrait')&&c.querySelector('.op-card-front .op-rarity-art')&&c.querySelector('.op-card-front .op-player-name')),fits:cards.every(c=>{const n=c.querySelector('.op-player-name');return n.clientHeight>=parseFloat(getComputedStyle(n).lineHeight)&&n.getBoundingClientRect().bottom<=c.getBoundingClientRect().bottom+1})}})()`);assert.deepEqual(faces,{count:20,neutral:true,layers:true,fits:true});
 const rosterDesign=await b.evaluate(`(()=>{const cards=[...document.querySelectorAll('.op-coach')],players=[...document.querySelectorAll('.op-roster-grid .op-card')];return {coaches:cards.length,frames:cards.every(c=>c.querySelector('.op-coach-frame')?.children.length===4),colors:new Set(cards.map(c=>getComputedStyle(c).getPropertyValue('--team'))).size,portraitFirst:cards.every(c=>{const p=c.querySelector('.op-portrait').getBoundingClientRect(),n=c.querySelector('.op-coach-plate').getBoundingClientRect();return Math.abs(p.width-p.height)<=2&&p.right<=n.left+2&&getComputedStyle(c.querySelector('img')).objectFit==='contain'}),rows:new Set(players.map(c=>Math.round(c.getBoundingClientRect().top))).size,root:document.querySelector('#operationM').clientWidth}})()`);assert.equal(rosterDesign.coaches,4);assert(rosterDesign.frames&&rosterDesign.portraitFirst);assert.equal(rosterDesign.colors,4);if(rosterDesign.root>960)assert(rosterDesign.rows>=2&&rosterDesign.rows<=4,JSON.stringify(rosterDesign));const rosterFit=await b.evaluate(`(async()=>{await new Promise(r=>setTimeout(r,350));const r=document.querySelector('.op-roster'),box=r.getBoundingClientRect(),limit=document.querySelector('#mwsAccessTools').getBoundingClientRect().top,photos=[...r.querySelectorAll('.op-roster-grid .op-portrait')].map(p=>p.getBoundingClientRect()),next=r.querySelector('.op-roster-next').getBoundingClientRect();return {top:box.top,bottom:next.bottom,limit,used:(next.bottom-box.top)/(limit-box.top),min:Math.min(...photos.map(p=>p.width)),max:Math.max(...photos.map(p=>p.width)),columns:Number(r.dataset.rosterColumns),square:photos.every(p=>Math.abs(p.width-p.height)<2)}})()`);
 assert(rosterFit.square&&rosterFit.min>=60&&rosterFit.columns>=3,JSON.stringify(rosterFit));if(w>=1366){assert(rosterFit.used>=.72&&rosterFit.bottom<=rosterFit.limit+3,JSON.stringify({w,h,rosterFit}))}console.log('OPERATION_M_ROSTER_FIT',w,h,JSON.stringify(rosterFit));await capture('roster',w,h);
 await b.evaluate("document.querySelector('[data-op-action=tab-tier]').click()");
 const entry=await b.evaluate(`(()=>({choice:!!document.querySelector('.op-mode-choice'),board:!!document.querySelector('.op-board'),cards:document.querySelectorAll('.op-mode-card').length}))()`);assert.deepEqual(entry,{choice:true,board:false,cards:2});
 await b.evaluate("document.querySelector('[data-op-action=start-list]').click()");
 assert.equal(await b.evaluate("document.querySelector('.op-tabs [aria-pressed=true]').dataset.opAction"),'tab-tier');
 const empty=await b.evaluate(`(async()=>{await new Promise(requestAnimationFrame);const b=document.querySelector('.op-board').getBoundingClientRect(),p=document.querySelector('.op-pool'),cards=[...p.querySelectorAll('.op-player')];return{height:b.height,top:b.top,bottom:b.bottom,limit:document.querySelector('#mwsAccessTools').getBoundingClientRect().top,rows:new Set(cards.map(c=>Math.round(c.getBoundingClientRect().top))).size,portrait:cards[0].querySelector('.op-portrait').getBoundingClientRect().width,overflow:document.documentElement.scrollWidth>innerWidth+1}})()`);
 assert(!empty.overflow);if(w>=1366){assert.equal(empty.rows,2);assert(empty.height>=300,JSON.stringify(empty));assert(empty.bottom>=empty.limit-35&&empty.bottom<=empty.limit+2,JSON.stringify(empty));assert(empty.portrait>=70,JSON.stringify(empty))}
 const drop=await b.evaluate(`(()=>[...document.querySelectorAll('.op-tier-row')].map(r=>{const g=r.querySelector('.op-player-grid').getBoundingClientRect(),e=r.querySelector('.op-empty').getBoundingClientRect(),m=r.querySelector('.op-empty-center').getBoundingClientRect(),h=r.querySelector('.op-tier-label').getBoundingClientRect();return{target:e.height,area:g.height,width:e.width,gridWidth:g.width,centerError:Math.abs((m.top+m.bottom-e.top-e.bottom)/2),rankHeight:h.height,crest:r.querySelector('.op-tier-label svg').getBoundingClientRect().width,background:getComputedStyle(r).backgroundImage}}))()`);
 assert.equal(drop.length,5);for(const d of drop){assert(d.target>=Math.min(100,d.area)&&d.target>=d.area-4,JSON.stringify(d));assert(d.width>=d.gridWidth-4,JSON.stringify(d));assert(d.centerError<4,JSON.stringify(d));assert(d.crest>=30,JSON.stringify(d))}
 assert.equal(new Set(drop.map(d=>d.background)).size,5);
 // Select an actual unassigned card then click the middle of the full target.
 const stable=await b.evaluate(`(()=>{const p=document.querySelector('.op-pool .op-player'),img=p.querySelector('img'),r=document.querySelector('.op-tier-row');p.click();return {same:p===document.querySelector('.op-pool .op-player'),sameImage:img===p.querySelector('img'),selected:p.getAttribute('aria-pressed'),targets:document.querySelector('.op-board').classList.contains('op-awaiting-drop')}})()`);
 assert.deepEqual(stable,{same:true,sameImage:true,selected:'true',targets:true});
 const movedNode=await b.evaluate(`(()=>{const card=document.querySelector('.op-pool .op-player.op-selected'),img=card.querySelector('img'),other=document.querySelectorAll('.op-pool .op-player')[1];document.querySelector('.op-tier-row[data-tier=S] .op-empty').click();return{same:card===document.querySelector('.op-tier-row[data-tier=S] .op-player'),sameImage:img===card.querySelector('img'),otherStillConnected:other.isConnected,rank:card.dataset.rarity}})()`);assert.deepEqual(movedNode,{same:true,sameImage:true,otherStillConnected:true,rank:'holo'});
 assert.equal(await b.evaluate("document.querySelectorAll('.op-tier-row[data-tier=S] .op-player').length"),1);
 const dragReturn=await b.evaluate(`(async()=>{const card=document.querySelector('.op-pool .op-player'),before=localStorage.getItem('mws.operationM.simulation.v1'),dt=new DataTransfer();card.dispatchEvent(new DragEvent('dragstart',{bubbles:true,cancelable:true,dataTransfer:dt}));await new Promise(requestAnimationFrame);const raised=card.classList.contains('op-dragging');card.dispatchEvent(new DragEvent('dragend',{bubbles:true,dataTransfer:dt}));return {raised,restored:!card.classList.contains('op-dragging'),same:before===localStorage.getItem('mws.operationM.simulation.v1')}})()`);assert.deepEqual(dragReturn,{raised:true,restored:true,same:true});
 const partialModeSwitch=await b.evaluate(`(()=>{const key='mws.operationM.simulation.v1',before=localStorage.getItem(key);document.querySelector('[data-op-action=choose-mode]').click();document.querySelector('[data-op-action=start-guided]').click();document.querySelector('[data-op-action=skip-guided]').click();document.querySelector('[data-op-action=skip-guided]').click();const n=document.querySelector('[data-op-current]').dataset.opCurrent;document.querySelector('[data-op-action=choose-mode]').click();document.querySelector('[data-op-action=start-list]').click();return{preserved:before===localStorage.getItem(key),remaining:document.querySelectorAll('.op-pool .op-player').length,assigned:document.querySelectorAll('.op-board .op-player').length,newCard:!JSON.parse(before).tiers[n]}})()`);assert.deepEqual(partialModeSwitch,{preserved:true,remaining:19,assigned:1,newCard:true});
 await b.evaluate("localStorage.removeItem('mws.operationM.simulation.v1')");
 await b.navigate(url,w,h);await b.evaluate("document.querySelector('[data-op-action=tab-draft]').click()");
 console.log('OPERATION_M_EMPTY_BOARD',w,h,empty,drop.map(d=>[d.target,d.area,d.centerError]));
 await b.evaluate("document.querySelector('[data-op-action=tab-roster]').click()");
 const nextBelow=await b.evaluate("document.querySelector('.op-roster-next').getBoundingClientRect().top>=document.querySelector('.op-roster-grid').getBoundingClientRect().bottom");assert(nextBelow);
 await b.evaluate("document.querySelector('.op-roster-next [data-op-action=choose-mode]').click()");
 const chooser=await b.evaluate(`(()=>{const cards=[...document.querySelectorAll('.op-mode-card')],a=cards[0].getBoundingClientRect(),z=cards[1].getBoundingClientRect();return{count:cards.length,equal:Math.abs(a.width-z.width)<2&&Math.abs(a.height-z.height)<2,stack:cards[0].querySelectorAll('.op-preview-back svg').length,rows:cards[1].querySelectorAll('.op-preview-row').length,overflow:document.documentElement.scrollWidth>innerWidth+1}})()`);assert.deepEqual(chooser,{count:2,equal:true,stack:3,rows:5,overflow:false});
 const choiceLayout=await b.evaluate(`(async()=>{await new Promise(r=>setTimeout(r,210));const choice=document.querySelector('.op-mode-choice'),cards=[...choice.querySelectorAll('.op-mode-card')],a=cards[0].getBoundingClientRect(),z=cards[1].getBoundingClientRect(),p=choice.getBoundingClientRect(),limit=document.querySelector('#mwsAccessTools').getBoundingClientRect().top;return {width:a.width,height:a.height,bottom:z.bottom,limit,centerError:Math.abs((a.top+z.bottom-p.top-limit)/2),utilization:a.height/(limit-p.top),sameRow:Math.abs(a.top-z.top)<2,previewFit:cards.every(c=>{const pre=c.querySelector('.op-mode-preview').getBoundingClientRect(),art=c.querySelector('.op-preview-stack,.op-preview-board').getBoundingClientRect(),cap=c.querySelector('.op-mode-caption').getBoundingClientRect();return art.height<=pre.height&&art.width<=pre.width&&pre.bottom<=cap.top+1&&cap.bottom<=c.getBoundingClientRect().bottom+1})}})()`);
 assert(choiceLayout.previewFit&&choiceLayout.width>=140&&choiceLayout.height>=230,JSON.stringify(choiceLayout));if(w>=1366){assert(choiceLayout.sameRow&&choiceLayout.bottom<=choiceLayout.limit+2&&choiceLayout.centerError<20&&choiceLayout.utilization>=.60&&choiceLayout.utilization<=.88,JSON.stringify(choiceLayout))}else{assert(!choiceLayout.sameRow,JSON.stringify(choiceLayout))}console.log('OPERATION_M_CHOOSER_LAYOUT',w,h,JSON.stringify(choiceLayout));await capture('mode',w,h);
 await b.evaluate("document.querySelector('[data-op-action=start-guided]').click()");
 const initial=await b.evaluate(`(()=>{window.qaStage=document.querySelector('.op-guided-stage');window.qaToken=document.querySelector('.op-shuffle-token');return{deck:document.querySelectorAll('[data-op-draw]').length,tokens:document.querySelectorAll('.op-shuffle-token').length,faces:document.querySelectorAll('[data-op-current]').length,locked:[...document.querySelectorAll('[data-op-assign]')].every(x=>x.disabled)}})()`);assert.deepEqual(initial,{deck:1,tokens:20,faces:0,locked:true});
 const shuffle=await b.evaluate(`(async()=>{const token=window.qaToken,rect=()=>{const r=token.getBoundingClientRect();return[r.x,r.y]};await new Promise(r=>setTimeout(r,230));const a=rect();await new Promise(r=>setTimeout(r,420));const z=rect();return{travel:Math.hypot(z[0]-a[0],z[1]-a[1]),same:token.isConnected&&window.qaStage===document.querySelector('.op-guided-stage'),stackHidden:getComputedStyle(document.querySelector('.op-deck-reserve .op-card-back')).visibility==='hidden',animation:token.getAnimations().some(x=>x.playState==='running'),duration:token.getAnimations()[0]?.effect.getTiming().duration,table:getComputedStyle(window.qaStage).backgroundImage.includes('data:image/svg+xml'),backFilter:getComputedStyle(token.querySelector('svg')).filter}})()`);assert(shuffle.travel>15&&shuffle.same&&shuffle.animation&&shuffle.stackHidden&&shuffle.duration===2850&&shuffle.table&&shuffle.backFilter==='none',JSON.stringify(shuffle));await capture('shuffle-motion',w,h);
 const draw=await b.evaluate(`(async()=>{const wait=async phase=>{for(let i=0;i<250;i++){if(document.querySelector('.op-deck-phase-'+phase))return;await new Promise(r=>setTimeout(r,15))}throw Error('phase '+phase+' timeout')};await wait('draw');const card=document.querySelector('[data-op-current]');window.qaMoving=card;const f=card.querySelector('.op-card-front'),back=card.querySelector('.op-card-back'),r=card.getBoundingClientRect();return {one:document.querySelectorAll('[data-op-current]').length,face:getComputedStyle(f).visibility,back:getComputedStyle(back).visibility,active:card.getAnimations().some(x=>x.playState==='running'),x:r.x,y:r.y,width:r.width,same:window.qaStage===document.querySelector('.op-guided-stage')}})()`);assert.equal(draw.one,1);assert(draw.same&&draw.active&&draw.face==='hidden'&&draw.back==='visible',JSON.stringify(draw));
 const moving=await b.evaluate(`(async()=>{await new Promise(r=>setTimeout(r,90));const c=window.qaMoving,r=c.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,same:c===document.querySelector('[data-op-current]'),face:getComputedStyle(c.querySelector('.op-card-front')).visibility}})()`);assert(moving.same&&Math.hypot(moving.x-draw.x,moving.y-draw.y)>8||moving.same&&Math.abs(moving.width-draw.width)>8,JSON.stringify({draw,moving}));
 const flip=await b.evaluate(`(async()=>{for(let i=0;i<160&&!document.querySelector('.op-deck-phase-flip');i++)await new Promise(r=>setTimeout(r,15));const c=document.querySelector('[data-op-current]'),f=c.querySelector('.op-card-front'),back=c.querySelector('.op-card-back'),r=c.getBoundingClientRect(),m=getComputedStyle(f).transform;await new Promise(r=>setTimeout(r,160));const z=c.getBoundingClientRect();return {same:c===window.qaMoving,overlap:c.getAnimations().some(a=>a.playState==='running')||Math.hypot(r.x-z.x,r.y-z.y)>2,changed:m!==getComputedStyle(f).transform,front:f.getAnimations().some(a=>a.playState==='running'),back:back.getAnimations().some(a=>a.playState==='running'),locked:[...document.querySelectorAll('[data-op-assign]')].every(x=>x.disabled)}})()`);assert.deepEqual(flip,{same:true,overlap:true,changed:true,front:true,back:true,locked:true});
 const geometry=await b.evaluate(`(async()=>{for(let i=0;i<160&&!document.querySelector('.op-deck-phase-reveal');i++)await new Promise(r=>setTimeout(r,15));const c=document.querySelector('.op-reveal-card'),card=c.getBoundingClientRect(),ranks=document.querySelector('.op-guided-ranks').getBoundingClientRect(),stage=window.qaStage.getBoundingClientRect(),limit=document.querySelector('#mwsAccessTools').getBoundingClientRect().top,available=limit-stage.top;return{card:card.width,cardBottom:card.bottom,ranksTop:ranks.top,ranksBottom:ranks.bottom,limit,stage:stage.height,available,same:c===window.qaMoving&&window.qaStage===document.querySelector('.op-guided-stage'),open:getComputedStyle(c.querySelector('.op-card-front')).visibility==='visible'&&getComputedStyle(c.querySelector('.op-card-back')).visibility==='hidden',enabled:[...document.querySelectorAll('[data-op-assign]')].every(x=>!x.disabled)}})()`);
 assert(geometry.card>=130&&geometry.cardBottom<geometry.ranksTop&&geometry.same&&geometry.open&&geometry.enabled,JSON.stringify(geometry));if(w>=1366){assert(geometry.ranksBottom<=geometry.limit+2,JSON.stringify(geometry));assert(geometry.stage>=geometry.available*.58&&geometry.card>=Math.min(250,geometry.stage*.65),JSON.stringify(geometry))}
 await capture('guided',w,h);
 const first=await b.evaluate("document.querySelector('[data-op-current]').dataset.opCurrent");
 // Arm sampling before the real keyboard action, not after two CDP round trips.
 // This preserves the frame-gap thresholds and captures the start of the
 // synchronized material reveal even on a busy runner.
 await b.evaluate(`(()=>{window.qaRankCapture=new Promise(resolve=>{
  document.addEventListener('keydown',async event=>{
   if(event.key!=='1')return;
   await new Promise(requestAnimationFrame);
   const card=window.qaMoving,frame=card.querySelector('.op-flow-frame'),seal=card.querySelector('.op-portrait-seal'),badge=card.querySelector('.op-flow-badge'),plate=card.querySelector('.op-flow-plate');
   const charge={locked:[...document.querySelectorAll('[data-op-assign]')].every(x=>x.disabled),saved:Object.keys(JSON.parse(localStorage.getItem('mws.operationM.simulation.v1')).tiers).length,cardHint:getComputedStyle(card).willChange,layerHints:[seal,frame,plate,badge,frame.querySelector('b')].map(e=>getComputedStyle(e).willChange)};
   const noSegments=!card.querySelector('.op-portrait-trace,.op-flow-frame i,.op-rank-beam');
   const vals=[],gaps=[];let previous=null,lastSample=-Infinity;
   while(card.isConnected){
    const ts=await new Promise(requestAnimationFrame);if(!card.isConnected)break;
    if(previous!==null)gaps.push(ts-previous);previous=ts;
    if(ts-lastSample<45)continue;lastSample=ts;
    const op=e=>Number(getComputedStyle(e).opacity),r=card.getBoundingClientRect();
    vals.push({t:ts,seal:op(seal),frame:op(frame),plate:op(plate),badge:op(badge),width:r.width})
   }
   resolve({vals,gaps,noSegments,charge});
  },{capture:true,once:true});
 });return true})()`);
 await b.keyPress('1');
 const visual=await b.evaluate('window.qaRankCapture');
 assert(visual.charge.locked&&visual.charge.saved===1);
 assert(visual.charge.cardHint.includes('transform')&&visual.charge.cardHint.includes('opacity')&&visual.charge.layerHints.every(hint=>hint.includes('opacity')),'Rank compositing hint overridden '+JSON.stringify(visual.charge));
 assert(visual.noSegments&&visual.gaps.length>15&&visual.vals.length>=12,JSON.stringify(visual));const samplesVisual=visual.vals;assert(samplesVisual.some(x=>x.seal>.1&&x.seal<.95&&Math.abs(x.seal-x.frame)<.08&&Math.abs(x.plate-x.badge)<.08),JSON.stringify(visual));assert(samplesVisual.some(x=>x.seal>.98&&x.frame>.98&&x.plate>.98&&x.badge>.98),JSON.stringify(visual));assert(samplesVisual.some(x=>x.width<samplesVisual[0].width*.8),JSON.stringify(visual));
 const frameGaps=visual.gaps.sort((a,b)=>a-b),p95=frameGaps[Math.floor(frameGaps.length*.95)],max=frameGaps.at(-1);assert(p95<=50&&max<=116.8,JSON.stringify({w,h,p95,max}));console.log('OPERATION_M_FRAME_CONTINUITY',w,h,JSON.stringify({frames:visual.gaps.length+1,p95,max,overlap:true}));
 const next=await b.evaluate(`(async()=>{for(let i=0;i<300&&!document.querySelector('.op-deck-phase-reveal');i++)await new Promise(r=>setTimeout(r,15));return{n:document.querySelector('[data-op-current]')?.dataset.opCurrent,one:document.querySelectorAll('[data-op-current]').length,stack:document.querySelectorAll('[data-op-draw]').length,stage:document.querySelector('.op-guided-stage')===window.qaStage,count:document.querySelector('[data-op-completed=S] b').textContent}})()`);assert.notEqual(next.n,first);assert(next.n&&next.one===1&&next.stack===1&&next.stage&&next.count==='1',JSON.stringify(next));
 await b.evaluate("document.querySelector('[data-op-action=undo-guided]').click()");
 assert.equal(await b.evaluate("document.querySelector('[data-op-current]').dataset.opCurrent"),first);
 assert.equal(await b.evaluate("Object.keys(JSON.parse(localStorage.getItem('mws.operationM.simulation.v1')).tiers).length"),0);
 // Pause must leave exactly one stack and no exposed participant after the current rank is assigned.
 await b.evaluate("document.querySelector('[data-op-action=toggle-pause]').click();document.querySelector('[data-op-assign=S]').click();document.querySelector('[data-op-action=skip-guided]').click()");
 await b.evaluate("(async()=>{await new Promise(r=>setTimeout(r,60));return true})()");
 assert.deepEqual(await b.evaluate("({faces:document.querySelectorAll('[data-op-current]').length,stack:document.querySelectorAll('[data-op-draw]').length,phase:!!document.querySelector('.op-deck-phase-pick')})"),{faces:0,stack:1,phase:true});
 await b.evaluate("document.querySelector('[data-op-action=undo-guided]').click();document.querySelector('[data-op-action=toggle-pause]').click()");
 assert.equal(await b.evaluate("document.querySelector('[data-op-current]').dataset.opCurrent"),first);
 console.log('OPERATION_M_CONTINUOUS_MOTION_OK',w,h,{shuffle,draw,moving,flip,geometry,next});
 // Exercise every tier with motion enabled at every viewport; all twenty at the reported viewport.
 const order=[],timings=[],fullCount=w===1726?20:5;
 for(let i=0;i<20;i++){
   const tier=['S','A','B','C','D'][i%5],last=i===19;
   const profileRank=i===0&&[1920,2560,3440,3840].includes(w);
   if(profileRank)await b.startRenderTrace();
   let observed,rankTrace;
   try{observed=await b.evaluate(`(async()=>{
     const tier=${JSON.stringify(tier)},last=${last},full=${i<fullCount},q=s=>document.querySelector(s),stage=q('.op-guided-stage'),card=q('[data-op-current]'),old=card?.dataset.opCurrent;
     if(!old||!q('.op-deck-phase-reveal')||stage!==window.qaStage||document.querySelectorAll('[data-op-current]').length!==1)throw Error('missing single open card');
     const before=window.mwsOperationM.motionReport().events.length,start=performance.now();
     q('[data-op-assign='+tier+']').click();
     if(![...document.querySelectorAll('[data-op-assign]')].every(x=>x.disabled))throw Error('input unlocked during confirm');
     if(!full){q('[data-op-action=skip-guided]').click();if(!last)q('[data-op-action=skip-guided]').click()}
     let observedDraw=null,observedFlip=null,seenFlight=false,portraitSamples=[],seenName=false,seenBadge=false,sealed=false,materialOverlap=false,sealOverlap=false,plateOverlap=false,frameSamples=[];
     while(performance.now()-start<12000){
       const overlay=card.querySelector('.op-portrait-forge'),frame=card.querySelector('.op-flow-frame'),plate=card.querySelector('.op-flow-plate'),badge=card.querySelector('.op-flow-badge'),seal=overlay?.querySelector('.op-portrait-seal');
       if(card.isConnected&&frame&&plate&&badge&&seal){const opacity=e=>parseFloat(getComputedStyle(e).opacity),f=opacity(frame),p=opacity(plate),b=opacity(badge),sl=opacity(seal);const segments=overlay.querySelectorAll('.op-portrait-trace').length;if(sl>.02){portraitSamples.push({opacity:sl,segments});if(Math.abs(sl-f)<.08)materialOverlap=true}if(sl>.02&&Math.abs(sl-f)<.08)sealOverlap=true;if(f>.02&&Math.abs(f-p)<.08)plateOverlap=true;if(sl>.98)sealed=true;if(p>.5)seenName=true;if(b>.5)seenBadge=true;frameSamples.push({f,p,b,sl,time:performance.now()})}
       if(q('.op-rank-flight')===card)seenFlight=true;
       if(q('.op-deck-phase-draw')&&observedDraw===null)observedDraw=performance.now()-start;
       if(q('.op-deck-phase-flip')&&observedFlip===null)observedFlip=performance.now()-start;
       if(last?q('.op-board'):q('.op-deck-phase-reveal')&&q('[data-op-current]')?.dataset.opCurrent!==old){
         return{old,elapsed:performance.now()-start,observedDraw,observedFlip,seenFlight,portraitSamples,sealed,seenName,seenBadge,materialOverlap,sealOverlap,plateOverlap,frameSamples,events:window.mwsOperationM.motionReport().events.slice(before),same:last||stage===q('.op-guided-stage'),open:last||getComputedStyle(q('[data-op-current] .op-card-front')).visibility==='visible',enabled:last||[...document.querySelectorAll('[data-op-assign]')].every(x=>!x.disabled)};
       }
       if(![...document.querySelectorAll('[data-op-assign]')].every(x=>x.disabled))throw Error('input unlocked before next card');
       await new Promise(r=>setTimeout(r,15));
     }throw Error('transition timeout '+tier)
   })()`)}finally{if(profileRank)rankTrace=await b.stopRenderTrace()}
   if(profileRank){assert(!rankTrace.dataLoss,'Operation M rank trace lost events');console.log('OPERATION_M_RANK_RENDER_PROFILE',JSON.stringify({w,h,tier,elapsed:observed.elapsed,trace:rankTrace}));}
   order.push(observed.old);assert(observed.same&&observed.open&&observed.enabled,JSON.stringify(observed));
   if(i<fullCount){
     const min=1160+(last?0:690);
     assert(observed.elapsed>=min-55&&observed.elapsed<min+800,JSON.stringify({w,h,tier,min,observed}));
     assert(observed.seenFlight&&observed.sealed&&observed.seenName&&observed.seenBadge&&observed.materialOverlap&&observed.sealOverlap&&observed.plateOverlap,JSON.stringify(observed));
     const samples=observed.portraitSamples,offsets=samples.map(x=>x.opacity*100);assert(samples.length>=3&&samples.every(x=>x.segments===0),JSON.stringify({tier,samples}));
     assert.deepEqual(observed.events.map(e=>e.phase),last?['confirm','portrait','material','name','badge','flight','land']:['confirm','portrait','material','name','badge','flight','land','draw','flip','reveal']);
     assert(observed.events.every(e=>e.mode==='full'),JSON.stringify(observed));
     const gaps=observed.events.slice(1).map((e,j)=>Math.round(e.at-observed.events[j].at));
     const phaseOffsets=observed.events.slice(1,7).map(e=>Math.round(e.at-observed.events[0].at));assert(phaseOffsets.every((v,j)=>Math.abs(v-[0,0,0,0,780,1160][j])<=95),JSON.stringify({phaseOffsets,tier}));
     if(!last){assert(gaps[7]>=195&&gaps[8]>=350,JSON.stringify(gaps));assert(observed.observedDraw!==null&&observed.observedFlip!==null,JSON.stringify(observed))}
     timings.push({tier,ms:Math.round(observed.elapsed),gaps,portrait:{samples:samples.length,offsetRange:[Math.round(Math.min(...offsets)),Math.round(Math.max(...offsets))],segments:samples[0].segments,seal:observed.sealed,name:observed.seenName,badge:observed.seenBadge}});
   }else{assert(observed.events.some(e=>e.phase==='skip-confirm'),JSON.stringify(observed))}
 }
 assert.equal(new Set(order).size,20);
 assert.equal(await b.evaluate("document.querySelectorAll('[data-op-current]').length"),0);
 assert.equal(await b.evaluate("document.querySelectorAll('.op-board .op-player').length"),20);
 console.log('OPERATION_M_TIMED_ALL_RANKS',w,h,JSON.stringify(timings));
 const board=await b.evaluate(`(()=>{const p=document.querySelector('.op-pool'),r=document.querySelector('.op-board'),card=r.querySelector('.op-player .op-portrait');return{pool:p.getBoundingClientRect().height,width:r.getBoundingClientRect().width,root:document.querySelector('#operationM').getBoundingClientRect().width,portrait:card.getBoundingClientRect().width,tier:getComputedStyle(r.querySelector('.op-player')).borderColor,header:getComputedStyle(document.querySelector('.topbar')).display}})()`);
 assert(board.pool<85);assert(board.width>=board.root-2);assert.equal(board.header,'none');if(w>=1366)assert(board.portrait>75,JSON.stringify(board));
 const rarity=await b.evaluate("[...new Set([...document.querySelectorAll('.op-board .op-player')].map(x=>x.dataset.rarity))].sort()");assert.deepEqual(rarity,['crystal','gold','holo','silver','steel']);
 const materials=await b.evaluate(`(()=>{const samples=[...document.querySelectorAll('.op-tier-row')].map(r=>{const c=r.querySelector('.op-card'),n=c.querySelector('.op-player-name'),f=c.querySelector('.op-card-front');return {rarity:c.dataset.rarity,frame:getComputedStyle(f,'::before').borderWidth+' '+getComputedStyle(f,'::before').borderStyle+' '+getComputedStyle(f,'::before').borderColor,plate:getComputedStyle(n).backgroundImage,crest:!!c.querySelector('.op-chip svg'),layers:c.querySelectorAll('.op-rarity-art').length}});return{samples,labels:document.querySelector('.op-board').textContent}})()`);assert.equal(new Set(materials.samples.map(x=>x.frame)).size,5);assert.equal(new Set(materials.samples.map(x=>x.plate)).size,5);assert(materials.samples.every(x=>x.crest&&x.layers===1));assert(!/HOLOGRAPHIC|GOLD|CRYSTAL|STEEL|SILVER/.test(materials.labels));await capture('board',w,h);
 await b.evaluate("document.querySelector('[data-op-action=draft]').click()");
 const collect=await b.evaluate(`(()=>{const stored=JSON.parse(localStorage.getItem('mws.operationM.simulation.v1'));return {phase:document.querySelector('.op-shell').dataset.draftPhase,tokens:document.querySelectorAll('.op-draft-token').length,locked:document.querySelector('[data-op-action=draft]').disabled,stored:stored.teams.map(t=>t.length),unique:new Set(stored.teams.flat()).size}})()`);assert.deepEqual(collect,{phase:'collect',tokens:20,locked:true,stored:[5,5,5,5],unique:20});
 await b.evaluate("(async()=>{await new Promise(r=>setTimeout(r,520));return true})()");
 const shuffled=await b.evaluate(`(()=>({phase:document.querySelector('.op-shell').dataset.draftPhase,tokens:document.querySelectorAll('.op-draft-back-only').length,faces:document.querySelectorAll('.op-draft-layer img').length,scores:[...document.querySelectorAll('.op-team header b')].map(x=>x.textContent)}))()`);assert.deepEqual(shuffled,{phase:'shuffle',tokens:20,faces:0,scores:['0점','0점','0점','0점']});
 await b.evaluate("(async()=>{await new Promise(r=>setTimeout(r,1750));return true})()");
 const dealing=await b.evaluate(`(()=>({phase:document.querySelector('.op-shell').dataset.draftPhase,dealt:document.querySelectorAll('.op-draft-dealt').length,scores:[...document.querySelectorAll('.op-team header b')].map(x=>parseInt(x.textContent))}))()`);assert.equal(dealing.phase,'deal');assert(dealing.dealt>0&&dealing.dealt<20);assert(dealing.scores.reduce((a,b)=>a+b,0)>0&&dealing.scores.reduce((a,b)=>a+b,0)<60);
 await b.evaluate("(async()=>{await new Promise(r=>setTimeout(r,2700));return true})()");
 assert.equal(await b.evaluate("document.querySelectorAll('.op-draft-layer').length"),0);
 const result=await b.evaluate(`(()=>{const r=document.querySelector('#operationM'),footers=[...r.querySelectorAll('.op-team footer')];return {sizes:[...r.querySelectorAll('.op-team')].map(t=>t.querySelectorAll('.op-player').length),unique:new Set([...r.querySelectorAll('.op-team .op-player')].map(p=>p.dataset.opPlayer)).size,overflow:document.documentElement.scrollWidth>innerWidth+1,score:[...r.querySelectorAll('.op-team header b')].map(x=>x.textContent),footerBottom:Math.max(...footers.map(f=>f.getBoundingClientRect().bottom)),limit:document.querySelector('#mwsAccessTools').getBoundingClientRect().top,portraits:[...r.querySelectorAll('.op-team .op-player .op-portrait')].map(x=>x.getBoundingClientRect().width)}})()`);
 assert.deepEqual(result.sizes,[5,5,5,5]);assert.equal(result.unique,20);assert.equal(result.overflow,false);assert.deepEqual(result.score,['15점','15점','15점','15점']);
 const formation=await b.evaluate(`(()=>[...document.querySelectorAll('.op-team')].map(team=>{const cards=[...team.querySelectorAll('.op-player')],groups=new Map();for(const card of cards){const y=Math.round(card.getBoundingClientRect().top);groups.set(y,(groups.get(y)||0)+1)}return {rows:[...groups.values()],per:Number(team.closest('.op-teams').dataset.teamFormation),name:!!team.querySelector('header .op-portrait img')&&!!team.querySelector('header strong')?.textContent,counts:[...team.querySelectorAll('footer>span b')].map(b=>Number(b.textContent)),rarity:cards.every(c=>c.dataset.rarity!=='neutral')}}))()`);for(const team of formation){assert.equal(team.rows.reduce((a,b)=>a+b,0),5);assert(team.rows.every((n,i)=>n===(i===team.rows.length-1?5-team.per*i:team.per)),JSON.stringify(team));assert(team.name&&team.rarity);assert.equal(team.counts.reduce((a,b)=>a+b,0),5)}
 const copied=await b.evaluate(`(async()=>{let copied='';Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async v=>{copied=v}}});const before=localStorage.getItem('mws.operationM.simulation.v1');document.querySelector('[data-op-action=copy-results]').click();await new Promise(r=>setTimeout(r,30));const state=JSON.parse(before);return {allNames:state.teams.flat().every(n=>copied.includes(data.contacts.find(c=>c.id===state.links[n]).name+' - ')),allCoaches:state.roles.slice(1).every(id=>copied.includes(data.contacts.find(c=>c.id===id).name+' 팀 - ')),scoreLines:(copied.match(/팀 - 15점/g)||[]).length,stable:before===localStorage.getItem('mws.operationM.simulation.v1'),feedback:document.querySelector('.op-feedback')?.textContent}})()`);assert.deepEqual(copied,{allNames:true,allCoaches:true,scoreLines:4,stable:true,feedback:'팀 명단 복사 완료'});
 const skip=await b.evaluate(`(()=>{document.querySelector('[data-op-action=draft]').click();const key='mws.operationM.simulation.v1',saved=localStorage.getItem(key),collect=document.querySelectorAll('.op-draft-collect-token').length;document.querySelector('[data-op-action=skip-draft]').click();return{collect,stable:saved===localStorage.getItem(key),cards:document.querySelectorAll('.op-team .op-player').length,overlay:!!document.querySelector('.op-draft-layer'),scores:[...document.querySelectorAll('.op-team header b')].map(x=>x.textContent)}})()`);assert.deepEqual(skip,{collect:20,stable:true,cards:20,overlay:false,scores:['15점','15점','15점','15점']});
 const completedModeSwitch=await b.evaluate(`(()=>{const key='mws.operationM.simulation.v1',before=localStorage.getItem(key);document.querySelector('[data-op-action=tab-tier]').click();document.querySelector('[data-op-action=start-list]').click();document.querySelector('[data-op-action=tab-result]').click();return{preserved:before===localStorage.getItem(key),teams:document.querySelectorAll('.op-team .op-player').length}})()`);assert.deepEqual(completedModeSwitch,{preserved:true,teams:20});
 if(w>=1366){assert(result.footerBottom<=result.limit+1,JSON.stringify(result));assert(Math.min(...result.portraits)>70,JSON.stringify(result))}else{assert(Math.min(...result.portraits)>80,JSON.stringify(result))}
 const draftFit=await b.evaluate(`(async()=>{await new Promise(r=>setTimeout(r,250));const grid=document.querySelector('.op-teams'),r=grid.getBoundingClientRect(),limit=document.querySelector('#mwsAccessTools').getBoundingClientRect().top,teams=[...grid.querySelectorAll('.op-team')].map(t=>t.getBoundingClientRect()),top=Math.min(...teams.map(t=>t.top)),bottom=Math.max(...teams.map(t=>t.bottom)),cards=[...grid.querySelectorAll('.op-player')].map(t=>t.getBoundingClientRect());return {columns:Number(grid.dataset.teamColumns),formation:Number(grid.dataset.teamFormation),used:(bottom-top)/(limit-r.top),centerError:Math.abs((top+bottom-r.top-limit)/2),bottom,limit,min:Math.min(...cards.map(c=>c.width)),overlap:teams.some((a,i)=>teams.slice(i+1).some(b=>a.left<b.right-1&&a.right>b.left+1&&a.top<b.bottom-1&&a.bottom>b.top+1))}})()`);
 assert(!draftFit.overlap&&draftFit.min>=72,JSON.stringify(draftFit));if(w>=1366){assert(draftFit.used>=.70&&draftFit.centerError<30&&draftFit.bottom<=draftFit.limit+3,JSON.stringify({w,h,draftFit}))}console.log('OPERATION_M_DRAFT_FIT',w,h,JSON.stringify(draftFit));
 console.log('OPERATION_M_LAYOUT',w,h,board,result.footerBottom,result.limit);await capture('result',w,h);
 await b.navigate(url,w,h);await b.evaluate("document.querySelector('[data-op-action=tab-draft]').click()");assert.equal(await b.evaluate("document.querySelectorAll('.op-coach').length"),4);
 await b.evaluate("document.querySelector('[data-op-action=tab-tier]').click()");assert.equal(await b.evaluate("document.querySelectorAll('.op-mode-card').length"),2);await b.evaluate("document.querySelector('[data-op-action=start-list]').click()");assert.equal(await b.evaluate("document.querySelectorAll('.op-board .op-player').length"),20);
 await b.evaluate("document.body.dataset.mwsMode='admin';window.__mwsAppReadyV130=true;window.mwsOperationM.render();document.querySelector('[data-op-action=open-config]').click()");assert.equal(await b.evaluate("document.querySelectorAll('.op-admin-slot').length"),25);
 await b.evaluate(`(()=>{document.querySelector('[data-op-config="role:1"]').click();const q=document.querySelector('[data-op-search]');q.value='천양';q.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('[data-op-link]').click()})()`);
 await b.evaluate("document.querySelector('[data-op-action=save-config]').click()");
 await b.evaluate("(async()=>{await new Promise(r=>setTimeout(r,20));return true})()");
 const config=await b.evaluate("({saved:saves,roles:data.miniGames.operationMV1.roles,links:Object.keys(data.miniGames.operationMV1.links).length,closed:!document.querySelector('.op-config')})");
 assert.equal(config.saved,1);assert.equal(config.links,20);assert.equal(config.closed,true);assert.equal(await b.evaluate("document.querySelector('.op-feedback')?.textContent"),'공용 인물 설정 저장 완료');assert.equal(config.roles[1],contacts.find(c=>c.name==='천양').id);assert.equal(config.roles[2],contacts.find(c=>c.name==='우왁굳').id);
 await b.evaluate("document.body.dataset.mwsMode='public';window.mwsOperationM.render();document.querySelector('[data-op-action=tab-roster]').click()");assert.equal(await b.evaluate("document.querySelectorAll('[data-op-action=open-config]').length"),0);assert.equal(await b.evaluate("document.querySelectorAll('.op-coach strong')[0].textContent"),'천양');
 await b.evaluate("data.contacts[0].name='변경된 닉네임';window.mwsOperationM.refresh()");assert.equal(await b.evaluate("document.querySelector('[data-op-player=마왕0216] .op-player-name').textContent"),'변경된 닉네임');
 console.log('OPERATION_M_BROWSER_OK',w,h,result);
}
for(const [w,h] of [[1366,768],[1024,768],[2560,1080],[3840,2160],[390,844]]){
 await b.navigate(url,w,h);await b.evaluate("document.querySelector('[data-op-action=tab-draft]').click()");
 await b.evaluate("localStorage.removeItem('mws.operationM.simulation.v1')");
 await b.navigate(url,w,h);await b.evaluate("document.querySelector('[data-op-action=tab-draft]').click()");
 await b.setReducedMotion(true);
 await b.evaluate("document.querySelector('[data-op-action=tab-tier]').click();document.querySelector('[data-op-action=start-list]').click()");
 // All 20 players in one rank: every card must be reachable without shrinking to tiny thumbnails.
 await b.evaluate(`(async()=>{for(let i=0;i<20;i++){document.querySelector('.op-pool .op-player').click();document.querySelector('.op-tier-row[data-tier=S] .op-tier-label').click();await new Promise(requestAnimationFrame)}return true})()`);
 await b.evaluate("(async()=>{await new Promise(r=>setTimeout(r,350));return true})()");
 const skew=await b.evaluate(`(()=>{const r=document.querySelector('.op-tier-row[data-tier=S]'),g=r.querySelector('.op-player-grid'),cards=[...g.querySelectorAll('.op-player')];g.scrollTop=g.scrollHeight;const a=g.getBoundingClientRect(),last=cards.at(-1).getBoundingClientRect();return {count:cards.length,portrait:cards[0].querySelector('.op-portrait').getBoundingClientRect().width,scrollHeight:g.scrollHeight,clientHeight:g.clientHeight,lastReachable:g.scrollHeight<=g.clientHeight+1||last.bottom<=a.bottom+2,overflow:document.documentElement.scrollWidth>innerWidth+1}})()`);
 assert.equal(skew.count,20);assert(skew.portrait>=(w===390?90:65),JSON.stringify(skew));assert(skew.lastReachable,JSON.stringify(skew));assert(!skew.overflow,JSON.stringify(skew));
 await b.evaluate("document.querySelector('[data-op-action=undo-move]').click()");
 assert.equal(await b.evaluate("document.querySelectorAll('.op-tier-row[data-tier=S] .op-player').length"),19);
 assert.equal(await b.evaluate("document.querySelectorAll('.op-pool .op-player').length"),1);
 await b.evaluate("document.querySelector('.op-pool .op-player').click();document.querySelector('.op-tier-row[data-tier=S] .op-tier-label').click()");
 await b.evaluate("document.querySelector('[data-op-action=draft]').click()");
 assert.equal(await b.evaluate("document.querySelectorAll('.op-team .op-player').length"),20);
 assert.deepEqual(await b.evaluate("[...document.querySelectorAll('.op-team header b')].map(x=>x.textContent)"),['25점','25점','25점','25점']);
 await b.setReducedMotion(false);
 console.log('OPERATION_M_SKEWED_OK',w,h,skew);
}
// General screen and OS settings must not disable Operation M's game animation.
for(const [system,mode,expected] of [[true,'full','full'],[true,'system','full'],[false,'reduced','full']]){
 await b.navigate(url,1726,892);await b.evaluate("document.querySelector('[data-op-action=tab-draft]').click()");await b.evaluate("localStorage.removeItem('mws.operationM.simulation.v1');localStorage.removeItem('mws-screen-motion-v1')");await b.setReducedMotion(system);await b.navigate(url,1726,892);await b.evaluate("document.querySelector('[data-op-action=tab-draft]').click()");
 await b.evaluate(`(()=>{const el=document.getElementById('mwsScreenMotion');el.value=${JSON.stringify(mode)};el.dispatchEvent(new Event('change'));document.querySelector('[data-op-action=tab-tier]').click();document.querySelector('[data-op-action=start-guided]').click()})()`);
 const first=await b.evaluate(`(async()=>{for(let i=0;i<400&&!document.querySelector('.op-deck-phase-reveal');i++)await new Promise(r=>setTimeout(r,15));const r=window.mwsOperationM.motionReport(),card=document.querySelector('[data-op-current]');return {mode:r.mode,settings:r.settings,events:r.events,visible:!!card&&getComputedStyle(card.querySelector('.op-card-front')).visibility==='visible',enabled:[...document.querySelectorAll('[data-op-assign]')].every(x=>!x.disabled)}})()`);
 assert.equal(first.mode,expected);assert.equal(first.settings.app,mode==='reduced'||(mode==='system'&&system));assert.equal(first.settings.system,system);assert(first.visible&&first.enabled);assert.deepEqual(first.events.map(e=>e.phase),['shuffle','draw','flip','reveal']);assert(first.events.at(-1).at-first.events[0].at>=3650,JSON.stringify(first));
 const measured=await b.evaluate(`(async()=>{const start=performance.now(),old=document.querySelector('[data-op-current]').dataset.opCurrent,before=window.mwsOperationM.motionReport().events.length;document.querySelector('[data-op-assign=D]').click();await new Promise(r=>setTimeout(r,100));const still=document.querySelector('[data-op-current]').dataset.opCurrent===old&&document.querySelector('.op-deck-phase-confirm')!==null;for(let i=0;i<400&&!document.querySelector('.op-deck-phase-reveal');i++)await new Promise(r=>setTimeout(r,15));return {still,elapsed:Math.round(performance.now()-start),next:document.querySelector('[data-op-current]').dataset.opCurrent!==old,events:window.mwsOperationM.motionReport().events.slice(before)}})()`);
 assert(measured.still&&measured.next&&measured.elapsed>=1795&&measured.elapsed<2650,JSON.stringify(measured));assert.deepEqual(measured.events.map(x=>x.phase),['confirm','portrait','material','name','badge','flight','land','draw','flip','reveal']);assert(measured.events.every(e=>e.mode===expected));
 console.log('OPERATION_M_MOTION_PREFERENCE_OK',JSON.stringify({system,mode,expected,firstMs:Math.round(first.events.at(-1).at-first.events[0].at),transitionMs:measured.elapsed}));
}
await b.setReducedMotion(false);
// Guided controls: no reset on contact update, no forced pause on tab visibility,
// reshuffle includes the open unassigned card, full roster view, reset preserves configuration.
await b.navigate(url,1726,892);await b.evaluate("document.querySelector('[data-op-action=tab-draft]').click()");
await b.evaluate("localStorage.removeItem('mws.operationM.simulation.v1')");
await b.navigate(url,1726,892);await b.evaluate("document.querySelector('[data-op-action=tab-draft]').click()");
const controls=await b.evaluate(`(async()=>{
 const q=s=>document.querySelector(s),click=s=>q(s).click(),skip=()=>click('[data-op-action=skip-guided]'),key='mws.operationM.simulation.v1';
 click('[data-op-action=tab-tier]');click('[data-op-action=start-guided]');skip();skip();
 const card=q('[data-op-current]'),old=card.dataset.opCurrent;
 data.contacts[0].name='새로운 닉네임';window.mwsOperationM.refresh();
 const stable=card===q('[data-op-current]')&&!window.mwsOperationM.motionReport().paused;
 const original=Object.getOwnPropertyDescriptor(document,'hidden');
 Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));
 const notPaused=!window.mwsOperationM.motionReport().paused;
 Object.defineProperty(document,'hidden',{configurable:true,value:false});document.dispatchEvent(new Event('visibilitychange'));
 if(original)Object.defineProperty(document,'hidden',original);else delete document.hidden;
 click('[data-op-assign=S]');skip();skip();
 click('[data-op-completed=S]');const members=q('.op-tier-members-list').querySelectorAll('.op-tier-member').length;click('[data-op-action=close-tier-members]');
 const canShuffle=!q('[data-op-action=shuffle-guided]').disabled;click('[data-op-action=shuffle-guided]');skip();skip();
 const reshuffle=!!q('[data-op-current]')&&q('[data-op-current]').dataset.opCurrent!==old&&Object.keys(JSON.parse(localStorage.getItem(key)).tiers).length===1;
 const before=JSON.parse(localStorage.getItem(key));
 click('[data-op-action=reset]');if(!q('.op-reset-dialog[open]'))throw Error('missing tactical reset dialog');q('.op-reset-dialog').close('cancel');await new Promise(r=>setTimeout(r,30));if(JSON.stringify(JSON.parse(localStorage.getItem(key)))!==JSON.stringify(before))throw Error('cancel changed saved draft');click('[data-op-action=reset]');q('.op-reset-dialog').querySelector('button[value=reset]').click();for(let i=0;i<100&&q('.op-reset-dialog');i++)await new Promise(r=>setTimeout(r,20));const after=JSON.parse(localStorage.getItem(key));
 const resetParts={shuffle:!!q('.op-deck-phase-shuffle'),tiers:!Object.keys(after.tiers).length,teams:!after.teams.length,links:JSON.stringify(before.links)===JSON.stringify(after.links),roles:JSON.stringify(before.roles)===JSON.stringify(after.roles)};if(!Object.values(resetParts).every(Boolean))throw Error('reset invariant failed '+JSON.stringify(resetParts));const reset=true;
 skip();skip();
 return {stable,notPaused,members,canShuffle,reshuffle,reset,reveal:!!q('.op-deck-phase-reveal')};
})()`);
assert.deepEqual(controls,{stable:true,notPaused:true,members:1,canShuffle:true,reshuffle:true,reset:true,reveal:true});
console.log('OPERATION_M_GUIDED_CONTROLS_OK',JSON.stringify(controls));
assert(!requests.some(x=>x.startsWith('/api/')));console.log('OPERATION_M_NO_API_REQUESTS',requests.length);
}
}finally{await b?.close();await new Promise(r=>server.close(r));rmSync(dir,{recursive:true,force:true})}

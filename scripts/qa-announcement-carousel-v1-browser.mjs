import assert from 'node:assert/strict';
import {DEFAULT_ANNOUNCEMENTS} from '../src/site-announcements-v1.js';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {createServer} from 'node:http';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import os from 'node:os';
import {launchCalendarBrowser} from './calendar-browser-realtime.mjs';

const read=p=>readFileSync(new URL('../'+p,import.meta.url));
const index=read('index.html').toString();
assert(index.includes('assets/announcement-carousel-v1.js?v=11')&&index.includes('assets/announcement-carousel-v1.css?v=3'));
assert.doesNotMatch(index,/<button[^>]+data-tab="announcementArchive"/);
const creatorLinks=index.match(/<nav class="mws-creator-links"[\s\S]*?<\/nav>/)[0];
assert.match(creatorLinks,/id="mwsAnnouncementLink"/);
assert.equal((creatorLinks.match(/<a /g)||[]).length,4);
const styles=[...index.matchAll(/<link rel="stylesheet" href="(assets\/[^"?]+)[^"]*">|<style(?:\s[^>]*)?>([\s\S]*?)<\/style>/gi)]
  .map(m=>m[1]?m[0]:m[0]).join('\n');
const fixture='<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+styles+'</head><body class="mws-gated mws-premium" data-theme="neon"><div id="mwsAccessGate">Login gate</div><div class="app"><main class="main"><button id="background">Background action</button></main></div><script src="assets/announcement-carousel-v1.js?v=11"></script></body></html>';
let persisted={version:'initial',items:DEFAULT_ANNOUNCEMENTS.map(x=>({...x}))};
const archiveMarkup=index.slice(index.indexOf('<section id="announcementArchive"'),index.indexOf('<section id="settings"'));
const settingsMarkup=index.slice(index.indexOf('<section id="settings"'),index.indexOf('</main>',index.indexOf('<section id="settings"'))).trim().replace('id="settings" class="section"','id="settings" class="section active"').replace('<div class="grid cols-2">','<div class="card mws-device-card"><h3>화면 모드</h3></div><div class="grid cols-2">');
function managerFixture(mode){
 return '<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+styles+'</head><body data-mws-mode="'+mode+'" data-site-announcements="'+encodeURIComponent(JSON.stringify(persisted)).replaceAll("'",'%27')+'"><div class="app"><aside class="sidebar">'+creatorLinks+'</aside><script>window.setTab=tab=>{document.querySelectorAll(".section").forEach(s=>s.classList.toggle("active",s.id===tab));window.dispatchEvent(new CustomEvent("mws:workspace-tab-v1",{detail:{tab}}))};</script><main class="main">'+archiveMarkup+settingsMarkup+'</main></div><script src="assets/announcement-carousel-v1.js?v=14"></script></body></html>';
}
const root=fileURLToPath(new URL('../',import.meta.url));
const server=createServer(async(req,res)=>{
  const route=new URL(req.url,'http://localhost').pathname;
  if(route==='/admin-fixture'||route==='/public-fixture'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end(managerFixture(route==='/admin-fixture'?'admin':'public'));return}
  if(route==='/api/site-announcements'&&req.method==='POST'){
    const parts=[];for await(const part of req)parts.push(part);
    const form=await new Request('http://localhost'+route,{method:'POST',headers:{'content-type':req.headers['content-type']},body:Buffer.concat(parts)}).formData();
    const manifest=JSON.parse(form.get('manifest'));
    if(manifest.version!==persisted.version){res.writeHead(409,{'content-type':'application/json'}).end('{"error":"conflict"}');return}
    const old=new Map(persisted.items.map(item=>[item.id,item]));
    persisted={version:'saved-'+Date.now(),items:manifest.items.map(item=>({...old.get(item.id),...item}))};
    res.writeHead(200,{'content-type':'application/json'}).end(JSON.stringify(persisted));return
  }
  if(route==='/fixture'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end(fixture);return}
  if(!/^\/assets\/[a-zA-Z0-9/_\-.]+$/.test(route)){res.writeHead(404).end();return}
  const asset=path.resolve(root,'.'+route);
  if(!asset.startsWith(path.join(root,'assets')+path.sep)){res.writeHead(404).end();return}
  try{res.setHeader('Content-Type',route.endsWith('.css')?'text/css':route.endsWith('.js')?'application/javascript':route.endsWith('.webp')?'image/webp':route.endsWith('.png')?'image/png':'application/octet-stream');res.end(readFileSync(asset))}catch{res.writeHead(404).end()}
});
const dir=mkdtempSync(path.join(os.tmpdir(),'mws-announcement-'));
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
let browser;
try{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const url='http://127.0.0.1:'+server.address().port+'/fixture';
  browser=await launchCalendarBrowser(dir);
  const release=`(()=>{document.body.dataset.mwsMode='public';document.body.classList.remove('mws-gated');document.getElementById('mwsAccessGate').classList.add('hidden');window.dispatchEvent(new Event('mws:app-ready'))})()`;
  const getIndex=()=>browser.evaluate("document.getElementById('mwsAnnouncementDialog')?.dataset.noticeIndex");
  const open=()=>browser.evaluate("!!document.querySelector('#mwsAnnouncementDialog[open]')");
  // The production Worker emits readiness before the gate is released.
  await browser.navigate(url,1366,768);
  await browser.evaluate("document.body.dataset.mwsMode='public';window.dispatchEvent(new Event('mws:app-ready'))");
  assert.equal(await open(),false);
  await browser.evaluate("document.body.classList.remove('mws-gated');document.getElementById('mwsAccessGate').classList.add('hidden')");
  assert(await open(),'Notice must appear after delayed gate release');
  await browser.evaluate("document.querySelector('.mws-notice-close').click();document.body.classList.toggle('qa-ready')");
  assert.equal(await open(),false,'Observer must not reopen a closed notice');
  console.log('MWS_NOTICE_DELAYED_GATE_OK');
  for(const [width,height] of [[1366,768],[1920,1080],[2560,1440],[390,844]]){
    await browser.navigate(url,width,height);
    assert.equal(await open(),false,'Notice must not cover login');
    await browser.evaluate(release);
    const initial=await browser.evaluate(`(async()=>{
      const d=document.getElementById('mwsAnnouncementDialog'),v=d.querySelector('.mws-notice-viewport'),footer=d.querySelector('.mws-notice-footer');
      const imgs=[...d.querySelectorAll('img')];await Promise.all(imgs.map(i=>i.decode()));
      const r=d.getBoundingClientRect(),a=v.getBoundingClientRect(),f=footer.getBoundingClientRect();
      return {open:d.open,modal:d.matches(':modal'),index:d.dataset.noticeIndex,allImages:imgs.length===3&&imgs[0].src.endsWith('/assets/announcements/20261206-operation-m-champion.png.png')&&imgs[0].naturalWidth===1055&&imgs[0].naturalHeight===1491&&imgs[1].src.endsWith('/assets/announcements/20261126-bis.webp?v=2')&&imgs[2].src.endsWith('/assets/announcements/20261121-expedition.webp')&&imgs.slice(1).every(i=>i.naturalWidth===1448&&i.naturalHeight===1086)&&imgs.every(i=>getComputedStyle(i).objectFit==='contain'),fit:r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight,ratio:a.width/a.height,footer:f.width,footerFits:footer.scrollWidth<=footer.clientWidth+1,viewport:{x:a.x,y:a.y,w:a.width,h:a.height}}
    })()`);
    assert(initial.open&&initial.modal&&initial.allImages&&initial.fit&&initial.footerFits&&initial.index==='0'&&Math.abs(initial.ratio-1)<.01,JSON.stringify(initial));
    const footerAlignment=await browser.evaluate(`(()=>{const f=document.querySelector('.mws-notice-footer'),a=f.querySelector('.mws-notice-footer-actions'),p=f.querySelector('.mws-notice-pagination'),b=[...a.querySelectorAll('button')].map(e=>e.getBoundingClientRect()),r=f.getBoundingClientRect(),ar=a.getBoundingClientRect(),pr=p.getBoundingClientRect();return {right:r.right-ar.right,center:Math.abs((pr.left+pr.right-r.left-r.right)/2),sameHeight:Math.abs(b[0].height-b[1].height)<1,aligned:Math.abs(b[0].top-b[1].top)<1,inside:ar.right<=r.right&&ar.left>=r.left}})()`);
    assert(footerAlignment.right>=6&&footerAlignment.right<=18&&footerAlignment.center<2&&footerAlignment.sameHeight&&footerAlignment.aligned&&footerAlignment.inside,JSON.stringify(footerAlignment));
    const {x,y,w,h}=initial.viewport;
    const stableSize=()=>browser.evaluate("(()=>{const d=document.getElementById('mwsAnnouncementDialog'),v=d.querySelector('.mws-notice-viewport'),r=v.getBoundingClientRect();return {w:r.width,h:r.height,footer:d.querySelector('.mws-notice-footer').getBoundingClientRect().width}})()");
    await wait(250);const fixed=await stableSize();
    const cy=Math.round(y+h*.66),start=Math.round(x+w*.72),end=Math.round(x+w*.30);
    await wait(250);
    await browser.mouseDown(start,cy);
    await browser.mouseDrag(Math.round((start+end)/2),cy);
    const during=await browser.evaluate(`(()=>{const v=document.querySelector('.mws-notice-viewport'),t=document.querySelector('.mws-notice-track'),x=new DOMMatrix(getComputedStyle(t).transform).m41;return {dragging:v.dataset.dragging,offset:x,index:document.getElementById('mwsAnnouncementDialog').dataset.noticeIndex}})()`);
    assert(during.dragging==='true'&&during.offset < -15&&during.index==='0',JSON.stringify(during));
    await browser.mouseDrag(end,cy);await browser.mouseUp(end,cy);
    const anim=await browser.evaluate(`(()=>{const t=document.querySelector('.mws-notice-track');return {index:document.getElementById('mwsAnnouncementDialog').dataset.noticeIndex,transition:getComputedStyle(t).transitionDuration,transform:t.style.transform}})()`);
    assert.equal(anim.index,'1');assert.equal(anim.transition,'0.32s');await wait(360);
    assert(Math.abs(await browser.evaluate("(()=>{const r=document.querySelector('.mws-notice-viewport').getBoundingClientRect();return r.width/r.height})()")-1)<.01);
    await browser.keyPress('ArrowRight');assert.equal(await getIndex(),'2');
    await browser.keyPress('ArrowRight');assert.equal(await getIndex(),'2');
    await wait(360);
    const last=await browser.evaluate(`(()=>{const d=document.getElementById('mwsAnnouncementDialog');const r=d.querySelector('.mws-notice-slide:last-child').getBoundingClientRect(),v=d.querySelector('.mws-notice-viewport').getBoundingClientRect();return {lastFits:Math.abs(r.x-v.x)<1&&Math.abs(r.width-v.width)<1,ratio:v.width/v.height,dialogFits:d.getBoundingClientRect().right<=innerWidth&&d.getBoundingClientRect().bottom<=innerHeight&&d.getBoundingClientRect().left>=0&&d.getBoundingClientRect().top>=0,lastDisabled:d.querySelector('.mws-notice-next').disabled}})()`);
    assert(last.lastFits&&last.lastDisabled&&last.dialogFits&&Math.abs(last.ratio-1)<.01,JSON.stringify(last));
    assert.deepEqual(await stableSize(),fixed,'All announcements must retain the same viewport and footer size');
    // Navigation dots and arrows both use the same slide state.
    await browser.evaluate("document.querySelectorAll('.mws-notice-dot')[1].click()");assert.equal(await getIndex(),'1');assert.deepEqual(await stableSize(),fixed);
    await browser.evaluate("document.querySelectorAll('.mws-notice-dot')[2].click()");assert.equal(await getIndex(),'2');
    await browser.evaluate("document.querySelectorAll('.mws-notice-dot')[0].click()");assert.equal(await getIndex(),'0');
    await browser.evaluate("document.querySelector('.mws-notice-next').click()");assert.equal(await getIndex(),'1');
    await browser.evaluate("document.querySelector('.mws-notice-prev').click()");assert.equal(await getIndex(),'0');
    assert(Math.abs(await browser.evaluate("(()=>{const r=document.querySelector('.mws-notice-viewport').getBoundingClientRect();return r.width/r.height})()")-1)<.01);
    await browser.evaluate("window.dispatchEvent(new Event('mws:app-ready'))");
    assert.equal(await browser.evaluate("document.querySelectorAll('#mwsAnnouncementDialog').length"),1);
    await browser.keyPress('Escape');assert.equal(await open(),false);
    assert.equal(await browser.evaluate("localStorage.getItem('mws.announcements.hiddenDay.v1')"),null);
    console.log('MWS_NOTICE_VIEWPORT_OK',width,height,JSON.stringify({initial,during,anim,last}));
  }
  await browser.navigate(url,1366,768);await browser.evaluate(release);assert(await open());
  await browser.evaluate("document.querySelector('.mws-notice-x').click()");assert.equal(await open(),false);
  await browser.navigate(url,1366,768);await browser.evaluate(release);assert(await open());
  await browser.evaluate("document.querySelector('.mws-notice-close').click()");assert.equal(await open(),false);
  await browser.navigate(url,1366,768);await browser.evaluate(release);assert(await open());
  await browser.evaluate("document.querySelector('.mws-notice-today').click()");assert.equal(await open(),false);
  const date=await browser.evaluate("({saved:localStorage.getItem('mws.announcements.hiddenDay.v1'),today:new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())})");
  assert.equal(date.saved,date.today);
  await browser.navigate(url,1366,768);await browser.evaluate(release);assert.equal(await open(),false);
  await browser.evaluate("localStorage.setItem('mws.announcements.hiddenDay.v1','2000-01-01')");
  await browser.navigate(url,1366,768);await browser.evaluate(release);assert(await open());
  await browser.setReducedMotion(true);
  assert.equal(await browser.evaluate("getComputedStyle(document.querySelector('.mws-notice-track')).transitionDuration"),'0s');
  console.log('MWS_NOTICE_DAILY_DISMISS_OK',JSON.stringify(date));
  const origin='http://127.0.0.1:'+server.address().port;
  await browser.navigate(origin+'/admin-fixture',1366,768);
  await browser.evaluate("document.querySelector('#mwsAnnouncementDialog')?.close();document.querySelector('#mwsAnnouncementManager').open=true");
  const order=()=>browser.evaluate("[...document.querySelectorAll('#mwsAnnouncementManager [data-notice-id]')].map(x=>x.dataset.noticeId)");
  const initialOrder=persisted.items.map(x=>x.id);
  assert.deepEqual(await order(),initialOrder);
  const layout=await browser.evaluate("(()=>{const root=document.querySelector('.mws-settings-layout-v2'),opacity=document.querySelector('.neo-transparency-settings-card');return {groups:root.querySelectorAll('.mws-settings-group-v2').length,manager:!!root.querySelector('#mwsSettingsAdminV2 #mwsAnnouncementManager'),diagnostic:getComputedStyle(document.querySelector('#mwsRequestBudgetSettings')).display,opacityHeight:opacity.getBoundingClientRect().height,overflow:document.querySelector('#settings').scrollWidth>document.querySelector('#settings').clientWidth+2}})()");
  assert.equal(layout.groups,3);assert(layout.manager);assert.equal(layout.diagnostic,'none');assert(layout.opacityHeight<280,JSON.stringify(layout));
  await browser.evaluate("document.querySelector('[data-notice-move=down]').click()");
  assert.deepEqual(await order(),[initialOrder[1],initialOrder[0],initialOrder[2]]);
  await browser.evaluate("(()=>{const rows=document.querySelectorAll('[data-notice-id]'),dt=new DataTransfer();rows[2].querySelector('[draggable=true]').dispatchEvent(new DragEvent('dragstart',{dataTransfer:dt,bubbles:true}));rows[0].dispatchEvent(new DragEvent('drop',{dataTransfer:dt,bubbles:true,cancelable:true}))})()");
  const reordered=[initialOrder[2],initialOrder[1],initialOrder[0]];
  assert.deepEqual(await order(),reordered);
  await browser.evaluate("document.querySelector('[data-notice-toggle]').click()");
  assert.equal(await browser.evaluate("document.querySelector('[data-notice-id]').dataset.enabled"),'false');
  await browser.evaluate("document.querySelector('#mwsAnnouncementManager [data-publish]').click()");
  for(let i=0;i<40&&persisted.version==='initial';i++)await wait(100);
  assert.deepEqual(persisted.items.map(x=>x.id),reordered);assert.equal(persisted.items[0].enabled,false);
  for(let i=0;i<40&&await browser.evaluate("document.querySelector('[data-dirty]').textContent")!=='게시됨';i++)await wait(100);
  assert.equal(await browser.evaluate("document.querySelector('[data-dirty]').textContent"),'게시됨');
  await browser.navigate(origin+'/public-fixture',390,844);
  assert.equal(await browser.evaluate("!!document.querySelector('#mwsAnnouncementManager')"),false);
  const published=await browser.evaluate("[...document.querySelectorAll('#mwsAnnouncementDialog .mws-notice-slide img')].map(i=>i.getAttribute('src'))");
  assert.deepEqual(published,persisted.items.filter(x=>x.enabled!==false).map(x=>x.src));
  console.log('MWS_NOTICE_MANAGER_ORDER_VISIBILITY_LAYOUT_OK',JSON.stringify(layout));
  // Public archive retains hidden notices, while editing is limited to Admin.
  await browser.evaluate("document.querySelector('.mws-notice-all')?.click();document.getElementById('mwsAnnouncementLink').click()");
  assert.equal(await browser.evaluate("document.querySelector('#announcementArchive').classList.contains('active')"),true);
  assert.equal(await browser.evaluate("document.getElementById('mwsAnnouncementLink').getAttribute('aria-current')"),'page');
  await browser.evaluate("window.setTab('settings')");
  assert.equal(await browser.evaluate("document.getElementById('mwsAnnouncementLink').hasAttribute('aria-current')"),false);
  await browser.evaluate("document.getElementById('mwsAnnouncementLink').click()");
  assert.equal(await browser.evaluate("document.querySelectorAll('.mws-archive-card').length"),persisted.items.length);
  assert.equal(await browser.evaluate("document.querySelector('[data-archive-manage]').hidden"),true);
  await browser.navigate(origin+'/admin-fixture',1366,768);
  await browser.evaluate("document.querySelector('.mws-notice-all')?.click();document.getElementById('mwsAnnouncementLink').click()");
  assert.equal(await browser.evaluate("document.querySelector('[data-archive-manage]').hidden"),false);
  await browser.evaluate("document.querySelector('.mws-archive-card-actions button').click()");
  assert.equal(await browser.evaluate("!!document.querySelector('#announcementArchive #mwsAnnouncementManager[open] .mws-archive-selected')"),true);
  console.log('MWS_NOTICE_ARCHIVE_EDIT_OK');
  await browser.evaluate("document.querySelector('.mws-archive-image').click()");
  assert.equal(await browser.evaluate("!!document.querySelector('dialog.mws-archive-preview[open]')"),true);
  await browser.evaluate("document.querySelector('dialog.mws-archive-preview img').decode()");
  const lightbox=await browser.evaluate("(()=>{const d=document.querySelector('dialog.mws-archive-preview'),r=d.getBoundingClientRect(),i=d.querySelector('img').getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,ix:i.x+i.width/2,iy:i.y+i.height/2,fit:r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight}})()");
  assert(lightbox.fit,JSON.stringify(lightbox));
  await browser.clickPoint(lightbox.ix,lightbox.iy);
  assert.equal(await browser.evaluate("!!document.querySelector('dialog.mws-archive-preview[open]')"),true);
  await browser.clickPoint(2,2);
  assert.equal(await browser.evaluate("!!document.querySelector('dialog.mws-archive-preview[open]')"),false);
  await browser.evaluate("document.querySelector('.mws-archive-image').click()");
  await browser.keyPress('Escape');
  for(let i=0;i<10&&await browser.evaluate("!!document.querySelector('dialog.mws-archive-preview[open]')");i++)await wait(50);
  assert.equal(await browser.evaluate("!!document.querySelector('dialog.mws-archive-preview[open]')"),false);
  await browser.evaluate("document.querySelector('.mws-archive-image').click();document.querySelector('dialog.mws-archive-preview[open] .mws-archive-preview-close').click()");
  assert.equal(await browser.evaluate("!!document.querySelector('dialog.mws-archive-preview[open]')"),false);
  console.log('MWS_NOTICE_LIGHTBOX_DISMISS_OK');

}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));rmSync(dir,{recursive:true,force:true})}

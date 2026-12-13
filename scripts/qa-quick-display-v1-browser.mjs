import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {launchCalendarBrowser} from './calendar-browser-realtime.mjs';
const html=readFileSync('index.html','utf8'),app=readFileSync('assets/app-core.js','utf8'),js=readFileSync('assets/quick-display-v1.js','utf8');
const prefs=app.slice(app.indexOf('const MWS_DEVICE_PREFS_KEY='),app.indexOf('let data=loadData();'));
const bg=app.slice(app.indexOf('function applyNeoTransparency('),app.indexOf('async function compressBackgroundImage('));
const page=html.slice(html.indexOf("  const PAGE_SCALE_KEY="),html.indexOf('  /* ---------- Robust contact tag panel'));
assert.match(bg,/wallpaperDisplayInitialized/);assert.match(page,/sec.style.zoom/);
const styles=[...html.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*>|<style(?:\s[^>]*)?>[\s\S]*?<\/style>/gi)].map(m=>m[0]).join('\n');
const sidebar=html.slice(html.indexOf('<aside class="sidebar">'),html.indexOf('</aside>')+8).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'');
const anchor=html.match(/<button type="button" id="mwsQuickDisplayToggle"[\s\S]*?<\/button>/)[0];
const old=html.match(/<div id="pageTextScaleControlV54"[\s\S]*?<\/div>/)[0];
const png='iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAGUlEQVR4nGN0a9rCQApgIkn1qIZRDUNKAwC8pgGcgFiizgAAAABJRU5ErkJggg==';
const fixture='<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">'+styles+'<style>body{--bg:#15191f;--sidebar:#1a2028;--panel:#202934;--input:#252f39;--text:#fff;--muted:#bac4d0;--border:#43505c;--accent:#81b2df}#testCard{min-height:120px}#testGrid{display:grid;grid-template-columns:1fr 1fr}.sidebar>.nav{flex:1}</style></head><body class="mws-premium sidebar-pinned" data-ui-frame="classic" data-resolution="fhd" data-mws-mode="admin"><div class="app">'+sidebar+'<main class="main"><div class="topbar"><div class="top-left"><h1>다운로드</h1></div></div><section id="downloads" class="section active"><div id="testGrid" class="dl-grid"><div id="testCard" class="dl-card"><img id="testImage" width="30" height="30" src="data:image/png;base64,'+png+'"><div>텍스트</div></div><div class="dl-card">두 번째 카드</div></div></section><section id="calendar" class="section"><div class="calendar-responsive-scroll-v1"><div class="calendar-head">week</div><div id="calendarGrid" class="calendar calendar-redesign-v1"><div class="day"><div class="calendar-day-events-v2"><div class="mini-event">event 1</div><div class="mini-event">event 2</div></div></div></div></div></section><section id="dashboard" class="section"><div id="dashboardOverviewMode" class="active"><div class="dashboard-kpi-grid-local"><div class="card">KPI</div><div class="card">KPI</div></div><div id="dashboardMainGrid" class="grid"><div class="card dashboard-detail-card">detail</div><div class="card dashboard-upcoming-panel">upcoming</div></div></div></section><section id="contentApplications" class="section"><div class="ca-list-intro">intro</div><div class="ca-list-grid"><div class="ca-campaign is-closed">closed</div><div class="ca-campaign">open</div></div></section><section id="posts" class="section"><div id="postApplicantGrid" class="post-applicant-grid view-card mws-post-masonry-v3"><div class="post-applicant-card">applicant</div></div></section></main></div><input id="neoTransparency" type="range" max="100" hidden><input id="backgroundDim" type="range" max="85" hidden><script>function mwsThemeColorsV1(x){return x||{}}function mwsThemeLibraryV1(x){return x||[]}function normalizeUiFrameId(x){return x||"classic"}'+prefs+'let data=mwsLoadDevicePrefs()||{textScale:100,backgroundDim:45,neoTransparency:10,backgroundImage:"data:image/png;base64,'+png+'"};'+bg+page+'window.applyTextScale=(v)=>{data.textScale=v;applyPageTextScalesV54()};applyPageTextScalesV54();applyBackground();</script><script>'+js+'</script></body></html>';
// Exercise the actual index shell without API requests or credentials. Keep only
// synchronous first-paint scripts; simulate the auth/data-ready state separately.
const bootIds=new Set(['mws-motion-preference','mws-sidebar-bootstrap-v1','mws-stable-device-first-paint-v1','mws-calendar-date-firstpaint-v1','mws-calendar-grid-first-paint-v1']);
const startupFixture=html.replace(/<script\b([^>]*)>[\s\S]*?<\/script>/gi,(all,attrs)=>bootIds.has(attrs.match(/\bid="([^"]+)"/)?.[1])?all:'').replace(/(<body\b[^>]*>)/i,'$1<script>localStorage.setItem("mws_access_remember_v1","1");localStorage.setItem("mws_access_mode_v1","admin");localStorage.setItem("mws_device_preferences_v1",JSON.stringify({theme:"steam-dark",sidebarPinned:true,textScale:100,uiSpacing:100,uiFrame:"classic",resolutionMode:"fhd"}));localStorage.setItem("mws-device-ui-v1",JSON.stringify({mode:"pc",pc:"fhd"}));localStorage.removeItem("mws_page_text_scales_v54");</script>');
const server=createServer((req,res)=>{const u=new URL(req.url,'http://local');if(u.pathname.startsWith('/assets/')){try{const file=path.resolve('.'+u.pathname);if(!file.startsWith(path.resolve('assets')+path.sep))throw Error('path');res.setHeader('Content-Type',file.endsWith('.css')?'text/css':'application/octet-stream');res.end(readFileSync(file))}catch{res.writeHead(404).end()}return}res.setHeader('Content-Type','text/html; charset=utf-8');res.end(u.pathname==='/startup'?startupFixture:fixture)});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const dir=mkdtempSync(path.join(tmpdir(),'mws-quick-display-'));let browser;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const E=s=>browser.evaluate(s);
try{
 browser=await launchCalendarBrowser(dir);const url='http://127.0.0.1:'+server.address().port+'/';
 await browser.navigate(url,1366,900);await sleep(350);
 assert.equal(await E("document.querySelector('#neoTransparency').value"),'35');
 const check=await E("(()=>{const css=s=>getComputedStyle(document.querySelector(s));return {old:css('#pageTextScaleControlV54').display,main:css('.main').backgroundColor,card:css('#testCard').backgroundColor,sidebar:css('.sidebar').backgroundColor,layer:css('#mwsQuickWallpaperLayer').display,image:css('#testImage').opacity}})()");
 console.log('QUICK_INITIAL_SURFACES',JSON.stringify(check));
 assert.equal(check.old,'none');assert.equal(check.main,'rgba(0, 0, 0, 0)');assert.equal(check.layer,'block');assert.equal(check.image,'1');assert.match(check.card,/0\.65\)/);assert.match(check.sidebar,/0\.65\)/);
 const point=selector=>E("(()=>{const e=document.querySelector("+JSON.stringify(selector)+"),r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,hit:document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)===e||e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))}})()");
 const anchorPoint=await point('#mwsQuickDisplayToggle');assert(anchorPoint.hit,JSON.stringify(anchorPoint));
 await browser.clickPoint(anchorPoint.x,anchorPoint.y);await sleep(400);
 const layout=await E("(()=>{const a=document.querySelector('#mwsQuickDisplayToggle').getBoundingClientRect(),s=document.querySelector('.sidebar').getBoundingClientRect();return {left:a.left,right:a.right,sidebarLeft:s.left,sidebarRight:s.right,scrollX:scrollX,rootWidth:document.documentElement.scrollWidth,viewWidth:document.documentElement.clientWidth}})()");
 console.log('QUICK_RAIL_GEOMETRY',JSON.stringify(layout));assert(layout.left>=layout.sidebarLeft&&layout.right<=layout.sidebarRight&&layout.scrollX===0&&layout.rootWidth<=layout.viewWidth+1);
 for(const selector of ['[data-qd-reset-all]','#mwsQuickDisplayPanel .qd-reset']){
 const before=await E("getComputedStyle(document.querySelector("+JSON.stringify(selector)+")).backgroundColor");
 const p=await point(selector);assert(p.hit,JSON.stringify(p));await browser.movePoint(p.x,p.y);await sleep(220);
 const after=await E("getComputedStyle(document.querySelector("+JSON.stringify(selector)+")).backgroundColor");assert.notEqual(after,before,'reset hover must visibly change: '+selector);
 }
 await browser.movePoint(800,100);
 const geometry=await E("(()=>{const a=document.getElementById('mwsQuickDisplayToggle').getBoundingClientRect(),p=document.getElementById('mwsQuickDisplayPanel').getBoundingClientRect();return {a:a.top,b:p.bottom,t:p.top,l:p.left,r:p.right,n:document.querySelectorAll('#mwsQuickDisplayPanel input').length,open:document.getElementById('mwsQuickDisplayPanel').classList.contains('is-open')}})()");
 console.log('QUICK_PANEL_GEOMETRY',JSON.stringify(geometry));assert(geometry.open&&geometry.n===6&&geometry.b<=geometry.a&&geometry.t>=0&&geometry.r<=1366);
 const set=(id,value)=>E("(()=>{const s=document.getElementById('qd-"+id+"');s.value='"+value+"';s.dispatchEvent(new Event('input'));s.dispatchEvent(new Event('change'))})()");
 const surface=(selector)=>E("getComputedStyle(document.querySelector("+JSON.stringify(selector)+")).backgroundColor");
 const gap=(selector)=>E("parseFloat(getComputedStyle(document.querySelector("+JSON.stringify(selector)+")).columnGap)");
 const tab=(id)=>E("document.querySelectorAll('.main>.section').forEach(s=>s.classList.toggle('active',s.id==="+JSON.stringify(id)+"))");
 const initialGap=await gap('#testGrid');
 await set('space',70);const compactGap=await gap('#testGrid');
 await set('space',130);const roomyGap=await gap('#testGrid');
 await set('space',100);assert.equal(await gap('#testGrid'),initialGap);
 assert(compactGap<initialGap&&initialGap<roomyGap,'download gap must change monotonically');
 await set('space',95);assert(await gap('#testGrid')<initialGap);await set('space',105);assert(await gap('#testGrid')>initialGap);await set('space',100);
 await tab('dashboard');await set('alpha',20);const d20=await surface('.dashboard-kpi-grid-local>.card');
 await set('alpha',60);const d60=await surface('.dashboard-kpi-grid-local>.card');assert.notEqual(d20,d60,'dashboard card paint must change');
 await set('space',70);const dc=await gap('.dashboard-kpi-grid-local');await set('space',130);assert(await gap('.dashboard-kpi-grid-local')>dc);
 await tab('contentApplications');await set('alpha',20);const c20=await surface('.ca-campaign.is-closed');
 await set('alpha',60);assert.notEqual(await surface('.ca-campaign.is-closed'),c20,'closed campaign paint must change');
 await set('space',70);const cc=await gap('.ca-list-grid');await set('space',130);assert(await gap('.ca-list-grid')>cc);
 await tab('calendar');await set('alpha',0);const cal0=await surface('.main');await set('alpha',35);const cal35=await surface('.main');await set('alpha',80);const cal80=await surface('.main');
 assert.match(cal35,/0\.65\)/);assert.match(cal80,/0\.2\)/);assert(!/\/ 0\.|rgba\(/.test(cal0),'zero transparency must be solid');
 for(const selector of ['#calendar','.calendar-responsive-scroll-v1','.calendar-head','#calendarGrid','#calendarGrid .day']){assert.equal(await surface(selector),'rgba(0, 0, 0, 0)',selector+' must not hide wallpaper');assert.equal(await E("getComputedStyle(document.querySelector("+JSON.stringify(selector)+")).backgroundImage"),'none')}
 console.log('QUICK_CALENDAR_ALPHA',JSON.stringify({cal0,cal35,cal80}));
 await set('space',70);const cg=await gap('.calendar-day-events-v2');await set('space',130);assert(await gap('.calendar-day-events-v2')>cg);assert.equal(await gap('#calendarGrid'),0);
 await tab('posts');await set('space',70);const pc=await gap('#postApplicantGrid');await set('space',130);assert(await gap('#postApplicantGrid')>pc);assert.equal(await E("getComputedStyle(document.getElementById('postApplicantGrid')).rowGap"),'0px');
 await tab('downloads');
 assert.equal(await E("document.getElementById('mwsQuickDisplayToggle').parentElement.className"),'mws-quick-display-footer');
 console.log('QUICK_COMPUTED_GAPS',JSON.stringify({initialGap,compactGap,roomyGap,dc,cc,cg}));
 await set('alpha',60);await set('blur',8);await set('dim',15);await set('text',120);await set('page',110);await set('space',120);
 const actual=await E("(()=>{const b=document.body.style;return {alpha:b.getPropertyValue('--mws-quick-surface-opacity'),blur:b.getPropertyValue('--mws-wallpaper-blur'),dim:b.getPropertyValue('--custom-bg-dim'),zoom:document.getElementById('downloads').style.zoom,text:document.getElementById('downloads').style.getPropertyValue('--ui-text-scale'),spacing:b.getPropertyValue('--mws-display-spacing')}})()");
 assert.deepEqual(actual,{alpha:'40%',blur:'8px',dim:'0.15',zoom:'1.1',text:'1.2',spacing:'1.2'});
 await browser.keyPress('Escape');assert.equal(await E("document.getElementById('mwsQuickDisplayToggle').getAttribute('aria-expanded')"),'false');
 await browser.navigate(url,1366,900);await E("document.getElementById('mwsQuickDisplayToggle').click()");await sleep(300);
 assert.equal(await E("document.getElementById('qd-alpha').value"),'60');assert.equal(await E("document.getElementById('qd-page').value"),'110');
 const reset=await point('[data-qd-reset-all]');assert(reset.hit);await browser.clickPoint(reset.x,reset.y);assert.equal(await E("document.getElementById('qd-alpha').value"),'35');
 await set('alpha',70);
 const ap=await point('.qd-control:has(#qd-alpha) .qd-reset');assert(ap.hit);await browser.clickPoint(ap.x,ap.y);assert.equal(await E("document.getElementById('qd-alpha').value"),'35');
 await E("mwsSetLibraryBackground('','')");assert.equal(await E("getComputedStyle(document.getElementById('mwsQuickWallpaperLayer')).display"),'none');
 await E("document.querySelector('#testCard').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}))");assert.equal(await E("document.getElementById('mwsQuickDisplayToggle').getAttribute('aria-expanded')"),'false');
 for(const [w,h,zoom,pinned] of [[1920,1080,1,true],[1280,720,1.15,true],[800,600,.9,false]]){
 await browser.navigate(url,w,h);await E("document.body.classList.toggle('sidebar-pinned',"+pinned+");document.body.style.zoom='"+zoom+"';document.body.classList.toggle('qa-zoom',true)");await sleep(300);
 const p=await point('#mwsQuickDisplayToggle');assert(p.hit,JSON.stringify({w,h,zoom,p}));await browser.clickPoint(p.x,p.y);await sleep(300);
 const rect=await E("(()=>{const r=document.querySelector('#mwsQuickDisplayPanel').getBoundingClientRect();return {l:r.left,t:r.top,r:r.right,b:r.bottom,scrollX:scrollX,viewport:innerWidth,root:document.documentElement.scrollWidth}})()");
 console.log('QUICK_VIEWPORT',JSON.stringify({w,h,zoom,pinned,rect}));assert(rect.l>=0&&rect.t>=0&&rect.r<=w+1&&rect.b<=h+1&&rect.scrollX===0,JSON.stringify(rect));
 }

 // A remembered login must not expose admin controls before verification.
 await browser.navigate(url+'startup',1366,900);await sleep(250);
 const measureStartup="(()=>{const rect=s=>{const r=document.querySelector(s).getBoundingClientRect();return [r.x,r.y,r.width,r.height]};const grid=document.getElementById('calendarGrid'),d=grid.querySelector('.day');return {count:grid.children.length,date:d?.dataset.date,busy:grid.getAttribute('aria-busy'),status:getComputedStyle(document.getElementById('mwsBootAuthStatus')).display,adminVisibility:getComputedStyle(document.getElementById('mwsAdminManageBtn')).visibility,footer:document.getElementById('mwsQuickDisplayToggle').parentElement.className,geometry:['.sidebar','.topbar','#calendarGrid','#calendarGrid .day','#mwsQuickDisplayToggle'].map(rect)}})()";
 const first=await E(measureStartup);assert([28,35,42].includes(first.count)&&first.date&&first.busy==='true'&&first.status!=='none'&&first.adminVisibility==='hidden'&&first.footer==='mws-quick-display-footer',JSON.stringify(first));
 await E("(()=>{const b=document.body;b.dataset.mwsMode='admin';b.dataset.calendarStartup='ready';b.classList.remove('mws-app-loading','mws-public-mode');b.classList.add('mws-admin-mode');document.querySelector('.app').inert=false;document.getElementById('mwsModeBadge').textContent='ADMIN';document.getElementById('mwsSidebarSaveBtn').hidden=false;document.getElementById('mwsAdminManageBtn').hidden=false;const button=document.getElementById('mwsChangeModeBtn');button.disabled=false;button.textContent='로그아웃';const grid=document.getElementById('calendarGrid');grid.removeAttribute('aria-busy');grid.querySelectorAll('.day').forEach(d=>d.removeAttribute('aria-hidden'))})()");
 await sleep(250);const ready=await E(measureStartup);
 console.log('MWS_STARTUP_SHELL_GEOMETRY',JSON.stringify({first,ready}));
 assert.equal(ready.count,first.count);assert.equal(ready.status,'none');assert.equal(ready.busy,null);
 for(let i=0;i<first.geometry.length;i++)for(let j=0;j<4;j++)assert(Math.abs(first.geometry[i][j]-ready.geometry[i][j])<=1,'startup shell moved: '+JSON.stringify({i,j,first,ready}));
 console.log('MWS_QUICK_DISPLAY_OK');
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));rmSync(dir,{recursive:true,force:true})}

import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import os from 'node:os';
import {launchCalendarBrowser} from './calendar-browser-realtime.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const html=read('index.html'),head=html.slice(0,html.indexOf('</head>'));
const styles=[...head.matchAll(/<link\b[^>]*href="(assets\/[^"?]+\.css)[^"]*"[^>]*>|<style(?:\s[^>]*)?>([\s\S]*?)<\/style>/gi)].map(m=>m[1]?read(m[1]):m[2]).join('\n');
const strip=s=>s.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'');
const aside=strip(html.slice(html.indexOf('<aside class="sidebar">'),html.indexOf('</aside>')+8));
const toolbar=strip(html.slice(html.indexOf('      <div class="calendar-topbar-v4">'),html.indexOf('      <div id="calendarMonthPanelV172"')));
const top=strip(html.slice(html.indexOf('    <div class="topbar">'),html.indexOf('\n<section id="dashboard"')));
assert(toolbar.includes('calendarGroupManageToggleV4')&&top.includes('newEventBtn'));
const folder=mkdtempSync(path.join(os.tmpdir(),'mws-steam-toolbar-'));
let browser;
try{
 browser=await launchCalendarBrowser(folder);
 for(const [width,height,theme,pinned] of [[1920,1080,'steam-dark',true],[1366,768,'steam-dark',true],[1920,1080,'neon',false],[2560,1440,'site-default',true]]){
  const fixture='<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+styles+'</style></head><body class="mws-premium '+(pinned?'sidebar-pinned':'')+'" data-resolution="fhd" data-device-mode="desktop" data-theme="'+theme+'" data-mws-mode="admin"><div class="app">'+aside+'<main class="main">'+top+'<section id="calendar" class="section active" data-calendar-view-mode="month">'+toolbar+'<div id="calendarMonthPanelV172" class="calendar-view-panel-v172 active"><div id="calendarGrid" class="calendar calendar-redesign-v1"></div></div></section></main></div><script>document.querySelector("#calendarYearSelect").add(new Option("2026년","2026"));document.querySelector("#calendarMonthSelect").value="11";</script></body></html>';
  const filename=path.join(folder,'fixture.html');writeFileSync(filename,fixture);
  await browser.navigate(pathToFileURL(filename).href,width,height);
  const r=await browser.evaluate(`(()=>{const q=s=>document.querySelector(s),style=e=>getComputedStyle(e),rect=e=>e.getBoundingClientRect(),clear=e=>style(e).backgroundColor==='rgba(0, 0, 0, 0)'&&style(e).backgroundImage==='none'&&style(e).boxShadow==='none';const buttons=[...document.querySelectorAll('.calendar-topbar-v4 button:not(#calendarQuickSearchClearV174)')].filter(e=>rect(e).width>0),normal=buttons.filter(e=>!e.matches('.active,[aria-selected=true],[aria-pressed=true],[aria-expanded=true],.drag-over')),selected=q('[data-calendar-view-tab=month]'),add=q('#newEventBtn'),search=q('#calendarQuickSearchV174'),prev=q('#prevMonth');const boxes=[...buttons,...document.querySelectorAll('.calendar-jump select'),search,add].filter(e=>rect(e).width>0).map(rect).sort((a,b)=>a.left-b.left);const pr=rect(prev);return {flat:normal.every(clear),details:normal.map(e=>[e.id||e.dataset.calendarViewTab,style(e).backgroundColor,style(e).backgroundImage,style(e).boxShadow]),selected:!clear(selected),primary:!clear(add),disabled:parseFloat(style(q('#calendarUndoLastMoveV4')).opacity)<.6,icons:buttons.every(e=>getComputedStyle(e,'::before').maskImage!=='none'),search:rect(search).width>=85,oneRow:boxes.every(b=>Math.abs((b.top+b.bottom)/2-(pr.top+pr.bottom)/2)<4),noOverlap:boxes.every((b,i)=>!i||b.left>=boxes[i-1].right-1),within:boxes.every(b=>b.left>=0&&b.right<=innerWidth+1),x:pr.x+pr.width/2,y:pr.y+pr.height/2}})()`);
  assert(r.flat&&r.selected&&r.primary&&r.disabled&&r.icons&&r.search&&r.oneRow&&r.noOverlap&&r.within,JSON.stringify({width,height,theme,pinned,...r}));
  await browser.movePoint(r.x,r.y);
  const hover=await browser.evaluate(`(()=>new Promise(resolve=>setTimeout(()=>resolve(getComputedStyle(document.querySelector('#prevMonth')).backgroundColor),220)))()`);
  assert.notEqual(hover,'rgba(0, 0, 0, 0)','Hover must provide visible feedback');
  await browser.evaluate("document.querySelector('#calendarGroupToggleV2').setAttribute('aria-pressed','true')");
  const active=await browser.evaluate(`(()=>new Promise(resolve=>setTimeout(()=>resolve(getComputedStyle(document.querySelector('#calendarGroupToggleV2')).backgroundColor),220)))()`);
  assert.notEqual(active,'rgba(0, 0, 0, 0)');
  console.log('MWS_STEAM_TOOLBAR_OK',width,height,theme,pinned,JSON.stringify({flat:r.flat,selected:r.selected,primary:r.primary,oneRow:r.oneRow,noOverlap:r.noOverlap,hover,active}));
 }
}finally{await browser?.close();rmSync(folder,{recursive:true,force:true})}

import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {launchCalendarBrowser} from './calendar-browser-realtime.mjs';
const js=readFileSync('assets/download-library-v1.js','utf8'),css=readFileSync('assets/download-library-v1.css','utf8'),app=readFileSync('assets/app-core.js','utf8');
const png='iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAGUlEQVR4nGN0a9rCQApgIkn1qIZRDUNKAwC8pgGcgFiizgAAAABJRU5ErkJggg==';
const prefs=app.slice(app.indexOf("const MWS_DEVICE_PREFS_KEY="),app.indexOf('let data=loadData();'));
const bg=app.slice(app.indexOf('function applyBackground(){'),app.indexOf('async function compressBackgroundImage('));
assert.match(bg,/mwsSetLibraryBackground/);
let items=['a','b','c','d'].map((id,i)=>({id,category:i===1?'emote':'wallpaper',type:'image/png',width:16,height:16,size:100,visible:true,author:'',description:'',previewUrl:'data:image/png;base64,'+png,originalUrl:'/original/'+id,createdAt:'2026-12-14'}));
let requests=0,saves=0,submitted=null;
const fixture='<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>:root{--text:#eee;--muted:#9ba8b3;--input:#202932;--panel:#171c22;--border:#35404c;--accent:#81aee2}body{background:#121619;color:var(--text);font:14px sans-serif}*{box-sizing:border-box}'+css+'</style></head><body data-mws-mode="admin"><section id="downloads" class="section active"><div id="mwsDownloadLibrary"></div></section><section id="settings" hidden><div id="mwsDownloadAdmin"></div></section><script>window.__mwsAppReadyV130=true;function mwsThemeColorsV1(x){return x||{}}function mwsThemeLibraryV1(x){return x||[]}function normalizeUiFrameId(x){return x||"classic"}'+prefs+'let data=mwsLoadDevicePrefs()||{};'+bg+'applyBackground();</script><script>'+js+'</script></body></html>';
const server=createServer(async(req,res)=>{
 if(req.url.startsWith('/api/download-library')){
  res.setHeader('Content-Type','application/json');
  if(req.method==='POST'){let body='';for await(const chunk of req)body+=chunk.toString();const raw=body.match(/\r\n\r\n(\{[^\r\n]*\})\r\n/);assert(raw);submitted=JSON.parse(raw[1]);assert.equal(submitted.action,'reorder');const byId=new Map(items.map(x=>[x.id,x]));items=submitted.order.map(id=>byId.get(id));saves++}
  res.end(JSON.stringify({version:String(saves),items}));return
 }
 if(req.url.startsWith('/original/')){requests++;res.setHeader('Content-Type','image/png');res.end(Buffer.from(png,'base64'));return}
 res.setHeader('Content-Type','text/html; charset=utf-8');res.end(fixture);
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const dir=mkdtempSync(path.join(tmpdir(),'mws-wallpaper-'));let browser;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(expression){for(let i=0;i<80;i++){if(await browser.evaluate(expression))return;await sleep(50)}throw Error('Timed out: '+expression)}
try{
 browser=await launchCalendarBrowser(dir);const url='http://127.0.0.1:'+server.address().port+'/';
 await browser.navigate(url,1366,900);
 await until("document.querySelectorAll('[data-dl-wallpaper]').length===3");
 assert.equal(requests,0);
 await browser.evaluate("document.querySelector('[data-dl-wallpaper=a]').click()");
 await until("document.querySelector('[data-dl-wallpaper=a]').getAttribute('aria-pressed')==='true'&&!document.querySelector('[data-dl-wallpaper=a]').disabled");
 assert.equal(requests,1);assert.equal(await browser.evaluate("mwsGetLibraryBackground()"),'a');
 assert.equal(await browser.evaluate("JSON.parse(localStorage.getItem('mws_device_preferences_v1')).backgroundLibraryId"),'a');
 const pt=await browser.evaluate("(()=>{const b=document.querySelector('[data-dl-wallpaper=a]').getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2}})()");
 await browser.movePoint(pt.x,pt.y);
 assert.notEqual(await browser.evaluate("getComputedStyle(document.querySelector('[data-dl-wallpaper=a] .dl-wallpaper-reset')).display"),'none');
 assert.equal(await browser.evaluate("getComputedStyle(document.querySelector('[data-dl-wallpaper=a] .dl-wallpaper-label')).display"),'none');
 await browser.navigate(url,390,900,true);
 await until("document.querySelector('[data-dl-wallpaper=a]')?.getAttribute('aria-pressed')==='true'");
 assert.equal(requests,1);assert.equal(await browser.evaluate("document.documentElement.scrollWidth>innerWidth+2"),false);
 await browser.evaluate("document.querySelector('[data-dl-wallpaper=a]').click()");
 assert.equal(await browser.evaluate("mwsGetLibraryBackground()"),'');assert.equal(requests,1);
 await browser.navigate(url,1366,900);
 await browser.evaluate("document.getElementById('downloads').hidden=true;document.getElementById('settings').hidden=false;mwsDownloadLibraryV1.openAdmin()");
 await until("document.querySelectorAll('[data-dl-row]').length===4");
 await browser.evaluate("document.querySelector('[data-dl-admin-cat=wallpaper]').click();document.querySelector('[data-dl-row=a]').scrollIntoView({block:'center'})");
 const points=await browser.evaluate("(()=>{const a=document.querySelector('[data-dl-grip=a]').getBoundingClientRect(),d=document.querySelector('[data-dl-row=d]').getBoundingClientRect();return {x:a.x+a.width/2,y:a.y+a.height/2,dy:d.bottom-5}})()");
 await browser.mouseDown(points.x,points.y);await browser.mouseDrag(points.x,points.dy);await browser.mouseUp(points.x,points.dy);
 await until("[...document.querySelectorAll('[data-dl-row]')].map(x=>x.dataset.dlRow).join(',')==='c,d,a'");
 assert.equal(saves,0);
 await browser.evaluate("document.querySelector('[data-dl-grip=c]').dispatchEvent(new KeyboardEvent('keydown',{key:'End',bubbles:true}))");
 await until("[...document.querySelectorAll('[data-dl-row]')].map(x=>x.dataset.dlRow).join(',')==='d,a,c'");
 assert.equal(saves,0);
 await browser.evaluate("document.querySelector('[data-dl-order-save]').click()");
 await until("document.querySelector('.dl-order-controls').hidden");
 assert.equal(saves,1);assert.deepEqual(submitted.order,['d','b','a','c']);
 console.log('MWS_WALLPAPER_AND_REORDER_OK',JSON.stringify({requests,saves,order:submitted.order}));
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));rmSync(dir,{recursive:true,force:true})}

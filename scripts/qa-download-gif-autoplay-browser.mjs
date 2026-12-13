import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {launchCalendarBrowser} from './calendar-browser-realtime.mjs';
const js=readFileSync('assets/download-library-v1.js','utf8'),css=readFileSync('assets/download-library-v1.css','utf8');
const png='iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAGUlEQVR4nGN0a9rCQApgIkn1qIZRDUNKAwC8pgGcgFiizgAAAABJRU5ErkJggg==';
const gif=Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==','base64');
let requests={a:0,b:0,c:0},active=0,peak=0;
const items=['a','b','c'].map((id,i)=>({id,category:'emote',type:'image/gif',width:640,height:640,size:gif.length,frames:1,durationMs:100,visible:true,author:i===0?'날림인생 작가님':'테스트',description:'설명',previewUrl:'data:image/png;base64,'+png,originalUrl:'/animation/'+id,createdAt:'2026-12-14'}));
const fixture='<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>:root{--text:#eee;--muted:#9ba8b3;--input:#202932;--panel:#171c22;--border:#35404c;--accent:#81aee2}body{background:#121619;color:var(--text);font:14px sans-serif}*{box-sizing:border-box}'+css+'</style></head><body data-mws-mode="admin"><section id="downloads" class="section active"><div id="mwsDownloadLibrary"></div></section><section id="settings"><div id="mwsDownloadAdmin"></div></section><script>window.__mwsAppReadyV130=true;</script><script>'+js+'</script><script>mwsDownloadLibraryV1.openAdmin();</script></body></html>';
const server=createServer((req,res)=>{
 if(req.url.startsWith('/api/download-library')){res.setHeader('Content-Type','application/json');res.end(JSON.stringify({version:'v1',items}));return}
 if(req.url.startsWith('/animation/')){const id=req.url.split('/').pop();requests[id]++;active++;peak=Math.max(active,peak);setTimeout(()=>{res.setHeader('Content-Type','image/gif');res.end(gif);active--},150);return}
 res.setHeader('Content-Type','text/html; charset=utf-8');res.end(fixture);
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const dir=mkdtempSync(path.join(tmpdir(),'mws-gif-hover-'));let browser;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(expression){for(let i=0;i<60;i++){if(await browser.evaluate(expression))return;await sleep(50)}throw Error('Timed out: '+expression)}
try{
 browser=await launchCalendarBrowser(dir);const url='http://127.0.0.1:'+server.address().port+'/';
 await browser.navigate(url,1366,900);
 await browser.evaluate("document.querySelector('[data-dl-cat=emote]').click()");
 await until("document.querySelectorAll('.dl-picture').length===3");
 assert.deepEqual(requests,{a:0,b:0,c:0});
 assert.equal(await browser.evaluate("document.querySelector('.dl-author').textContent"),'원작자: 날림인생 작가님');
 await until("document.querySelectorAll('#mwsDownloadAdmin .dl-author').length===3");
 assert.equal(await browser.evaluate("document.querySelector('#mwsDownloadAdmin .dl-author').textContent"),'원작자: 날림인생 작가님');
 const enter=id=>browser.evaluate(`document.querySelector('[data-dl-preview="${id}"].dl-picture').dispatchEvent(new PointerEvent('pointerover',{bubbles:true,pointerType:'mouse'}))`);
 const leave=id=>browser.evaluate(`document.querySelector('[data-dl-preview="${id}"].dl-picture').dispatchEvent(new PointerEvent('pointerout',{bubbles:true,pointerType:'mouse'}))`);
 const playing=id=>`document.querySelector('[data-dl-preview="${id}"].dl-picture').classList.contains('dl-animation-playing')`;
 await enter('a');await until(playing('a'));assert.equal(requests.a,1);
 await leave('a');assert.equal(await browser.evaluate("document.querySelectorAll('.dl-picture .dl-animation-layer').length"),0);
 await enter('a');await until(playing('a'));assert.equal(requests.a,1);
 await browser.evaluate("document.querySelector('.dl-picture[data-dl-preview=a]').click()");
 await until("document.querySelector('.dl-modal-art').classList.contains('dl-animation-playing')");
 assert.equal(requests.a,1);assert.equal(await browser.evaluate("document.querySelector('.dl-modal-copy').innerText.includes('작가님 작가님')"),false);
 assert.equal(await browser.evaluate("document.querySelector('.dl-modal-copy [data-dl-play]').hidden"),true);
 await browser.evaluate("document.querySelector('[data-dl-close]').click()");
 await enter('c');await leave('c');await sleep(250);assert.equal(requests.c,0);
 await enter('b');await sleep(210);await leave('b');await enter('c');await until(playing('c'));assert.equal(peak,1);assert.deepEqual(requests,{a:1,b:1,c:1});
 await leave('c');await browser.evaluate("document.querySelector('.dl-picture[data-dl-preview=b]').click()");
 await until("document.querySelector('.dl-modal-art').classList.contains('dl-animation-playing')");
 assert.equal(requests.b,1);
 await browser.evaluate("document.querySelector('[data-dl-close]').click()");
 await browser.evaluate("window.dispatchEvent(new CustomEvent('mws:workspace-tab-v1',{detail:{tab:'calendar'}}))");
 assert.equal(await browser.evaluate("document.querySelectorAll('.dl-animation-layer').length"),0);
 console.log('MWS_GIF_AUTOPLAY_CACHE_OK',JSON.stringify({requests,peak}));
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));rmSync(dir,{recursive:true,force:true})}

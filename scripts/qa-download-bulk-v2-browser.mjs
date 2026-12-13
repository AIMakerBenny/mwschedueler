import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {launchCalendarBrowser} from './calendar-browser-realtime.mjs';
const js=readFileSync('assets/download-library-v1.js','utf8'),css=readFileSync('assets/download-library-v1.css','utf8');
const png='iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAGUlEQVR4nGN0a9rCQApgIkn1qIZRDUNKAwC8pgGcgFiizgAAAABJRU5ErkJggg==';
const fixture='<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>:root{--text:#eee;--muted:#9ba8b3;--input:#202932;--panel:#171c22;--border:#35404c;--accent:#81aee2}body{background:#121619;color:var(--text);font:14px sans-serif}*{box-sizing:border-box}'+css+'</style></head><body data-mws-mode="admin"><section id="downloads"><div id="mwsDownloadLibrary"></div></section><section id="settings" class="active"><div id="mwsDownloadAdmin"></div></section><script>window.__mwsAppReadyV130=true;let state={version:"initial",items:[{id:"old",title:"UNWANTED_UUID_TITLE",category:"wallpaper",type:"image/png",width:1,height:1,size:10,visible:true,previewUrl:"data:image/png;base64,'+png+'",originalUrl:"/original",createdAt:"2026-01-01"}]};let saves=0;window.fetch=async()=>({ok:true,json:async()=>structuredClone(state)});window.XMLHttpRequest=class{upload={};open(){}send(form){const m=JSON.parse(form.get("meta"));if(form.get("original").name==="bad.png"){this.status=400;this.response={error:"test failure"};}else{state.items.unshift({...m,id:m.uploadId,type:"image/png",width:1,height:1,size:form.get("original").size,previewUrl:"data:image/png;base64,'+png+'",originalUrl:"/original",createdAt:"2026-01-02"});state.version=String(++saves);this.status=200;this.response=structuredClone(state);}queueMicrotask(()=>this.onload())}};</script><script>'+js+'</script><script>mwsDownloadLibraryV1.openAdmin();mwsDownloadLibraryV1.open();</script></body></html>';
const server=createServer((_req,res)=>{res.setHeader('Content-Type','text/html; charset=utf-8');res.end(fixture)});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const dir=mkdtempSync(path.join(tmpdir(),'mws-dl-bulk-'));let browser;
try{
 browser=await launchCalendarBrowser(dir);const url='http://127.0.0.1:'+server.address().port+'/';
 for(const width of [1366,390]){
  await browser.navigate(url,width,900,width===390);
  const result=await browser.evaluate("({drop:!!document.querySelector('[data-dl-bulk-pick]'),title:document.body.innerText.includes('UNWANTED_UUID_TITLE'),overflow:document.documentElement.scrollWidth>innerWidth+2,inputs:document.querySelectorAll('input[name=title]').length})");
  assert(result.drop&&!result.title&&!result.overflow&&!result.inputs,JSON.stringify(result));
  console.log('MWS_BULK_LAYOUT_OK',width);
 }
 await browser.navigate(url,1366,900);
 await browser.evaluate(`(()=>{const bytes=Uint8Array.from(atob('${png}'),c=>c.charCodeAt(0));const transfer=new DataTransfer();for(const name of ['a.png','bad.png','c.png'])transfer.items.add(new File([bytes],name,{type:'image/png'}));document.querySelector('[data-dl-bulk-author]').value='작가';document.querySelector('[data-dl-bulk-description]').value='설명';const input=document.querySelector('[data-dl-bulk-input]');input.files=transfer.files;input.dispatchEvent(new Event('change',{bubbles:true}));})()`);
 let result;
 for(let i=0;i<60;i++){result=await browser.evaluate("({text:document.querySelector('[data-dl-bulk-result]').innerText,saves,items:state.items.length,author:state.items[0].author,description:state.items[0].description,retry:!document.querySelector('[data-dl-bulk-retry]').hidden})");if(result.retry)break;await new Promise(r=>setTimeout(r,100))}
 assert.equal(result.saves,2,JSON.stringify(result));assert.equal(result.items,3);assert.equal(result.author,'작가');assert.equal(result.description,'설명');assert.match(result.text,/등록 완료 2개 · 실패 1개/);assert.match(result.text,/bad.png/);
 console.log('MWS_BULK_SELECTION_PARTIAL_FAILURE_OK');
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));rmSync(dir,{recursive:true,force:true})}

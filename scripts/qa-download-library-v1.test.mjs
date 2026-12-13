import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {inspectImage,handleDownloadLibrary} from '../src/download-library-v1.js';

const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a2ioAAAAASUVORK5CYII=','base64');
const gif=Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==','base64');
function fakeEnv(initial=null){
 let value=initial===null?null:JSON.stringify(initial);
 const objects=new Map();
 const DB={prepare(sql){return {bind(...args){return {
   async first(){return value===null?null:{value}},
   async run(){
     if(sql.startsWith('INSERT')){if(value!==null)return {meta:{changes:0}};value=args[1]}
     else{if(value!==args[2])return {meta:{changes:0}};value=args[0]}
     return {meta:{changes:1}};
   }
 }}}}};
 const IMAGES={
  async put(k,b,o){objects.set(k,{bytes:new Uint8Array(b),httpMetadata:o.httpMetadata})},
  async delete(k){objects.delete(k)},
  async get(k){const o=objects.get(k);return o?{body:o.bytes,size:o.bytes.length,httpMetadata:o.httpMetadata,httpEtag:'"test"'}:null}
 };
 return {objects,DB,IMAGES,stored:()=>JSON.parse(value)};
}
const base='https://test.example',auth=async req=>req.headers.get('x-test-admin')==='yes';
const send=(env,path,opts={})=>handleDownloadLibrary(new Request(base+path,opts),env,auth);
const post=(env,meta,original,preview,admin=true,origin=base)=>{const body=new FormData();body.set('meta',JSON.stringify(meta));if(original)body.set('original',new Blob([original],{type:meta.category==='gif'?'image/gif':'image/png'}),'원본.png');if(preview)body.set('preview',new Blob([preview],{type:'image/png'}),'preview.png');return send(env,'/api/download-library',{method:'POST',body,headers:{origin,'x-test-admin':admin?'yes':'no'}})};
test('parse real PNG and GIF bytes, reject unknown format',()=>{assert.deepEqual(inspectImage(png),{type:'image/png',width:1,height:1,frames:null,durationMs:null});const i=inspectImage(gif);assert.equal(i.type,'image/gif');assert.equal(i.width,1);assert.equal(i.height,1);assert.equal(i.frames,1);assert.equal(i.durationMs,100);assert.throws(()=>inspectImage(new Uint8Array([1,2,3])));});
test('authorized upload, visibility, exact original bytes, preview replacement, ordering and delete',async()=>{
 const env=fakeEnv(),meta={version:'initial',action:'save',title:'배경',category:'wallpaper',author:'작가',visible:true};
 assert.equal((await post(env,meta,png,png,false)).status,401);
 assert.equal((await post(env,meta,png,png,true,'https://evil.example')).status,403);
 assert.equal((await send(env,'/api/download-library?admin=1')).status,401);
 const created=await post(env,meta,png,png);assert.equal(created.status,200,await created.clone().text());
 let state=await created.json();let item=state.items[0];assert.equal(item.size,png.length);assert.equal(item.width,1);assert.equal(item.author,'작가');assert.equal(env.objects.size,2);
 const downloaded=await send(env,item.originalUrl+'?download=1');assert.equal(downloaded.status,200);assert.match(downloaded.headers.get('content-disposition'),/^attachment/);assert.deepEqual(Buffer.from(await downloaded.arrayBuffer()),png);
 assert.equal((await send(env,item.previewUrl)).status,200);
 const stale=await post(env,meta,png,png);assert.equal(stale.status,409);assert.equal(env.objects.size,2);
 const second=await post(env,{...meta,version:state.version,category:'gif',title:'GIF'},gif,png);assert.equal(second.status,200,await second.clone().text());state=await second.json();assert.equal(state.items.length,2);
 const move=await post(env,{version:state.version,action:'move',id:item.id,direction:-1});assert.equal(move.status,200);state=await move.json();assert.equal(state.items[0].id,item.id);
 const update=await post(env,{...meta,version:state.version,id:item.id,category:'emote',visible:false},null,png);assert.equal(update.status,200);state=await update.json();const changed=state.items[0];assert.notEqual(changed.previewUrl,item.previewUrl);assert.equal(changed.originalUrl,item.originalUrl);assert.equal(env.objects.size,4);
 assert.equal((await send(env,item.originalUrl)).status,404);assert.equal((await send(env,changed.previewUrl)).status,404);
 assert.equal((await send(env,changed.previewUrl,{headers:{'x-test-admin':'yes'}})).status,200);
 const pub=await (await send(env,'/api/download-library')).json();assert.equal(pub.items.length,1);assert.equal(pub.items[0].category,'gif');
 const deleted=await post(env,{version:state.version,action:'delete',id:item.id});assert.equal(deleted.status,200);assert.equal(env.objects.size,2);
});
test('archive header has no category chips; downloads are standalone and admin gated',()=>{
 const html=fs.readFileSync('index.html','utf8'),archive=fs.readFileSync('assets/mawang-archive-v1.js','utf8'),settings=fs.readFileSync('assets/announcement-carousel-v1.js','utf8'),js=fs.readFileSync('assets/download-library-v1.js','utf8');
 assert.match(html,/<button data-tab="downloads" title="다운로드"/);
 assert.match(html,/<section id="downloads" class="section"/);
 assert.match(html,/<div class="clock"><a id="mwsArchiveWikiLink"/);
 assert.doesNotMatch(archive,/headerFilters|data-ma-filter|class="ma-filters"/);
 assert.match(settings,/register\('downloads','다운로드 관리',downloads\)/);
 assert.match(settings,/\['notices','downloads'\]\.includes\(key\)/);
 assert.match(js,/wallpaper:'배경화면',gif:'GIF',emote:'이모티콘'/);
 assert.match(js,/원작자: /);
 new Function(js);new Function(archive);
});

test('titleless upload and idempotent retry preserve existing files and optional metadata',async()=>{
 const env=fakeEnv(),uploadId='12345678-1234-4234-8234-123456789abc';
 const meta={version:'initial',action:'save',category:'wallpaper',visible:true,uploadId};
 const first=await post(env,meta,png,png);assert.equal(first.status,200);
 let state=await first.json();assert.equal(state.items.length,1);assert.equal(state.items[0].id,uploadId);assert.equal(state.items[0].author,'');assert.equal(state.items[0].description,'');assert.equal('title' in state.items[0],false);
 const retry=await post(env,meta,png,png);assert.equal(retry.status,200);assert.equal((await retry.json()).items.length,1);assert.equal(env.objects.size,2);
 const second=await post(env,{...meta,uploadId:'23456789-2345-4345-8345-23456789abcd',version:state.version,author:'작가',description:'설명'},png,png);assert.equal(second.status,200);state=await second.json();assert.equal(state.items.length,2);assert.equal(state.items[0].author,'작가');assert.equal(state.items[0].description,'설명');assert.equal(env.objects.size,4);
 const update=await post(env,{action:'save',id:uploadId,version:state.version,category:'wallpaper',visible:true,author:'새 작가',description:'새 설명'});assert.equal(update.status,200);state=await update.json();assert.equal(state.items.find(x=>x.id===uploadId).author,'새 작가');assert.equal(env.objects.size,4);
});
test('batch selection registers immediately and titles never appear in UI',()=>{
 const js=fs.readFileSync('assets/download-library-v1.js','utf8');
 assert.doesNotMatch(js,/elements\.title|esc\(x\.title\)|name="title"|meta\.title/);
 assert.match(js,/data-dl-bulk-input multiple/);
 assert.match(js,/if\(files.length\)void startBulk\(files\)/);
 assert.match(js,/void startBulk\(\[\.\.\.e.dataTransfer.files\]\)/);
 assert.match(js,/uploadId:crypto.randomUUID\(\)/);
 assert.match(js,/retryBatch=fail/);
 assert.match(js,/data-dl-bulk-author/);
 assert.match(js,/data-dl-bulk-description/);
});

test('one-time approved credit is persisted for all existing emotes, including hidden; future files and edits are untouched',async()=>{
 const note='본 이미지는 날림인생 작가님의 원본 작품을 바탕으로 AI 기술을 활용해 제작한 움짤입니다.';
 const initial={version:'before',items:[
 {id:'a',category:'emote',description:'',visible:true,original:'oa',preview:'pa',author:'작가'},
 {id:'b',category:'emote',description:'기존 설명',visible:false,original:'ob',preview:'pb'},
 {id:'c',category:'wallpaper',description:'배경 설명',visible:true,original:'oc',preview:'pc'},
 {id:'d',category:'emote',description:note,visible:true,original:'od',preview:'pd'},
 {id:'e',category:'gif',description:'GIF 설명',visible:true,original:'oe',preview:'pe'},
 {id:'f',category:'emote',description:'가'.repeat(500),visible:false,original:'of',preview:'pf'}
 ]};
 const env=fakeEnv(initial);
 const first=await send(env,'/api/download-library');assert.equal(first.status,200);
 const pub=await first.json();assert.equal(pub.items.filter(x=>x.category==='emote').length,2);
 const saved=env.stored();assert.equal(saved.emoteAiCreditMigration,1);assert.notEqual(saved.version,'before');
 assert.deepEqual(saved.items.map(x=>x.description),[note,'기존 설명\n\n'+note,'배경 설명',note,'GIF 설명','가'.repeat(500)+'\n\n'+note]);
 for(let i=0;i<initial.items.length;i++){const {description,...old}=initial.items[i],{description:updated,...rest}=saved.items[i];assert.deepEqual(rest,old)}
 assert.equal(env.objects.size,0);
 await send(env,'/api/download-library');assert.deepEqual(env.stored(),saved);
 const added=await post(env,{version:saved.version,action:'save',category:'emote',visible:true},png,png);assert.equal(added.status,200);const after=env.stored();assert.equal(after.items[0].description,'');assert.equal(after.emoteAiCreditMigration,1);
 const edited=await post(env,{version:after.version,action:'save',id:'a',category:'emote',visible:true,author:'작가',description:'수정한 설명'});assert.equal(edited.status,200);
 await send(env,'/api/download-library');assert.equal(env.stored().items.find(x=>x.id==='a').description,'수정한 설명');assert.equal(env.stored().items.find(x=>x.id==='b').description,'기존 설명\n\n'+note);
});

test('reorder accepts a complete permutation atomically and rejects invalid or stale orders',async()=>{
 const items=['a','b','c','d'].map((id,i)=>({id,category:i%2?'gif':'wallpaper',original:'o'+id,preview:'p'+id,description:'text'+id,visible:true}));
 const env=fakeEnv({version:'start',items,emoteAiCreditMigration:1});
 const good=await post(env,{action:'reorder',version:'start',order:['c','b','a','d']});assert.equal(good.status,200);const state=await good.json();assert.deepEqual(env.stored().items,[items[2],items[1],items[0],items[3]]);
 for(const order of [['a','a','c','d'],['a','b','c','x'],['a','b']])assert.equal((await post(env,{action:'reorder',version:state.version,order})).status,400);
 assert.equal((await post(env,{action:'reorder',version:'start',order:['a','b','c','d']})).status,409);
 assert.equal((await post(env,{action:'reorder',version:state.version,order:['a','b','c','d']},null,null,false)).status,401);
 assert.deepEqual(env.stored().items,[items[2],items[1],items[0],items[3]]);assert.equal(env.objects.size,0);
});

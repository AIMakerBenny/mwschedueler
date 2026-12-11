import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_ANNOUNCEMENTS,readAnnouncements,injectAnnouncements,handleAnnouncements} from '../src/site-announcements-v1.js';
function fixture(){
 let row=null;const objects=new Map();
 const env={DB:{prepare(sql){return {bind(...args){return {async first(){return row===null?null:{value:row}},async run(){
  const insert=sql.startsWith('INSERT');const ok=insert?row===null:row===args[2];
  if(ok)row=insert?args[1]:args[0];
  return {meta:{changes:Number(ok)}};
 }}}}}},IMAGES:{async put(key,bytes,options){objects.set(key,{body:bytes,httpMetadata:options.httpMetadata,httpEtag:'"test"'})},async get(key){return objects.get(key)},async delete(key){objects.delete(key)}}};
 return {env,objects};
}
const origin='https://mws.example';
const admin=async()=>({id:'test'});
function request(version,items,{originHeader=origin,file}={}){
 const data=new FormData();data.append('manifest',JSON.stringify({version,items}));
 if(file)data.append('image-'+file.id,file.blob,'notice.png');
 return new Request(origin+'/api/site-announcements',{method:'POST',headers:{origin:originHeader},body:data});
}
test('default list preserves existing notices and injection escapes markup',async()=>{
 const {env}=fixture();
 const initial=await readAnnouncements(env);
 assert.deepEqual(initial.items.map(({raidKey,...item})=>item),DEFAULT_ANNOUNCEMENTS);
 const html=injectAnnouncements('<body class="app"><script src="assets/announcement-carousel-v1.js?v=11"></script>',{version:'test',items:[{title:"' <script> &"}]});
 assert(html.includes('v=17'));
 const encoded=html.match(/data-site-announcements='([^']+)'/)[1];
 assert.equal(JSON.parse(decodeURIComponent(encoded)).items[0].title,"' <script> &");
 assert(!encoded.includes('<'));
});
test('admin-only, same-origin, existing notices can be reordered and cleared with version guard',async()=>{
 const {env}=fixture();const items=DEFAULT_ANNOUNCEMENTS.slice().reverse();
 assert.equal((await handleAnnouncements(request('initial',items),env,async()=>null)).status,401);
 assert.equal((await handleAnnouncements(request('initial',items,{originHeader:'https://other.example'}),env,admin)).status,403);
 const saved=await handleAnnouncements(request('initial',items),env,admin);
 assert.equal(saved.status,200);
 const state=await saved.json();assert.equal(state.items[0].id,items[0].id);
 assert.equal((await handleAnnouncements(request('initial',[]),env,admin)).status,409);
 assert.equal((await handleAnnouncements(request(state.version,[]),env,admin)).status,200);
 assert.deepEqual((await readAnnouncements(env)).items,[]);
});
test('reject forged URL, invalid image, and duplicate IDs; accept uploaded image bytes',async()=>{
 const {env,objects}=fixture();
 const item={id:'new',title:'오닉시아 토벌 성공',src:'https://untrusted.example/a.png',width:1,height:1};
 assert.equal((await handleAnnouncements(request('initial',[item]),env,admin)).status,400);
 const fake={id:'new',blob:new Blob(['<html>'],{type:'image/png'})};
 assert.equal((await handleAnnouncements(request('initial',[item],{file:fake}),env,admin)).status,400);
 assert.equal((await handleAnnouncements(request('initial',[DEFAULT_ANNOUNCEMENTS[0],DEFAULT_ANNOUNCEMENTS[0]]),env,admin)).status,400);
 const bytes=Uint8Array.from([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82,0,0,0,1,0,0,0,1]);
 const file={id:'new',blob:new Blob([bytes],{type:'image/png'})};
 const published=await handleAnnouncements(request('initial',[item],{file}),env,admin);
 assert.equal(published.status,200);const state=await published.json();
 assert.equal(objects.size,1);assert.match(state.items[0].src,/^\/media\/site-announcement\/[a-f0-9-]+$/);
 const media=await handleAnnouncements(new Request(origin+state.items[0].src),env,async()=>null);
 assert.equal(media.status,200);assert.equal(media.headers.get('content-type'),'image/png');
 assert.deepEqual(new Uint8Array(await media.arrayBuffer()),bytes);
});

test('visibility and ordering persist together and omitted enabled retains stored state',async()=>{
 const {env}=fixture();const items=DEFAULT_ANNOUNCEMENTS.slice().reverse().map((item,i)=>({...item,enabled:i!==0}));
 const saved=await handleAnnouncements(request('initial',items),env,admin);assert.equal(saved.status,200);
 const state=await saved.json();assert.deepEqual(state.items.map(x=>x.id),items.map(x=>x.id));assert.equal(state.items[0].enabled,false);
 const next=await handleAnnouncements(request(state.version,state.items.map(({id,title})=>({id,title}))),env,admin);
 assert.equal(next.status,200);assert.equal((await next.json()).items[0].enabled,false);
});

test('historical archive survives omission, editing and republication without a new upload',async()=>{
 const {env}=fixture();const initial=await readAnnouncements(env);
 assert.deepEqual(initial.archive.map(x=>x.id),['mount','warrior']);
 const cleared=await handleAnnouncements(request(initial.version,[]),env,admin);
 assert.equal(cleared.status,200);const state=await cleared.json();
 assert.equal(state.items.length,0);assert.equal(state.archive.length,5);
 const mount=state.archive.find(x=>x.id==='mount');
 const saved=await handleAnnouncements(request(state.version,[{id:mount.id,title:'천골마 수정',date:'2026-11-21',enabled:true,archived:false}]),env,admin);
 assert.equal(saved.status,200);const next=await saved.json();
 assert.equal(next.items[0].title,'천골마 수정');assert.equal(next.items[0].src,mount.src);
 assert.equal(next.archive.length,4);assert.equal(next.archive.some(x=>x.id===mount.id),false);
});

test('raid media linkage survives title edits and archiving',async()=>{
 const {env}=fixture();const bytes=Uint8Array.from([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82,0,0,0,1,0,0,0,1]);
 const item={id:'raid',title:'오닉시아 토벌 성공',width:1,height:1};
 const first=await handleAnnouncements(request('initial',[item],{file:{id:'raid',blob:new Blob([bytes],{type:'image/png'})}}),env,admin);
 assert.equal(first.status,200);const saved=await first.json();
 const changed=await handleAnnouncements(request(saved.version,[{id:'raid',title:'레이드 기념',archived:true}]),env,admin);
 assert.equal(changed.status,200);const next=await changed.json();const raid=next.archive.find(x=>x.id==='raid');
 assert.equal(raid.raidKey,'wowonyxia');assert.equal(raid.src,saved.items[0].src);assert.equal(raid.enabled,false);
});

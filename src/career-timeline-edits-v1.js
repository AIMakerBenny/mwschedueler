// Career timeline overlays: preserve shipped history; shared edits are independent of workspace saves.
const KEY='career_timeline_edits_v1', PREFIX='career-timeline/';
const ID=/^(?:b-[a-f0-9]{8}-\d+|n-[a-f0-9-]{36})$/;
const MEDIA=/^\/media\/career-timeline\/[a-f0-9-]{36}$/;
const TYPES=new Set(['image/png','image/jpeg','image/webp']);
const MAX=8*1024*1024;
const json=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
export function validDate(v){
 if(v==='기타')return true;
 if(typeof v!=='string'||!/^(?:19|20)\d\d-(?:0[1-9]|1[0-2])(?:-(?:0[1-9]|[12]\d|3[01]))?$/.test(v))return false;
 return v.length===7||(!Number.isNaN(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v);
}
function validImage(type,b){
 if(type==='image/png')return b.length>=24&&[137,80,78,71,13,10,26,10].every((x,i)=>b[i]===x);
 if(type==='image/jpeg')return b.length>4&&b[0]===255&&b[1]===216&&b[2]===255;
 return type==='image/webp'&&b.length>=16&&String.fromCharCode(...b.slice(0,4))==='RIFF'&&String.fromCharCode(...b.slice(8,12))==='WEBP';
}
function cleanRecord(r){
 if(!r||!validDate(r.date)||typeof r.title!=='string'||!r.title.trim()||r.title.length>180||typeof r.description!=='string'||r.description.length>12000||typeof r.headline!=='string'||r.headline.length>180||typeof r.context!=='string'||r.context.length>300||!Array.isArray(r.tags)||r.tags.length>16||r.tags.some(t=>typeof t!=='string'||!t.trim()||t.length>80)||!Number.isSafeInteger(r.order)||Math.abs(r.order)>1000000)return null;
 return {date:r.date,title:r.title.trim(),description:r.description.trim(),headline:r.headline.trim(),context:r.context.trim(),tags:[...new Set(r.tags.map(t=>t.trim()))],order:r.order};
}
// Group membership is presentation metadata, not a record or media mutation.
function cleanGroups(value){
 if(!Array.isArray(value)||value.length>100)return null;
 const groups=[],ids=new Set(),members=new Set();
 for(const g of value){
  if(!g||typeof g.id!=='string'||!/^g-(?:[a-f0-9-]{36}|wowforever)$/.test(g.id)||ids.has(g.id)||typeof g.title!=='string'||!g.title.trim()||g.title.length>180||!Array.isArray(g.members)||g.members.length<2||g.members.length>500||!g.members.includes(g.cover))return null;
  ids.add(g.id);
  for(const id of g.members){if(typeof id!=='string'||!ID.test(id)||members.has(id))return null;members.add(id)}
  groups.push({id:g.id,title:g.title.trim(),members:[...g.members],cover:g.cover});
 }
 return groups;
}
async function read(env){
 const row=await env.DB.prepare('SELECT value FROM app_meta WHERE key=?').bind(KEY).first();
 if(!row)return {raw:null,state:{version:'initial',edits:{}}};
 const state=JSON.parse(row.value);
 if(typeof state.version!=='string'||!state.edits||Array.isArray(state.edits)||typeof state.edits!=='object')throw Error('Invalid timeline metadata');
 return {raw:row.value,state};
}
export async function handleCareerTimeline(request,env,currentAdmin,ensureSchema){
 const url=new URL(request.url),path=url.pathname;
 if(path.startsWith('/media/career-timeline/')){
  if(!['GET','HEAD'].includes(request.method))return json({error:'Method not allowed'},405);
  if(!MEDIA.test(path))return json({error:'Not found'},404);
  const obj=await env.IMAGES.get(PREFIX+path.split('/').pop());
  if(!obj||!TYPES.has(obj.httpMetadata?.contentType))return json({error:'Not found'},404);
  return new Response(request.method==='HEAD'?null:obj.body,{headers:{'content-type':obj.httpMetadata.contentType,'cache-control':'public, max-age=31536000, immutable','x-content-type-options':'nosniff','etag':obj.httpEtag}});
 }
 if(request.method==='GET'){
  await ensureSchema(env);
  return json((await read(env)).state);
 }
 if(request.method!=='POST')return json({error:'Method not allowed'},405);
 if(request.headers.get('origin')!==url.origin||request.headers.get('sec-fetch-site')==='cross-site')return json({error:'Invalid origin'},403);
 if(!await currentAdmin(request,env))return json({error:'관리자 로그인 후 이용해 주세요.'},401);
 if(!request.headers.get('content-type')?.startsWith('multipart/form-data'))return json({error:'Multipart required'},415);
 if(Number(request.headers.get('content-length')||0)>MAX+262144)return json({error:'Payload too large'},413);
 let form,manifest;
 try{form=await request.formData();const raw=form.get('manifest');if(typeof raw!=='string'||raw.length>200000)throw Error();manifest=JSON.parse(raw)}catch{return json({error:'잘못된 저장 요청'},400)}
 const {raw,state}=await read(env);
 if(manifest?.version!==state.version)return json({error:'다른 관리자가 변경했습니다. 편집창을 닫고 새로고침 후 다시 시도하세요.'},409);
 const hasGroups=Object.hasOwn(manifest,'groups'),groups=hasGroups?cleanGroups(manifest.groups):state.groups;
 if(hasGroups&&!groups)return json({error:'잘못된 그룹 구성'},400);
 if(!Array.isArray(manifest.changes)||manifest.changes.length>2||(!hasGroups&&!manifest.changes.length)||(hasGroups&&manifest.changes.length))return json({error:'잘못된 변경 목록'},400);
 const edits={...state.edits},seen=new Set(),uploads=[];
 let total=0;
 for(const change of manifest.changes){
  if(!change||typeof change.id!=='string'||!ID.test(change.id)||seen.has(change.id))return json({error:'잘못된 기록 ID'},400);
  const id=change.id;seen.add(id);
  if(change.op==='delete'){edits[id]={deleted:true};continue}
  if(change.op==='order'){
   if(!Number.isSafeInteger(change.order)||Math.abs(change.order)>1000000||edits[id]?.deleted||(!edits[id]?.record&&id.startsWith('n-')))return json({error:'잘못된 순서 변경'},400);
   if(edits[id]?.record)edits[id]={record:{...edits[id].record,order:change.order}};
   else edits[id]={order:change.order};
   continue;
  }
  if(change.op!=='save')return json({error:'잘못된 작업'},400);
  const record=cleanRecord(change.record);if(!record)return json({error:'제목, 날짜, 설명, 분류를 확인하세요.'},400);
  const file=form.get('image-'+id);let image=state.edits[id]?.record?.image??null;
  if(change.imageMode==='remove')image='';
  else if(change.imageMode==='default')image=null;
  else if(change.imageMode==='upload'){
   if(!file||typeof file==='string'||!TYPES.has(file.type)||file.size<1||file.size>MAX)return json({error:'PNG, JPG, WEBP 이미지 8MB 이하만 가능합니다.'},400);
   total+=file.size;if(total>MAX)return json({error:'한 번에 8MB 이하만 업로드 가능합니다.'},413);
   const bytes=new Uint8Array(await file.arrayBuffer());if(!validImage(file.type,bytes))return json({error:'올바른 이미지가 아닙니다.'},415);
   const key=crypto.randomUUID();uploads.push({key,bytes,type:file.type});image='/media/career-timeline/'+key;
  }else if(change.imageMode!=='keep')return json({error:'잘못된 이미지 작업'},400);
  edits[id]={record:{...record,image}};
 }
 if(Object.keys(edits).length>500)return json({error:'편집 기록 한도에 도달했습니다.'},400);
 const next={version:crypto.randomUUID(),edits,...(groups!==undefined?{groups}: {})},value=JSON.stringify(next);
 if(new TextEncoder().encode(value).length>1500000)return json({error:'저장 용량 한도에 도달했습니다.'},413);
 const uploaded=[];let committed=false;
 try{
  for(const u of uploads){await env.IMAGES.put(PREFIX+u.key,u.bytes,{httpMetadata:{contentType:u.type}});uploaded.push(u.key)}
  const stmt=raw===null?env.DB.prepare('INSERT OR IGNORE INTO app_meta(key,value,updated_at) VALUES(?,?,CURRENT_TIMESTAMP)').bind(KEY,value):env.DB.prepare('UPDATE app_meta SET value=?,updated_at=CURRENT_TIMESTAMP WHERE key=? AND value=?').bind(value,KEY,raw);
  const result=await stmt.run();
  if(result.meta.changes!==1)return json({error:'동시 저장 충돌. 새로고침 후 다시 시도하세요.'},409);
  committed=true;return json(next);
 }finally{if(!committed)await Promise.allSettled(uploaded.map(k=>env.IMAGES.delete(PREFIX+k)))}
}

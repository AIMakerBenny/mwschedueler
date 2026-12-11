// Site-wide announcements; metadata is independent of workspace saves.
const KEY='site_announcements_v1';
const MAX=12, ARCHIVE_MAX=300, LIMIT=8*1024*1024, TOTAL=32*1024*1024;
const ID=/^[a-zA-Z0-9-]{1,80}$/;
const TYPES=['image/png','image/jpeg','image/webp'];
export const DEFAULT_ANNOUNCEMENTS=[
 {id:'operation-m',src:'assets/announcements/20261206-operation-m-champion.png.png',title:'환승센터 마왕의 오퍼레이션 M 우승을 축하합니다!',width:1055,height:1491,date:'2026-12-06'},
 {id:'bis',src:'assets/announcements/20261126-bis.webp?v=2',title:'마 왕 BiS 전체 장비 수집 완료 · 21일차',width:1448,height:1086,date:'2026-11-26'},
 {id:'expedition',src:'assets/announcements/20261121-expedition.webp',title:'성검 원정대 달렌드의 성검 획득 성공',width:1448,height:1086,date:'2026-11-21'}
];
export const HISTORICAL_ANNOUNCEMENTS=[
 ...DEFAULT_ANNOUNCEMENTS,
 {id:'mount',src:'assets/announcements/20261121-mount.webp',title:'마 왕 첫 스트리머 천골마 획득 성공',date:'2026-11-21'},
 {id:'warrior',src:'assets/announcements/20261121-warrior.webp',title:'같이와포하자 길드 최초 만렙 분노 전사 마 왕',date:'2026-11-21'}
];
const assetPath=src=>String(src||'').split('?')[0];
function raidKeyFor(item){
 if(['wowonyxia','wowdeep'].includes(item.raidKey))return item.raidKey;
 const title=String(item.title||'').normalize('NFKC').toLowerCase().replace(/\s+/g,'');
 const onyxia=title.includes('오닉시아'),deep=title.includes('지하심굴');
 return onyxia===deep?'':onyxia?'wowonyxia':'wowdeep';
}
function withArchive(state){
 const items=state.items.map(item=>({...item,raidKey:raidKeyFor(item),date:item.date??HISTORICAL_ANNOUNCEMENTS.find(x=>x.id===item.id||assetPath(x.src)===assetPath(item.src))?.date??''}));
 const archive=(Array.isArray(state.archive)?state.archive:[]).filter(x=>!items.some(y=>y.id===x.id)).map(x=>({...x,raidKey:raidKeyFor(x),enabled:false,archived:true}));
 for(const item of HISTORICAL_ANNOUNCEMENTS){
  if(![...items,...archive].some(x=>x.id===item.id||assetPath(x.src)===assetPath(item.src)))archive.push({...item,enabled:false,archived:true});
 }
 return {...state,items,archive};
}
const dateKST=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const validDate=d=>d===''||(/^\d{4}-\d{2}-\d{2}$/.test(d)&&!Number.isNaN(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d);
const response=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
async function readRecord(env){
 const row=await env.DB.prepare('SELECT value FROM app_meta WHERE key=?').bind(KEY).first();
 if(!row)return {raw:null,state:withArchive({version:'initial',items:DEFAULT_ANNOUNCEMENTS})};
 const state=JSON.parse(row.value);
 if(typeof state.version!=='string'||!Array.isArray(state.items))throw Error('Invalid announcement metadata');
 return {raw:row.value,state:withArchive(state)};
}
export async function readAnnouncements(env){
 try{return (await readRecord(env)).state}catch(error){console.error('Announcements unavailable',error);return {version:'unavailable',items:[]}}
}
export function injectAnnouncements(html,state){
 const value=encodeURIComponent(JSON.stringify(state)).replaceAll("'",'%27');
 return html.replace(/<body\b/i,()=>"<body data-site-announcements='"+value+"'").replace('announcement-carousel-v1.js?v=11','announcement-carousel-v1.js?v=15').replace('announcement-carousel-v1.css?v=3','announcement-carousel-v1.css?v=6').replace('request-budget-meter-v1.js?v=3','request-budget-meter-v1.js?v=4');
}
function validImage(type,b){
 if(type==='image/png')return b.length>=24&&[137,80,78,71,13,10,26,10].every((n,i)=>b[i]===n);
 if(type==='image/jpeg')return b.length>4&&b[0]===255&&b[1]===216&&b[2]===255;
 return type==='image/webp'&&b.length>=16&&String.fromCharCode(...b.slice(0,4))==='RIFF'&&String.fromCharCode(...b.slice(8,12))==='WEBP';
}
export async function handleAnnouncements(request,env,currentAdmin){
 const url=new URL(request.url),path=url.pathname;
 if(path.startsWith('/media/site-announcement/')){
  if(!['GET','HEAD'].includes(request.method))return response({error:'Method not allowed'},405);
  const id=path.slice('/media/site-announcement/'.length);
  if(!/^[a-f0-9-]{36}$/.test(id))return response({error:'Not found'},404);
  const object=await env.IMAGES.get('site-announcement/'+id);
  if(!object)return response({error:'Not found'},404);
  const type=object.httpMetadata?.contentType;
  if(!TYPES.includes(type))return response({error:'Not found'},404);
  return new Response(request.method==='HEAD'?null:object.body,{headers:{'content-type':type,'cache-control':'public, max-age=31536000, immutable','x-content-type-options':'nosniff','etag':object.httpEtag}});
 }
 if(path!=='/api/site-announcements')return null;
 if(request.method!=='POST')return response({error:'Method not allowed'},405);
 const origin=request.headers.get('origin');
 if(origin!==url.origin||request.headers.get('sec-fetch-site')==='cross-site')return response({error:'Invalid origin'},403);
 if(!await currentAdmin(request,env))return response({error:'Admin authorization required'},401);
 if(!request.headers.get('content-type')?.startsWith('multipart/form-data'))return response({error:'Multipart required'},415);
 if(Number(request.headers.get('content-length')||0)>TOTAL+65536)return response({error:'Payload too large'},413);
 let form,manifest;
 try{form=await request.formData();const raw=form.get('manifest');if(typeof raw!=='string'||raw.length>200000)throw Error();manifest=JSON.parse(raw)}catch{return response({error:'Invalid announcement form'},400)}
 const {raw,state}=await readRecord(env);
 if(manifest?.version!==state.version)return response({error:'다른 관리자가 공지를 변경했습니다. 새로고침 후 다시 시도하세요.'},409);
 if(!Array.isArray(manifest.items)||manifest.items.length>ARCHIVE_MAX)return response({error:'전체 공지는 최대 300개까지 관리할 수 있습니다.'},400);
 const previous=new Map([...state.items,...state.archive].map(item=>[item.id,item])),seen=new Set(),items=[],archive=[],uploads=[];
 let total=0;
 for(const item of manifest.items){
  if(!item||typeof item.id!=='string'||!ID.test(item.id)||seen.has(item.id)||typeof item.title!=='string'||!item.title.trim()||item.title.trim().length>120)return response({error:'공지 제목 또는 ID를 확인하세요.'},400);
  seen.add(item.id);
  const old=previous.get(item.id),file=form.get('image-'+item.id);
  const date=typeof item.date==='string'?item.date:(old?.date??dateKST());
  if(!validDate(date))return response({error:'공지 날짜를 확인하세요.'},400);
  const archived=typeof item.archived==='boolean'?item.archived:old?.archived===true;
  const enabled=!archived&&(typeof item.enabled==='boolean'?item.enabled:old?.enabled!==false);
  const destination=archived?archive:items;
  const raidKey=raidKeyFor({title:item.title,raidKey:old?.raidKey});
  if(file!==null){
   if(typeof file==='string'||!TYPES.includes(file.type)||file.size<1||file.size>LIMIT)return response({error:'PNG, JPG, WEBP 이미지 8MB 이하만 가능합니다.'},400);
   total+=file.size;if(total>TOTAL)return response({error:'한 번에 최대 32MB까지 업로드 가능합니다.'},413);
   if(!Number.isInteger(item.width)||!Number.isInteger(item.height)||item.width<1||item.height<1||item.width>12000||item.height>12000)return response({error:'Invalid image dimensions'},400);
   const bytes=new Uint8Array(await file.arrayBuffer());if(!validImage(file.type,bytes))return response({error:'Invalid image format'},400);
   const key=crypto.randomUUID();
   uploads.push({key,bytes,type:file.type});
   destination.push({id:item.id,title:item.title.trim(),src:'/media/site-announcement/'+key,width:item.width,height:item.height,date,enabled,archived,raidKey});
  }else if(old){destination.push({...old,title:item.title.trim(),date,enabled,archived,raidKey})}
  else return response({error:'새 공지에는 이미지가 필요합니다.'},400);
 }
 // An omitted published notice is archived, never discarded. No R2 object is deleted.
 for(const old of previous.values())if(!seen.has(old.id))archive.push({...old,enabled:false,archived:true});
 if(items.filter(x=>x.enabled!==false).length>MAX)return response({error:'팝업 공지는 최대 12개까지 표시할 수 있습니다.'},400);
 if(items.length+archive.length>ARCHIVE_MAX)return response({error:'전체 공지 보관 한도에 도달했습니다.'},400);
 const next={version:crypto.randomUUID(),items,archive};
 const uploaded=[];
 let committed=false;
 try{
  for(const upload of uploads){await env.IMAGES.put('site-announcement/'+upload.key,upload.bytes,{httpMetadata:{contentType:upload.type}});uploaded.push(upload.key)}
  const value=JSON.stringify(next);
  const statement=raw===null?env.DB.prepare('INSERT OR IGNORE INTO app_meta(key,value,updated_at) VALUES(?,?,CURRENT_TIMESTAMP)').bind(KEY,value):env.DB.prepare('UPDATE app_meta SET value=?,updated_at=CURRENT_TIMESTAMP WHERE key=? AND value=?').bind(value,KEY,raw);
  const result=await statement.run();
  if(result.meta.changes!==1)return response({error:'공지 변경 충돌. 새로고침 후 다시 시도하세요.'},409);
  committed=true;
  return response(next);
 }finally{
  if(!committed)await Promise.allSettled(uploaded.map(key=>env.IMAGES.delete('site-announcement/'+key)));
 }
}

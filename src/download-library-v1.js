import {migrateExistingEmoteCredit} from './download-emote-credit-20261214.js';
/* Public download catalogue. Original bytes are kept separate from thumbnails. */
const KEY='site_downloads_v1',MAX=32*1024*1024,PREVIEW_MAX=1024*1024,MAX_ITEMS=500;
const categories=new Set(['wallpaper','gif','emote']);
const idPattern=/^[a-f0-9-]{36}$/i;
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
const clean=(v,n)=>String(v??'').trim().slice(0,n);
const ascii=(b,i,n)=>String.fromCharCode(...b.subarray(i,i+n));
export function inspectImage(b){
 const d=new DataView(b.buffer,b.byteOffset,b.byteLength),n=b.length;
 let type='',width=0,height=0,frames=null,durationMs=null;
 if(n>=24&&[137,80,78,71,13,10,26,10].every((v,i)=>b[i]===v)&&ascii(b,12,4)==='IHDR'){
  type='image/png';width=d.getUint32(16);height=d.getUint32(20);
 }else if(n>=13&&['GIF87a','GIF89a'].includes(ascii(b,0,6))){
  type='image/gif';width=d.getUint16(6,true);height=d.getUint16(8,true);frames=0;durationMs=0;
  let p=13+(b[10]&128?3*(2**((b[10]&7)+1)):0),delay=0,ended=false;
  const skip=()=>{while(p<n){const len=b[p++];if(!len)return true;p+=len;if(p>n)return false}return false};
  while(p<n){const tag=b[p++];if(tag===0x3b){ended=true;break}
   if(tag===0x21){const ext=b[p++];if(ext===0xf9&&p+6<=n&&b[p]===4){delay=d.getUint16(p+2,true)*10}if(!skip())break}
   else if(tag===0x2c){if(p+9>n)break;const flags=b[p+8];p+=9;if(flags&128)p+=3*(2**((flags&7)+1));p++;if(!skip())break;frames++;durationMs+=delay;delay=0}
   else break;
  }
  if(!ended||frames<1)throw Error('GIF 파일을 확인해 주세요.');
 }else if(n>=16&&ascii(b,0,4)==='RIFF'&&ascii(b,8,4)==='WEBP'){
  type='image/webp';const u24=i=>b[i]+256*b[i+1]+65536*b[i+2];const c=ascii(b,12,4);
  if(c==='VP8X'&&n>=30){width=1+u24(24);height=1+u24(27)}
  else if(c==='VP8L'&&n>=25&&b[20]===47){const v=d.getUint32(21,true);width=1+(v&16383);height=1+((v>>>14)&16383)}
  else if(c==='VP8 '&&n>=30&&b[23]===157&&b[24]===1&&b[25]===42){width=d.getUint16(26,true)&16383;height=d.getUint16(28,true)&16383}
 }else if(n>=4&&b[0]===255&&b[1]===216){
  type='image/jpeg';let p=2;while(p+4<=n){if(b[p++]!==255)break;while(b[p]===255)p++;const marker=b[p++];if(marker===217||marker===218||p+2>n)break;const len=d.getUint16(p);if(len<2||p+len>n)break;if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(marker)&&len>=7){height=d.getUint16(p+3);width=d.getUint16(p+5);break}p+=len}
 }
 if(!type||!width||!height||width>24000||height>24000||width*height>160000000)throw Error('지원하지 않는 이미지 형식 또는 해상도입니다.');
 return {type,width,height,frames,durationMs};
}
async function read(env){
 // On the first catalogue access after deployment, persist the approved
 // notice before serving or accepting any further catalogue changes.
 for(let attempt=0;attempt<5;attempt++){
  const row=await env.DB.prepare('SELECT value FROM app_meta WHERE key=?').bind(KEY).first();
  if(!row)return {raw:null,state:{version:'initial',items:[],emoteAiCreditMigration:1}};
  const state=JSON.parse(row.value),next=migrateExistingEmoteCredit(state);
  if(next===state)return {raw:row.value,state};
  if(await commit(env,row.value,next))return {raw:JSON.stringify(next),state:next};
 }
 throw Error('자료실 정보 갱신 충돌. 다시 시도해 주세요.');
}
const publicItem=x=>{const {original,preview,title,...rest}=x;return {...rest,previewUrl:'/media/download-library/'+x.id+'/'+preview+'/preview',originalUrl:'/media/download-library/'+x.id+'/'+original+'/original'}};
const listing=(state,admin)=>({version:state.version,items:state.items.filter(x=>admin||x.visible).map(publicItem)});
async function commit(env,raw,state){
 const value=JSON.stringify(state),q=raw===null?env.DB.prepare('INSERT OR IGNORE INTO app_meta(key,value,updated_at) VALUES(?,?,CURRENT_TIMESTAMP)').bind(KEY,value):env.DB.prepare('UPDATE app_meta SET value=?,updated_at=CURRENT_TIMESTAMP WHERE key=? AND value=?').bind(value,KEY,raw);
 return (await q.run()).meta.changes===1;
}
const objectKey=rev=>'download-library/'+rev;
const fileName=(v,type)=>{const ext={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif'}[type];return (clean(v,150).replace(/[\x00-\x1f\x7f/\\]/g,'_').replace(/\.[^.]+$/,'')||'image')+'.'+ext};
export async function handleDownloadLibrary(request,env,currentAdmin){
 const url=new URL(request.url),path=url.pathname,method=request.method;
 try{
  if(path.startsWith('/media/download-library/')){
   if(!['GET','HEAD'].includes(method))return json({error:'Method not allowed'},405);
   const [, , ,id,rev,kind]=path.split('/');
   if(!idPattern.test(id||'')||!idPattern.test(rev||'')||!['preview','original'].includes(kind)||path.split('/').length!==6)return json({error:'Not found'},404);
   const {state}=await read(env),item=state.items.find(x=>x.id===id&&x[kind]===rev);
   if(!item||(!item.visible&&!await currentAdmin(request,env)))return json({error:'Not found'},404);
   const object=await env.IMAGES.get(objectKey(rev));if(!object)return json({error:'Not found'},404);
   const headers={'content-type':object.httpMetadata?.contentType||'application/octet-stream','content-length':String(object.size),'cache-control':item.visible&&kind==='preview'?'public, max-age=3600':'private, no-store','x-content-type-options':'nosniff','etag':object.httpEtag};
   if(kind==='original'&&url.searchParams.get('download')==='1')headers['content-disposition']="attachment; filename*=UTF-8''"+encodeURIComponent(item.filename).replace(/['()]/g,c=>'%'+c.charCodeAt(0).toString(16));
   return new Response(method==='HEAD'?null:object.body,{headers});
  }
  if(path!=='/api/download-library')return null;
  if(method==='GET'){const admin=url.searchParams.get('admin')==='1';if(admin&&!await currentAdmin(request,env))return json({error:'관리자 로그인이 필요합니다.'},401);return json(listing((await read(env)).state,admin))}
  if(method!=='POST')return json({error:'Method not allowed'},405);
  if(request.headers.get('origin')!==url.origin||request.headers.get('sec-fetch-site')==='cross-site')return json({error:'Invalid origin'},403);
  if(!await currentAdmin(request,env))return json({error:'관리자 로그인이 필요합니다.'},401);
  if(!request.headers.get('content-type')?.startsWith('multipart/form-data'))return json({error:'Multipart required'},415);
  if(Number(request.headers.get('content-length')||0)>MAX+PREVIEW_MAX+65536)return json({error:'파일이 너무 큽니다.'},413);
  const form=await request.formData(),rawMeta=form.get('meta');if(typeof rawMeta!=='string'||rawMeta.length>10000)return json({error:'Invalid metadata'},400);const meta=JSON.parse(rawMeta);
  const {raw,state}=await read(env);
  if(meta.action==='save'&&!meta.id&&idPattern.test(meta.uploadId||'')&&state.items.some(x=>x.id===meta.uploadId))return json(listing(state,true));
  if(meta.version!==state.version)return json({error:'다른 변경사항이 있습니다. 새로고침해 주세요.'},409);
  const items=[...state.items],idx=items.findIndex(x=>x.id===meta.id),old=items[idx],uploaded=[],obsolete=[];
  let committed=false;
  try{
   if(meta.action==='delete'){if(!old)return json({error:'파일을 찾을 수 없습니다.'},404);items.splice(idx,1);obsolete.push(old.original,old.preview)}
   else if(meta.action==='reorder'){
    const order=meta.order;if(!Array.isArray(order)||order.length!==items.length||new Set(order).size!==items.length)return json({error:'Invalid order'},400);
    const byId=new Map(items.map(x=>[x.id,x]));if(order.some(id=>!byId.has(id)))return json({error:'Invalid order'},400);
    items.splice(0,items.length,...order.map(id=>byId.get(id)));
   }
   else if(meta.action==='move'){const to=idx+Number(meta.direction);if(!old||![1,-1].includes(Number(meta.direction))||to<0||to>=items.length)return json({error:'Invalid order'},400);[items[idx],items[to]]=[items[to],items[idx]]}
   else{
    if(meta.action!=='save'||(meta.id&&!old)||!categories.has(meta.category))return json({error:'분류를 확인해 주세요.'},400);
    if(!old&&items.length>=MAX_ITEMS)return json({error:'등록 한도 500개에 도달했습니다.'},400);
    const original=form.get('original'),preview=form.get('preview');
    if(!old&&(!original||!preview))return json({error:'원본 및 미리보기가 필요합니다.'},400);
    const item={...old,id:old?.id||(idPattern.test(meta.uploadId||'')?meta.uploadId:crypto.randomUUID()),category:meta.category,author:clean(meta.author,100),description:clean(meta.description,600),visible:meta.visible===true,createdAt:old?.createdAt||new Date().toISOString()};
    if(original!==null){if(typeof original==='string'||original.size<1||original.size>MAX)throw Error('원본 이미지는 32MiB 이하로 등록해 주세요.');const bytes=new Uint8Array(await original.arrayBuffer()),info=inspectImage(bytes);if(meta.category==='gif'&&info.type!=='image/gif')throw Error('GIF 카테고리는 GIF 파일을 등록해 주세요.');const key=crypto.randomUUID();await env.IMAGES.put(objectKey(key),bytes,{httpMetadata:{contentType:info.type}});uploaded.push(key);if(old)obsolete.push(old.original);Object.assign(item,info,{original:key,filename:fileName(original.name,info.type),size:original.size})}
    if(item.category==='gif'&&item.type!=='image/gif')throw Error('GIF 파일이 필요합니다.');
    if(preview!==null){if(typeof preview==='string'||preview.size<1||preview.size>PREVIEW_MAX)throw Error('미리보기는 1MiB 이하로 등록해 주세요.');const bytes=new Uint8Array(await preview.arrayBuffer()),info=inspectImage(bytes);if(info.type==='image/gif')throw Error('미리보기는 정지 이미지여야 합니다.');const key=crypto.randomUUID();await env.IMAGES.put(objectKey(key),bytes,{httpMetadata:{contentType:info.type}});uploaded.push(key);if(old)obsolete.push(old.preview);item.preview=key;item.previewSize=preview.size}
    if(old)items[idx]=item;else items.unshift(item);
   }
   const next={...state,version:crypto.randomUUID(),items};
   if(!await commit(env,raw,next))return json({error:'저장 충돌. 새로고침 후 다시 시도해 주세요.'},409);
   committed=true;await Promise.allSettled(obsolete.map(k=>env.IMAGES.delete(objectKey(k))));return json(listing(next,true));
  }finally{if(!committed)await Promise.allSettled(uploaded.map(k=>env.IMAGES.delete(objectKey(k))))}
 }catch(error){console.error('Download library',error);return json({error:clean(error?.message||'처리 실패',250)},400)}
}

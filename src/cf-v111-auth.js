import {handleMediaBatch} from './media-batch-v5.js';
import {handleAnnouncements} from './site-announcements-v1.js';
import {handleCareerTimeline} from './career-timeline-edits-v1.js';
import {writeSiteTheme} from './site-default-theme-v1.js';
import appWorker from './cf-v110-steam.js';
import {normalizeCampaigns} from '../assets/content-applications-model-v1.js';
import {readApplicationSnapshots} from './application-snapshot-v1.js';
import {ensureHistoricalCalendarMigration} from './historical-calendar-migration-v1.js';
import {handleArchiveGallery,listPublicProfiles} from './mawang-archive-gallery-v1.js';

const PARTS=['core','contacts','contactMeta','events','posts','miniGames','activity','clipboard','notebook','wardogs'];
const CALENDAR_STARTUP_PARTS=['core','events','contacts','clipboard','activity','notebook','contactMeta'];
const CORE_KEYS=['version','categories','dashboardNoticeUrl','selfContactId','timezones','achievementCards','contentGroups','gameLibrary','contentApplications'];
const WARDOGS_CLASS_IDS=Object.freeze(['assault','medic','recon','support','driver','pilot','unassigned']);
const WARDOGS_CLASS_SET=new Set(WARDOGS_CLASS_IDS);
const WARDOGS_MAX_CARDS=5000;
const SESSION_COOKIE='mws_admin_session';
const SESSION_DAYS=30;
const PBKDF2_ITERATIONS=180000;
const FIRST_ADMIN_USERNAME='majoku0216';
let schemaPromise;

function json(value,status=200,extra={}){
  return new Response(JSON.stringify(value),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff',...extra}});
}
function cleanError(error){return error instanceof Error?error.message:String(error||'Unknown error')}
function nowIso(){return new Date().toISOString()}
function futureIso(days){return new Date(Date.now()+days*86400000).toISOString()}
function normalizeUsername(value){return String(value||'').trim().toLowerCase()}
function validUsername(value){return /^[A-Za-z0-9._-]{3,64}$/.test(String(value||''))}
function validPassword(value){return typeof value==='string'&&value.length>=4&&value.length<=200}
function bytesToHex(bytes){return [...bytes].map(x=>x.toString(16).padStart(2,'0')).join('')}
function randomHex(size=32){const bytes=new Uint8Array(size);crypto.getRandomValues(bytes);return bytesToHex(bytes)}
async function sha256Hex(value){return bytesToHex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(String(value))))) }
async function passwordHash(password,saltHex){
  const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);
  const salt=new Uint8Array((saltHex.match(/../g)||[]).map(x=>parseInt(x,16)));
  const bits=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt,iterations:PBKDF2_ITERATIONS},key,256);
  return bytesToHex(new Uint8Array(bits));
}
function parseCookies(request){
  const out={};
  for(const part of String(request.headers.get('cookie')||'').split(';')){
    const i=part.indexOf('=');if(i<0)continue;const k=part.slice(0,i).trim(),v=part.slice(i+1).trim();if(k)out[k]=v;
  }
  return out;
}
function sessionCookie(token,maxAge=SESSION_DAYS*86400){return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`}
function clearSessionCookie(){return `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`}

async function ensureSchema(env){
  if(!schemaPromise){
    schemaPromise=env.DB.batch([
      env.DB.prepare(`CREATE TABLE IF NOT EXISTS workspace_parts(scope TEXT NOT NULL,part TEXT NOT NULL,data TEXT NOT NULL,version INTEGER NOT NULL DEFAULT 1,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(scope,part))`),
      env.DB.prepare(`CREATE TABLE IF NOT EXISTS image_sources(kind TEXT NOT NULL,item_key TEXT NOT NULL,source_url TEXT,version INTEGER NOT NULL DEFAULT 1,content_type TEXT,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(kind,item_key))`),
      env.DB.prepare(`CREATE TABLE IF NOT EXISTS app_meta(key TEXT PRIMARY KEY,value TEXT NOT NULL,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`),
      env.DB.prepare(`CREATE TABLE IF NOT EXISTS mws_admins(id TEXT PRIMARY KEY,username TEXT NOT NULL UNIQUE,username_norm TEXT NOT NULL UNIQUE,password_hash TEXT NOT NULL,password_salt TEXT NOT NULL,created_at TEXT NOT NULL,updated_at TEXT NOT NULL)`),
      env.DB.prepare(`CREATE TABLE IF NOT EXISTS mws_admin_sessions(token_hash TEXT PRIMARY KEY,admin_id TEXT NOT NULL,created_at TEXT NOT NULL,expires_at TEXT NOT NULL,FOREIGN KEY(admin_id) REFERENCES mws_admins(id) ON DELETE CASCADE)`),
      env.DB.prepare(`CREATE INDEX IF NOT EXISTS idx_mws_admin_sessions_expiry ON mws_admin_sessions(expires_at)`),
      env.DB.prepare(`CREATE TABLE IF NOT EXISTS save_conflict_guard(id INTEGER PRIMARY KEY)`),
      env.DB.prepare(`INSERT OR IGNORE INTO save_conflict_guard(id) VALUES(1)`),
      env.DB.prepare(`CREATE INDEX IF NOT EXISTS idx_workspace_parts_scope ON workspace_parts(scope)`),
      env.DB.prepare("INSERT OR IGNORE INTO workspace_parts(scope,part,data,version,updated_at) VALUES('public','wardogs','{\"schemaVersion\":1,\"cards\":[]}',1,CURRENT_TIMESTAMP)"),
      env.DB.prepare("INSERT OR IGNORE INTO workspace_parts(scope,part,data,version,updated_at) VALUES('admin','wardogs','{\"schemaVersion\":1,\"cards\":[]}',1,CURRENT_TIMESTAMP)"),
    ]).catch(error=>{schemaPromise=undefined;throw error});
  }
  await schemaPromise;
  await ensureHistoricalCalendarMigration(env);
  await ensureBsandongCategoryMigration(env);
}

async function currentAdmin(request,env){
  await ensureSchema(env);
  const token=parseCookies(request)[SESSION_COOKIE];
  if(!token)return null;
  const tokenHash=await sha256Hex(token);
  const row=await env.DB.prepare(`SELECT a.id,a.username,s.expires_at FROM mws_admin_sessions s JOIN mws_admins a ON a.id=s.admin_id WHERE s.token_hash=? LIMIT 1`).bind(tokenHash).first();
  if(!row)return null;
  if(String(row.expires_at)<=nowIso()){
    await env.DB.prepare('DELETE FROM mws_admin_sessions WHERE token_hash=?').bind(tokenHash).run();
    return null;
  }
  return {id:row.id,username:row.username,tokenHash};
}
async function createSession(env,adminId){
  const token=randomHex(32),tokenHash=await sha256Hex(token),created=nowIso(),expires=futureIso(SESSION_DAYS);
  await env.DB.prepare('DELETE FROM mws_admin_sessions WHERE expires_at<=?').bind(created).run();
  await env.DB.prepare('INSERT INTO mws_admin_sessions(token_hash,admin_id,created_at,expires_at) VALUES(?,?,?,?)').bind(tokenHash,adminId,created,expires).run();
  return {token,expires};
}
async function createAdmin(env,username,password){
  const clean=String(username||'').trim(),norm=normalizeUsername(clean);
  if(!validUsername(clean))throw new Error('Admin 아이디는 영문, 숫자, 점, 밑줄, 하이픈으로 3~64자여야 합니다.');
  if(!validPassword(password))throw new Error('비밀번호는 4~200자로 입력해 주세요.');
  const salt=randomHex(16),hash=await passwordHash(password,salt),id=crypto.randomUUID(),now=nowIso();
  await env.DB.prepare('INSERT INTO mws_admins(id,username,username_norm,password_hash,password_salt,created_at,updated_at) VALUES(?,?,?,?,?,?,?)').bind(id,clean,norm,hash,salt,now,now).run();
  return {id,username:clean};
}
async function handleLogin(request,env){
  await ensureSchema(env);
  const body=await request.json().catch(()=>null),username=String(body?.username||'').trim(),password=body?.password;
  if(!validUsername(username)||!validPassword(password))return json({error:'Admin 아이디 또는 비밀번호 형식이 올바르지 않습니다.'},400);
  const norm=normalizeUsername(username);
  let admin=await env.DB.prepare('SELECT id,username,password_hash,password_salt FROM mws_admins WHERE username_norm=? LIMIT 1').bind(norm).first();
  const countRow=await env.DB.prepare('SELECT COUNT(*) AS n FROM mws_admins').first();
  const count=Number(countRow?.n||0);
  let bootstrapped=false;
  if(!admin&&count===0){
    if(norm!==FIRST_ADMIN_USERNAME)return json({error:'최초 Admin 아이디는 Majoku0216으로 로그인해 주세요.'},403);
    try{admin=await createAdmin(env,username,password);bootstrapped=true}catch(error){return json({error:cleanError(error)},400)}
  }
  if(!admin)return json({error:'Admin 아이디 또는 비밀번호가 올바르지 않습니다.'},401);
  if(!bootstrapped){
    const actual=await passwordHash(password,admin.password_salt);
    if(actual!==admin.password_hash)return json({error:'Admin 아이디 또는 비밀번호가 올바르지 않습니다.'},401);
  }
  const session=await createSession(env,admin.id);
  return json({ok:true,authenticated:true,bootstrapped,user:{id:admin.id,username:admin.username}},200,{'set-cookie':sessionCookie(session.token)});
}
async function handleLogout(request,env){
  const token=parseCookies(request)[SESSION_COOKIE];
  if(token){const hash=await sha256Hex(token);await env.DB.prepare('DELETE FROM mws_admin_sessions WHERE token_hash=?').bind(hash).run().catch(()=>{})}
  return json({ok:true},200,{'set-cookie':clearSessionCookie()});
}
async function handleSession(request,env){
  const admin=await currentAdmin(request,env);
  return json(admin?{authenticated:true,user:{id:admin.id,username:admin.username}}:{authenticated:false});
}
async function handleAdminList(request,env){
  const admin=await currentAdmin(request,env);if(!admin)return json({error:'Admin authorization required'},401);
  const {results=[]}=await env.DB.prepare('SELECT id,username,created_at FROM mws_admins ORDER BY created_at ASC').all();
  return json({admins:results});
}
async function handleAdminCreate(request,env){
  const admin=await currentAdmin(request,env);if(!admin)return json({error:'Admin authorization required'},401);
  const body=await request.json().catch(()=>null);
  try{const created=await createAdmin(env,body?.username,body?.password);return json({ok:true,...created},201)}
  catch(error){const msg=cleanError(error);return json({error:/UNIQUE/i.test(msg)?'이미 존재하는 Admin 아이디입니다.':msg},400)}
}

function parseDataImage(value){
  if(typeof value!=='string')return null;const match=/^data:([^;,]+);base64,(.+)$/s.exec(value);if(!match)return null;
  const binary=atob(match[2]),bytes=new Uint8Array(binary.length);for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
  return {contentType:match[1]||'application/octet-stream',bytes};
}
async function shortHash(value){const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(String(value))));return [...hash].slice(0,16).map(x=>x.toString(16).padStart(2,'0')).join('')}
function cleanMediaToken(value){const token=String(value||'').toLowerCase();return /^[a-f0-9]{32}$/.test(token)?token:''}
function tokenFromImageSource(value){const match=/^mws-r2:([a-f0-9]{32})$/i.exec(String(value||''));return match?cleanMediaToken(match[1]):''}
const CONTACT_MEDIA_REVISION='2';
function mediaUrl(kind,key,version=1,token=''){const safe=cleanMediaToken(token),revision=kind==='contact'?`&r=${CONTACT_MEDIA_REVISION}`:'';return `/media/${kind}/${encodeURIComponent(key)}?v=${Math.max(1,Number(version)||1)}${safe?`&h=${safe}`:''}${revision}`}
function r2Key(kind,key){return kind==='contact'?`contacts/${key}`:`workspace/${key}`}
function r2VersionedKey(kind,key,version,token=''){const safe=cleanMediaToken(token);return `${r2Key(kind,key)}/v${Math.max(1,Number(version)||1)}${safe?`-${safe}`:''}`}
async function currentImageRecord(env,kind,key){return await env.DB.prepare('SELECT version,source_url FROM image_sources WHERE kind=? AND item_key=?').bind(kind,key).first()}
async function currentImageVersion(env,kind,key){const row=await currentImageRecord(env,kind,key);return Number(row?.version)||0}
async function storeDataImage(env,kind,key,dataUrl,authoritative=true,saveContext=null){
  const parsed=parseDataImage(dataUrl);if(!parsed)return dataUrl;const current=await currentImageRecord(env,kind,key),existing=Number(current?.version)||0,existingToken=tokenFromImageSource(current?.source_url);if(!authoritative&&existing>0)return mediaUrl(kind,key,existing,existingToken);
  const version=existing>0?existing+1:1,token=cleanMediaToken(crypto.randomUUID().replace(/-/g,''));
  await env.IMAGES.put(r2VersionedKey(kind,key,version,token),parsed.bytes,{httpMetadata:{contentType:parsed.contentType},customMetadata:{mwsVersion:String(version),source:'mws-upload'}});
  const statement=env.DB.prepare(`INSERT INTO image_sources(kind,item_key,source_url,version,content_type,updated_at) VALUES(?,?,?,?,?,CURRENT_TIMESTAMP) ON CONFLICT(kind,item_key) DO UPDATE SET source_url=excluded.source_url,version=excluded.version,content_type=excluded.content_type,updated_at=CURRENT_TIMESTAMP`).bind(kind,key,`mws-r2:${token}`,version,parsed.contentType);
  if(saveContext?.statements)saveContext.statements.push(statement);else await statement.run();
  return mediaUrl(kind,key,version,token);
}

const CONTACT_REMOTE_IMAGE_MAX_BYTES=8*1024*1024;
const CONTACT_REMOTE_IMAGE_HOSTS=new Set(['profile.img.sooplive.co.kr']);
function trustedRemoteContactImageUrl(value){
  const raw=String(value||'').trim();if(!raw||!/^https:\/\//i.test(raw))return '';
  try{const url=new URL(raw);return CONTACT_REMOTE_IMAGE_HOSTS.has(url.hostname.toLowerCase())?url.href:''}catch(_){return ''}
}
function detectContactImageContentType(bytes){
  if(bytes.length>=8&&bytes[0]===0x89&&bytes[1]===0x50&&bytes[2]===0x4e&&bytes[3]===0x47&&bytes[4]===0x0d&&bytes[5]===0x0a&&bytes[6]===0x1a&&bytes[7]===0x0a)return 'image/png';
  if(bytes.length>=3&&bytes[0]===0xff&&bytes[1]===0xd8&&bytes[2]===0xff)return 'image/jpeg';
  if(bytes.length>=12&&String.fromCharCode(...bytes.slice(0,4))==='RIFF'&&String.fromCharCode(...bytes.slice(8,12))==='WEBP')return 'image/webp';
  if(bytes.length>=6&&/^GIF8[79]a$/.test(String.fromCharCode(...bytes.slice(0,6))))return 'image/gif';
  if(bytes.length>=2&&bytes[0]===0x42&&bytes[1]===0x4d)return 'image/bmp';
  return '';
}
async function storeRemoteContactImage(env,key,remoteUrl,saveContext=null){
  const source=trustedRemoteContactImageUrl(remoteUrl);if(!source)return remoteUrl;
  let response;
  try{response=await fetch(source,{headers:{accept:'image/webp,image/png,image/jpeg,image/gif,image/*;q=0.8','user-agent':'MawangScheduler/1.6.21'}})}catch(error){console.warn('Remote contact image fetch failed',{key,error:String(error)});return remoteUrl}
  if(!response.ok){try{await response.body?.cancel()}catch(_){};console.warn('Remote contact image fetch returned non-OK',{key,status:response.status});return remoteUrl}
  const declared=Math.max(0,Number(response.headers.get('content-length'))||0);
  if(declared>CONTACT_REMOTE_IMAGE_MAX_BYTES){try{await response.body?.cancel()}catch(_){};console.warn('Remote contact image is too large',{key,declared});return remoteUrl}
  let buffer;
  try{buffer=await response.arrayBuffer()}catch(error){console.warn('Remote contact image body read failed',{key,error:String(error)});return remoteUrl}
  if(!buffer.byteLength||buffer.byteLength>CONTACT_REMOTE_IMAGE_MAX_BYTES){console.warn('Remote contact image body size rejected',{key,size:buffer.byteLength});return remoteUrl}
  const bytes=new Uint8Array(buffer),contentType=detectContactImageContentType(bytes);
  if(!contentType){console.warn('Remote contact image signature rejected',{key});return remoteUrl}
  const current=await currentImageRecord(env,'contact',key),existing=Number(current?.version)||0;
  const version=existing>0?existing+1:1,token=cleanMediaToken(crypto.randomUUID().replace(/-/g,''));
  await env.IMAGES.put(r2VersionedKey('contact',key,version,token),bytes,{httpMetadata:{contentType},customMetadata:{mwsVersion:String(version),source:'mws-remote-profile'}});
  const statement=env.DB.prepare(`INSERT INTO image_sources(kind,item_key,source_url,version,content_type,updated_at) VALUES('contact',?,?,?,?,CURRENT_TIMESTAMP) ON CONFLICT(kind,item_key) DO UPDATE SET source_url=excluded.source_url,version=excluded.version,content_type=excluded.content_type,updated_at=CURRENT_TIMESTAMP`).bind(key,`mws-r2:${token}`,version,contentType);
  if(saveContext?.statements)saveContext.statements.push(statement);else await statement.run();
  return mediaUrl('contact',key,version,token);
}
async function migrateTrustedRemoteContactRefs(env,raw){
  const contacts=Array.isArray(raw)?structuredClone(raw):[];
  let migrated=0;
  for(const item of contacts){
    if(!item||typeof item!=='object')continue;
    const id=String(item.id||'').trim(),source=trustedRemoteContactImageUrl(item.image);
    if(!id||!source)continue;
    const managed=await storeRemoteContactImage(env,id,source);
    if(String(managed||'').startsWith('/media/contact/')){item.image=managed;migrated++}
  }
  return {contacts,migrated};
}
async function canonicalizeManagedContactRefs(env,raw){
  const contacts=Array.isArray(raw)?structuredClone(raw):[];
  const managed=contacts.filter(item=>item&&typeof item==='object'&&String(item.id||'').trim()&&String(item.image||'').startsWith('/media/contact/'));
  if(!managed.length)return {contacts,canonicalized:0};
  const {results=[]}=await env.DB.prepare("SELECT item_key,version,source_url FROM image_sources WHERE kind='contact'").all();
  const registry=new Map(results.map(row=>[String(row.item_key||''),row]));
  let canonicalized=0;
  for(const item of managed){
    const id=String(item.id||'').trim(),record=registry.get(id);if(!record)continue;
    const expected=mediaUrl('contact',id,Math.max(1,Number(record.version)||1),tokenFromImageSource(record.source_url));
    if(item.image!==expected){item.image=expected;canonicalized++}
  }
  return {contacts,canonicalized};
}
async function canonicalManagedContactUrl(env,id,fallback=''){
  const record=await currentImageRecord(env,'contact',id);if(!record)return fallback;
  return mediaUrl('contact',id,Math.max(1,Number(record.version)||1),tokenFromImageSource(record.source_url));
}

async function recoverContactImageRefs(env,raw){
  const contacts=Array.isArray(raw)?structuredClone(raw):[];
  const missing=contacts.filter(item=>item&&typeof item==='object'&&String(item.id||'').trim()&&!String(item.image||'').trim());
  if(!missing.length)return {contacts,recovered:0};
  const {results=[]}=await env.DB.prepare("SELECT item_key,version,source_url FROM image_sources WHERE kind='contact'").all();
  const registry=new Map(results.map(row=>[String(row.item_key||''),row]));
  let recovered=0;
  for(const item of missing){
    const id=String(item.id||'').trim(),record=registry.get(id);
    if(!record)continue;
    const version=Math.max(1,Number(record.version)||1),token=tokenFromImageSource(record.source_url);
    item.image=mediaUrl('contact',id,version,token);
    recovered++;
  }
  return {contacts,recovered};
}
function isLegacyR2ContactUrl(env,value){
  const raw=String(value||'').trim(),base=String(env.MWS_R2_PUBLIC_BASE_URL||'').trim();
  if(!raw||!base||!/^https?:\/\//i.test(raw))return false;
  try{return new URL(raw).origin===new URL(base).origin}catch(_){return false}
}
async function canonicalizeLegacyR2ContactRefs(env,raw){
  const contacts=Array.isArray(raw)?structuredClone(raw):[];
  const legacy=contacts.filter(item=>item&&typeof item==='object'&&String(item.id||'').trim()&&isLegacyR2ContactUrl(env,item.image));
  if(!legacy.length)return {contacts,canonicalized:0};
  const {results=[]}=await env.DB.prepare("SELECT item_key,version,source_url FROM image_sources WHERE kind='contact'").all();
  const registry=new Map(results.map(row=>[String(row.item_key||''),row]));
  let canonicalized=0;
  for(const item of legacy){
    const id=String(item.id||'').trim(),record=registry.get(id),version=Math.max(1,Number(record?.version)||1),token=tokenFromImageSource(record?.source_url);
    item.image=mediaUrl('contact',id,version,token);
    canonicalized++;
  }
  return {contacts,canonicalized};
}
async function preserveContactImagesForSave(env,raw){
  const incoming=Array.isArray(raw)?structuredClone(raw):[];
  const previousRow=await env.DB.prepare("SELECT data FROM workspace_parts WHERE scope='public' AND part='contacts'").first();
  let previous=[];try{previous=JSON.parse(previousRow?.data||'[]')}catch(_){}
  const previousById=new Map((Array.isArray(previous)?previous:[]).filter(Boolean).map(item=>[String(item.id||''),item]));
  for(const item of incoming){
    if(!item||typeof item!=='object'||String(item.image||'').trim())continue;
    const old=previousById.get(String(item.id||''));
    if(old&&typeof old.image==='string'&&old.image.trim())item.image=old.image;
  }
  return (await recoverContactImageRefs(env,incoming)).contacts;
}
let contactImageRepairPromise;
async function repairStoredContactImageRefs(env){
  if(contactImageRepairPromise)return contactImageRepairPromise;
  contactImageRepairPromise=(async()=>{
    const row=await env.DB.prepare("SELECT data,version FROM workspace_parts WHERE scope='public' AND part='contacts'").first();
    if(!row)return {recovered:0,version:0};
    let current=[];try{current=JSON.parse(row.data||'[]')}catch(_){return {recovered:0,version:Number(row.version)||0}}
    const recovered=await recoverContactImageRefs(env,current);
    const legacy=await canonicalizeLegacyR2ContactRefs(env,recovered.contacts);
    const remote=await migrateTrustedRemoteContactRefs(env,legacy.contacts);
    const managed=await canonicalizeManagedContactRefs(env,remote.contacts);
    const changed=recovered.recovered+legacy.canonicalized+remote.migrated+managed.canonicalized;
    if(!changed)return {recovered:0,legacyCanonicalized:0,remoteMigrated:0,managedCanonicalized:0,version:Number(row.version)||0};
    const currentVersion=Math.max(0,Number(row.version)||0),nextVersion=Math.max(1,currentVersion+1),text=JSON.stringify(managed.contacts);
    const statements=[
      env.DB.prepare("INSERT INTO save_conflict_guard(id) SELECT 1 WHERE COALESCE((SELECT version FROM workspace_parts WHERE scope='public' AND part='contacts'),0)<>?").bind(currentVersion),
      env.DB.prepare("INSERT INTO workspace_parts(scope,part,data,version,updated_at) VALUES('public','contacts',?,?,CURRENT_TIMESTAMP) ON CONFLICT(scope,part) DO UPDATE SET data=excluded.data,version=excluded.version,updated_at=CURRENT_TIMESTAMP").bind(text,nextVersion),
      env.DB.prepare("INSERT INTO workspace_parts(scope,part,data,version,updated_at) VALUES('admin','contacts',?,?,CURRENT_TIMESTAMP) ON CONFLICT(scope,part) DO UPDATE SET data=excluded.data,version=excluded.version,updated_at=CURRENT_TIMESTAMP").bind(text,nextVersion)
    ];
    await env.DB.batch(statements);
    console.log('Repaired contact image references',{recovered:recovered.recovered,legacyCanonicalized:legacy.canonicalized,remoteMigrated:remote.migrated,managedCanonicalized:managed.canonicalized,version:nextVersion});
    return {recovered:recovered.recovered,legacyCanonicalized:legacy.canonicalized,remoteMigrated:remote.migrated,managedCanonicalized:managed.canonicalized,version:nextVersion};
  })().catch(error=>{contactImageRepairPromise=undefined;throw error});
  return contactImageRepairPromise;
}

function normalizeWardogsPart(raw){
  const src=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{};
  const now=nowIso(),seen=new Set(),cards=[];
  const input=Array.isArray(src.cards)?src.cards.slice(0,WARDOGS_MAX_CARDS):[];
  for(let index=0;index<input.length;index++){
    const item=input[index];
    if(!item||typeof item!=='object'||Array.isArray(item))continue;
    const contactId=String(item.contactId||'').trim().slice(0,160);
    const classId=String(item.classId||'').trim().toLowerCase();
    if(!contactId||!WARDOGS_CLASS_SET.has(classId))continue;
    let id=String(item.id||'').trim().slice(0,160);
    if(!id||seen.has(id))id=crypto.randomUUID();
    seen.add(id);
    const portraitImageId=String(item.portraitImageId||'').trim().slice(0,160);
    const requestedPortraitSource=String(item.portraitSource||'contact').trim().toLowerCase();
    const portraitSource=requestedPortraitSource==='custom'&&portraitImageId?'custom':'contact';
    const portraitPositionX=Math.min(100,Math.max(0,Number.isFinite(Number(item.portraitPositionX))?Number(item.portraitPositionX):50));
    const portraitPositionY=Math.min(100,Math.max(0,Number.isFinite(Number(item.portraitPositionY))?Number(item.portraitPositionY):50));
    const portraitScale=Math.min(3,Math.max(0.25,Number.isFinite(Number(item.portraitScale))?Number(item.portraitScale):1));
    cards.push({
      id,
      contactId,
      classId,
      imageId:String(item.imageId||'').trim().slice(0,160),
      portraitSource,
      portraitImageId,
      portraitPositionX,
      portraitPositionY,
      portraitScale,
      order:Math.max(0,Math.floor(Number(item.order??index)||0)),
      active:item.active!==false,
      createdAt:String(item.createdAt||now).slice(0,64),
      updatedAt:String(item.updatedAt||item.createdAt||now).slice(0,64)
    });
  }
  const normalized=[];
  for(const classId of WARDOGS_CLASS_IDS){
    const group=cards.filter(card=>card.classId===classId).sort((a,b)=>a.order-b.order||a.createdAt.localeCompare(b.createdAt)||a.id.localeCompare(b.id));
    group.forEach((card,order)=>normalized.push({...card,order}));
  }
  return {schemaVersion:1,cards:normalized};
}

async function externalizePart(env,part,raw,saveContext=null){
  if(part==='core'){
    const src=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{},out={};for(const key of CORE_KEYS)if(Object.prototype.hasOwnProperty.call(src,key))out[key]=key==='contentApplications'?normalizeCampaigns(src[key]):src[key];return out;
  }
  if(part==='contacts'){
    const out=[];for(const original of Array.isArray(raw)?raw:[]){const item=original&&typeof original==='object'?structuredClone(original):original;if(!item||typeof item!=='object'){out.push(item);continue}const id=String(item.id||'').trim();if(id&&parseDataImage(item.image))item.image=await storeDataImage(env,'contact',id,item.image,true,saveContext);else if(id&&trustedRemoteContactImageUrl(item.image))item.image=await storeRemoteContactImage(env,id,item.image,saveContext);else if(id&&String(item.image||'').startsWith('/media/contact/'))item.image=await canonicalManagedContactUrl(env,id,item.image);out.push(item)}return out;
  }
  if(part==='contactMeta'){
    const out=raw&&typeof raw==='object'&&!Array.isArray(raw)?structuredClone(raw):{},banners=out.contactTagBanners&&typeof out.contactTagBanners==='object'&&!Array.isArray(out.contactTagBanners)?out.contactTagBanners:{};
    for(const [bannerKey,value] of Object.entries(banners))if(parseDataImage(value))banners[bannerKey]=await storeDataImage(env,'workspace',`tag-${await shortHash(bannerKey)}`,value,true,saveContext);
    out.contactTagBanners=banners;const emoticons=Array.isArray(out.emoticons)?out.emoticons:[];
    for(let i=0;i<emoticons.length;i++){const item=emoticons[i];if(!item||typeof item!=='object')continue;if(parseDataImage(item.src)){const seed=String(item.id||item.name||`item-${i+1}`);item.src=await storeDataImage(env,'workspace',`emoticon-${await shortHash(seed)}`,item.src,true,saveContext)}}out.emoticons=emoticons;return out;
  }
  if(part==='miniGames'){
    const games=raw&&typeof raw==='object'&&!Array.isArray(raw)?structuredClone(raw):{};
    for(const [gameKey,game] of Object.entries(games)){if(!game||typeof game!=='object'||!Array.isArray(game.players))continue;for(let i=0;i<game.players.length;i++){const player=game.players[i];if(!player||typeof player!=='object'||!parseDataImage(player.image))continue;const contactId=String(player.contactId||'').trim();if(contactId)player.image=await storeDataImage(env,'contact',contactId,player.image,false,saveContext);else player.image=await storeDataImage(env,'workspace',`mini-${await shortHash(`${gameKey}:${player.id||player.name||i+1}`)}`,player.image,true,saveContext)}}return games;
  }
  if(part==='posts')return (Array.isArray(raw)?raw:[]).map(post=>{const out=post&&typeof post==='object'?structuredClone(post):post;if(out&&typeof out==='object')for(const key of ['sourceContent','sourcePhotos','sourceAuthor','sourceAuthorId','sourceRegDate','sourceViewCount','sourceUrl'])delete out[key];return out});
  if(part==='events')return Array.isArray(raw)?raw:[];
  if(part==='activity'){const src=raw&&typeof raw==='object'?raw:{};return {collaborations:Array.isArray(src.collaborations)?src.collaborations:[],todayPeopleByDate:src.todayPeopleByDate&&typeof src.todayPeopleByDate==='object'?src.todayPeopleByDate:{},todayPeopleManualByDate:src.todayPeopleManualByDate&&typeof src.todayPeopleManualByDate==='object'?src.todayPeopleManualByDate:{},targetList:Array.isArray(src.targetList)?src.targetList:[]}}
  if(part==='notebook'){const src=raw&&typeof raw==='object'?raw:{};return {memos:Array.isArray(src.memos)?src.memos:[],favoriteFolders:Array.isArray(src.favoriteFolders)?src.favoriteFolders:[],patchNotes:Array.isArray(src.patchNotes)?src.patchNotes:[],suggestions:Array.isArray(src.suggestions)?src.suggestions:[]}}
  if(part==='clipboard'){const src=raw&&typeof raw==='object'?raw:{};return {scheduleClipboard:Array.isArray(src.scheduleClipboard)?src.scheduleClipboard:[]}}
  if(part==='wardogs')return normalizeWardogsPart(raw);
  return raw??null;
}
async function handleSave(request,env){
  const admin=await currentAdmin(request,env);if(!admin)return json({error:'Admin authorization required'},401);await ensureSchema(env);
  const body=await request.json().catch(()=>null);if(!body?.parts||typeof body.parts!=='object'||Array.isArray(body.parts))return json({error:'parts must be an object'},400);
  const expectedVersions=body?.versions;if(!expectedVersions||typeof expectedVersions!=='object'||Array.isArray(expectedVersions))return json({error:'저장 기준 버전이 없습니다. 새로고침 후 다시 시도해 주세요.'},409);
  const entries=Object.entries(body.parts);
  for(const [part] of entries){if(!PARTS.includes(part))return json({error:`Invalid part: ${part}`},400);const expected=Number(expectedVersions[part]);if(!Number.isInteger(expected)||expected<0)return json({error:`${part} 저장 기준 버전이 올바르지 않습니다. 새로고침 후 다시 시도해 주세요.`},409)}
  const versions={},normalized={},staged=[],mediaContext={statements:[]};
  for(const [part,raw] of entries){
    let source=raw;
    if(part==='core'&&raw&&typeof raw==='object'&&!Array.isArray(raw)&&(!Object.prototype.hasOwnProperty.call(raw,'achievementCards')||!Object.prototype.hasOwnProperty.call(raw,'contentApplications'))){
      const previousRow=await env.DB.prepare("SELECT data FROM workspace_parts WHERE scope='public' AND part='core'").first();
      let previousCore={};try{previousCore=JSON.parse(previousRow?.data||'{}')}catch(_){}
      source={...raw};
      if(!Object.prototype.hasOwnProperty.call(raw,'achievementCards'))source.achievementCards=Array.isArray(previousCore?.achievementCards)?previousCore.achievementCards:[];
      // Older open tabs don't know this field. Don't erase their newer shared records.
      if(!Object.prototype.hasOwnProperty.call(raw,'contentApplications')&&Array.isArray(previousCore?.contentApplications))source.contentApplications=previousCore.contentApplications;
    }
    if(part==='contacts')source=await preserveContactImagesForSave(env,source);
    const value=await externalizePart(env,part,source,mediaContext);
    const current=await env.DB.prepare('SELECT version FROM workspace_parts WHERE scope=? AND part=?').bind('public',part).first();
    const version=Math.max(1,Number(current?.version)||0)+1,text=JSON.stringify(value??null);
    staged.push({part,value,version,text});versions[part]=version;normalized[part]=value;
  }
  const statements=[];
  for(const {part} of staged){
    const expected=Number(expectedVersions[part]);
    statements.push(env.DB.prepare(`INSERT INTO save_conflict_guard(id) SELECT 1 WHERE COALESCE((SELECT version FROM workspace_parts WHERE scope='public' AND part=?),0)<>?`).bind(part,expected));
  }
  statements.push(...mediaContext.statements);
  for(const {part,version,text} of staged){
    statements.push(
      env.DB.prepare(`INSERT INTO workspace_parts(scope,part,data,version,updated_at) VALUES('public',?,?,?,CURRENT_TIMESTAMP) ON CONFLICT(scope,part) DO UPDATE SET data=excluded.data,version=excluded.version,updated_at=CURRENT_TIMESTAMP`).bind(part,text,version),
      env.DB.prepare(`INSERT INTO workspace_parts(scope,part,data,version,updated_at) VALUES('admin',?,?,?,CURRENT_TIMESTAMP) ON CONFLICT(scope,part) DO UPDATE SET data=excluded.data,version=excluded.version,updated_at=CURRENT_TIMESTAMP`).bind(part,text,version),
    );
  }
  if(statements.length){
    try{await env.DB.batch(statements)}
    catch(error){
      const conflicts=[];
      for(const {part} of staged){
        const row=await env.DB.prepare('SELECT version FROM workspace_parts WHERE scope=? AND part=?').bind('public',part).first();
        const current=Number(row?.version)||0,expected=Number(expectedVersions[part]);
        if(current!==expected)conflicts.push({part,expected,current});
      }
      if(conflicts.length)return json({error:'다른 Admin 또는 다른 화면에서 데이터가 먼저 변경되었습니다. 새로고침 후 다시 시도해 주세요.',conflicts},409);
      throw error;
    }
  }
  return json({versions,normalized,savedBy:admin.id});
}
async function handleManifest(env){await ensureSchema(env);await repairStoredContactImageRefs(env);const {results=[]}=await env.DB.prepare("SELECT part,version FROM workspace_parts WHERE scope='public' ORDER BY part").all();const parts={};for(const row of results)parts[row.part]=Number(row.version)||1;return json({parts,scope:'public',cacheSchemaVersion:3,backend:'cloudflare-d1'})}
// A single consistent read replaces the manifest -> per-part request waterfall.
// Known versions are only bandwidth hints: the client verifies its actual cache.
async function handleCalendarStartup(request,env){
  let known={};try{const raw=new URL(request.url).searchParams.get('known')||'';if(raw.length<=2048)known=JSON.parse(raw)||{}}catch(_){}
  await ensureSchema(env);await repairStoredContactImageRefs(env);
  const versionHints=CALENDAR_STARTUP_PARTS.map(p=>Number.isSafeInteger(known[p])&&known[p]>=0?known[p]:-1);
  const cases=CALENDAR_STARTUP_PARTS.map(p=>`WHEN '${p}' THEN CASE WHEN version<>? THEN data END`).join(' ');
  const {results=[]}=await env.DB.prepare(`SELECT part,version,CASE part ${cases} END AS data FROM workspace_parts WHERE scope='public' ORDER BY part`).bind(...versionHints).all();
  const versions={},parts={};
  for(const row of results){const version=Number(row.version)||1;versions[row.part]=version;if(CALENDAR_STARTUP_PARTS.includes(row.part)&&row.data!==null&&row.data!==undefined){try{parts[row.part]={part:row.part,version,data:JSON.parse(row.data)}}catch(_){return json({error:'Stored data is invalid'},500)}}}
  const [applicationSnapshots,profiles]=await Promise.all([readApplicationSnapshots(env).catch(()=>[]),listPublicProfiles(env.IMAGES).catch(()=>null)]);
  return json({manifest:{parts:versions,scope:'public',cacheSchemaVersion:3,backend:'cloudflare-d1'},parts,applicationSnapshots,profiles});
}
async function handlePart(env,part){if(!PARTS.includes(part))return json({error:'Invalid part'},400);await ensureSchema(env);if(part==='contacts')await repairStoredContactImageRefs(env);const row=await env.DB.prepare("SELECT part,version,data FROM workspace_parts WHERE scope='public' AND part=?").bind(part).first();if(!row)return json({error:'Part not found'},404);let data;try{data=JSON.parse(row.data)}catch(_){return json({error:'Stored data is invalid'},500)}return json({part:row.part,version:Number(row.version)||1,data})}
// Read exactly the same public rows exposed by /api/parts/:part.
async function handlePartsBatch(request,env){
  const raw=new URL(request.url).searchParams.get('parts')||'',parts=raw.split(',');
  if(!raw||parts.length>PARTS.length||new Set(parts).size!==parts.length||parts.some(part=>!PARTS.includes(part)))return json({error:'Invalid parts'},400);
  await ensureSchema(env);if(parts.includes('contacts'))await repairStoredContactImageRefs(env);
  const placeholders=parts.map(()=>'?').join(',');
  const {results=[]}=await env.DB.prepare(`SELECT part,version,data FROM workspace_parts WHERE scope='public' AND part IN (${placeholders})`).bind(...parts).all();
  const found=new Map(results.map(row=>[row.part,row])),out={};
  for(const part of parts){
    const row=found.get(part);
    if(!row){out[part]={status:404,error:'Part not found'};continue}
    try{out[part]={status:200,row:{part,version:Number(row.version)||1,data:JSON.parse(row.data)}}}
    catch(_){out[part]={status:500,error:'Stored data is invalid'}}
  }
  return json({results:out});
}
async function handleBootstrap(env){await ensureSchema(env);await repairStoredContactImageRefs(env);const {results=[]}=await env.DB.prepare("SELECT part,version,data FROM workspace_parts WHERE scope='public' ORDER BY part").all();const parts={},versions={};for(const row of results){let data=null;try{data=JSON.parse(row.data)}catch(_){}const version=Number(row.version)||1;versions[row.part]=version;parts[row.part]={part:row.part,version,data}}return json({backend:'cloudflare-d1-r2',mode:'mawang-scheduler-v1.1',build:'Mawang Scheduler v.1.1.0',cacheSchemaVersion:3,manifest:{parts:versions,scope:'public',cacheSchemaVersion:3,backend:'cloudflare-d1'},parts})}
async function handleMedia(request,env,kind,key){if(!['contact','workspace'].includes(kind)||!/^[A-Za-z0-9_-]{1,160}$/.test(key))return new Response('Invalid media key',{status:400});const url=new URL(request.url),requested=Math.max(0,Number(url.searchParams.get('v'))||0),explicitToken=cleanMediaToken(url.searchParams.get('h'));let object=explicitToken&&requested?await env.IMAGES.get(r2VersionedKey(kind,key,requested,explicitToken)):null;const exactVersion=Boolean(object&&explicitToken&&requested);if(!object&&!explicitToken){const current=await currentImageRecord(env,kind,key),currentVersion=Number(current?.version)||0,currentToken=tokenFromImageSource(current?.source_url);if(currentToken&&(!requested||requested===currentVersion))object=await env.IMAGES.get(r2VersionedKey(kind,key,currentVersion,currentToken))}let exactLegacy=false;if(!object&&requested){object=await env.IMAGES.get(r2VersionedKey(kind,key,requested));exactLegacy=Boolean(object&&!explicitToken&&!url.searchParams.has('h'))}if(!object)object=await env.IMAGES.get(r2Key(kind,key));if(!object)return new Response('Not found',{status:404,headers:{'cache-control':'public, max-age=30'}});const headers=new Headers();object.writeHttpMetadata(headers);headers.set('etag',object.httpEtag);headers.set('x-content-type-options','nosniff');if(url.searchParams.has('v')){headers.set('cache-control','public, max-age=31536000, immutable');headers.set('x-mws-image-policy','original-bytes-no-reencode');if(exactVersion)headers.set('x-mws-cache-version',String(requested)+'-'+explicitToken);else if(exactLegacy&&kind==='contact')headers.set('x-mws-cache-version','legacy-'+requested);else if(url.searchParams.has('h'))headers.set('cache-control','no-store');else headers.set('cache-control','public, max-age=300')}else headers.set('cache-control','public, max-age=300, stale-while-revalidate=86400');return new Response(object.body,{headers})}

const ACHIEVEMENT_MEDIA_MAX_BYTES=32*1024*1024;
function validAchievementMediaId(value){return /^[A-Za-z0-9_-]{1,160}$/.test(String(value||''))}
function achievementMediaKey(id){return `achievements/${id}`}
async function handleAchievementMediaRead(request,env,id){
  if(!validAchievementMediaId(id))return new Response('Invalid achievement media id',{status:400});
  const object=await env.IMAGES.get(achievementMediaKey(id));
  if(!object)return new Response('Not found',{status:404});
  const headers=new Headers();
  object.writeHttpMetadata(headers);
  headers.set('etag',object.httpEtag);
  headers.set('x-content-type-options','nosniff');
  headers.set('cache-control','public, max-age=31536000, immutable');
  headers.set('content-length',String(object.size||0));
  return new Response(request.method==='HEAD'?null:object.body,{status:200,headers});
}
async function handleAchievementMediaWrite(request,env,id){
  if(!validAchievementMediaId(id))return json({error:'Invalid achievement media id'},400);
  const admin=await currentAdmin(request,env);if(!admin)return json({error:'Admin authorization required'},401);
  if(request.method==='DELETE'){
    await env.IMAGES.delete(achievementMediaKey(id));
    return json({ok:true,id,deleted:true});
  }
  const type=String(request.headers.get('content-type')||'').split(';')[0].trim().toLowerCase();
  if(!type.startsWith('image/'))return json({error:'Achievement media must be an image'},415);
  const declared=Number(request.headers.get('content-length'))||0;
  if(declared>ACHIEVEMENT_MEDIA_MAX_BYTES)return json({error:'Achievement media exceeds 32MB'},413);
  const bytes=await request.arrayBuffer();
  if(bytes.byteLength<1)return json({error:'Achievement media is empty'},400);
  if(bytes.byteLength>ACHIEVEMENT_MEDIA_MAX_BYTES)return json({error:'Achievement media exceeds 32MB'},413);
  await env.IMAGES.put(achievementMediaKey(id),bytes,{httpMetadata:{contentType:type},customMetadata:{source:'achievement-card',uploadedBy:String(admin.id||'')}});
  return json({ok:true,id,size:bytes.byteLength,contentType:type});
}

const WARDOGS_MEDIA_MAX_BYTES=32*1024*1024;
function validWardogsMediaId(value){return /^[A-Za-z0-9_-]{1,160}$/.test(String(value||''))}
function wardogsMediaKey(id){return `wardogs/${id}`}
async function handleWardogsMediaRead(request,env,id){
  if(!validWardogsMediaId(id))return new Response('Invalid WARDOGS media id',{status:400});
  const object=await env.IMAGES.get(wardogsMediaKey(id));
  if(!object)return new Response('Not found',{status:404});
  const headers=new Headers();
  object.writeHttpMetadata(headers);
  headers.set('etag',object.httpEtag);
  headers.set('x-content-type-options','nosniff');
  headers.set('cache-control','public, max-age=31536000, immutable');
  headers.set('content-length',String(object.size||0));
  headers.set('x-mws-image-policy','original-bytes-no-reencode');
  return new Response(request.method==='HEAD'?null:object.body,{status:200,headers});
}
async function handleWardogsMediaWrite(request,env,id){
  if(!validWardogsMediaId(id))return json({error:'Invalid WARDOGS media id'},400);
  const admin=await currentAdmin(request,env);if(!admin)return json({error:'Admin authorization required'},401);
  if(request.method==='DELETE'){
    await env.IMAGES.delete(wardogsMediaKey(id));
    return json({ok:true,id,deleted:true});
  }
  const type=String(request.headers.get('content-type')||'').split(';')[0].trim().toLowerCase();
  if(!type.startsWith('image/'))return json({error:'WARDOGS media must be an image'},415);
  const declared=Number(request.headers.get('content-length'))||0;
  if(declared>WARDOGS_MEDIA_MAX_BYTES)return json({error:'WARDOGS media exceeds 32MB'},413);
  const bytes=await request.arrayBuffer();
  if(bytes.byteLength<1)return json({error:'WARDOGS media is empty'},400);
  if(bytes.byteLength>WARDOGS_MEDIA_MAX_BYTES)return json({error:'WARDOGS media exceeds 32MB'},413);
  await env.IMAGES.put(wardogsMediaKey(id),bytes,{httpMetadata:{contentType:type},customMetadata:{source:'wardogs-card',uploadedBy:String(admin.id||'')}});
  return json({ok:true,id,size:bytes.byteLength,contentType:type});
}

export default{
  async fetch(request,env,ctx){
    try{
      const url=new URL(request.url),path=url.pathname;
      if(path==='/api/career-timeline'||path.startsWith('/media/career-timeline/'))return await handleCareerTimeline(request,env,currentAdmin,ensureSchema);
      if(path==='/api/site-announcements'||path.startsWith('/media/site-announcement/'))return handleAnnouncements(request,env,currentAdmin);
      if(path.startsWith('/api/mawang-gallery')||path==='/api/mawang-profile'||path.startsWith('/api/mawang-profile/')||path.startsWith('/media/mawang-archive/')||path.startsWith('/media/mawang-profile/')){
        const gallery=await handleArchiveGallery(request,env,currentAdmin);if(gallery)return gallery;
      }
      if(path==='/api/auth/login'&&request.method==='POST')return handleLogin(request,env);
      if(path==='/api/auth/logout'&&request.method==='POST')return handleLogout(request,env);
      if(path==='/api/auth/session'&&request.method==='GET')return handleSession(request,env);
      if(path==='/api/auth/admins'&&request.method==='GET')return handleAdminList(request,env);
      if(path==='/api/auth/admins'&&request.method==='POST')return handleAdminCreate(request,env);
      if(path==='/api/health'&&request.method==='GET'){await ensureSchema(env);const admin=await currentAdmin(request,env);return json({ok:true,env:env.MWS_ENV||'cloudflare-production',backend:'D1 + R2 + D1 Auth',authenticated:Boolean(admin),supabase:false,build:'Mawang Scheduler v.1.1.0'})}
      if(path==='/api/media-batch-v5')return handleMediaBatch(request,env);
      if(path==='/api/manifest'&&request.method==='GET')return handleManifest(env);
      if(path==='/api/calendar-startup'&&request.method==='GET')return handleCalendarStartup(request,env);
      if(path==='/api/parts-batch'&&request.method==='GET')return handlePartsBatch(request,env);
      if(path.startsWith('/api/parts/')&&request.method==='GET')return handlePart(env,decodeURIComponent(path.slice('/api/parts/'.length)));
      if(path==='/api/bootstrap'&&request.method==='GET')return handleBootstrap(env);
      if(path==='/api/site-default-theme'&&request.method==='POST')return writeSiteTheme(request,env,currentAdmin);
      if(path==='/api/save'&&request.method==='POST')return handleSave(request,env);
      if(path==='/api/rebootstrap')return json({error:'Supabase rebootstrap has been removed.'},410);
      const achievementApi=path.match(/^\/api\/achievement-media\/([^/]+)$/);
      if(achievementApi&&['PUT','DELETE'].includes(request.method))return handleAchievementMediaWrite(request,env,decodeURIComponent(achievementApi[1]));
      const achievementMedia=path.match(/^\/media\/achievement\/([^/]+)$/);
      if(achievementMedia&&['GET','HEAD'].includes(request.method))return handleAchievementMediaRead(request,env,decodeURIComponent(achievementMedia[1]));
      const wardogsApi=path.match(/^\/api\/wardogs-media\/([^/]+)$/);
      if(wardogsApi&&['PUT','DELETE'].includes(request.method))return handleWardogsMediaWrite(request,env,decodeURIComponent(wardogsApi[1]));
      const wardogsMedia=path.match(/^\/media\/wardogs\/([^/]+)$/);
      if(wardogsMedia&&['GET','HEAD'].includes(request.method))return handleWardogsMediaRead(request,env,decodeURIComponent(wardogsMedia[1]));
      const media=path.match(/^\/media\/(contact|workspace)\/([^/]+)$/);if(media&&request.method==='GET')return handleMedia(request,env,media[1],decodeURIComponent(media[2]));
      return appWorker.fetch(request,env,ctx);
    }catch(error){console.error('Mawang Scheduler D1 auth wrapper error',error);return json({error:cleanError(error)},500)}
  }
};

// One-time, version-checked migration of the two existing calendar collections.
const BSANDONG_KEY="bsandong-category-migration-20261212-v1";
let bsandongComplete=false,bsandongInflight;
function planBsandongCategory(core,events,clipboard){
  if(!Array.isArray(core?.categories)||!Array.isArray(events)||!Array.isArray(clipboard?.scheduleClipboard))throw Error('Invalid workspace parts');
  const find=name=>core.categories.filter(c=>c&&String(c.name||'').trim()===name);
  const source=find('합방'),target=find('브산동');
  if(source.length!==1||target.length!==1||!source[0].id||!target[0].id||source[0].id===target[0].id||typeof target[0].color!=='string'||!target[0].color.trim())throw Error('Missing or ambiguous category');
  let eventCount=0,clipboardCount=0;
  const change=e=>e&&e.categoryId===source[0].id&&typeof e.title==='string'&&e.title.includes('브산동');
  const nextEvents=events.map(e=>{if(!change(e))return e;eventCount++;return {...e,categoryId:target[0].id,color:target[0].color}});
  const nextClipboard={...clipboard,scheduleClipboard:clipboard.scheduleClipboard.map(item=>{if(!change(item?.event))return item;clipboardCount++;return {...item,event:{...item.event,categoryId:target[0].id,color:target[0].color}}})};
  return {events:nextEvents,clipboard:nextClipboard,eventCount,clipboardCount};
}
async function applyBsandongCategory(env){
  if(await env.DB.prepare('SELECT value FROM app_meta WHERE key=?').bind(BSANDONG_KEY).first())return true;
  const {results=[]}=await env.DB.prepare("SELECT scope,part,version,data FROM workspace_parts WHERE scope IN ('public','admin') AND part IN ('core','events','clipboard')").all();
  if(results.length!==6)return false;
  const statements=[env.DB.prepare('INSERT INTO save_conflict_guard(id) SELECT 1 WHERE EXISTS(SELECT 1 FROM app_meta WHERE key=?)').bind(BSANDONG_KEY)];
  const summary={};
  for(const scope of ['public','admin']){
    const rows=Object.fromEntries(results.filter(row=>row.scope===scope).map(row=>[row.part,row]));
    if(!rows.core||!rows.events||!rows.clipboard)return false;
    const plan=planBsandongCategory(JSON.parse(rows.core.data),JSON.parse(rows.events.data),JSON.parse(rows.clipboard.data));
    for(const row of Object.values(rows))statements.push(env.DB.prepare('INSERT INTO save_conflict_guard(id) SELECT 1 WHERE NOT EXISTS(SELECT 1 FROM workspace_parts WHERE scope=? AND part=? AND version=? AND data=?)').bind(scope,row.part,row.version,row.data));
    for(const [part,count] of [['events',plan.eventCount],['clipboard',plan.clipboardCount]])if(count)statements.push(env.DB.prepare('UPDATE workspace_parts SET data=?,version=version+1,updated_at=CURRENT_TIMESTAMP WHERE scope=? AND part=?').bind(JSON.stringify(plan[part]),scope,part));
    summary[scope]={events:plan.eventCount,clipboard:plan.clipboardCount};
  }
  statements.push(env.DB.prepare('INSERT INTO app_meta(key,value,updated_at) VALUES(?,?,CURRENT_TIMESTAMP)').bind(BSANDONG_KEY,JSON.stringify(summary)));
  try{await env.DB.batch(statements);console.log('Bsandong category migration',JSON.stringify(summary));return true}
  catch(error){if(await env.DB.prepare('SELECT value FROM app_meta WHERE key=?').bind(BSANDONG_KEY).first())return true;throw error}
}
async function ensureBsandongCategoryMigration(env){
  if(bsandongComplete||env.MWS_ENV!=='cloudflare-production')return;
  if(!bsandongInflight)bsandongInflight=applyBsandongCategory(env).then(done=>{bsandongComplete=done}).finally(()=>{bsandongInflight=null});
  try{await bsandongInflight}catch(error){console.error('Bsandong category migration retry',String(error?.message||error))}
}

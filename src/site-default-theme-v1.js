// Site palette is shared, not part of per-device preferences or workspace saves.
export const DEFAULT_SITE_THEME=Object.freeze({"bg":"#14171a","panel":"#101319","card":"#171c21","accent":"#a2adb4","edge":"#242d38","ink":"#ffffff","muted":"#9ba6b2"});
const KEYS=Object.keys(DEFAULT_SITE_THEME);
export function validateSiteTheme(value){
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==KEYS.length||!KEYS.every(k=>typeof value[k]==='string'&&/^#[0-9a-f]{6}$/i.test(value[k])))return null;
 return Object.fromEntries(KEYS.map(k=>[k,value[k].toLowerCase()]));
}
export async function readSiteTheme(env){
 try{const row=await env.DB.prepare("SELECT value FROM app_meta WHERE key='site_default_theme_v1'").first();return validateSiteTheme(JSON.parse(row?.value||'null'))||{...DEFAULT_SITE_THEME}}catch(_){return {...DEFAULT_SITE_THEME}}
}
export function injectSiteTheme(html,colors){
 const safe=validateSiteTheme(colors)||DEFAULT_SITE_THEME;
 return html.replace(/<body\b/i,()=>"<body data-site-theme-colors='"+JSON.stringify(safe)+"'");
}
export async function writeSiteTheme(request,env,currentAdmin){
 const respond=(v,status=200)=>new Response(JSON.stringify(v),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}});
 const origin=request.headers.get('origin');
 if((origin&&origin!==new URL(request.url).origin)||request.headers.get('sec-fetch-site')==='cross-site')return respond({error:'Invalid origin'},403);
 const admin=await currentAdmin(request,env);if(!admin)return respond({error:'Admin authorization required'},401);
 if(!request.headers.get('content-type')?.toLowerCase().startsWith('application/json'))return respond({error:'JSON required'},415);
 let body;try{const raw=await request.text();if(raw.length>2048)return respond({error:'Payload too large'},413);body=JSON.parse(raw)}catch(_){return respond({error:'Invalid JSON'},400)}
 const colors=validateSiteTheme(body?.colors);if(!colors)return respond({error:'Invalid theme palette'},400);
 await env.DB.prepare("INSERT INTO app_meta(key,value,updated_at) VALUES('site_default_theme_v1',?,CURRENT_TIMESTAMP) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=CURRENT_TIMESTAMP").bind(JSON.stringify(colors)).run();
 return respond({colors});
}

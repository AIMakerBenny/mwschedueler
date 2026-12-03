import test from 'node:test';import assert from 'node:assert/strict';import {DEFAULT_SITE_THEME,validateSiteTheme,readSiteTheme,injectSiteTheme,writeSiteTheme} from '../src/site-default-theme-v1.js';
test('site default palette, HTML bootstrap, admin-only persistence and strict validation',async()=>{
 let value=null,writes=0;const env={DB:{prepare(sql){return {first:async()=>value?{value}:null,bind(v){return {run:async()=>{value=v;writes++}}}}}}};
 const request=(colors,origin='https://test.example')=>new Request('https://test.example/api/site-default-theme',{method:'POST',headers:{'content-type':'application/json',origin},body:JSON.stringify({colors})});
 const admin=async()=>({id:'admin'}),guest=async()=>null;
 assert.deepEqual(await readSiteTheme(env),DEFAULT_SITE_THEME);
 assert.equal((await writeSiteTheme(request(DEFAULT_SITE_THEME),env,guest)).status,401);
 assert.equal((await writeSiteTheme(request(DEFAULT_SITE_THEME,'https://evil.example'),env,admin)).status,403);
 assert.equal((await writeSiteTheme(request({...DEFAULT_SITE_THEME,bg:'<script>'}),env,admin)).status,400);
 assert.equal(writes,0);
 const changed={...DEFAULT_SITE_THEME,bg:'#202428'};assert.equal((await writeSiteTheme(request(changed),env,admin)).status,200);
 assert.deepEqual(await readSiteTheme(env),changed);assert.equal(writes,1);
 assert(injectSiteTheme('<body data-theme="site-default">',changed).includes("data-site-theme-colors='"+JSON.stringify(changed)+"'"));
 assert.equal(validateSiteTheme({...changed,extra:'x'}),null);
});

import {readFileSync} from 'node:fs';
test('initial HTML applies server palette to first visitor and followers but respects personal selection',()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8'),script=html.match(/<script id="mws-sidebar-bootstrap-v1">([\s\S]*?)<\/script>/)[1],site={...DEFAULT_SITE_THEME,bg:'#202428'};
 const run=prefs=>{const css={},body={dataset:{theme:'site-default',siteThemeColors:JSON.stringify(site)},classList:{toggle(){}},style:{setProperty(k,v){css[k]=v}}};new Function('document','localStorage',script)({body},{getItem:k=>k==='mws_device_preferences_v1'?JSON.stringify(prefs):null});return {theme:body.dataset.theme,css}};
 assert.equal(run({}).css['--mws-custom-bg'],site.bg);assert.equal(run({theme:'site-default',themeDefaultRevision:2}).css['--mws-custom-bg'],site.bg);assert.equal(run({theme:'custom',themeDefaultRevision:2,customTheme:{...site,bg:'#333333'}}).css['--mws-custom-bg'],'#333333');assert.equal(run({theme:'ocean',themeDefaultRevision:2}).theme,'ocean');
});

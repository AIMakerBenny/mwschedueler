import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {createServer} from 'node:http';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import os from 'node:os';
import {launchCalendarBrowser} from './calendar-browser-realtime.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const html=readFileSync(path.join(root,'index.html'),'utf8');
const styles=[...html.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*>|<style(?:\s[^>]*)?>[\s\S]*?<\/style>/gi)].map(m=>m[0]).join('\n');
const start=html.indexOf('<section id="posts" class="section">'),end=html.indexOf('</section>',start);
assert(start>=0&&end>start);
const section=html.slice(start,end+10).replace('id="posts" class="section"','id="posts" class="section active"').replace('id="postDetailView" style="display:none"','id="postDetailView"').replace('id="postEmptyState" class="posts-empty-state"','id="postEmptyState" class="posts-empty-state" style="display:none"');
const controller=html.match(/<script id="mws-post-title-editor-v5">[\s\S]*?<\/script>/)?.[0];
assert(controller);
const fixture='<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+styles+'<style>body{margin:0}#fixture{padding:12px;box-sizing:border-box;width:100%;min-width:0}#posts.section.active{display:block!important}#postDetailView{display:block!important}</style></head><body class="mws-premium" data-theme="steam-dark" data-mws-mode="admin"><main id="fixture">'+section+'</main><script>let activePostId="a";const rows={a:{id:"a",name:"브산동 3차 모집 공지 !!"},b:{id:"b",name:"두 번째 게시글"}};function postById(id){return rows[id]}let saves=0;function renderPosts(){document.getElementById("postDisplayName").value=rows[activePostId].name;}window.renderPosts=renderPosts;document.getElementById("postDisplayName").addEventListener("change",e=>{rows[activePostId].name=e.target.value;saves++;renderPosts()});document.getElementById("postDetailMeta").textContent="mawang0216 · 글 215091967";document.getElementById("postAutoSyncStatusV1").textContent="최근 확인 · 8개 댓글";document.getElementById("postApplicantSummary").textContent="신청 8 · 확정 8 · 가챠 0 · 다음기회에 0";document.getElementById("postApplicantExtraStats").textContent="고유 작성자 8명 · 연락처 연결 8개";</script>'+controller+'<script src="/assets/posts-focus-layout-v3.js"></script></body></html>';
const server=createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost');
 if(url.pathname==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end(fixture);return}
 if(!url.pathname.startsWith('/assets/')){res.writeHead(404).end();return}
 const file=path.resolve(root,'.'+url.pathname);
 if(!file.startsWith(path.join(root,'assets')+path.sep)){res.writeHead(403).end();return}
 try{res.setHeader('Content-Type',file.endsWith('.css')?'text/css':file.endsWith('.js')?'text/javascript':'application/octet-stream');res.end(readFileSync(file))}catch{res.writeHead(404).end()}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const dir=mkdtempSync(path.join(os.tmpdir(),'mws-post-header-'));
let browser;
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
try{
 browser=await launchCalendarBrowser(dir);
 const url='http://127.0.0.1:'+server.address().port+'/';
 const geometry=()=>browser.evaluate(`(()=>{const q=s=>document.querySelector(s),r=e=>{const b=e.getBoundingClientRect();return {x:b.x,y:b.y,w:b.width,h:b.height,right:b.right,bottom:b.bottom}},rect=s=>r(q(s));return {header:rect('.post-detail-head'),title:rect('#postTitleTextV5'),read:rect('#postTitleReadV5'),buttons:['#postOpenBtn','#postScheduleCreateBtn','.post-detail-menu>summary'].map(rect),actions:rect('.post-header-actions-v4'),stats:rect('#postApplicantSummary'),extra:rect('#postApplicantExtraStats'),workspace:rect('.post-workspace-actions'),legacy:getComputedStyle(q('#postDisplayName')).display,editor:getComputedStyle(q('#postTitleEditorV5')).display,overflow:document.documentElement.scrollWidth>innerWidth+2,direction:getComputedStyle(q('.post-header-actions-v4')).flexDirection}})()`);
 for(const width of [1920,1366,1024,768,390]){
   await browser.navigate(url,width,900,width===390);
   const g=await geometry();
   assert.equal(g.direction,'row',JSON.stringify(g));assert.equal(g.legacy,'none');assert.equal(g.editor,'none');
   assert(!g.overflow,JSON.stringify({width,g}));
   assert(g.title.w>0&&g.title.w<g.header.w,JSON.stringify(g));
   for(const b of g.buttons)assert(b.w>0&&b.h>0&&b.x>=0&&b.right<=width+1,JSON.stringify({width,g}));
   if(width>=1024){
     assert(g.buttons.every(b=>Math.abs(b.y-g.buttons[0].y)<2&&Math.abs(b.h-g.buttons[0].h)<2),JSON.stringify({width,g}));
     assert(g.buttons[0].right<=g.buttons[1].x+1&&g.buttons[1].right<=g.buttons[2].x+1,JSON.stringify(g));
     assert(g.read.right<=g.actions.x+1&&g.header.h<90,JSON.stringify(g));
     assert(Math.abs(g.workspace.right-g.actions.right)<8,JSON.stringify(g));
     assert(g.extra.x-g.stats.right<40,JSON.stringify(g));
   }
   console.log('MWS_POST_HEADER_GEOMETRY_OK',width,JSON.stringify(g));
 }
 await browser.navigate(url,1366,900);
 const g=await geometry();
 const paint=()=>browser.evaluate("(()=>{const s=getComputedStyle(document.getElementById('postTitleTextV5'));return [s.backgroundColor,s.outlineStyle,s.boxShadow,s.borderTopWidth,s.transitionDuration,s.animationName]})()");
 const before=await paint();await browser.movePoint(g.title.x+5,g.title.y+5);
 for(const ms of [0,30,80,150]){await sleep(ms);assert.deepEqual(await paint(),before)}
 const point=async id=>browser.evaluate(`(()=>{const r=document.getElementById(${JSON.stringify(id)}).getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
 const click=async id=>{const p=await point(id);await browser.clickPoint(p.x,p.y)};
 await click('postTitleEditV5');
 assert.equal(await browser.evaluate("document.getElementById('postTitleEditorV5').hidden"),false);
 await browser.evaluate("document.getElementById('postTitleDraftV5').value='편집 중 제목';rows.a.name='서버 갱신 제목';renderPosts()");
 assert.equal(await browser.evaluate("document.getElementById('postTitleDraftV5').value"),'편집 중 제목');
 await browser.keyPress('Escape');
 assert.equal(await browser.evaluate("saves"),0);
 assert.equal(await browser.evaluate("document.getElementById('postTitleTextV5').textContent"),'서버 갱신 제목');
 await click('postTitleEditV5');await browser.evaluate("document.getElementById('postTitleDraftV5').value='저장한 제목'");
 await browser.keyPress('Enter');
 assert.equal(await browser.evaluate("saves"),1);
 assert.equal(await browser.evaluate("rows.a.name"),'저장한 제목');
 await click('postTitleEditV5');await browser.evaluate("document.getElementById('postTitleDraftV5').value='취소할 제목'");
 await click('postTitleCancelV5');assert.equal(await browser.evaluate("saves"),1);
 await click('postTitleEditV5');await browser.evaluate("document.getElementById('postTitleDraftV5').value='다른 게시글로 넘어갈 때 버릴 제목';activePostId='b';renderPosts()");
 assert.equal(await browser.evaluate("document.getElementById('postTitleEditorV5').hidden"),true);
 assert.equal(await browser.evaluate("document.getElementById('postTitleTextV5').textContent"),'두 번째 게시글');
 assert.equal(await browser.evaluate("rows.a.name"),'저장한 제목');
 assert.equal(await browser.evaluate("saves"),1);
 await browser.evaluate("document.querySelector('.post-detail-menu>summary').click()");
 assert.equal(await browser.evaluate("document.querySelector('.post-detail-menu').open"),true);
 const menu=await browser.evaluate("(()=>{const r=document.querySelector('.post-management-panel-v4').getBoundingClientRect();return {x:r.x,right:r.right}})()");
 assert(menu.x>=0&&menu.right<=1366,JSON.stringify(menu));
 console.log('MWS_POST_TITLE_EDIT_HOVER_AND_MENU_OK');
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));rmSync(dir,{recursive:true,force:true})}

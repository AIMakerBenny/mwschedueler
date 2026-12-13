import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import http from 'node:http';
import {handleCareerTimeline} from '../src/career-timeline-edits-v1.js';
let stored=null,reads=0,writes=0,origin;
const objects=new Map();
const env={
 DB:{prepare(sql){return {bind(...args){return {
  async first(){return stored===null?null:{value:stored}},
  async run(){
   if(sql.startsWith('INSERT')){if(stored!==null)return {meta:{changes:0}};stored=args[1]}
   else {if(stored!==args[2])return {meta:{changes:0}};stored=args[0]}
   return {meta:{changes:1}};
  }
 }}}}},
 IMAGES:{async put(key,body,meta){objects.set(key,{body,httpMetadata:meta.httpMetadata,httpEtag:'"test"'})},async get(key){return objects.get(key)},async delete(key){objects.delete(key)}}
};
const fixture='<!doctype html><html><body data-mws-mode="public"><section id="careerTimeline" class="active"><div class="career-tree" hidden aria-hidden="true" inert><details class="career-year" open><summary>2026년</summary><div class="career-month"><h3>12월</h3><ul><li><div><strong>오퍼레이션 M</strong><p>날짜 미상</p></div><div class="career-tags"><span>게임</span></div></li><li data-context="12월 12일"><div><strong>와우 포에버 -완-</strong><p>오그리마</p></div><div class="career-tags"><span>게임</span><span>비VR</span></div></li><li data-context="12월 2일"><div><strong>이른 기록</strong><p>이른 설명</p></div><div class="career-tags"><span>게임</span></div></li><li data-context="12월 12일"><div><strong>동일 날짜 기록</strong><p>원본 설명</p></div><div class="career-tags"><span>게임</span></div></li></ul></div></details></div></section></body></html>';
const server=http.createServer(async(req,res)=>{
 try{
  if(req.url==='/'){res.writeHead(200,{'content-type':'text/html; charset=utf-8'});res.end(fixture);return}
  if(req.url==='/api/career-timeline'||req.url.startsWith('/media/career-timeline/')){
   if(req.url==='/api/career-timeline'){if(req.method==='GET')reads++;else writes++}
   const chunks=[];for await(const chunk of req)chunks.push(chunk);
   const request=new Request(origin+req.url,{method:req.method,headers:req.headers,...(req.method==='POST'?{body:Buffer.concat(chunks)}:{})});
   const response=await handleCareerTimeline(request,env,async()=>true,async()=>{});
   const bytes=Buffer.from(await response.arrayBuffer());res.writeHead(response.status,Object.fromEntries(response.headers));res.end(bytes);
   console.log(req.method,req.url,response.status,req.method==='POST'?bytes.toString('utf8').slice(0,500):'');return;
  }
  res.writeHead(404);res.end();
 }catch(e){console.error(e);res.writeHead(500);res.end(String(e))}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true});let page;const errors=[];
try{
 page=await browser.newPage({viewport:{width:1280,height:900}});page.on('pageerror',e=>{errors.push(e.message);console.error('pageerror',e.stack)});page.on('console',m=>{if(m.type()==='warning')console.log('browser',m.text())});
 await page.goto(origin+'/');await page.addStyleTag({path:'assets/career-timeline.css'});await page.addStyleTag({path:'assets/career-editor-v1.css'});await page.addScriptTag({path:'assets/career-editor-v1.js'});await page.addScriptTag({path:'assets/career-visualizer.js'});
 await page.locator('.cv-headline').first().waitFor();const publicTitles=()=>page.locator('.cv-headline').allTextContents();assert.deepEqual(await publicTitles(),['오퍼레이션 M','와우 포에버 -완-','이른 기록','동일 날짜 기록']);assert.equal(reads,1);assert.equal(await page.locator('.cte-open').isVisible(),false);assert.equal(await page.locator('.career-tree').isVisible(),false);
 await page.evaluate(()=>document.body.dataset.mwsMode='admin');await page.locator('.cte-open').click();await page.locator('.cte-dialog[open]').waitFor();
 await page.locator('.cte-form input[name=title]').fill('와우 포에버 -완- 편집');await page.locator('.cte-form textarea[name=description]').fill('새 설명');
 await page.evaluate(()=>{window.rawCareerFrames=[];window.watchCareer=true;requestAnimationFrame(function tick(){window.rawCareerFrames.push(document.querySelector('.career-tree').getClientRects().length);if(window.watchCareer)requestAnimationFrame(tick)})});
 await page.locator('.cte-save').click();await page.locator('.cv-headline').filter({hasText:'와우 포에버 -완- 편집'}).waitFor({timeout:8000});
 assert.equal(await page.evaluate(()=>{window.watchCareer=false;return window.rawCareerFrames.some(Boolean)}),false,'Raw source painted during actual save');
 assert.deepEqual(await publicTitles(),['오퍼레이션 M','와우 포에버 -완- 편집','이른 기록','동일 날짜 기록']);assert.equal(writes,1);assert.equal(reads,1);assert.equal(await page.locator('.cv-detail p').filter({hasText:'새 설명'}).count(),1);
 await page.locator('.cte-open').click();await page.getByRole('button',{name:'새 기록 추가'}).click();await page.locator('.cte-form input[name=title]').fill('새 기록');await page.locator('.cte-form input[name=date]').fill('2026-12-13');
 await page.locator('.cte-form input[type=file]').setInputFiles({name:'test.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p1sAAAAASUVORK5CYII=','base64')});
 assert.equal(await page.locator('.cte-image-box img').isVisible(),true);await page.locator('.cte-save').click();
 await page.locator('.cv-headline').filter({hasText:'새 기록'}).waitFor();assert.equal(writes,2);assert.match(await page.locator('.cv-media[data-art=custom] img').getAttribute('src'),/^\/media\/career-timeline\/[a-f0-9-]{36}$/);
 await page.locator('.cte-open').click();await page.getByRole('button',{name:'이미지 삭제',exact:true}).click();await page.locator('.cte-save').click();await page.waitForFunction(()=>!document.querySelector('.cte-dialog[open]')&&!document.querySelector('.cv-media[data-art=custom]'));assert.equal(writes,3);
 await page.locator('.cte-open').click();
 const titles=()=>page.locator('.cte-record strong').allTextContents();
 assert.deepEqual(await titles(),['새 기록','와우 포에버 -완- 편집','동일 날짜 기록','이른 기록','오퍼레이션 M']);
 await page.getByRole('combobox',{name:'날짜 정렬'}).selectOption('asc');
 assert.deepEqual(await titles(),['이른 기록','와우 포에버 -완- 편집','동일 날짜 기록','새 기록','오퍼레이션 M']);
 assert.equal(writes,3);
 assert.deepEqual(await publicTitles(),['오퍼레이션 M','와우 포에버 -완- 편집','이른 기록','동일 날짜 기록','새 기록']);
 await page.locator('.cte-record').filter({hasText:'와우 포에버 -완- 편집'}).click();
 assert.equal(await page.getByRole('button',{name:'위로 이동'}).isDisabled(),true);
 await page.getByRole('button',{name:'아래로 이동'}).click();
 await page.locator('.cte-status').filter({hasText:'순서 저장 완료'}).waitFor();
 assert.deepEqual(await titles(),['이른 기록','동일 날짜 기록','와우 포에버 -완- 편집','새 기록','오퍼레이션 M']);
 assert.equal(writes,4);assert.equal(reads,1);
 assert.deepEqual(await publicTitles(),['오퍼레이션 M','동일 날짜 기록','이른 기록','와우 포에버 -완- 편집','새 기록']);
 const patches=Object.values(JSON.parse(stored).edits);assert.equal(patches.filter(p=>Object.keys(p).length===1&&Number.isSafeInteger(p.order)).length,1);
 await page.getByRole('combobox',{name:'날짜 정렬'}).selectOption('desc');
 assert.deepEqual(await titles(),['새 기록','동일 날짜 기록','와우 포에버 -완- 편집','이른 기록','오퍼레이션 M']);
 assert.deepEqual(await publicTitles(),['오퍼레이션 M','동일 날짜 기록','이른 기록','와우 포에버 -완- 편집','새 기록']);
 assert.equal(await page.locator('.cte-record').first().evaluate(e=>e.querySelector('small').getBoundingClientRect().bottom<=e.getBoundingClientRect().bottom),true);
 await page.getByRole('button',{name:'닫기',exact:true}).click();
 await page.locator('.cte-open').click();
 assert.deepEqual(await titles(),['새 기록','동일 날짜 기록','와우 포에버 -완- 편집','이른 기록','오퍼레이션 M']);
 await page.evaluate(()=>document.body.dataset.mwsMode='public');assert.equal(await page.locator('.cte-open').isVisible(),false);await page.reload();await page.addStyleTag({path:'assets/career-timeline.css'});await page.addStyleTag({path:'assets/career-editor-v1.css'});await page.addScriptTag({path:'assets/career-editor-v1.js'});await page.addScriptTag({path:'assets/career-visualizer.js'});await page.locator('.cv-headline').first().waitFor();assert.deepEqual(await publicTitles(),['오퍼레이션 M','동일 날짜 기록','이른 기록','와우 포에버 -완- 편집','새 기록']);assert.equal(reads,2);assert.equal(errors.length,0,errors.join('\n'));console.log('Career editor browser flow passed');
 // Group two existing records, search a nested record, reload, then ungroup.
 await page.evaluate(()=>document.body.dataset.mwsMode='admin');await page.locator('.cte-open').click();await page.getByRole('button',{name:'콘텐츠 그룹 관리'}).click();
 const groupDialog=page.locator('.cte-group-dialog');await groupDialog.getByRole('textbox',{name:'그룹 이름'}).fill('QA 그룹');
 await groupDialog.locator('.cte-group-member').filter({hasText:'이른 기록'}).locator('input').check();await groupDialog.locator('.cte-group-member').filter({hasText:'동일 날짜 기록'}).locator('input').check();
 await groupDialog.getByRole('button',{name:'그룹 저장'}).click();await groupDialog.getByText('그룹 저장 완료',{exact:true}).waitFor();assert.equal(writes,5);
 await groupDialog.getByRole('button',{name:'닫기',exact:true}).click();await page.getByRole('button',{name:'닫기',exact:true}).click();
 assert.equal(await page.locator('.cv-content-group').count(),1);assert.equal(await page.locator('.cv-content-group .cv-child-entry').count(),2);
 await page.locator('.cv-search').fill('이른 기록');await page.locator('.cv-result-toggle').click();await page.locator('.cv-result').filter({hasText:'이른 기록'}).click();await page.locator('.cv-child-entry details[open] .cv-detail p').filter({hasText:'이른 설명'}).waitFor();
 assert.equal(await page.locator('.cv-content-group .cv-child-entry').count(),2);await page.locator('.cv-clear').click();
 await page.reload();await page.addStyleTag({path:'assets/career-timeline.css'});await page.addStyleTag({path:'assets/career-editor-v1.css'});await page.addScriptTag({path:'assets/career-editor-v1.js'});await page.addScriptTag({path:'assets/career-visualizer.js'});await page.locator('.cv-content-group').waitFor();
 await page.evaluate(()=>document.body.dataset.mwsMode='admin');await page.locator('.cte-open').click();await page.getByRole('button',{name:'콘텐츠 그룹 관리'}).click();
 const before=JSON.stringify(JSON.parse(stored).edits);page.once('dialog',d=>d.accept());await page.locator('.cte-group-dialog').getByRole('button',{name:'그룹 해제'}).click();await page.locator('.cte-group-dialog').getByText('그룹 해제 완료 · 원본 기록 유지',{exact:true}).waitFor();assert.equal(JSON.stringify(JSON.parse(stored).edits),before);assert.equal(await page.locator('.cv-content-group').count(),0);assert.equal(errors.length,0,errors.join('\n'));console.log('Career group browser flow passed');

}catch(e){
 console.error('diagnostic',JSON.stringify({reads,writes,stored,status:await page?.locator('.cte-status').textContent({timeout:1000}).catch(()=>null),headlines:await page?.locator('.cv-headline').allTextContents(),errors}));
 throw e;
}finally{await browser.close();await new Promise(resolve=>server.close(resolve))}
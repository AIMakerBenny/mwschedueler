import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage({viewport:{width:1280,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 let state={version:'initial',edits:{}},writes=0,reads=0;
 await page.route('https://timeline.test/**',async route=>{
  const req=route.request(),url=new URL(req.url());
  if(url.pathname==='/api/career-timeline'){
   if(req.method()==='GET'){reads++;return route.fulfill({json:state})}
   writes++;const raw=req.postDataBuffer().toString('utf8');const match=raw.match(/name="manifest"\r\n\r\n([^\r\n]+)/);assert(match);
   const manifest=JSON.parse(match[1]);assert.equal(manifest.version,state.version);
   for(const change of manifest.changes){state.edits[change.id]=change.op==='delete'?{deleted:true}:{record:{...change.record,image:change.imageMode==='upload'?'/media/career-timeline/00000000-0000-4000-8000-000000000001':change.imageMode==='remove'?'':state.edits[change.id]?.record?.image??null}}}
   state.version='v'+writes;return route.fulfill({json:state});
  }
  if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><html><body data-mws-mode="public"><section id="careerTimeline" class="active"><div class="career-tree"><details class="career-year" open><summary>2026년</summary><div class="career-month"><h3>12월</h3><ul><li data-context="12월 12일"><div><strong>와우 포에버 -완-</strong><p>오그리마</p></div><div class="career-tags"><span>게임</span><span>비VR</span></div></li></ul></div></details></div></section></body></html>'});
  if(url.pathname.startsWith('/media/career-timeline/'))return route.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p1sAAAAASUVORK5CYII=','base64')});
  return route.fulfill({status:404,body:''})
 });
 await page.goto('https://timeline.test/');await page.addStyleTag({path:'assets/career-timeline.css'});await page.addStyleTag({path:'assets/career-editor-v1.css'});await page.addScriptTag({path:'assets/career-editor-v1.js'});await page.addScriptTag({path:'assets/career-visualizer.js'});
 await page.locator('.cv-headline').waitFor();assert.equal(reads,1);assert.equal(await page.locator('.cte-open').isVisible(),false);
 await page.evaluate(()=>document.body.dataset.mwsMode='admin');await page.locator('.cte-open').click();await page.locator('.cte-dialog[open]').waitFor();
 await page.locator('.cte-form input[name=title]').fill('와우 포에버 -완- 편집');await page.locator('.cte-form textarea[name=description]').fill('새 설명');
 await page.locator('.cte-save').click();await page.locator('.cv-headline').filter({hasText:'와우 포에버 -완- 편집'}).waitFor();
 assert.equal(writes,1);assert.equal(reads,1);assert.equal(await page.locator('.cv-detail p').first().textContent(),'새 설명');
 await page.locator('.cte-open').click();await page.getByRole('button',{name:'새 기록 추가'}).click();await page.locator('.cte-form input[name=title]').fill('새 기록');await page.locator('.cte-form input[name=date]').fill('2026-12-13');
 await page.locator('.cte-form input[type=file]').setInputFiles({name:'test.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p1sAAAAASUVORK5CYII=','base64')});
 assert.equal(await page.locator('.cte-image-box img').isVisible(),true);await page.locator('.cte-save').click();
 await page.locator('.cv-headline').filter({hasText:'새 기록'}).waitFor();assert.equal(writes,2);assert.equal(await page.locator('.cv-media[data-art=custom] img').getAttribute('src'),'/media/career-timeline/00000000-0000-4000-8000-000000000001');
 await page.locator('.cte-open').click();await page.getByRole('button',{name:'이미지 삭제',exact:true}).click();await page.locator('.cte-save').click();await page.waitForFunction(()=>!document.querySelector('.cte-dialog[open]')&&!document.querySelector('.cv-media[data-art=custom]'));assert.equal(writes,3);
 await page.evaluate(()=>document.body.dataset.mwsMode='public');assert.equal(await page.locator('.cte-open').isVisible(),false);assert.equal(errors.length,0,errors.join('\n'));console.log('Career editor browser flow passed');
}finally{await browser.close()}
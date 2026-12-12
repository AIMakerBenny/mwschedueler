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
const fixture='<!doctype html><html><body data-mws-mode="public"><section id="careerTimeline" class="active"><div class="career-tree"><details class="career-year" open><summary>2026년</summary><div class="career-month"><h3>12월</h3><ul><li data-context="12월 12일"><div><strong>와우 포에버 -완-</strong><p>오그리마</p></div><div class="career-tags"><span>게임</span><span>비VR</span></div></li></ul></div></details></div></section></body></html>';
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
 await page.locator('.cv-headline').waitFor();assert.equal(reads,1);assert.equal(await page.locator('.cte-open').isVisible(),false);
 await page.evaluate(()=>document.body.dataset.mwsMode='admin');await page.locator('.cte-open').click();await page.locator('.cte-dialog[open]').waitFor();
 await page.locator('.cte-form input[name=title]').fill('와우 포에버 -완- 편집');await page.locator('.cte-form textarea[name=description]').fill('새 설명');
 await page.locator('.cte-save').click();await page.locator('.cv-headline').filter({hasText:'와우 포에버 -완- 편집'}).waitFor({timeout:8000});
 assert.equal(writes,1);assert.equal(reads,1);assert.equal(await page.locator('.cv-detail p').first().textContent(),'새 설명');
 await page.locator('.cte-open').click();await page.getByRole('button',{name:'새 기록 추가'}).click();await page.locator('.cte-form input[name=title]').fill('새 기록');await page.locator('.cte-form input[name=date]').fill('2026-12-13');
 await page.locator('.cte-form input[type=file]').setInputFiles({name:'test.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p1sAAAAASUVORK5CYII=','base64')});
 assert.equal(await page.locator('.cte-image-box img').isVisible(),true);await page.locator('.cte-save').click();
 await page.locator('.cv-headline').filter({hasText:'새 기록'}).waitFor();assert.equal(writes,2);assert.equal(await page.locator('.cv-media[data-art=custom] img').getAttribute('src'),'/media/career-timeline/00000000-0000-4000-8000-000000000001');
 await page.locator('.cte-open').click();await page.getByRole('button',{name:'이미지 삭제',exact:true}).click();await page.locator('.cte-save').click();await page.waitForFunction(()=>!document.querySelector('.cte-dialog[open]')&&!document.querySelector('.cv-media[data-art=custom]'));assert.equal(writes,3);
 await page.evaluate(()=>document.body.dataset.mwsMode='public');assert.equal(await page.locator('.cte-open').isVisible(),false);assert.equal(errors.length,0,errors.join('\n'));console.log('Career editor browser flow passed');

}catch(e){
 console.error('diagnostic',JSON.stringify({reads,writes,stored,status:await page?.locator('.cte-status').textContent().catch(()=>null),headlines:await page?.locator('.cv-headline').allTextContents(),errors}));
 throw e;
}finally{await browser.close();await new Promise(resolve=>server.close(resolve))}
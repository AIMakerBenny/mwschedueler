import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8'),start=html.indexOf('<script id="v510-post-source-removal-script">'),end=html.indexOf('</script>',start);
const code=html.slice(start+'<script id="v510-post-source-removal-script">'.length,end);
const settle=()=>new Promise(r=>setImmediate(r));
function setup(){
 let active=false,activePostId='a',calls=[],saves=0,mode='admin',rows=[{p_comment_no:1,user_id:'u',user_nick:'U',comment:"hello",reg_date:'date',like_cnt:2}],failure=false,release=null,delay=null;
 const listeners=new Map(),status={dataset:{}},window={addEventListener:(k,f)=>listeners.set(k,f),renderPosts(){},selectPost(id){activePostId=id},mwsV55EnsureParts:async()=>true};
 const document={body:{dataset:{mwsMode:mode}},hidden:false,getElementById(id){if(id==='posts')return{classList:{contains:()=>active}};if(id==='postAutoSyncStatusV1')return status;return null},createElement(){return {set innerHTML(s){this.value=s.replaceAll('&#39;',"'")},value:''}}};
 const data={posts:['a','b'].map(id=>({id,bjId:'host',postNo:id,name:id,nameManual:true,sourceTitle:id,lastSyncAt:'2026-12-12',comments:[],ignoredCommentKeys:[]}))};
 const get=id=>data.posts.find(p=>p.id===id);
 const fakeFetch=async(p,pages,options)=>{calls.push([p.id,pages,options]);if(delay)await delay;if(failure)throw Error('network');return {rows:pages.map(()=>({data:rows,meta:{last_page:1}})),title:p.name}};
 const fire=(key,detail)=>listeners.get(key)?.({detail});
 const api=new Function('window','document','data','postById','fetchSoopLegacyPageGroupV1','cleanSoopPostTitle','titleFromSoopJson','fetchSoopPostTitle','postCommentIdentity','normalizeSoopUrl','soopUserStationUrl','soopPhotoUrl','extractSoopUpCount','syncPostContactApplicationHistories','saveData','setPostGlobalStatus','toast','crypto','getActive','setActive', 'let renderPosts=window.renderPosts,syncSoopPost,postDetailMode;'+code+';return window.syncSoopPost;');
 // The production script reads the global activePostId; replace its free reads for this isolated fixture.
 const body='let renderPosts=window.renderPosts,syncSoopPost,postDetailMode;'+code.replace(/\bactivePostId\b/g,'globalActive.id')+';return window.syncSoopPost;';
 const globalActive={get id(){return activePostId},set id(v){activePostId=v}};
 const sync=new Function('window','document','data','postById','fetchSoopLegacyPageGroupV1','cleanSoopPostTitle','titleFromSoopJson','fetchSoopPostTitle','postCommentIdentity','normalizeSoopUrl','soopUserStationUrl','soopPhotoUrl','extractSoopUpCount','syncPostContactApplicationHistories','saveData','setPostGlobalStatus','toast','crypto','globalActive',body)(window,document,data,get,fakeFetch,String,()=>'',async()=>'',c=>String(c.commentNo||c.p_comment_no||''),s=>s||'',u=>'station/'+u,()=>'',c=>c.like_cnt,()=>{},()=>saves++,()=>{},()=>{},globalThis.crypto,globalActive);
 return {get,window,sync,status,calls,saves:()=>saves,enter(){active=true;fire('mws:workspace-tab-v1',{tab:'posts'})},leave(){active=false;fire('mws:workspace-tab-v1',{tab:'calendar'})},ready(){fire('mws:app-ready',{online:true})},fail(){failure=true},hold(){delay=new Promise(r=>release=r)},release(){release();delay=null},setRows(v){rows=v},public(){document.body.dataset.mwsMode='public';fire('mws:app-ready',{online:true})}};
}
test('page entry and selection refresh only visible post, no duplicates or unchanged save',async()=>{
 const s=setup();s.ready();await settle();assert.equal(s.calls.length,0);
 s.hold();s.enter();await settle();s.enter();await settle();assert.equal(s.calls.length,1);s.release();await settle();assert.equal(s.get('a').comments.length,1);assert.equal(s.saves(),1);
 s.leave();s.enter();await settle();assert.equal(s.calls.length,2);assert.equal(s.saves(),1);
 s.window.selectPost('b');await settle();assert.equal(s.calls.at(-1)[0],'b');assert.equal(s.get('b').comments.length,1);
});
test('refresh preserves decisions changed during request, ignores deleted comments and failure retains list',async()=>{
 const s=setup();s.ready();s.enter();await settle();const old=s.get('a').comments[0];s.hold();const promise=s.sync('a');old.status='selected';s.setRows([{p_comment_no:1,user_id:'u',user_nick:'U',comment:"I&#39;m",reg_date:'date',like_cnt:8},{p_comment_no:2,user_id:'x',comment:'ignored'}]);s.get('a').ignoredCommentKeys.push('2');s.release();await promise;assert.equal(s.get('a').comments.length,1);assert.equal(s.get('a').comments[0].id,old.id);assert.equal(s.get('a').comments[0].status,'selected');assert.equal(s.get('a').comments[0].upCount,8);assert.equal(s.get('a').comments[0].comment,"I'm");const before=JSON.stringify(s.get('a').comments);s.fail();assert.equal(await s.sync('a'),false);assert.equal(JSON.stringify(s.get('a').comments),before);assert.equal(s.status.dataset.state,'error');
});
test('public refresh never writes workspace',async()=>{const s=setup();s.public();s.enter();await settle();assert.equal(s.get('a').comments.length,1);assert.equal(s.saves(),0)});


test('post header separates direct actions, management, and applicant statistics',()=>{
 const header=html.slice(html.indexOf('<div class="post-detail-head">'),html.indexOf('<div class="post-detail-tabs"'));
 const menu=header.slice(header.indexOf('<details class="post-menu post-detail-menu">'),header.indexOf('</details>'));
 for(const id of ['postOpenBtn','postScheduleCreateBtn']){assert(header.includes('id="'+id+'"'));assert(!menu.includes('id="'+id+'"'));}
 for(const id of ['postSyncBtn','postDeleteBtn'])assert(menu.includes('id="'+id+'"'));
 assert(!menu.includes('postDetailMeta'));assert(!menu.includes('postApplicantExtraStats'));assert(!menu.includes('postRandomGameBtn'));
 assert.equal((html.match(/id="postRandomGameBtn"/g)||[]).length,1);
 assert.match(html,/<div id="postMiniGameEntryV57"[^>]*><button[^>]*id="postRandomGameBtn"/);
 assert.match(html,/<div class="post-applicant-overview-v4">[^\n]*id="postApplicantExtraStats"/);
});

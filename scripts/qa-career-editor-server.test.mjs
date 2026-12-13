import test from 'node:test';
import assert from 'node:assert/strict';
import {handleCareerTimeline,validDate} from '../src/career-timeline-edits-v1.js';
const origin='https://timeline.test',id='b-01234567-0';
const row={date:'2026-12-12',title:'와우 포에버 -완-',description:'오그리마',headline:'',context:'12월 12일',tags:['게임','비VR'],order:1};
function setup(){
 let raw=null;const objects=new Map();
 const DB={
  prepare(sql){
   return {bind(...args){
    return {
     async first(){return raw===null?null:{value:raw}},
     async run(){
      if(sql.startsWith('INSERT')){
       if(raw!==null)return {meta:{changes:0}};
       raw=args[1];
      }else{
       if(raw!==args[2])return {meta:{changes:0}};
       raw=args[0];
      }
      return {meta:{changes:1}};
     }
    };
   }};
  }
 };
 const IMAGES={
  async put(key,body,meta){objects.set(key,{body,httpMetadata:meta.httpMetadata,httpEtag:'"test"'})},
  async get(key){return objects.get(key)},
  async delete(key){objects.delete(key)}
 };
 const env={DB,IMAGES};
 const auth=async req=>req.headers.get('x-test-admin')==='1',schema=async()=>{};
 const run=(path,opts)=>handleCareerTimeline(new Request(origin+path,opts),env,auth,schema);
 const save=(version,changes,{admin=true,from=origin,file,groups}={})=>{const form=new FormData();form.append('manifest',JSON.stringify({version,changes,...(groups!==undefined?{groups}:{})}));if(file)form.append('image-'+id,file,'test.png');return run('/api/career-timeline',{method:'POST',headers:{origin:from,'x-test-admin':admin?'1':'0'},body:form})};
 return {run,save,objects};
}
test('date precision and real calendar dates',()=>{assert(validDate('2026-12'));assert(validDate('기타'));assert(validDate('2024-02-29'));assert(!validDate('2026-02-29'));assert(!validDate('2026-13'));assert(!validDate('2026-12-00'))});
test('public reads, authenticated writes, version conflict, image and delete',async()=>{
 const {run,save,objects}=setup(),change={id,op:'save',record:row,imageMode:'keep'};
 let response=await run('/api/career-timeline');assert.deepEqual(await response.json(),{version:'initial',edits:{}});
 assert.equal((await save('initial',[change],{admin:false})).status,401);
 assert.equal((await save('initial',[change],{from:'https://other.test'})).status,403);
 assert.equal((await save('initial',[{...change,record:{...row,date:'2026-02-30'}}])).status,400);
 response=await save('initial',[change]);assert.equal(response.status,200);let state=await response.json();assert.equal(state.edits[id].record.title,row.title);
 assert.equal((await save('initial',[change])).status,409);
 const invalid=new Blob(['fake'],{type:'image/png'});assert.equal((await save(state.version,[{...change,imageMode:'upload'}],{file:invalid})).status,415);
 const png=Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p1sAAAAASUVORK5CYII=','base64'));
 response=await save(state.version,[{...change,imageMode:'upload'}],{file:new Blob([png],{type:'image/png'})});assert.equal(response.status,200);state=await response.json();const image=state.edits[id].record.image;assert.match(image,/^\/media\/career-timeline\//);
 response=await run(image);assert.equal(response.status,200);assert.equal(response.headers.get('content-type'),'image/png');assert.deepEqual(new Uint8Array(await response.arrayBuffer()),png);
 response=await save(state.version,[{...change,record:{...row,title:'수정'},imageMode:'keep'}]);state=await response.json();assert.equal(state.edits[id].record.image,image);
 response=await save(state.version,[{...change,imageMode:'remove'}]);state=await response.json();assert.equal(state.edits[id].record.image,'');
 response=await save(state.version,[{id,op:'delete'}]);state=await response.json();assert.deepEqual(state.edits[id],{deleted:true});assert.equal(objects.size,1);
 const shared=await (await run('/api/career-timeline')).json();assert.deepEqual(shared,state);
});
test('group metadata round trip, conflict and ungroup preserve every record',async()=>{const {save,run}=setup();let state=await (await save('initial',[{id,op:'save',record:row,imageMode:'keep'}])).json();const before=JSON.stringify(state.edits),g={id:'g-wowforever',title:'와우 포에버',members:[id,'b-01234567-1'],cover:id};assert.equal((await save(state.version,[],{groups:[g,g]})).status,400);assert.equal((await save(state.version,[],{groups:[g],admin:false})).status,401);state=await (await save(state.version,[],{groups:[g]})).json();assert.deepEqual(state.groups,[g]);assert.equal(JSON.stringify(state.edits),before);assert.equal((await save('initial',[],{groups:[]})).status,409);state=await (await save(state.version,[{id,op:'save',record:{...row,title:'수정'},imageMode:'keep'}])).json();assert.deepEqual(state.groups,[g]);const edits=JSON.stringify(state.edits);state=await (await save(state.version,[],{groups:[]})).json();assert.deepEqual(state.groups,[]);assert.equal(JSON.stringify(state.edits),edits);assert.deepEqual(await (await run('/api/career-timeline')).json(),state)});

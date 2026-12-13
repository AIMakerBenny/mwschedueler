(()=>{'use strict';
 const section=document.getElementById('careerTimeline'),source=section?.querySelector('.career-tree');if(!source)return;
 const api='/api/career-timeline',isAdmin=()=>document.body.dataset.mwsMode==='admin';
 const base=new Map(),original=new Map(),rendered=new Map(),counts=new Map();
 const hash=s=>{let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return (h>>>0).toString(16).padStart(8,'0')};
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
 const btn=(text,action,cls='secondary')=>{const b=el('button',cls,text);b.type='button';b.addEventListener('click',action);return b};
 for(const group of source.querySelectorAll('.career-year')){
  const year=group.dataset.year||group.querySelector('summary').textContent.replace('년','');
  for(const month of group.querySelectorAll('.career-month')){
   const m=parseInt(month.querySelector('h3').textContent);
   for(const li of month.querySelectorAll('li')){
    const title=li.querySelector('strong').textContent,description=li.querySelector('p').textContent,context=li.dataset.context||'';
    const root=hash(year+'|'+m+'|'+title),count=counts.get(root)||0;counts.set(root,count+1);
    const id='b-'+root+'-'+count,day=context.match(/(?:^|\s)(\d{1,2})월\s+(\d{1,2})일/);
    const date=year==='레거시'?'기타':year+'-'+String(m).padStart(2,'0')+(day&&Number(day[1])===m&&Number(day[2])>=1&&Number(day[2])<=31?'-'+day[2].padStart(2,'0'):'');
    li.dataset.careerKey=id;original.set(id,li.cloneNode(true));
    base.set(id,{id,date,title,description,headline:li.dataset.achievement||title,context,tags:[...li.querySelectorAll('.career-tags span')].map(x=>x.textContent),order:base.size,image:null});
   }
  }
 }
 let state={version:'initial',edits:{}},ready=false,loading=null,dialog=null,groupDialog=null,footer=null;
 const wowNames=new Set(['와우 포에버','와우 포에버 천골마','와우 포에버 만렙 분노 전사','와우 포에버 성검 원정대','40인 던전 오닉시아 클리어','10인 던전 지하 심굴 클리어','와우 포에버 -완-']);
 const wowIds=[...base.values()].filter(r=>r.date.startsWith('2026-')&&wowNames.has(r.title)).map(r=>r.id);
 const defaultGroups=wowIds.length===7?[{id:'g-wowforever',title:'와우 포에버',members:wowIds,cover:wowIds[0]}]:[];
 // Only stable record keys are stored; all content and image references stay in their original records.
 const groups=()=>{const alive=new Set(records().map(r=>r.id));return (Array.isArray(state.groups)?state.groups:defaultGroups).map(g=>{const members=g.members.filter(id=>alive.has(id));return {...g,members,cover:members.includes(g.cover)?g.cover:members[0]}}).filter(g=>g.members.length>=2)};
 const records=()=>{const result=new Map(base);for(const [id,patch] of Object.entries(state.edits)){if(patch.deleted)result.delete(id);else if(patch.record)result.set(id,{id,...patch.record});else if(Number.isSafeInteger(patch.order)&&result.has(id))result.set(id,{...result.get(id),order:patch.order})}return [...result.values()]};
 // Month-only dates stay after exact dates within their month, and unknown dates stay last.
 const compareRecords=(a,b,direction=1)=>{
  if(a.date==='기타'||b.date==='기타'){if(a.date!==b.date)return a.date==='기타'?1:-1}
  else{
   const month=a.date.slice(0,7).localeCompare(b.date.slice(0,7));if(month)return direction*month;
   const precision=b.date.length-a.date.length;if(precision)return precision;
   const day=a.date.localeCompare(b.date);if(day)return direction*day;
  }
  return a.order-b.order||a.id.localeCompare(b.id);
 };
 const sorted=(direction=1)=>records().sort((a,b)=>compareRecords(a,b,direction));
 // The public timeline preserves authored placement within each month. Admin date sorting is view-only.
 const timelineRecords=()=>records().sort((a,b)=>{const month=r=>r.date==='기타'?'9999':r.date.slice(0,7);return month(a).localeCompare(month(b))||a.order-b.order||a.id.localeCompare(b.id)});
 function apply(){
  if(!Object.keys(state.edits).length)return;
  const groups=new Map(),months=new Map(),fragment=document.createDocumentFragment();
  for(const r of timelineRecords()){
   const year=r.date==='기타'?'레거시':r.date.slice(0,4),m=r.date==='기타'?'기타':Number(r.date.slice(5,7))+'월';
   let group=groups.get(year);if(!group){group=el('details','career-year');group.open=year!=='레거시';if(year==='레거시')group.dataset.year=year;group.append(el('summary','',year==='레거시'?'기타':year+'년'));groups.set(year,group);fragment.append(group)}
   let ul=months.get(year+'|'+m);if(!ul){const div=el('div','career-month');ul=el('ul');div.append(el('h3','',m),ul);group.append(div);months.set(year+'|'+m,ul)}
   const old=original.get(r.id),patch=state.edits[r.id];
   if(!patch?.record&&old){ul.append(old.cloneNode(true));continue}
   const li=old?old.cloneNode(true):el('li');li.dataset.careerKey=r.id;li.dataset.careerEdited='1';li.dataset.careerDate=r.date;li.dataset.originalName=base.get(r.id)?.title||r.title;li.dataset.originalYear=base.get(r.id)?.date.slice(0,4)||year;
   li.dataset.achievement=r.headline||r.title;li.dataset.context=r.context;
   if(r.image!==null&&r.image!==undefined)li.dataset.careerImage=r.image;else delete li.dataset.careerImage;
   const copy=el('div'),tags=el('div','career-tags');copy.append(el('strong','',r.title),el('p','',r.description));for(const tag of r.tags)tags.append(el('span','',tag));li.replaceChildren(copy,tags);ul.append(li);
  }
  source.replaceChildren(fragment);
 }
 async function prepare(){
  if(ready)return true;
  if(loading)return loading;
  loading=(async()=>{const previous=state;try{const response=await fetch(api,{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(7000)});if(!response.ok)throw Error('타임라인 조회 실패');const data=await response.json();if(typeof data.version!=='string'||!data.edits||typeof data.edits!=='object'||Array.isArray(data.edits))throw Error('잘못된 응답');state=data;apply();ready=true;return true}catch(e){state=previous;ready=false;console.warn('Career timeline online edits unavailable',e);return false}})();
  try{return await loading}finally{loading=null}
 }
 function capture(rows,panel){
  rendered.clear();for(const r of rows){if(!r.recordKey)continue;const card=panel.querySelector('[data-record="'+r.id+'"]');rendered.set(r.recordKey,{description:r.displayInfo,headline:r.headline,context:r.context,image:card?.querySelector('img.cv-image')?.getAttribute('src')||''})}
 }
 function attach(panel,rows){
  capture(rows,panel);footer?.remove();footer=el('div','cte-footer');const open=btn('타임라인 편집',()=>openEditor(),'secondary cte-open');open.disabled=!ready;if(!ready)open.title='온라인 기록을 확인한 후 편집할 수 있습니다.';footer.append(open);panel.append(footer);sync();
 }
 function sync(){if(footer)footer.hidden=!isAdmin();if(!isAdmin()){if(groupDialog?.open)groupDialog.close();if(dialog?.open)dialog.close()}}
 new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:['data-mws-mode']});
 function current(id){const r=records().find(x=>x.id===id);if(!r)return null;const v=rendered.get(id);return {...r,description:v?.description??r.description,headline:v?.headline??r.headline,context:v?.context??r.context}}
 const download=(data)=>{const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'})),a=el('a');a.href=url;a.download='마왕_타임라인_백업_'+new Date().toISOString().slice(0,10)+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)};
 async function backup(status){
  const items=records().map(r=>({...current(r.id),sourceImage:rendered.get(r.id)?.image||''})),images={},missing=[];
  status('이미지 백업 중...');
  const sources=[...new Set(items.map(r=>r.sourceImage).filter(Boolean))];
  for(const src of sources){try{if(src.startsWith('data:image/')){images[src]=src;continue}const response=await fetch(src,{signal:AbortSignal.timeout(12000)});if(!response.ok)throw Error();const blob=await response.blob();if(!blob.type.startsWith('image/'))throw Error();images[src]=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(blob)})}catch{missing.push(src)}}
  download({schemaVersion:2,exportedAt:new Date().toISOString(),state,groups:groups(),records:items,images,unavailableImages:missing});
  status(missing.length?'백업 완료 · 일부 외부 이미지 '+missing.length+'개는 주소만 포함되었습니다.':'데이터 및 이미지 백업 완료');
 }
 function openGroupManager(){
  if(!isAdmin()||!ready||groupDialog?.open)return;
  const modal=el('dialog','cte-dialog cte-group-dialog');groupDialog=modal;modal.setAttribute('aria-label','콘텐츠 그룹 관리');
  const header=el('header','cte-header'),close=btn('닫기',()=>{if(!busy)modal.close()});header.append(el('h2','','콘텐츠 그룹 관리'),close);
  const body=el('div','cte-group-body'),status=el('div','cte-status');status.setAttribute('role','status');
  const chooser=el('select','cte-sort');chooser.setAttribute('aria-label','편집할 그룹');
  const name=el('input');name.placeholder='그룹 이름';name.maxLength=180;name.setAttribute('aria-label','그룹 이름');
  const search=el('input');search.type='search';search.placeholder='기록 검색';search.setAttribute('aria-label','그룹 기록 검색');
  const list=el('div','cte-group-members'),cover=el('select','cte-sort');cover.setAttribute('aria-label','대표 이미지 기록');
  const label=(title,input)=>{const l=el('label','cte-field',title);l.append(input);return l};
  let all=groups(),picked=new Set(),active='',busy=false;
  const option=(value,title)=>{const n=el('option','',title);n.value=value;return n};
  function choices(){chooser.replaceChildren(option('','새 그룹 만들기'),...all.map(g=>option(g.id,g.title+' · '+g.members.length+'개')));chooser.value=active}
  function coverOptions(preferred=cover.value){const rows=sorted(1).filter(r=>picked.has(r.id));cover.replaceChildren(...rows.map(r=>option(r.id,r.title)));cover.value=rows.some(r=>r.id===preferred)?preferred:(rows[0]?.id||'');}
  function render(){const q=search.value.normalize('NFKC').toLowerCase().trim();list.replaceChildren();for(const r of sorted(1)){const other=all.find(g=>g.id!==active&&g.members.includes(r.id));if(q&&!([r.title,r.date,r.description,...r.tags,other?.title||''].join(' ').normalize('NFKC').toLowerCase().includes(q)))continue;const l=el('label','cte-group-member'),check=el('input');check.type='checkbox';check.checked=picked.has(r.id);check.value=r.id;check.addEventListener('change',()=>{if(check.checked)picked.add(r.id);else picked.delete(r.id);coverOptions();update()});const copy=el('span','cte-group-member-copy');copy.append(el('strong','',r.title),el('small','',r.date+(other?' · 현재 그룹: '+other.title:'')));l.append(check,copy);list.append(l)}}
  const counter=el('small','cte-group-count');const save=btn('그룹 저장',()=>commit(false),'cte-save'),ungroup=btn('그룹 해제',()=>{if(confirm('그룹만 해제합니다. 내부 기록과 사진은 모두 유지됩니다. 계속할까요?'))void commit(true)});
  function update(){counter.textContent=picked.size+'개 기록 선택';save.disabled=busy||picked.size<2||!name.value.trim();ungroup.disabled=busy||!active}
  function select(id){active=id;const g=all.find(x=>x.id===id);name.value=g?.title||'';picked=new Set(g?.members||[]);search.value='';coverOptions(g?.cover);render();update()}
  async function commit(remove){
   if(busy||!isAdmin()||!ready)return;if(!remove&&(picked.size<2||!name.value.trim()))return;
   const id=active||'g-'+crypto.randomUUID(),members=sorted(1).filter(r=>picked.has(r.id)).map(r=>r.id);
   const next=all.filter(g=>g.id!==id).map(g=>{const m=remove?g.members:g.members.filter(x=>!picked.has(x));return {...g,members:m,cover:m.includes(g.cover)?g.cover:m[0]}}).filter(g=>g.members.length>=2);
   if(!remove)next.push({id,title:name.value.trim(),members,cover:cover.value});
   busy=true;for(const el of modal.querySelectorAll('input,select,button'))el.disabled=true;status.textContent='그룹 저장 중...';
   try{const form=new FormData();form.append('manifest',JSON.stringify({version:state.version,changes:[],groups:next}));const response=await fetch(api,{method:'POST',credentials:'same-origin',body:form}),data=await response.json();if(!response.ok)throw Error(data.error||'그룹 저장 실패');state=data;all=groups();active=remove?'':id;choices();select(active);section.dispatchEvent(new CustomEvent('career-timeline-updated'));status.textContent=remove?'그룹 해제 완료 · 원본 기록 유지':'그룹 저장 완료';}
   catch(e){status.textContent=e.message||'그룹 저장 실패'}finally{busy=false;for(const el of modal.querySelectorAll('input,select,button'))el.disabled=false;update()}
  }
  chooser.addEventListener('change',()=>select(chooser.value));name.addEventListener('input',update);search.addEventListener('input',render);
  const actions=el('div','cte-actions');actions.append(ungroup,save);
  body.append(label('그룹 선택',chooser),label('그룹 제목',name),label('대표 사진으로 사용할 기존 기록',cover),search,counter,list,el('small','cte-move-hint','다른 그룹의 기록을 선택하면 이 그룹으로 이동합니다. 그룹 해제는 원본을 삭제하지 않습니다.'),actions);
  modal.append(header,body,status);modal.addEventListener('cancel',e=>{if(busy)e.preventDefault()});modal.addEventListener('close',()=>{modal.remove();if(groupDialog===modal)groupDialog=null},{once:true});document.body.append(modal);active=all[0]?.id||'';choices();select(active);modal.showModal();
 }
 function openEditor(){
  if(!isAdmin()||!ready)return;if(dialog?.open)return;
  dialog?.remove();dialog=el('dialog','cte-dialog');const activeDialog=dialog;dialog.setAttribute('aria-label','타임라인 관리');document.body.append(dialog);
  const header=el('header','cte-header'),title=el('h2','','타임라인 관리'),close=btn('닫기',()=>{if(!busy&&(!dirty||confirm('저장하지 않은 변경사항을 취소할까요?')))dialog.close()});
  header.append(title,close);
  const main=el('div','cte-main'),sidebar=el('aside','cte-list'),filter=el('input');filter.type='search';filter.placeholder='제목, 날짜, 설명 검색';filter.setAttribute('aria-label','기록 검색');
  const list=el('div','cte-records'),form=el('form','cte-form'),status=el('div','cte-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  const fields={},field=(key,label,tag='input')=>{const wrap=el('label','cte-field',label),input=el(tag);input.name=key;if(tag==='textarea')input.rows=5;wrap.append(input);form.append(wrap);fields[key]=input;return input};
  const t=field('title','제목');t.required=true;t.maxLength=180;
  const date=field('date','날짜');date.required=true;date.placeholder='YYYY-MM-DD / YYYY-MM / 기타';
  const desc=field('description','설명','textarea');desc.maxLength=12000;
  const headline=field('headline','성과 표시');headline.maxLength=180;
  const context=field('context','부제 / 상세 날짜');context.maxLength=300;
  const tags=field('tags','분류 및 태그');tags.placeholder='게임, 비VR, 월드 오브 워크래프트';
  const imageBox=el('div','cte-image-box'),preview=el('img');preview.alt='대표 이미지 미리보기';preview.hidden=true;
  const imageHint=el('span','','이미지를 선택하거나 끌어다 놓으세요. Ctrl+V로 붙여넣을 수도 있습니다.');
  const fileInput=el('input');fileInput.type='file';fileInput.accept='image/png,image/jpeg,image/webp';fileInput.hidden=true;
  const imageControls=el('div','cte-actions'),pick=btn('이미지 선택',()=>fileInput.click()),remove=btn('이미지 삭제',()=>{imageMode='remove';file=null;setPreview('');dirty=true}),reset=btn('기본 이미지 복원',()=>{imageMode='default';file=null;setPreview('');dirty=true;message('기본 이미지는 저장 후 표시됩니다.')});
  imageControls.append(pick,remove,reset);imageBox.append(preview,imageHint,fileInput,imageControls);form.append(imageBox);
  const cardPreview=el('div','cte-card-preview');form.append(cardPreview);
  const actions=el('div','cte-actions cte-save-actions'),up=btn('위로 이동',()=>move(-1)),down=btn('아래로 이동',()=>move(1)),del=btn('기록 삭제',()=>erase(),'secondary cte-delete'),save=el('button','cte-save','변경사항 저장');save.type='submit';
  actions.append(del,save);form.append(actions);
  const add=btn('새 기록 추가',()=>select('new')),exportBtn=btn('타임라인 백업',()=>{if(busy)return;setBusy(true);backup(message).catch(()=>message('백업 실패')).finally(()=>setBusy(false))});
  const sortLabel=el('label','cte-sort-label','정렬');const sort=el('select','cte-sort');sort.setAttribute('aria-label','날짜 정렬');for(const [value,label] of [['desc','최신순'],['asc','오래된순']]){const option=el('option','',label);option.value=value;sort.append(option)}sortLabel.append(sort);const moveControls=el('div','cte-move-controls');moveControls.append(up,down);const moveHint=el('small','cte-move-hint','같은 날짜의 기록만 순서를 변경할 수 있습니다.');const manage=btn('콘텐츠 그룹 관리',()=>{if(busy||dirty&&!confirm('기록 편집을 먼저 저장하거나 취소해 주세요. 편집을 취소할까요?'))return;if(dirty){dirty=false;dialog.close()}openGroupManager()},'secondary cte-manage-groups');sidebar.append(add,manage,filter,sortLabel,moveControls,moveHint,list,exportBtn);main.append(sidebar,form);dialog.append(header,main,status);
  let selected=null,file=null,imageMode='keep',objectUrl='',dirty=false,busy=false;const displayed=()=>sorted(sort.value==='asc'?1:-1);
  const message=s=>status.textContent=s;
  function setBusy(v){busy=v;if(!dialog)return;for(const x of dialog.querySelectorAll('button,input,textarea,select'))x.disabled=v;close.disabled=v;if(!v)updateButtons()}
  function setPreview(src){if(objectUrl&&src!==objectUrl){URL.revokeObjectURL(objectUrl);objectUrl=''}preview.hidden=!src;if(src)preview.src=src;else preview.removeAttribute('src')}
  function chooseFile(f){if(!f)return;if(!['image/png','image/jpeg','image/webp'].includes(f.type)||f.size>8*1024*1024||!f.size){message('PNG, JPG, WEBP 이미지 8MB 이하만 선택할 수 있습니다.');return}if(objectUrl)URL.revokeObjectURL(objectUrl);file=f;imageMode='upload';objectUrl=URL.createObjectURL(f);setPreview(objectUrl);dirty=true;message('이미지 선택 완료. 저장하면 공개됩니다.')}
  fileInput.addEventListener('change',()=>{chooseFile(fileInput.files[0]);fileInput.value=''});
  imageBox.addEventListener('dragover',e=>{e.preventDefault();imageBox.classList.add('cte-drag')});imageBox.addEventListener('dragleave',()=>imageBox.classList.remove('cte-drag'));imageBox.addEventListener('drop',e=>{e.preventDefault();imageBox.classList.remove('cte-drag');if(!busy)chooseFile(e.dataTransfer.files[0])});
  dialog.addEventListener('paste',e=>{if(busy)return;const f=[...e.clipboardData.items].find(i=>i.kind==='file'&&i.type.startsWith('image/'))?.getAsFile();if(f){e.preventDefault();chooseFile(f)}});
  function refreshList(){const q=filter.value.trim().normalize('NFKC').toLowerCase();const scroll=list.scrollTop;list.replaceChildren();for(const r of displayed()){if(q&&!([r.title,r.date,r.description,...r.tags].join(' ').normalize('NFKC').toLowerCase().includes(q)))continue;const b=btn('',()=>select(r.id),'cte-record');b.append(el('strong','',r.title),el('small','',r.date+(groups().find(g=>g.members.includes(r.id))?' · '+groups().find(g=>g.members.includes(r.id)).title:'')));b.classList.toggle('selected',r.id===selected?.id);list.append(b)}list.scrollTop=scroll}
  function neighbors(){const same=displayed().filter(x=>x.date===selected?.date),i=same.findIndex(x=>x.id===selected?.id);return {before:i>0?same[i-1]:null,after:i>=0?same[i+1]:null}}
  function updateButtons(){if(busy)return;save.disabled=!ready;del.disabled=!ready||!selected||selected.id.startsWith('new');const {before,after}=neighbors();up.disabled=!ready||dirty||!!filter.value.trim()||!before;down.disabled=!ready||dirty||!!filter.value.trim()||!after;moveHint.textContent=filter.value.trim()?'검색을 지우면 순서를 변경할 수 있습니다.':dirty?'편집 내용을 먼저 저장해 주세요.':'같은 날짜의 기록만 순서를 변경할 수 있습니다.';}
  function previewText(){cardPreview.replaceChildren(el('small','','카드 텍스트 미리보기'),el('strong','',t.value),el('span','',context.value||date.value),el('p','',desc.value));}
  function select(id){if(busy||dirty&&!confirm('저장하지 않은 변경사항을 취소할까요?'))return;selected=id==='new'?{id:'new',date:new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()),title:'',description:'',headline:'',context:'',tags:['게임','비VR'],order:Math.max(-1,...records().map(x=>x.order))+1}:current(id);if(!selected)return;
   for(const key of ['title','date','description','headline','context'])fields[key].value=selected[key]||'';tags.value=selected.tags.join(', ');imageMode='keep';file=null;dirty=false;setPreview(rendered.get(selected.id)?.image||'');refreshList();previewText();updateButtons();message(ready?'':'온라인 데이터를 불러오지 못해 저장할 수 없습니다. 새로고침해 주세요.');
  }
  for(const input of Object.values(fields))input.addEventListener('input',()=>{dirty=true;previewText();updateButtons()});filter.addEventListener('input',()=>{refreshList();updateButtons()});sort.addEventListener('change',()=>{refreshList();updateButtons();list.querySelector('.selected')?.scrollIntoView({block:'nearest'})});
  function recordFromFields(){const d=date.value.trim();let c=context.value.trim();if(!c||d!==selected.date&&c===selected.context){c=d.length===10?Number(d.slice(5,7))+'월 '+Number(d.slice(8,10))+'일':d==='기타'?'':Number(d.slice(5,7))+'월'}return {date:d,title:t.value.trim(),description:desc.value,headline:headline.value.trim()||t.value.trim(),context:c,tags:[...new Set(tags.value.split(',').map(x=>x.trim()).filter(Boolean))],order:selected.order}}
  async function persist(changes,uploadId=null,keepOpen=false){
   if(!ready||!isAdmin()||busy)return;setBusy(true);message('온라인 저장 중...');
   try{const body=new FormData();body.append('manifest',JSON.stringify({version:state.version,changes}));if(uploadId&&file)body.append('image-'+uploadId,file);const response=await fetch(api,{method:'POST',credentials:'same-origin',body});const data=await response.json();if(!response.ok)throw Error(data.error||'저장 실패');state=data;apply();dirty=false;if(!keepOpen&&dialog?.open)dialog.close();section.dispatchEvent(new CustomEvent('career-timeline-updated'));if(keepOpen){selected=current(selected.id);refreshList();list.querySelector('.selected')?.scrollIntoView({block:'nearest'});message('순서 저장 완료');}}catch(e){message(e.message||'저장 실패')}finally{setBusy(false)}
  }
  form.addEventListener('submit',e=>{e.preventDefault();if(!selected)return;const id=selected.id==='new'?'n-'+crypto.randomUUID():selected.id;void persist([{id,op:'save',record:recordFromFields(),imageMode}],imageMode==='upload'?id:null)});
  function erase(){if(!selected||selected.id==='new'||!confirm('이 타임라인 기록을 삭제할까요?'))return;void persist([{id:selected.id,op:'delete'}])}
  function move(direction){if(dirty||busy||filter.value.trim())return;const {before,after}=neighbors(),other=direction<0?before:after;if(!other)return;const a=current(selected.id),b=current(other.id);if(a.order===b.order){message('동일한 내부 순서 값 때문에 이동할 수 없습니다.');return}void persist([{id:a.id,op:'order',order:b.order},{id:b.id,op:'order',order:a.order}],null,true)}
  dialog.addEventListener('cancel',e=>{if(busy||dirty&&!confirm('저장하지 않은 변경사항을 취소할까요?'))e.preventDefault()});dialog.addEventListener('close',()=>{if(objectUrl)URL.revokeObjectURL(objectUrl);objectUrl='';activeDialog.remove();if(dialog===activeDialog)dialog=null},{once:true});
  select(displayed()[0]?.id||'new');dialog.showModal();
 }
 window.mwsCareerEditor={prepare,attach,groups};
})();
(()=>{
'use strict';
const root=document.getElementById('mwsDownloadLibrary');if(!root)return;
const cats={wallpaper:'배경화면',gif:'GIF',emote:'이모티콘'};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>n===0?'0 KB':n>=1048576?(n/1048576).toFixed(1)+' MB':Math.max(1,Math.round(n/1024))+' KB';
const info=x=>x.width+' × '+x.height+' · '+x.type.split('/')[1].toUpperCase()+' · '+fmt(x.size)+(x.frames!==null&&x.frames!==undefined?' · '+x.frames+' 프레임 · '+(x.durationMs/1000).toFixed(2)+'초':'');
const isAdmin=()=>document.body.dataset.mwsMode==='admin'&&window.__mwsAppReadyV130===true;
let category='wallpaper',query='',sort='order',publicState=null,adminState=null,pendingPublic=null,pendingAdmin=null,editing=null,busy=false,epoch=0,adminFilter='all';
const tabs=(active,attr)=>Object.entries(cats).map(([k,v])=>'<button type="button" '+attr+'="'+k+'" aria-pressed="'+(k===active)+'">'+v+'</button>').join('');
function button(label,attr,val,cls=''){return '<button type="button" class="'+cls+'" '+attr+'="'+esc(val)+'">'+esc(label)+'</button>'}
function media(x,cls=''){return '<img class="'+cls+'" src="'+esc(x.previewUrl)+'" alt="'+esc(cats[x.category]||'이미지')+' 미리보기" loading="lazy" decoding="async">'}
async function get(admin=false){const r=await fetch('/api/download-library'+(admin?'?admin=1':''),{credentials:'same-origin',cache:'no-store'});const b=await r.json();if(!r.ok)throw Error(b.error||'목록을 불러오지 못했습니다.');return b}
root.innerHTML='<div class="dl-toolbar"><div class="dl-tabs" role="group" aria-label="다운로드 분류">'+tabs(category,'data-dl-cat')+'</div><div class="dl-filters"><input type="search" aria-label="자료 검색" placeholder="원작자 또는 설명 검색"><select aria-label="정렬"><option value="order">등록 순서</option><option value="recent">최신순</option><option value="size">용량순</option></select>'+button('새로고침','data-dl-refresh','1')+'</div></div><div class="dl-status" role="status"></div><div class="dl-grid"></div>';
const status=root.querySelector('.dl-status'),grid=root.querySelector('.dl-grid');

let wallpaperPending='',wallpaperEpoch=0,wallpaperBaseline='';
function wallpaperButton(x){return x.category==='wallpaper'?'<button type="button" class="dl-wallpaper" data-dl-wallpaper="'+esc(x.id)+'"><span class="dl-wallpaper-label">배경 적용</span><span class="dl-wallpaper-reset">되돌리기</span></button>':''}
function syncWallpaperButtons(){
 const applied=window.mwsGetLibraryBackground?.()||'';
 for(const node of document.querySelectorAll('[data-dl-wallpaper]')){
  const selected=node.dataset.dlWallpaper===applied,loading=wallpaperPending===node.dataset.dlWallpaper;
  node.classList.toggle('is-applied',selected);node.setAttribute('aria-pressed',String(selected));
  node.disabled=Boolean(wallpaperPending);node.querySelector('.dl-wallpaper-label').textContent=loading?'적용 중…':selected?'적용됨':'배경 적용';
  node.setAttribute('aria-label',selected?'적용된 배경 되돌리기':'스케줄러 배경 적용');
 }
}
async function wallpaperImage(x){
 const response=await fetch(x.originalUrl,{credentials:'same-origin',cache:'no-store'});
 if(!response.ok)throw Error('원본 이미지를 불러오지 못했습니다.');
 const bitmap=await createImageBitmap(await response.blob());
 try{
  const canvas=document.createElement('canvas');let max=2560,encoded='';
  for(let attempt=0;attempt<5;attempt++){
   const scale=Math.min(1,max/Math.max(bitmap.width,bitmap.height));
   canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
   const ctx=canvas.getContext('2d');ctx.fillStyle='#14191f';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
   encoded=canvas.toDataURL('image/jpeg',.84-attempt*.09);
   if(encoded.length<=1500000)return encoded;
   max=Math.floor(max*.8);
  }
  throw Error('배경 이미지 최적화에 실패했습니다.');
 }finally{bitmap.close()}
}
async function toggleWallpaper(id){
 if(wallpaperPending)return;
 const x=publicState?.items.find(item=>item.id===id&&item.category==='wallpaper');
 if(!x||!window.mwsSetLibraryBackground)return;
 if(window.mwsGetLibraryBackground?.()===id){try{window.mwsSetLibraryBackground('','');syncWallpaperButtons()}catch(e){status.textContent=e.message}return}
 const token=++wallpaperEpoch;wallpaperBaseline=window.mwsGetLibraryBackground?.()||'';wallpaperPending=id;syncWallpaperButtons();
 try{const image=await wallpaperImage(x);if(token!==wallpaperEpoch)return;window.mwsSetLibraryBackground(id,image)}
 catch(e){if(token===wallpaperEpoch){status.textContent=e.message;const msg=dialog.querySelector('.dl-wallpaper-error');if(msg)msg.textContent=e.message}}
 finally{if(token===wallpaperEpoch){wallpaperPending='';syncWallpaperButtons()}}
}
window.addEventListener('mws:background-changed',()=>{if(wallpaperPending&&(window.mwsGetLibraryBackground?.()||'')!==wallpaperBaseline&&window.mwsGetLibraryBackground?.()!==wallpaperPending){wallpaperEpoch++;wallpaperPending=''}syncWallpaperButtons()});

function renderPublic(){
 stopHover();
 prunePlaybackCache();
 const items=(publicState?.items||[]).filter(x=>x.category===category&&[x.author,x.description].join(' ').toLowerCase().includes(query.toLowerCase()));
 if(sort==='recent')items.sort((a,b)=>b.createdAt.localeCompare(a.createdAt));if(sort==='size')items.sort((a,b)=>b.size-a.size);
 grid.dataset.category=category;root.querySelectorAll('[data-dl-cat]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.dlCat===category)));
 if(!publicState)return;status.textContent=items.length+'개';
 grid.innerHTML=items.length?items.map(x=>'<article class="dl-card"><button type="button" class="dl-picture" data-dl-preview="'+esc(x.id)+'" aria-label="'+esc(cats[x.category])+' 미리보기">'+media(x)+(x.type==='image/gif'?'<span class="dl-play-mark">GIF</span>':'')+'</button><div class="dl-card-copy">'+(x.author?'<p class="dl-author">원작자: '+esc(x.author)+'</p>':'')+(x.description?'<p class="dl-description">'+esc(x.description)+'</p>':'')+'<p class="dl-meta">'+esc(info(x))+'</p><div class="dl-actions">'+button('미리보기','data-dl-preview',x.id)+wallpaperButton(x)+'<a class="dl-download" href="'+esc(x.originalUrl)+'?download=1" download>원본 다운로드</a></div></div></article>').join(''):'<div class="dl-empty">'+(query?'검색 결과가 없습니다.':'등록된 '+cats[category]+' 자료가 없습니다.')+'</div>';
 syncWallpaperButtons();
}
async function loadPublic(force=false){if(publicState&&!force){renderPublic();return}if(pendingPublic)return pendingPublic;status.textContent='자료를 불러오는 중…';pendingPublic=(async()=>{try{publicState=await get();renderPublic()}catch(e){status.textContent=e.message;grid.innerHTML=''}finally{pendingPublic=null}})();return pendingPublic}
const dialog=document.createElement('dialog');dialog.className='dl-modal';dialog.innerHTML='<div class="dl-modal-head"><h2></h2><button type="button" data-dl-close aria-label="닫기">닫기</button></div><div class="dl-modal-art"></div><div class="dl-modal-copy"></div>';document.body.append(dialog);

let displayed=null,hover=null,modalPlayback=null,activeFetch=null;
const playbackCache=new Map();
const PLAYBACK_LIMIT=128*1024*1024,HOVER_DELAY=180;
let playbackBytes=0;
function pinned(url){return hover?.item.originalUrl===url||modalPlayback?.item.originalUrl===url}
function discardPlayback(url){const entry=playbackCache.get(url);if(!entry)return;playbackCache.delete(url);playbackBytes-=entry.size;URL.revokeObjectURL(entry.src)}
function trimPlayback(){for(const [url] of playbackCache){if(playbackBytes<=PLAYBACK_LIMIT)break;if(!pinned(url))discardPlayback(url)}}
function prunePlaybackCache(){if(!publicState)return;const allowed=new Set(publicState.items.map(x=>x.originalUrl));for(const [url] of playbackCache){if(!allowed.has(url)&&!pinned(url))discardPlayback(url)}}
function touchPlayback(url){const entry=playbackCache.get(url);if(!entry)return null;playbackCache.delete(url);playbackCache.set(url,entry);return entry.src}
async function playbackSource(url,valid){
 // One in-flight original per tab. While it finishes, transient hover targets
 // are discarded, not queued as downloads. Completed bytes are reused as Blob URLs.
 while(valid()){
  const cached=touchPlayback(url);if(cached)return cached;
  if(activeFetch){const current=activeFetch;try{await current.promise}catch(error){if(current.url===url)throw error}continue}
  const current={url,promise:null};activeFetch=current;
  current.promise=(async()=>{
   const response=await fetch(url,{credentials:'same-origin',cache:'no-store'});
   if(!response.ok)throw Error('GIF를 불러오지 못했습니다.');
   const blob=await response.blob();
   if(blob.type!=='image/gif'||!blob.size||blob.size>32*1024*1024)throw Error('GIF 파일을 확인해 주세요.');
   const entry={src:URL.createObjectURL(blob),size:blob.size};
   playbackCache.set(url,entry);playbackBytes+=entry.size;trimPlayback();
   return entry.src;
  })();
  try{await current.promise}finally{if(activeFetch===current)activeFetch=null}
 }
 return null;
}
function clearPlayback(state){if(!state)return;clearTimeout(state.timer);state.overlay?.remove();state.node.classList.remove('dl-animation-loading','dl-animation-playing','dl-animation-failed')}
function stopHover(){const previous=hover;hover=null;clearPlayback(previous);trimPlayback()}
function stopModalPlayback(){const previous=modalPlayback;modalPlayback=null;clearPlayback(previous);trimPlayback()}
function validPlayback(state){return state.node.isConnected&&(state===hover||state===modalPlayback)}
async function playAnimation(state){
 if(!validPlayback(state))return;
 state.node.classList.add('dl-animation-loading');
 try{
  const src=await playbackSource(state.item.originalUrl,()=>validPlayback(state));
  if(!src||!validPlayback(state))return;
  const image=document.createElement('img');image.className='dl-animation-layer';image.alt='';image.setAttribute('aria-hidden','true');state.overlay=image;
  image.onload=()=>{if(validPlayback(state)){state.node.classList.remove('dl-animation-loading');state.node.classList.add('dl-animation-playing')}};
  image.onerror=()=>{if(validPlayback(state)){image.remove();state.node.classList.remove('dl-animation-loading');state.node.classList.add('dl-animation-failed');if(state===modalPlayback)dialog.querySelector('[data-dl-play]').hidden=false;discardPlayback(state.item.originalUrl)}};
  state.node.append(image);image.src=src;
 }catch(error){if(validPlayback(state)){state.node.classList.remove('dl-animation-loading');state.node.classList.add('dl-animation-failed');if(state===modalPlayback)dialog.querySelector('[data-dl-play]').hidden=false}}
}
function beginHover(node){if(dialog.open||hover?.node===node)return;stopHover();const item=publicState?.items.find(x=>x.id===node.dataset.dlPreview);if(item?.type!=='image/gif')return;const state={node,item};hover=state;state.timer=setTimeout(()=>void playAnimation(state),HOVER_DELAY)}
grid.addEventListener('pointerover',e=>{if(e.pointerType!=='mouse'&&e.pointerType!=='pen')return;const node=e.target.closest('.dl-picture');if(node&&!node.contains(e.relatedTarget))beginHover(node)});
grid.addEventListener('pointerout',e=>{const node=e.target.closest('.dl-picture');if(node&&hover?.node===node&&!node.contains(e.relatedTarget))stopHover()});
grid.addEventListener('pointerleave',stopHover);
function closePreview(){stopModalPlayback();dialog.close();dialog.querySelector('.dl-modal-art').replaceChildren();displayed=null}
dialog.addEventListener('close',()=>{if(dialog.open)return;stopModalPlayback();dialog.querySelector('.dl-modal-art').replaceChildren();displayed=null});
dialog.addEventListener('click',e=>{
 if(e.target===dialog||e.target.closest('[data-dl-close]')){closePreview();return}
 const wall=e.target.closest('[data-dl-wallpaper]');if(wall){void toggleWallpaper(wall.dataset.dlWallpaper);return}
 const play=e.target.closest('[data-dl-play]');if(!play||!displayed)return;
 if(displayed.type==='image/gif'){stopModalPlayback();play.hidden=true;modalPlayback={node:dialog.querySelector('.dl-modal-art'),item:displayed};void playAnimation(modalPlayback)}
 else{const img=dialog.querySelector('.dl-modal-art img');if(img){img.src=displayed.originalUrl;play.remove()}}
});
function showPreview(x){
 if(!x)return;stopHover();stopModalPlayback();displayed=x;
 dialog.querySelector('h2').textContent=cats[x.category]+' 미리보기';
 const art=dialog.querySelector('.dl-modal-art');art.innerHTML=media(x);
 dialog.querySelector('.dl-modal-copy').innerHTML='<p>'+esc(info(x))+'</p>'+(x.author?'<p>원작자: '+esc(x.author)+'</p>':'')+(x.description?'<p>'+esc(x.description)+'</p>':'')+'<div class="dl-actions">'+(x.type==='image/gif'?'<button type="button" data-dl-play hidden>다시 재생</button>':button('원본 확대','data-dl-play','1'))+wallpaperButton(x)+'<a class="dl-download" href="'+esc(x.originalUrl)+'?download=1" download>원본 다운로드</a></div><p class="dl-wallpaper-error" role="status"></p>';
 syncWallpaperButtons();
 if(!dialog.open)dialog.showModal();
 if(x.type==='image/gif'){modalPlayback={node:art,item:x};void playAnimation(modalPlayback)}
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopHover()});
root.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.dlWallpaper){void toggleWallpaper(b.dataset.dlWallpaper)}else if(b.dataset.dlCat){category=b.dataset.dlCat;renderPublic()}else if(b.hasAttribute('data-dl-refresh'))void loadPublic(true);else if(b.dataset.dlPreview)showPreview(publicState?.items.find(x=>x.id===b.dataset.dlPreview))});
root.querySelector('input').addEventListener('input',e=>{query=e.target.value;renderPublic()});root.querySelector('select').addEventListener('change',e=>{sort=e.target.value;renderPublic()});
const adminRoot=()=>document.getElementById('mwsDownloadAdmin');
let currentPreview=null,previewURL='',originals=[];
function releasePreview(){if(previewURL)URL.revokeObjectURL(previewURL);previewURL='';currentPreview=null}
async function thumbnail(file){
 const bitmap=await createImageBitmap(file);try{
 const scale=Math.min(1,800/Math.max(bitmap.width,bitmap.height)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',.84));if(!blob||blob.size>1048576)throw Error('미리보기 생성 실패');return {blob,width:bitmap.width,height:bitmap.height}
 }finally{bitmap.close()}
}
function bulkHTML(){return '<section class="dl-bulk"><div class="dl-bulk-head"><div class="dl-bulk-category"><label for="dlBulkCategory">등록 분류</label><select id="dlBulkCategory" data-dl-bulk-category>'+Object.entries(cats).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')+'</select></div><label class="dl-bulk-visible"><input type="checkbox" data-dl-bulk-visible checked> 공개</label></div><input type="file" data-dl-bulk-input multiple accept="image/png,image/jpeg,image/webp,image/gif" hidden><button type="button" class="dl-bulk-drop" data-dl-bulk-pick><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4m-5 5 5-5 5 5M4 16v4h16v-4"/></svg><span>이미지 여러 장을 여기로 드래그하거나 클릭해 선택</span><small>선택 즉시 등록 · 파일당 32MiB</small></button><details class="dl-bulk-extra"><summary>원작자 및 설명 추가 - 선택 사항</summary><div><label>원작자<input data-dl-bulk-author maxlength="100" placeholder="원작자 이름 또는 @계정"></label><label>설명<textarea data-dl-bulk-description maxlength="600" rows="2"></textarea></label></div></details><div class="dl-bulk-progress" hidden><progress data-dl-bulk-progress max="100" value="0"></progress><span data-dl-bulk-status role="status"></span></div><div data-dl-bulk-result role="status"></div><button type="button" data-dl-bulk-retry hidden>실패한 파일 다시 등록</button></section>'}
function editorHTML(){return '<form class="dl-editor" hidden><div class="dl-editor-head"><h3>파일 등록</h3>'+button('취소','data-dl-cancel','1')+'</div><div class="dl-editor-grid"><div><label>분류<select name="category">'+Object.entries(cats).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')+'</select></label><label>원본 이미지<input name="original" type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple></label><div class="dl-drop" tabindex="0">여기에 파일을 드래그하거나 원본 이미지 선택</div><p class="dl-fileinfo"></p><label>원작자<input name="author" maxlength="100" placeholder="원작자 이름 또는 @계정"></label><label>설명<textarea name="description" maxlength="600" rows="3"></textarea></label><label class="dl-check"><input name="visible" type="checkbox" checked>자료실 공개</label></div><div><div class="dl-editor-preview"></div><label>미리보기 이미지 변경<input name="preview" type="file" accept="image/png,image/jpeg,image/webp,image/gif"></label>'+button('원본으로 자동 생성','data-dl-auto','1')+'<p class="dl-meta">원본은 파일당 최대 32MiB, 미리보기는 자동 최적화됩니다.</p></div></div><div class="dl-save-row"><progress max="100" value="0" hidden></progress><span class="dl-editor-status" role="status"></span><button type="submit" class="dl-download">저장</button></div></form>'}

let orderDraft=null,drag=null;
function orderedItems(){const items=adminState?.items||[];if(!orderDraft)return items;const byId=new Map(items.map(x=>[x.id,x]));return orderDraft.map(id=>byId.get(id)).filter(Boolean)}
function updateOrderControls(){
 const a=adminRoot();if(!a)return;
 const draft=Boolean(orderDraft);a.querySelector('.dl-order-controls').hidden=!draft;
 a.querySelectorAll('.dl-bulk button,.dl-bulk input,.dl-bulk select,.dl-bulk textarea,[data-dl-add],[data-dl-admin-refresh],[data-dl-edit],[data-dl-toggle],[data-dl-delete]').forEach(b=>{b.disabled=draft||busy});
}
function arrange(source,target,after){
 if(source===target||!adminState||busy)return;
 const all=orderedItems(),visible=all.filter(x=>adminFilter==='all'||x.category===adminFilter).map(x=>x.id);
 if(!visible.includes(source)||!visible.includes(target))return;
 const next=visible.filter(id=>id!==source);next.splice(next.indexOf(target)+(after?1:0),0,source);
 if(next.every((id,i)=>id===visible[i]))return;
 const ids=new Set(visible);let i=0;orderDraft=all.map(x=>ids.has(x.id)?next[i++]:x.id);
 if(orderDraft.every((id,n)=>id===adminState.items[n].id))orderDraft=null;
 closeEditor();renderAdmin();
}
function stopDrag(){if(!drag)return;cancelAnimationFrame(drag.frame);drag.row.classList.remove('dl-dragging');drag.target?.classList.remove('dl-drop-before','dl-drop-after');drag=null}
function markTarget(){
 if(!drag)return;const list=adminRoot().querySelector('.dl-admin-list'),rows=[...list.querySelectorAll('[data-dl-row]')];const y=drag.y;
 let target=rows.find(row=>y<row.getBoundingClientRect().bottom)||rows.at(-1);
 if(!target)return;
 drag.target?.classList.remove('dl-drop-before','dl-drop-after');
 drag.target=target;const r=target.getBoundingClientRect();drag.after=y>r.top+r.height/2;
 if(target!==drag.row)target.classList.add(drag.after?'dl-drop-after':'dl-drop-before');
}
function scrollDrag(){
 if(!drag)return;
 let sc=drag.scroll,rect=sc===document.scrollingElement?{top:0,bottom:innerHeight}:sc.getBoundingClientRect(),delta=0;
 if(drag.y<rect.top+55)delta=-Math.min(22,(rect.top+55-drag.y)/3);
 else if(drag.y>rect.bottom-55)delta=Math.min(22,(drag.y-rect.bottom+55)/3);
 if(delta){sc.scrollTop+=delta;markTarget()}
 drag.frame=requestAnimationFrame(scrollDrag);
}
function bindOrder(a){
 const list=a.querySelector('.dl-admin-list');
 list.addEventListener('pointerdown',e=>{
  const handle=e.target.closest('[data-dl-grip]');if(!handle||busy||!isAdmin()||e.button!==0)return;
  e.preventDefault();stopDrag();const row=handle.closest('[data-dl-row]');let sc=list.parentElement;
  while(sc&&!(sc.scrollHeight>sc.clientHeight+2&&/auto|scroll/.test(getComputedStyle(sc).overflowY)))sc=sc.parentElement;
  drag={row,id:row.dataset.dlRow,handle,pointer:e.pointerId,y:e.clientY,scroll:sc||document.scrollingElement,target:null,after:false};handle.setPointerCapture(e.pointerId);row.classList.add('dl-dragging');markTarget();drag.frame=requestAnimationFrame(scrollDrag);
 });
 list.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.pointer)return;drag.y=e.clientY;markTarget()});
 list.addEventListener('pointerup',e=>{if(!drag||e.pointerId!==drag.pointer)return;const {id,target,after}=drag;stopDrag();if(target)arrange(id,target.dataset.dlRow,after)});
 list.addEventListener('pointercancel',stopDrag);list.addEventListener('lostpointercapture',stopDrag);
 list.addEventListener('keydown',e=>{const grip=e.target.closest('[data-dl-grip]');if(!grip||busy||!['ArrowUp','ArrowDown','Home','End'].includes(e.key))return;e.preventDefault();const rows=[...list.querySelectorAll('[data-dl-row]')],id=grip.dataset.dlGrip,i=rows.findIndex(r=>r.dataset.dlRow===id),to=e.key==='Home'?0:e.key==='End'?rows.length-1:i+(e.key==='ArrowUp'?-1:1);if(to>=0&&to<rows.length){arrange(id,rows[to].dataset.dlRow,to>i);[...list.querySelectorAll('[data-dl-grip]')].find(b=>b.dataset.dlGrip===id)?.focus({preventScroll:true})}});
}
async function saveOrder(){
 if(!orderDraft||busy||!isAdmin())return;
 const order=[...orderDraft];setBusy(true);
 try{const state=await post({action:'reorder',order});orderDraft=null;applyState(state)}
 catch(e){adminRoot().querySelector('.dl-admin-summary').textContent=e.status===409?'다른 변경사항이 있습니다. 순서 편집 취소 후 새로고침해 주세요.':e.message}
 finally{setBusy(false);updateOrderControls()}
}

function mountAdmin(){const a=adminRoot();if(!a||a.dataset.dlMounted)return a;a.dataset.dlMounted='1';a.innerHTML='<div class="dl-admin-head"><h2>다운로드 관리</h2><div class="dl-actions">'+button('새로고침','data-dl-admin-refresh','1')+button('이미지 추가','data-dl-add','1','dl-download')+'</div></div><div class="dl-admin-summary" role="status"></div><div class="dl-tabs"><button type="button" data-dl-admin-cat="all" aria-pressed="true">전체</button>'+tabs('','data-dl-admin-cat')+'</div>'+bulkHTML()+editorHTML()+'<div class="dl-order-hint">왼쪽 손잡이를 드래그해 순서 변경</div><div class="dl-order-controls" hidden><span>순서 변경 사항</span>'+button('취소','data-dl-order-cancel','1')+button('순서 저장','data-dl-order-save','1','dl-download')+'</div><div class="dl-admin-list"></div>';
 const f=a.querySelector('form');
 bindBulk(a);bindOrder(a);
 f.elements.original.addEventListener('change',()=>void chooseFiles([...f.elements.original.files]));
 f.elements.preview.addEventListener('change',async()=>{const file=f.elements.preview.files[0];if(file){try{const t=await thumbnail(file);setPreview(t.blob)}catch(e){editorStatus(e.message)}}});
 const drop=f.querySelector('.dl-drop');drop.addEventListener('dragover',e=>{e.preventDefault();drop.classList.add('is-over')});drop.addEventListener('dragleave',()=>drop.classList.remove('is-over'));drop.addEventListener('drop',e=>{e.preventDefault();drop.classList.remove('is-over');void chooseFiles([...e.dataTransfer.files])});drop.addEventListener('click',()=>f.elements.original.click());drop.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();f.elements.original.click()}});
 f.addEventListener('submit',e=>{e.preventDefault();void save()});
 a.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||busy)return;if(b.hasAttribute('data-dl-order-save')){void saveOrder();return}if(b.hasAttribute('data-dl-order-cancel')){orderDraft=null;renderAdmin();return}if(orderDraft&&!b.dataset.dlAdminCat)return;const item=adminState?.items.find(x=>x.id===b.dataset.dlEdit||x.id===b.dataset.dlDelete||x.id===b.dataset.dlToggle);if(b.dataset.dlAdminCat){adminFilter=b.dataset.dlAdminCat;if(cats[adminFilter])a.querySelector('[data-dl-bulk-category]').value=adminFilter;renderAdmin()}else if(b.hasAttribute('data-dl-add')){closeEditor();a.querySelector('[data-dl-bulk-input]').click()}else if(b.hasAttribute('data-dl-admin-refresh'))void loadAdmin(true);else if(b.hasAttribute('data-dl-cancel'))closeEditor();else if(b.hasAttribute('data-dl-auto')){if(originals[0])void thumbnail(originals[0]).then(t=>setPreview(t.blob)).catch(e=>editorStatus(e.message));else if(editing)void fetch(editing.originalUrl).then(r=>{if(!r.ok)throw Error('원본을 불러올 수 없습니다.');return r.blob()}).then(thumbnail).then(t=>setPreview(t.blob)).catch(e=>editorStatus(e.message))}else if(b.dataset.dlEdit&&item)openEditor(item);else if(b.dataset.dlDelete&&item&&confirm('선택한 이미지를 삭제하시겠습니까?'))void mutate({action:'delete',id:item.id});else if(b.dataset.dlToggle&&item)void mutate({...item,action:'save',visible:!item.visible});});
 return a
}

let retryBatch=[];
function bindBulk(a){
 const input=a.querySelector('[data-dl-bulk-input]'),drop=a.querySelector('[data-dl-bulk-pick]'),retry=a.querySelector('[data-dl-bulk-retry]');
 drop.addEventListener('click',()=>{if(!busy&&isAdmin())input.click()});
 input.addEventListener('change',()=>{const files=[...input.files];input.value='';if(files.length)void startBulk(files)});
 drop.addEventListener('dragover',e=>{e.preventDefault();if(!busy)drop.classList.add('is-over')});
 drop.addEventListener('dragleave',()=>drop.classList.remove('is-over'));
 drop.addEventListener('drop',e=>{e.preventDefault();drop.classList.remove('is-over');if(!busy)void startBulk([...e.dataTransfer.files])});
 retry.addEventListener('click',()=>{if(!busy&&retryBatch.length)void runBulk(retryBatch)});
}
async function startBulk(files){
 if(!isAdmin()||busy||orderDraft||!files.length)return;
 const a=adminRoot();if(!adminState)await loadAdmin();if(!adminState||busy||!isAdmin())return;
 closeEditor();
 const meta={action:'save',category:a.querySelector('[data-dl-bulk-category]').value,visible:a.querySelector('[data-dl-bulk-visible]').checked,author:a.querySelector('[data-dl-bulk-author]').value.trim(),description:a.querySelector('[data-dl-bulk-description]').value.trim()};
 await runBulk(files.map(file=>({file,meta:{...meta,uploadId:crypto.randomUUID()}})));
}
async function runBulk(batch){
 if(!isAdmin()||busy||!adminState||!batch.length)return;
 const a=adminRoot(),bar=a.querySelector('[data-dl-bulk-progress]'),status=a.querySelector('[data-dl-bulk-status]'),result=a.querySelector('[data-dl-bulk-result]'),retry=a.querySelector('[data-dl-bulk-retry]'),started=epoch;
 retry.hidden=true;retryBatch=[];result.textContent='';bar.parentElement.hidden=false;bar.max=batch.length;bar.value=0;setBusy(true);let done=0,fail=[];
 try{
  for(const task of batch){
   if(!isAdmin()||epoch!==started)break;
   status.textContent=(done+fail.length+1)+' / '+batch.length+' 등록 중';
   try{
    const file=task.file;
    if(!['image/png','image/jpeg','image/webp','image/gif'].includes(file.type)||!file.size||file.size>32*1048576)throw Error('지원 형식 또는 32MiB 제한');
    if(task.meta.category==='gif'&&file.type!=='image/gif')throw Error('GIF 파일만 등록 가능');
    const t=await thumbnail(file);
    let state;
    try{state=await post(task.meta,file,t.blob,true)}catch(e){
     if(e.status!==409)throw e;
     adminState=await get(true);
     state=await post(task.meta,file,t.blob,true);
    }
    if(!isAdmin()||epoch!==started)break;
    adminState=state;done++;
   }catch(e){fail.push({...task,error:e.message})}
   bar.value=done+fail.length;
  }
  if(epoch!==started||!isAdmin())return;
  applyState(adminState);retryBatch=fail;retry.hidden=!fail.length;
  result.textContent='등록 완료 '+done+'개'+(fail.length?' · 실패 '+fail.length+'개':'');
  if(fail.length){const list=document.createElement('ul');for(const task of fail){const li=document.createElement('li');li.textContent=task.file.name+' - '+task.error;list.append(li)}result.append(list)}
  status.textContent='처리 완료';
 }finally{setBusy(false)}
}

function editorStatus(s){const a=adminRoot();if(a)a.querySelector('.dl-editor-status').textContent=s}
function setPreview(blob){releasePreview();currentPreview=blob;previewURL=URL.createObjectURL(blob);adminRoot().querySelector('.dl-editor-preview').innerHTML='<img alt="등록할 미리보기" src="'+previewURL+'">'}
function closeEditor(){releasePreview();originals=[];editing=null;const f=adminRoot()?.querySelector('form');if(f){f.reset();f.hidden=true;f.querySelector('.dl-editor-preview').replaceChildren()}}
function openEditor(x=null){if(!isAdmin()||!adminState)return;const f=adminRoot().querySelector('form');closeEditor();editing=x;f.hidden=false;f.elements.original.multiple=!x;f.querySelector('h3').textContent=x?'파일 정보 수정':'파일 등록';f.elements.category.value=x?.category||(cats[adminFilter]?adminFilter:'wallpaper');f.elements.author.value=x?.author||'';f.elements.description.value=x?.description||'';f.elements.visible.checked=x?.visible??true;f.querySelector('.dl-fileinfo').textContent=x?info(x):'';if(x)f.querySelector('.dl-editor-preview').innerHTML=media(x);editorStatus('');f.scrollIntoView({block:'nearest',behavior:'smooth'})}
async function chooseFiles(files){const f=adminRoot().querySelector('form');if(!files.length)return;if(editing&&files.length!==1){editorStatus('교체는 한 파일씩 가능합니다.');return}if(files.some(x=>!['image/png','image/jpeg','image/webp','image/gif'].includes(x.type)||x.size>32*1048576||!x.size)){editorStatus('PNG, JPG, WebP, GIF 파일을 32MiB 이하로 선택해 주세요.');return}originals=files;try{const t=await thumbnail(files[0]);setPreview(t.blob);f.querySelector('.dl-fileinfo').textContent=files.length===1?t.width+' × '+t.height+' · '+fmt(files[0].size):files.length+'개 · '+fmt(files.reduce((s,x)=>s+x.size,0));if(!editing&&files.every(x=>x.type==='image/gif'))f.elements.category.value='gif';editorStatus(files.length>1?'여러 파일을 순서대로 등록합니다.':'')}catch(e){originals=[];editorStatus(e.message)}}
function renderAdmin(){const a=adminRoot();if(!a||!adminState||!isAdmin())return;const items=orderedItems(); a.querySelector('.dl-admin-summary').textContent=items.length+'개 · 공개 '+items.filter(x=>x.visible).length+'개 · 저장 용량 '+fmt(items.reduce((s,x)=>s+x.size+(x.previewSize||0),0));a.querySelectorAll('[data-dl-admin-cat]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.dlAdminCat===adminFilter)));a.querySelector('.dl-admin-list').innerHTML=items.filter(x=>adminFilter==='all'||x.category===adminFilter).map(x=>'<article class="dl-admin-item" data-dl-row="'+esc(x.id)+'"><button type="button" class="dl-grip" data-dl-grip="'+esc(x.id)+'" aria-label="순서 변경, 방향키 또는 드래그" title="드래그해서 순서 변경"><svg viewBox="0 0 16 20" aria-hidden="true"><path d="M5 4h.01M11 4h.01M5 10h.01M11 10h.01M5 16h.01M11 16h.01"/></svg></button>'+media(x)+'<div><p class="dl-meta">'+esc(cats[x.category])+' · '+esc(info(x))+'</p>'+(x.author?'<p class="dl-author">원작자: '+esc(x.author)+'</p>':'')+(x.description?'<p class="dl-description">'+esc(x.description)+'</p>':'')+'<span class="dl-visibility">'+(x.visible?'공개 중':'숨김')+'</span></div><div class="dl-actions">'+button('편집','data-dl-edit',x.id)+button(x.visible?'숨기기':'공개','data-dl-toggle',x.id)+button('삭제','data-dl-delete',x.id,'dl-danger')+'</div></article>').join('')||'<div class="dl-empty">등록된 파일이 없습니다.</div>';updateOrderControls()}
async function loadAdmin(force=false){const a=mountAdmin();if(!a||!isAdmin())return;if(adminState&&!force){renderAdmin();return}if(pendingAdmin)return pendingAdmin;const started=epoch;a.querySelector('.dl-admin-summary').textContent='자료를 불러오는 중…';pendingAdmin=(async()=>{try{const state=await get(true);if(started!==epoch||!isAdmin())return;adminState=state;renderAdmin()}catch(e){a.querySelector('.dl-admin-summary').textContent=e.message}finally{pendingAdmin=null}})();return pendingAdmin}
function post(meta,original,preview,bulk=false){return new Promise((resolve,reject)=>{const form=new FormData();form.set('meta',JSON.stringify({...meta,version:adminState.version}));if(original)form.set('original',original);if(preview)form.set('preview',preview,'preview.webp');const xhr=new XMLHttpRequest();xhr.open('POST','/api/download-library');xhr.responseType='json';xhr.timeout=120000;const progress=adminRoot().querySelector('.dl-editor progress');if(!bulk){progress.hidden=false;progress.value=0}xhr.upload.onprogress=e=>{if(!bulk&&e.lengthComputable)progress.value=Math.round(e.loaded/e.total*100)};xhr.onload=()=>{progress.hidden=true;if(xhr.status>=200&&xhr.status<300&&xhr.response)resolve(xhr.response);else {const error=Error(xhr.response?.error||'저장 실패: '+xhr.status);error.status=xhr.status;reject(error)}};xhr.onerror=xhr.ontimeout=()=>{progress.hidden=true;reject(Error('업로드 연결 실패. 다시 시도해 주세요.'))};xhr.send(form)})}
function setBusy(v){busy=v;const a=adminRoot();a?.querySelectorAll('button,input,select,textarea').forEach(b=>{if(v){b.dataset.dlDisabled=String(b.disabled);b.disabled=true}else if(b.dataset.dlDisabled!==undefined){b.disabled=b.dataset.dlDisabled==='true';delete b.dataset.dlDisabled}});if(!v)updateOrderControls()}
function applyState(state){adminState=state;publicState={version:state.version,items:state.items.filter(x=>x.visible)};renderPublic();renderAdmin()}
async function mutate(meta){if(!isAdmin()||busy||!adminState)return;setBusy(true);try{applyState(await post(meta))}catch(e){adminRoot().querySelector('.dl-admin-summary').textContent=e.message}finally{setBusy(false)}}
async function save(){if(!isAdmin()||busy||!adminState)return;const f=adminRoot().querySelector('form'),meta={action:'save',id:editing?.id,category:f.elements.category.value,author:f.elements.author.value.trim(),description:f.elements.description.value,visible:f.elements.visible.checked};if(!editing&&!originals.length){editorStatus('원본 파일을 선택해 주세요.');return}setBusy(true);let done=0;try{if(originals.length>1){const batch=[...originals];for(const file of batch){editorStatus((done+1)+' / '+batch.length+' 업로드 중');const t=await thumbnail(file);applyState(await post({...meta,id:undefined},file,t.blob));done++;} }else{applyState(await post(meta,originals[0],currentPreview));done++}closeEditor();adminRoot().querySelector('.dl-admin-summary').textContent+=' · 저장 완료'}catch(e){if(originals.length>1&&done)originals=originals.slice(done);editorStatus((done?'저장 완료 '+done+'개 · ':'')+e.message)}finally{setBusy(false)}}
window.mwsDownloadLibraryV1={openAdmin:()=>void loadAdmin(),open:()=>void loadPublic()};
window.addEventListener('mws:workspace-tab-v1',e=>{if(e.detail?.tab==='downloads')void loadPublic();else{stopHover();if(dialog.open)closePreview()}});
window.addEventListener('mws:app-ready',()=>{epoch++;adminState=null;orderDraft=null;stopDrag();if(!isAdmin()){retryBatch=[];closeEditor();const a=adminRoot();if(a){a.querySelector('.dl-admin-list')?.replaceChildren();const s=a.querySelector('.dl-admin-summary');if(s)s.textContent='';}}if(root.closest('.section')?.classList.contains('active'))void loadPublic();if(isAdmin()&&adminRoot()&&!adminRoot().hidden&&document.getElementById('settings').classList.contains('active'))void loadAdmin()});
if(root.closest('.section')?.classList.contains('active'))void loadPublic();
})();

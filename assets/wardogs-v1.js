/* WARDOGS Phase 138 - zoom-out black canvas + stable portrait loading */
(()=>{
'use strict';
if(window.__mwsWardogsV117)return;
window.__mwsWardogsV117=true;

const CLASSES=Object.freeze([
  {id:'assault',name:'어썰트',code:'ASLT',label:'어썰트'},
  {id:'medic',name:'메딕',code:'MED',label:'메딕'},
  {id:'recon',name:'리콘',code:'RCN',label:'리콘'},
  {id:'support',name:'서포트',code:'SUP',label:'서포트'},
  {id:'driver',name:'드라이버',code:'DRV',label:'드라이버'},
  {id:'pilot',name:'파일럿',code:'PLT',label:'파일럿'},
  {id:'unassigned',name:'미배치',code:'UNA',label:'미배치'}
]);
const VIEW_CLASSES=Object.freeze([
  {id:'all',name:'전체',code:'ALL',label:'전체'},
  ...CLASSES
]);

const CLASS_FRAMES=Object.freeze({
  assault:'assets/wardogs-frames/assault.webp?v=phase166',
  medic:'assets/wardogs-frames/medic.webp?v=phase165',
  recon:'assets/wardogs-frames/recon.webp?v=phase163',
  support:'assets/wardogs-frames/support.webp?v=phase166',
  driver:'assets/wardogs-frames/driver.webp?v=phase161',
  pilot:'assets/wardogs-frames/pilot.webp?v=phase166',
  unassigned:'assets/wardogs-frames/unassigned.webp?v=phase168'
});
function applyClassFrame(layer,classId){
  if(!layer)return;
  const frame=CLASS_FRAMES[String(classId||'')]||CLASS_FRAMES.assault;
  layer.style.backgroundImage=`url("${frame}")`;
}
const framePreloadCache=new Map();
function preloadClassFrame(classId){
  const frame=CLASS_FRAMES[String(classId||'')]||CLASS_FRAMES.assault;
  if(framePreloadCache.has(frame))return framePreloadCache.get(frame);
  const task=new Promise(resolve=>{
    const probe=new Image();
    let settled=false;
    const done=ok=>{
      if(settled)return;
      settled=true;
      resolve(ok===true);
    };
    const decodeAndDone=()=>{
      if(typeof probe.decode==='function'){
        Promise.resolve(probe.decode()).catch(()=>{}).finally(()=>done(true));
      }else done(true);
    };
    probe.onload=decodeAndDone;
    probe.onerror=()=>done(false);
    probe.src=frame;
    if(probe.complete&&probe.naturalWidth>0)queueMicrotask(decodeAndDone);
    setTimeout(()=>done(false),5000);
  });
  framePreloadCache.set(frame,task);
  return task;
}
function preloadAllClassFrames(){
  return Promise.allSettled(CLASSES.map(item=>preloadClassFrame(item.id)));
}
void preloadAllClassFrames();

let activeClass='all';
let renderToken=0;
let galleryObjectUrls=[];
let detailModal=null;
let detailImageUrl='';
let detailCardId='';
let detailLastFocus=null;
let detailToken=0;

function revokeGalleryUrls(){
  while(galleryObjectUrls.length){
    const url=galleryObjectUrls.pop();
    try{URL.revokeObjectURL(url)}catch(_){}
  }
}
function classMeta(id){return VIEW_CLASSES.find(item=>item.id===id)||VIEW_CLASSES[0]}
function dataApi(){return window.mwsWardogsDataV119}
function mediaApi(){return window.mwsWardogsMediaV1}
function cardById(id){
  const key=String(id||'');
  return dataApi()?.get?.()?.cards?.find?.(card=>String(card?.id||'')===key)||null;
}
function safeHttpUrl(raw){
  const value=String(raw||'').trim();
  if(!value)return '';
  try{
    const url=new URL(value,/^https?:\/\//i.test(value)?undefined:'https://example.invalid/');
    if(!/^https?:$/i.test(url.protocol))return '';
    if(url.hostname==='example.invalid')return '';
    return url.href;
  }catch(_){return ''}
}
function wardogsStationId(raw){
  const text=String(raw||'').trim();
  if(!text)return '';
  try{
    const url=new URL(/^https?:\/\//i.test(text)?text:`https://${text}`);
    const host=url.hostname.toLowerCase();
    if(!/(^|\.)sooplive\.com$/.test(host)&&!/(^|\.)afreecatv\.com$/.test(host))return '';
    const parts=url.pathname.split('/').filter(Boolean).map(part=>{try{return decodeURIComponent(part)}catch(_){return part}});
    if(parts[0]?.toLowerCase()==='station'&&parts[1])return parts[1];
    if((host.startsWith('bj.')||host.startsWith('play.'))&&parts[0])return parts[0];
    if(parts[0]&&!['live','directory'].includes(parts[0].toLowerCase()))return parts[0];
  }catch(_){}
  return '';
}

function revokeDetailImageUrl(){
  if(detailImageUrl){try{URL.revokeObjectURL(detailImageUrl)}catch(_){}detailImageUrl=''}
}
function clampPortraitValue(value,min,max,fallback){
  const number=Number(value);
  if(!Number.isFinite(number))return fallback;
  return Math.min(max,Math.max(min,number));
}
function portraitSpec(card){
  const api=dataApi();
  const link=api?.resolveContactLink?.(card);
  const contact=link?.contact||null;
  const source=card?.portraitSource==='custom'?'custom':'contact';
  const geometry={
    x:clampPortraitValue(card?.portraitPositionX,0,100,50),
    y:clampPortraitValue(card?.portraitPositionY,0,100,50),
    scale:clampPortraitValue(card?.portraitScale,0.25,3,1)
  };
  if(source==='custom'){
    return {
      source,
      imageId:String(card?.portraitImageId||card?.imageId||'').trim(),
      url:'',
      contact,
      contactId:String(card?.contactId||''),
      ...geometry
    };
  }
  return {
    source:'contact',
    imageId:'',
    url:String(contact?.image||'').trim(),
    contact,
    contactId:String(card?.contactId||''),
    ...geometry
  };
}
function applyPortraitGeometry(img,spec){
  img.classList.add('wardogs-portrait-image-v134');
  img.dataset.wardogsPortraitSource=spec.source;
  if(spec.contactId)img.dataset.contactId=spec.contactId;
  img.style.setProperty('--wd-portrait-x',spec.x+'%');
  img.style.setProperty('--wd-portrait-y',spec.y+'%');
  img.style.setProperty('--wd-portrait-scale',String(spec.scale));
}
function handleContactPortraitError(img,placeholder,container,token,expectedToken){
  queueMicrotask(()=>{
    if(token!==expectedToken())return;
    const recovery=String(img.dataset.mwsContactRecoveryV110||'');
    if(recovery==='retry')return;
    if(recovery==='failed'&&!img.isConnected){
      container.classList.add('has-image','has-contact-fallback');
      placeholder.hidden=true;
      return;
    }
    placeholder.hidden=false;
    placeholder.innerHTML='<span>CONTACT IMAGE</span><strong>LOAD FAILED</strong>';
  });
}
function linkedActiveCards(classId){
  const api=dataApi();
  if(!api?.getCards)return [];
  const source=classId==='all'
    ? (Array.isArray(api.get?.()?.cards)?api.get().cards:[]).filter(card=>card?.active!==false)
    : api.getCards(classId,{activeOnly:true});
  return source.filter(card=>api.resolveContactLink?.(card)?.linked===true);
}
function updateClassCounts(){
  const api=dataApi();
  const root=document.getElementById('wardogs');
  if(!root||!api?.getCards)return;
  for(const item of VIEW_CLASSES){
    const button=root.querySelector(`[data-wardogs-class="${item.id}"]`);
    if(!button)continue;
    let countEl=button.querySelector('.wd-class-count-v124');
    if(!countEl){
      countEl=document.createElement('span');
      countEl.className='wd-class-count-v124';
      button.appendChild(countEl);
    }
    countEl.textContent=String(linkedActiveCards(item.id).length).padStart(2,'0');
  }
}
function makeGalleryCard(card){
  const api=dataApi();
  const link=api?.resolveContactLink?.(card);
  const contact=link?.contact||null;
  const article=document.createElement('article');
  article.className='wardogs-gallery-card-v124';
  article.dataset.wardogsCardId=String(card?.id||'');
  article.dataset.wardogsContactId=String(card?.contactId||'');
  article.setAttribute('role','button');
  article.tabIndex=0;
  article.setAttribute('aria-label',`${String(contact?.name||'이름 없음')} ${classMeta(card?.classId).name} WARDOGS 카드 상세 보기`);
  article.addEventListener('click',()=>void openDetail(card.id,article));
  article.addEventListener('keydown',event=>{
    if(event.key!=='Enter'&&event.key!==' ')return;
    event.preventDefault();
    void openDetail(card.id,article);
  });

  const visual=document.createElement('div');
  visual.className='wardogs-gallery-visual-v124 wardogs-portrait-stage-v134 wardogs-composite-pending-v169';
  visual.dataset.wardogsClass=String(card?.classId||'');

  const portraitClip=document.createElement('div');
  portraitClip.className='wardogs-portrait-clip-v152';
  portraitClip.dataset.wardogsPortraitClip='gallery';
  portraitClip.setAttribute('aria-hidden','true');
  visual.appendChild(portraitClip);

  const placeholder=document.createElement('div');
  placeholder.className='wardogs-gallery-placeholder-v124';
  placeholder.innerHTML='<span>PORTRAIT</span><strong>LOADING</strong>';
  visual.appendChild(placeholder);

  const frameLayer=document.createElement('div');
  frameLayer.className='wardogs-class-frame-layer-v134';
  frameLayer.dataset.wardogsClassFrame=String(card?.classId||'');
  frameLayer.setAttribute('aria-hidden','true');
  visual.appendChild(frameLayer);

  const footer=document.createElement('div');
  footer.className='wardogs-gallery-footer-v124';

  const identity=document.createElement('div');
  identity.className='wardogs-gallery-identity-v124';
  const name=document.createElement('strong');
  name.textContent=String(contact?.name||'이름 없음');
  const meta=document.createElement('span');
  meta.textContent=`${classMeta(card?.classId).name} // ${String(card?.order??0).padStart(2,'0')}`;
  identity.append(name,meta);

  const state=document.createElement('span');
  state.className='wardogs-gallery-state-v124';
  state.textContent='ACTIVE';

  footer.append(identity,state);
  article.append(visual,footer);
  return {article,visual,portraitClip,placeholder,frameLayer};
}
async function loadGalleryImage(card,view,token){
  const spec=portraitSpec(card);
  view.visual.dataset.wardogsPortraitSource=spec.source;
  view.frameLayer.dataset.wardogsClassFrame=String(card?.classId||'');
  const frameReady=preloadClassFrame(card?.classId);
  applyClassFrame(view.frameLayer,card?.classId);

  const revealFrameOnly=async()=>{
    await frameReady;
    if(token!==renderToken)return;
    view.visual.classList.remove('wardogs-composite-pending-v169');
    view.visual.classList.add('wardogs-composite-ready-v169');
  };

  if(spec.source==='contact'){
    if(!spec.url){
      view.placeholder.hidden=false;
      view.placeholder.innerHTML='<span>CONTACT IMAGE</span><strong>NOT SET</strong>';
      await revealFrameOnly();
      return;
    }
    const img=document.createElement('img');
    img.alt='WARDOGS '+String(spec.contact?.name||'연락처')+' 프로필 이미지';
    img.loading='lazy';
    img.decoding='async';
    img.draggable=false;
    applyPortraitGeometry(img,spec);
    const ready=async()=>{
      if(token!==renderToken)return;
      await frameReady;
      if(token!==renderToken)return;
      view.visual.classList.remove('wardogs-composite-pending-v169');
      view.visual.classList.add('wardogs-composite-ready-v169','has-image');
      view.placeholder.hidden=true;
    };
    img.onload=ready;
    img.onerror=async()=>{
      handleContactPortraitError(img,view.placeholder,view.visual,token,()=>renderToken);
      await revealFrameOnly();
    };
    view.placeholder.hidden=true;
    view.portraitClip.appendChild(img);
    img.src=spec.url;
    if(img.complete&&img.naturalWidth>0)queueMicrotask(ready);
    return;
  }

  const imageId=spec.imageId;
  if(!imageId){
    view.placeholder.hidden=false;
    view.placeholder.innerHTML='<span>CUSTOM IMAGE</span><strong>NOT SET</strong>';
    await revealFrameOnly();
    return;
  }
  const media=mediaApi();
  if(!media?.getBlob){
    view.placeholder.hidden=false;
    view.placeholder.innerHTML='<span>CUSTOM IMAGE</span><strong>STORE UNAVAILABLE</strong>';
    await revealFrameOnly();
    return;
  }
  try{
    const blob=await media.getBlob(imageId);
    if(token!==renderToken)return;
    if(!(blob instanceof Blob)){
      view.placeholder.hidden=false;
      view.placeholder.innerHTML='<span>CUSTOM IMAGE</span><strong>IMAGE MISSING</strong>';
      await revealFrameOnly();
      return;
    }
    const url=URL.createObjectURL(blob);
    if(token!==renderToken){URL.revokeObjectURL(url);return}
    galleryObjectUrls.push(url);
    const img=document.createElement('img');
    img.alt='WARDOGS '+String(spec.contact?.name||'커스텀')+' 이미지';
    img.loading='lazy';
    img.decoding='async';
    img.draggable=false;
    applyPortraitGeometry(img,spec);
    const ready=async()=>{
      if(token!==renderToken)return;
      await frameReady;
      if(token!==renderToken)return;
      view.visual.classList.remove('wardogs-composite-pending-v169');
      view.visual.classList.add('wardogs-composite-ready-v169','has-image');
      view.placeholder.hidden=true;
    };
    img.onload=ready;
    img.onerror=async()=>{
      if(token===renderToken){
        view.placeholder.hidden=false;
        view.placeholder.innerHTML='<span>CUSTOM IMAGE</span><strong>LOAD FAILED</strong>';
      }
      await revealFrameOnly();
    };
    view.placeholder.hidden=true;
    view.portraitClip.appendChild(img);
    img.src=url;
    if(img.complete&&img.naturalWidth>0)queueMicrotask(ready);
  }catch(error){
    console.warn('WARDOGS gallery portrait load failed',imageId,error);
    if(token===renderToken){
      view.placeholder.hidden=false;
      view.placeholder.innerHTML='<span>CUSTOM IMAGE</span><strong>LOAD FAILED</strong>';
    }
    await revealFrameOnly();
  }
}
function ensureDetailModal(){
  if(detailModal?.isConnected)return detailModal;
  const root=document.createElement('div');
  root.id='wardogsDetailModalV125';
  root.className='wardogs-detail-modal-v125';
  root.hidden=true;
  root.setAttribute('role','dialog');
  root.setAttribute('aria-modal','true');
  root.setAttribute('aria-labelledby','wardogsDetailNameV125');
  root.innerHTML=`
    <div class="wardogs-detail-dialog-v125" role="document">
      <div class="wardogs-detail-head-v125">
        <div><span>WARDOGS PERSONNEL RECORD</span><strong id="wardogsDetailClassV125">CLASS // --</strong></div>
        <button type="button" class="wardogs-detail-close-v125" data-wardogs-detail-close aria-label="WARDOGS 상세 닫기">×</button>
      </div>
      <div class="wardogs-detail-layout-v125">
        <section class="wardogs-detail-media-v125">
          <div class="wardogs-detail-media-frame-v125 wardogs-portrait-stage-v134" data-wardogs-detail-media>
            <div class="wardogs-portrait-clip-v152" data-wardogs-detail-portrait-clip aria-hidden="true"></div>
            <div class="wardogs-detail-media-state-v125" data-wardogs-detail-media-state><span>PORTRAIT</span><strong>LOADING</strong></div>
            <div class="wardogs-class-frame-layer-v134" data-wardogs-detail-frame-layer aria-hidden="true"></div>
          </div>
        </section>
        <aside class="wardogs-detail-info-v125">
          <div class="wardogs-detail-kicker-v125">LINKED CONTACT</div>
          <h2 id="wardogsDetailNameV125">-</h2>
          <div class="wardogs-detail-tags-v125" data-wardogs-detail-tags></div>
          <div class="wardogs-detail-grid-v125">
            <div><span>SOOP ID</span><strong data-wardogs-detail-contact-id>-</strong></div>
            <div><span>WARDOGS CLASS</span><strong data-wardogs-detail-class>-</strong></div>
            <div><span>DISPLAY ORDER</span><strong data-wardogs-detail-order>-</strong></div>
            <div><span>CARD STATUS</span><strong data-wardogs-detail-status>ACTIVE</strong></div>
          </div>
          <div class="wardogs-detail-section-v125">
            <span class="wardogs-detail-label-v125">방송국 주소</span>
            <a class="wardogs-detail-link-v125" data-wardogs-detail-station target="_blank" rel="noopener noreferrer" hidden></a>
            <div class="wardogs-detail-empty-v125" data-wardogs-detail-station-empty>등록된 주소 없음</div>
          </div>
          <div class="wardogs-detail-section-v125">
            <span class="wardogs-detail-label-v125">연락처 메모</span>
            <div class="wardogs-detail-notes-v125" data-wardogs-detail-notes>등록된 메모 없음</div>
          </div>
        </aside>
      </div>
    </div>`;
  document.body.appendChild(root);
  root.querySelectorAll('[data-wardogs-detail-close]').forEach(btn=>btn.addEventListener('click',closeDetail));
  root.addEventListener('click',event=>{if(event.target===root)closeDetail()});
  detailModal=root;
  return root;
}
async function loadDetailImage(card,token){
  const root=ensureDetailModal();
  const frame=root.querySelector('[data-wardogs-detail-media]');
  const portraitClip=root.querySelector('[data-wardogs-detail-portrait-clip]');
  const stateEl=root.querySelector('[data-wardogs-detail-media-state]');
  const frameLayer=root.querySelector('[data-wardogs-detail-frame-layer]');
  if(!frame||!portraitClip||!stateEl||!frameLayer)return;
  portraitClip.replaceChildren();
  frame.classList.remove('has-image','has-contact-fallback','wardogs-composite-ready-v169');
  frame.classList.add('wardogs-composite-pending-v169');
  revokeDetailImageUrl();

  const spec=portraitSpec(card);
  frame.dataset.wardogsPortraitSource=spec.source;
  frame.dataset.wardogsClass=String(card?.classId||'');
  frameLayer.dataset.wardogsClassFrame=String(card?.classId||'');
  const frameReady=preloadClassFrame(card?.classId);
  applyClassFrame(frameLayer,card?.classId);

  const revealFrameOnly=async()=>{
    await frameReady;
    if(token!==detailToken||detailCardId!==card.id)return;
    frame.classList.remove('wardogs-composite-pending-v169');
    frame.classList.add('wardogs-composite-ready-v169');
  };

  if(spec.source==='contact'){
    if(!spec.url){
      stateEl.hidden=false;
      stateEl.innerHTML='<span>CONTACT IMAGE</span><strong>NOT SET</strong>';
      await revealFrameOnly();
      return;
    }
    const img=document.createElement('img');
    img.alt=`WARDOGS ${String(spec.contact?.name||'연락처')} 상세 프로필 이미지`;
    img.decoding='async';
    img.draggable=false;
    applyPortraitGeometry(img,spec);
    const ready=async()=>{
      if(token!==detailToken||detailCardId!==card.id)return;
      await frameReady;
      if(token!==detailToken||detailCardId!==card.id)return;
      stateEl.hidden=true;
      frame.classList.remove('wardogs-composite-pending-v169');
      frame.classList.add('wardogs-composite-ready-v169','has-image');
    };
    img.onload=ready;
    img.onerror=async()=>{
      handleContactPortraitError(img,stateEl,frame,token,()=>detailToken);
      await revealFrameOnly();
    };
    stateEl.hidden=true;
    portraitClip.appendChild(img);
    img.src=spec.url;
    if(img.complete&&img.naturalWidth>0)queueMicrotask(ready);
    return;
  }

  const imageId=spec.imageId;
  if(!imageId){
    stateEl.hidden=false;
    stateEl.innerHTML='<span>CUSTOM IMAGE</span><strong>NOT SET</strong>';
    await revealFrameOnly();
    return;
  }
  try{
    const blob=await mediaApi()?.getBlob?.(imageId);
    if(token!==detailToken||detailCardId!==card.id)return;
    if(!(blob instanceof Blob)){
      stateEl.hidden=false;
      stateEl.innerHTML='<span>CUSTOM IMAGE</span><strong>IMAGE MISSING</strong>';
      await revealFrameOnly();
      return;
    }
    const url=URL.createObjectURL(blob);
    if(token!==detailToken||detailCardId!==card.id){URL.revokeObjectURL(url);return}
    detailImageUrl=url;
    const img=document.createElement('img');
    img.alt=`WARDOGS ${String(spec.contact?.name||'커스텀')} 상세 이미지`;
    img.decoding='async';
    img.draggable=false;
    applyPortraitGeometry(img,spec);
    const ready=async()=>{
      if(token!==detailToken||detailCardId!==card.id)return;
      await frameReady;
      if(token!==detailToken||detailCardId!==card.id)return;
      stateEl.hidden=true;
      frame.classList.remove('wardogs-composite-pending-v169');
      frame.classList.add('wardogs-composite-ready-v169','has-image');
    };
    img.onload=ready;
    img.onerror=async()=>{
      if(token===detailToken){
        stateEl.hidden=false;
        stateEl.innerHTML='<span>CUSTOM IMAGE</span><strong>LOAD FAILED</strong>';
      }
      await revealFrameOnly();
    };
    stateEl.hidden=true;
    portraitClip.appendChild(img);
    img.src=url;
    if(img.complete&&img.naturalWidth>0)queueMicrotask(ready);
  }catch(error){
    console.warn('WARDOGS detail portrait load failed',imageId,error);
    if(token===detailToken){
      stateEl.hidden=false;
      stateEl.innerHTML='<span>CUSTOM IMAGE</span><strong>LOAD FAILED</strong>';
    }
    await revealFrameOnly();
  }
}
async function openDetail(cardId,opener=null){
  const card=cardById(cardId);
  const link=card?dataApi()?.resolveContactLink?.(card):null;
  if(!card||card.active===false||!link?.linked)return false;
  const contact=link.contact;
  const root=ensureDetailModal();
  detailCardId=card.id;
  detailLastFocus=opener||document.activeElement;
  const token=++detailToken;

  root.querySelector('#wardogsDetailClassV125').textContent=`CLASS // ${classMeta(card.classId).code}`;
  root.querySelector('#wardogsDetailNameV125').textContent=String(contact?.name||'이름 없음');
  const stationId=wardogsStationId(contact?.stationUrl);
  root.querySelector('[data-wardogs-detail-contact-id]').textContent=stationId||String(card.contactId||'-');
  root.querySelector('[data-wardogs-detail-class]').textContent=classMeta(card.classId).name;
  root.querySelector('[data-wardogs-detail-order]').textContent=String(Number(card.order)||0).padStart(2,'0');
  root.querySelector('[data-wardogs-detail-status]').textContent=card.active===false?'INACTIVE':'ACTIVE';

  const tags=root.querySelector('[data-wardogs-detail-tags]');
  tags.replaceChildren();
  const labels=Array.isArray(contact?.labels)?contact.labels.filter(Boolean):[];
  if(labels.length){
    for(const label of labels){
      const chip=document.createElement('span');
      chip.textContent=String(label);
      tags.appendChild(chip);
    }
  }else{
    const chip=document.createElement('span');
    chip.className='empty';
    chip.textContent='NO LABELS';
    tags.appendChild(chip);
  }

  const station=root.querySelector('[data-wardogs-detail-station]');
  const stationEmpty=root.querySelector('[data-wardogs-detail-station-empty]');
  const stationUrl=safeHttpUrl(contact?.stationUrl);
  if(stationUrl){
    station.href=stationUrl;
    station.textContent=String(contact?.stationUrl||stationUrl);
    station.hidden=false;
    stationEmpty.hidden=true;
  }else{
    station.removeAttribute('href');
    station.textContent='';
    station.hidden=true;
    stationEmpty.hidden=false;
  }
  root.querySelector('[data-wardogs-detail-notes]').textContent=String(contact?.notes||'').trim()||'등록된 메모 없음';

  root.hidden=false;
  document.body.classList.add('mws-wardogs-detail-open-v125');
  root.querySelector('[data-wardogs-detail-close]')?.focus();
  void loadDetailImage(card,token);
  return true;
}
function closeDetail(){
  if(!detailModal||detailModal.hidden)return;
  detailToken++;
  detailCardId='';
  revokeDetailImageUrl();
  detailModal.querySelector('[data-wardogs-detail-media]')?.classList.remove('has-image','wardogs-composite-pending-v169','wardogs-composite-ready-v169');
  detailModal.hidden=true;
  document.body.classList.remove('mws-wardogs-detail-open-v125');
  const focus=detailLastFocus;
  detailLastFocus=null;
  if(focus?.isConnected)setTimeout(()=>focus.focus(),0);
}

async function renderGallery(){
  const root=document.getElementById('wardogs');
  const grid=root?.querySelector('#wardogsGalleryV124');
  const empty=root?.querySelector('#wardogsEmptyV124');
  const count=root?.querySelector('#wardogsPersonnelCountV124');
  if(!root||!grid||!empty||!count)return false;

  const token=++renderToken;
  revokeGalleryUrls();
  const list=linkedActiveCards(activeClass);
  count.textContent=`PERSONNEL ${String(list.length).padStart(3,'0')}`;
  updateClassCounts();
  grid.replaceChildren();
  grid.hidden=list.length===0;
  empty.hidden=list.length>0;

  const current=classMeta(activeClass);
  const emptyText=root.querySelector('#wardogsClassEmptyText');
  if(emptyText)emptyText.textContent=`${current.label} 클래스에 표시할 활성 WARDOGS 카드가 없습니다.`;

  if(!list.length)return true;

  const pending=[];
  for(const card of list){
    const view=makeGalleryCard(card);
    grid.appendChild(view.article);
    pending.push(loadGalleryImage(card,view,token));
  }
  await Promise.allSettled(pending);
  return token===renderToken;
}

function setClass(next){
  if(!VIEW_CLASSES.some(item=>item.id===next))next='all';
  activeClass=next;
  const root=document.getElementById('wardogs');
  if(!root)return;
  root.dataset.wardogsActiveClass=next;
  root.querySelectorAll('[data-wardogs-class]').forEach(btn=>{
    const active=btn.dataset.wardogsClass===next;
    btn.classList.toggle('active',active);
    btn.setAttribute('aria-selected',active?'true':'false');
    btn.tabIndex=active?0:-1;
  });
  const current=classMeta(next);
  const title=root.querySelector('#wardogsClassStageTitle');
  const code=root.querySelector('#wardogsClassStageCode');
  if(title)title.textContent=current.name;
  if(code)code.textContent=`CLASS // ${current.code}`;
  void renderGallery();
}

function onKeydown(event){
  const button=event.target.closest?.('[data-wardogs-class]');
  if(!button||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
  const index=VIEW_CLASSES.findIndex(item=>item.id===button.dataset.wardogsClass);
  if(index<0)return;
  event.preventDefault();
  let next=index;
  if(event.key==='ArrowLeft')next=(index-1+VIEW_CLASSES.length)%VIEW_CLASSES.length;
  if(event.key==='ArrowRight')next=(index+1)%VIEW_CLASSES.length;
  if(event.key==='Home')next=0;
  if(event.key==='End')next=VIEW_CLASSES.length-1;
  setClass(VIEW_CLASSES[next].id);
  document.querySelector(`[data-wardogs-class="${VIEW_CLASSES[next].id}"]`)?.focus();
}

function init(){
  const root=document.getElementById('wardogs');
  if(!root)return;
  // Bind the class controls once, but refresh whenever hydrated data becomes
  // available or the workspace opens. The initial shell can precede hydration.
  if(root.dataset.wardogsTabsBoundV117!=='1'){
    root.dataset.wardogsTabsBoundV117='1';
    root.querySelectorAll('[data-wardogs-class]').forEach(btn=>{
      btn.addEventListener('click',()=>setClass(btn.dataset.wardogsClass));
      btn.addEventListener('keydown',onKeydown);
    });
    setClass(activeClass);
  }else if(root.classList.contains('active')){
    setClass(activeClass);
  }
}

window.mwsWardogsV117=Object.freeze({
  classes:CLASSES,
  views:VIEW_CLASSES,
  setClass,
  getActiveClass:()=>activeClass,
  init,
  renderGallery
});
window.mwsRenderWardogsGalleryV124=renderGallery;
window.__mwsWardogsGalleryV124='active-linked-order-preserving';
window.mwsOpenWardogsDetailV125=openDetail;
window.mwsCloseWardogsDetailV125=closeDetail;
window.__mwsWardogsDetailV125='linked-contact-card-detail';
window.__mwsWardogsPortraitRenderV134='contact-custom-transform-frame-slot';
window.__mwsWardogsClassFramesV135='uploaded-transparent-overlays';
window.__mwsWardogsPortraitCanvasV138='quarter-scale-contain-black-no-loading-overlay';
window.__mwsWardogsSoopIdV141='station-url-display-fallback-contact-id';
window.__mwsWardogsFrameSourcesV150='user-source-rebuild-cache-busted';
window.__mwsWardogsFrameBatchV166='assault-support-pilot-class-apertures';
window.__mwsWardogsUnassignedV168='seventh-class-last-slot';
window.__mwsWardogsAllViewV176='all-active-linked-cards-first-tab';
window.__mwsWardogsCompositeLoadV169='frame-preload-synchronized-reveal';
window.__mwsWardogsPortraitApertureV152='fixed-inner-window-manager-gallery-detail';

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});
else init();

window.addEventListener('mws:app-ready',init);
window.addEventListener('mws:cloud-runtime-v130-ready',init);
window.addEventListener('mws:workspace-tab-v1',event=>{
  if(event?.detail?.tab==='wardogs')init();
});
window.addEventListener('mws:parts-loaded',event=>{
  const parts=Array.isArray(event?.detail?.parts)?event.detail.parts:[];
  if(parts.includes('wardogs'))void renderGallery();
  else if(parts.includes('contacts')&&document.getElementById('wardogs')?.classList.contains('active'))void renderGallery();
});
window.addEventListener('mawang:datachange',event=>{
  const reason=String(event?.detail?.reason||'');
  const wardogsChanged=reason.startsWith('WARDOGS');
  const contactChanged=reason.includes('연락처')||/contact/i.test(reason);
  if(!wardogsChanged&&!contactChanged)return;
  if(detailCardId){
    const card=cardById(detailCardId);
    const link=card?dataApi()?.resolveContactLink?.(card):null;
    if(!card||card.active===false||!link?.linked)closeDetail();
    else if(contactChanged)void loadDetailImage(card,++detailToken);
  }
  void renderGallery();
});
window.addEventListener('mws:wardogs-media-ready',()=>void renderGallery());
document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&detailModal&&!detailModal.hidden){event.preventDefault();closeDetail()}
});
window.addEventListener('beforeunload',()=>{revokeGalleryUrls();revokeDetailImageUrl()},{once:true});
})();
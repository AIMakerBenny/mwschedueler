(() => {
  'use strict';
  if(window.__mwsAnnouncementCarouselV1)return;
  window.__mwsAnnouncementCarouselV1=true;
  let announcements=[
    {src:'assets/announcements/20261206-operation-m-champion.png.png',title:'환승센터 마왕의 오퍼레이션 M 우승을 축하합니다!',width:1055,height:1491},
    {src:'assets/announcements/20261126-bis.webp?v=2',title:'마 왕 BiS 전체 장비 수집 완료 · 21일차',width:1448,height:1086},
    {src:'assets/announcements/20261121-expedition.webp',title:'성검 원정대 달렌드의 성검 획득 성공',width:1448,height:1086},
  ];
  let siteState=null;
  try{if(document.body.dataset.siteAnnouncements){siteState=JSON.parse(decodeURIComponent(document.body.dataset.siteAnnouncements));if(Array.isArray(siteState.items))announcements=siteState.items}}catch(_){siteState={version:'unavailable',items:[]};announcements=[]}
  const storageKey='mws.announcements.hiddenDay.v1';
  const dayKST=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const hiddenToday=()=>{try{return localStorage.getItem(storageKey)===dayKST()}catch(_){return false}};
  const svg=path=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
  let shown=false,gateObserver=null;
  announcements=announcements.filter(item=>item.enabled!==false);

  function openAnnouncements(){
    if(shown||hiddenToday()||!announcements.length){gateObserver?.disconnect();return}
    if(document.body.classList.contains('mws-gated')||document.body.classList.contains('mws-app-loading')||!document.body.dataset.mwsMode)return;
    gateObserver?.disconnect();
    shown=true;
    const dialog=document.createElement('dialog');
    dialog.id='mwsAnnouncementDialog';
    dialog.setAttribute('aria-labelledby','mwsNoticeHeadingV1');
    dialog.innerHTML=`
      <h2 id="mwsNoticeHeadingV1" class="mws-notice-sr" tabindex="-1" autofocus>마왕 스케줄러 공지사항</h2>
      <div class="mws-notice-stage">
        <div class="mws-notice-viewport" aria-label="공지 이미지, 좌우로 드래그하여 이동" tabindex="0">
          <div class="mws-notice-track"></div>
        </div>
        <button type="button" class="mws-notice-x" data-notice-close aria-label="공지 닫기">${svg('M6 6l12 12M18 6 6 18')}</button>
        <button type="button" class="mws-notice-arrow mws-notice-prev" aria-label="이전 공지">${svg('m15 6-6 6 6 6')}</button>
        <button type="button" class="mws-notice-arrow mws-notice-next" aria-label="다음 공지">${svg('m9 6 6 6-6 6')}</button>
      </div>
      <div class="mws-notice-footer">
        <button type="button" class="mws-notice-today">오늘 하루 보지 않기</button>
        <div class="mws-notice-pagination" role="group" aria-label="공지 선택"></div>
        <div class="mws-notice-footer-actions"><button type="button" class="mws-notice-all">${svg('M4 5h16v14H4zM4 9h16M8 13h8')}<span>전체 공지 보기</span></button><button type="button" class="mws-notice-close" data-notice-close>닫기</button></div>
      </div>
      <span class="mws-notice-sr" role="status" aria-live="polite"></span>`;
    const $=selector=>dialog.querySelector(selector);
    const viewport=$('.mws-notice-viewport'),track=$('.mws-notice-track'),pagination=$('.mws-notice-pagination'),prev=$('.mws-notice-prev'),next=$('.mws-notice-next');
    const slides=[],dots=[];
    let index=0,drag=null;
    for(const [i,notice] of announcements.entries()){
      const slide=document.createElement('figure');slide.className='mws-notice-slide';
      const img=document.createElement('img');img.src=notice.src;img.alt=notice.title;img.width=notice.width||1448;img.height=notice.height||1086;
      img.draggable=false;img.decoding='async';img.fetchPriority=i===0?'high':'low';slide.append(img);track.append(slide);slides.push(slide);
      const dot=document.createElement('button');dot.type='button';dot.className='mws-notice-dot';dot.setAttribute('aria-label',`${i+1}번 공지: ${notice.title}`);
      dot.addEventListener('click',()=>go(i));pagination.append(dot);dots.push(dot);
    }
    function paint(offset=0){track.style.transform=`translate3d(calc(-${index*100}% + ${offset}px),0,0)`}
    function go(to){
      index=Math.max(0,Math.min(slides.length-1,to));
      paint();
      prev.disabled=index===0;next.disabled=index===slides.length-1;
      slides.forEach((slide,i)=>slide.setAttribute('aria-hidden',String(i!==index)));
      dots.forEach((dot,i)=>dot.setAttribute('aria-current',String(i===index)));
      $('[role="status"]').textContent=`${index+1} / ${slides.length} · ${announcements[index].title}`;
      dialog.dataset.noticeIndex=String(index);
    }
    function finishDrag(event,commit){
      if(!drag||event.pointerId!==drag.id)return;
      const delta=drag.dx,width=viewport.clientWidth,elapsed=performance.now()-drag.start;
      const distance=Math.min(96,width*.14),quick=Math.abs(delta)>24&&elapsed<240;
      drag=null;delete viewport.dataset.dragging;
      if(viewport.hasPointerCapture(event.pointerId))viewport.releasePointerCapture(event.pointerId);
      go(commit&&(Math.abs(delta)>distance||quick)?index+(delta<0?1:-1):index);
    }
    viewport.addEventListener('pointerdown',event=>{
      if(!event.isPrimary||event.button!==0||drag)return;
      drag={id:event.pointerId,x:event.clientX,dx:0,start:performance.now()};
      viewport.dataset.dragging='true';viewport.setPointerCapture(event.pointerId);
    });
    viewport.addEventListener('pointermove',event=>{
      if(!drag||drag.id!==event.pointerId)return;
      const delta=event.clientX-drag.x,max=viewport.clientWidth;
      drag.dx=Math.max(-max,Math.min(max,delta));
      const atEdge=(index===0&&delta>0)||(index===slides.length-1&&delta<0);
      paint(drag.dx*(atEdge ? .22 : 1));
    });
    viewport.addEventListener('pointerup',event=>finishDrag(event,true));
    viewport.addEventListener('pointercancel',event=>finishDrag(event,false));
    viewport.addEventListener('lostpointercapture',event=>finishDrag(event,false));
    viewport.addEventListener('dragstart',event=>event.preventDefault());
    prev.addEventListener('click',()=>go(index-1));next.addEventListener('click',()=>go(index+1));
    dialog.addEventListener('keydown',event=>{
      if(event.key==='Escape'){event.preventDefault();event.stopPropagation();dialog.close()}
      else if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();event.stopPropagation();go(index+(event.key==='ArrowRight'?1:-1))}
    });
    dialog.querySelectorAll('[data-notice-close]').forEach(button=>button.addEventListener('click',()=>dialog.close()));
    $('.mws-notice-all').addEventListener('click',()=>{dialog.close();document.getElementById('mwsAnnouncementLink')?.click()});
    $('.mws-notice-today').addEventListener('click',()=>{
      try{localStorage.setItem(storageKey,dayKST())}catch(_){}
      dialog.close();
    });
    dialog.addEventListener('close',()=>dialog.remove(),{once:true});
    document.body.append(dialog);go(0);dialog.showModal();
  }
  // The deployed Worker may dispatch app-ready before releasing the gate.
  // Observe only the gate attributes until the first successful display.
  if(!hiddenToday()){
    gateObserver=new MutationObserver(openAnnouncements);
    gateObserver.observe(document.body,{attributes:true,attributeFilter:['class','data-mws-mode']});
  }
  window.addEventListener('mws:app-ready',openAnnouncements,{once:true});
  openAnnouncements();


  // Move existing controls, never recreate them or replace their event bindings.
  function organizeSettings(){
    const settings=document.getElementById('settings');
    const old=settings?.querySelector(':scope > .grid.cols-2');
    if(!old||settings.dataset.settingsLayout==='v3')return;
    const cards=[...old.children];
    const by=s=>cards.find(card=>card.matches(s)||card.querySelector(s));
    const root=document.createElement('div');root.className='mws-settings-layout-v2';
    const tabs=document.createElement('div');tabs.className='mws-settings-tabs-v3';tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','설정 분류');root.append(tabs);
    const panels=new Map(),buttons=new Map();let current='environment';
    function select(key,focus=false){
      if(!panels.has(key)||(['notices','downloads'].includes(key)&&document.body.dataset.mwsMode!=='admin'))key='environment';
      current=key;
      for(const [id,panel] of panels){const selected=id===key;panel.hidden=!selected;const b=buttons.get(id);b.setAttribute('aria-selected',String(selected));b.tabIndex=selected?0:-1;}
      if(key==='notices'){const manager=document.getElementById('mwsAnnouncementManager');if(manager)manager.open=true;}
      if(key==='downloads')window.mwsDownloadLibraryV1?.openAdmin();
      if(focus)buttons.get(key)?.focus();
    }
    function register(key,title,panel){
      panel.id=panel.id||'mws-settings-panel-'+key;panel.setAttribute('role','tabpanel');panel.dataset.settingsPanel=key;
      const button=document.createElement('button');button.type='button';button.id='mws-settings-tab-'+key;button.textContent=title;button.setAttribute('role','tab');button.setAttribute('aria-controls',panel.id);panel.setAttribute('aria-labelledby',button.id);
      if(['notices','downloads'].includes(key))button.dataset.adminTab='1';
      button.onclick=()=>select(key);button.onkeydown=e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const keys=[...buttons.keys()].filter(k=>!['notices','downloads'].includes(k)||document.body.dataset.mwsMode==='admin');const i=keys.indexOf(current);select(e.key==='Home'?keys[0]:e.key==='End'?keys.at(-1):keys[(i+(e.key==='ArrowRight'?1:-1)+keys.length)%keys.length],true)};
      panels.set(key,panel);buttons.set(key,button);tabs.append(button);root.append(panel);
    }
    const admin=document.createElement('section');admin.className='mws-settings-admin-v2';admin.id='mwsSettingsAdminV2';
    function group(key,title,left,right){
      const section=document.createElement('section');section.className='mws-settings-group-v2';
      const heading=document.createElement('h2');heading.textContent=title;section.append(heading);
      const grid=document.createElement('div');grid.className='mws-settings-columns-v2';
      for(const items of [left,right]){
        const column=document.createElement('div');column.className='mws-settings-column-v2';
        for(const card of items){if(card)column.append(card)}
        grid.append(column);
      }
      section.append(grid);register(key,title,section);
    }
    group('environment','화면 환경',[settings.querySelector(':scope > .mws-device-card'),by('.resolution-settings-card'),by('.text-scale-settings-card')],[by('#mwsMotionSettings'),by('#mwsCursorSettings')]);
    group('design','화면 디자인',[by('#themeSelect'),by('#backgroundPreview')],[by('.ui-frame-settings-card'),by('.neo-transparency-settings-card')]);
    group('content','콘텐츠 관리',[by('.user-identity-settings-card')],[by('#categoryList')]);
    const diagnostic=by('#mwsRequestBudgetSettings');
    const dataAdmin=document.createElement('div');dataAdmin.className='mws-settings-admin-v2';if(diagnostic)dataAdmin.append(diagnostic);
    group('data','데이터 관리',[by('#resetDataBtn')],diagnostic?[dataAdmin]:[]);
    register('notices','공지 관리',admin);
    const downloads=document.createElement('section');downloads.id='mwsDownloadAdmin';register('downloads','다운로드 관리',downloads);
    // Preserve any future controls rather than silently dropping them.
    const remaining=[...old.children];if(remaining.length)group('other','기타 설정',remaining,[]);
    settings.insertBefore(root,old);old.remove();settings.dataset.settingsLayout='v3';
    select('environment');
    new MutationObserver(()=>{if(['notices','downloads'].includes(current)&&document.body.dataset.mwsMode!=='admin')select('environment')}).observe(document.body,{attributes:true,attributeFilter:['data-mws-mode']});
  }
  organizeSettings();

  const archiveSection=document.getElementById('announcementArchive');
  const archiveLink=document.getElementById('mwsAnnouncementLink');
  archiveLink?.addEventListener('click',event=>{
    event.preventDefault();
    if(typeof window.setTab!=='function')return;
    window.setTab('announcementArchive');
    window.setMobileDrawer?.(false);
  });
  function syncArchiveLink(){
    if(!archiveLink)return;
    const active=archiveSection?.classList.contains('active');
    if(active)archiveLink.setAttribute('aria-current','page');else archiveLink.removeAttribute('aria-current');
  }
  if(archiveSection&&archiveLink){
    new MutationObserver(syncArchiveLink).observe(archiveSection,{attributes:true,attributeFilter:['class']});
    syncArchiveLink();
  }
  const archiveItems=()=>[...(siteState?.items||announcements),...(siteState?.archive||[])];
  const normText=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/\s+/g,'');
  function showArchiveImage(item){
    if(!item.src)return;
    const previousFocus=document.activeElement;
    const dialog=document.createElement('dialog');dialog.className='mws-notice-preview-v2 mws-archive-preview';
    dialog.setAttribute('aria-label',item.title||'공지 이미지');
    const header=document.createElement('header');header.className='mws-archive-preview-header';
    const title=document.createElement('h3');title.textContent=item.title;title.tabIndex=-1;title.setAttribute('autofocus','');
    const close=document.createElement('button');close.type='button';close.className='mws-archive-preview-close';close.setAttribute('aria-label','닫기');close.innerHTML=svg('M6 6l12 12M18 6 6 18');close.onclick=()=>dialog.close();
    header.append(title,close);
    const img=document.createElement('img');img.src=item.src;img.alt=item.title;img.draggable=false;
    dialog.append(header,img);
    // Native dialog backdrop events target the dialog itself. Coordinates distinguish
    // its exterior from padding and prevent closing when a drag starts on the image.
    let outsideStart=null;
    const outside=e=>{const r=dialog.getBoundingClientRect();return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom};
    dialog.addEventListener('pointerdown',e=>{outsideStart=e.isPrimary&&e.button===0&&e.target===dialog&&outside(e)?e.pointerId:null});
    dialog.addEventListener('pointerup',e=>{const dismiss=outsideStart===e.pointerId&&e.target===dialog&&outside(e);outsideStart=null;if(dismiss)dialog.close()});
    dialog.addEventListener('pointercancel',()=>{outsideStart=null});
    dialog.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();dialog.close()}},true);
    dialog.addEventListener('cancel',e=>{e.preventDefault();dialog.close()});
    dialog.addEventListener('close',()=>{dialog.remove();if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true})},{once:true});
    document.body.append(dialog);dialog.showModal();title.focus({preventScroll:true});
  }
  let archivePage=1;
  function renderArchive(){
    if(!archiveSection?.classList.contains('active'))return;
    const pageTitle=document.getElementById('pageTitle');if(pageTitle)pageTitle.textContent='공지 아카이브';
    const search=archiveSection.querySelector('[data-archive-search]'),filter=archiveSection.querySelector('[data-archive-filter]'),grid=archiveSection.querySelector('[data-archive-grid]');
    const admin=document.body.dataset.mwsMode==='admin';
    archiveSection.querySelector('[data-archive-manage]').hidden=!admin||!siteState;
    const all=archiveItems();
    const matches=all.filter(x=>normText(x.title+' '+(x.date||'')).includes(normText(search.value))&&(filter.value==='all'||(filter.value==='active'?x.enabled!==false&&!x.archived:x.enabled===false||x.archived)));
    matches.sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
    archiveSection.querySelector('[data-archive-count]').textContent=matches.length+'개 공지';
    grid.replaceChildren();
    if(!matches.length){const empty=document.createElement('div');empty.className='mws-archive-empty';empty.textContent=siteState?.version==='unavailable'?'공지 데이터를 불러오지 못했습니다.':'표시할 공지가 없습니다.';grid.append(empty)}
    for(const item of matches.slice(0,archivePage*24)){
      const card=document.createElement('article');card.className='mws-archive-card';
      const imageButton=document.createElement('button');imageButton.type='button';imageButton.className='mws-archive-image';imageButton.setAttribute('aria-label',item.title+' 확대');
      const img=document.createElement('img');img.src=item.src;img.alt=item.title;img.loading='lazy';img.decoding='async';img.addEventListener('error',()=>{img.hidden=true;imageButton.classList.add('is-unavailable');imageButton.textContent='이미지를 불러올 수 없습니다'},{once:true});
      imageButton.append(img);imageButton.onclick=()=>showArchiveImage(item);
      const body=document.createElement('div');body.className='mws-archive-copy';
      const date=document.createElement('small');date.textContent=item.date||'날짜 미확인';
      const title=document.createElement('strong');title.textContent=item.title;
      const bottom=document.createElement('div');bottom.className='mws-archive-card-actions';
      const state=document.createElement('span');state.className='mws-archive-status';state.textContent=item.enabled!==false&&!item.archived?'팝업 표시':'보관 중';
      bottom.append(state);
      if(admin&&siteState){const edit=document.createElement('button');edit.type='button';edit.className='secondary';edit.textContent='수정';edit.onclick=()=>openArchiveEditor(item.id);bottom.append(edit)}
      body.append(date,title,bottom);card.append(imageButton,body);grid.append(card);
    }
    archiveSection.querySelector('[data-archive-more]').hidden=matches.length<=archivePage*24;
  }
  function openArchiveEditor(id){
    if(document.body.dataset.mwsMode!=='admin')return;
    mountAnnouncementManager();
    const panel=document.getElementById('mwsAnnouncementManager');if(!panel)return;
    archiveSection.querySelector('[data-archive-editor]').append(panel);panel.open=true;panel.mwsSelectNotice?.(id);
    const row=id?[...panel.querySelectorAll('[data-notice-id]')].find(x=>x.dataset.noticeId===id):null;
    panel.querySelectorAll('[data-notice-id]').forEach(x=>x.classList.toggle('mws-archive-selected',x===row));
    (row||panel).scrollIntoView({block:'start',behavior:'instant'});row?.querySelector('input')?.focus({preventScroll:true});
  }
  if(archiveSection){
    archiveSection.querySelector('[data-archive-search]').addEventListener('input',()=>{archivePage=1;renderArchive()});
    archiveSection.querySelector('[data-archive-filter]').addEventListener('change',()=>{archivePage=1;renderArchive()});
    archiveSection.querySelector('[data-archive-more]').onclick=()=>{archivePage++;renderArchive()};
    archiveSection.querySelector('[data-archive-manage]').onclick=()=>openArchiveEditor();
    window.addEventListener('mws:workspace-tab-v1',event=>{
      const tab=event.detail?.tab;
      if(tab==='announcementArchive'){renderArchive()}
      else{
        const panel=document.getElementById('mwsAnnouncementManager');
        if(panel&&archiveSection.contains(panel))(document.getElementById('mwsSettingsAdminV2')||document.getElementById('settings'))?.prepend(panel);
      }
    });
    new MutationObserver(renderArchive).observe(document.body,{attributes:true,attributeFilter:['data-mws-mode']});
  }

  // Admin-only editor. All published data comes from the server-rendered manifest.
  function mountAnnouncementManager(){
    const settings=document.querySelector('#settings');
    if(!settings||document.body.dataset.mwsMode!=='admin'||!document.body.dataset.siteAnnouncements)return;
    if(document.getElementById('mwsAnnouncementManager'))return;
    const panel=document.createElement('details');
    panel.id='mwsAnnouncementManager';panel.className='card mws-admin-only';
    panel.innerHTML='<summary><span>공지 관리 <small>사이트 공지 편집 및 게시</small></span><span class="chip" data-count></span></summary><div class="mws-notice-manager-body"><div class="mws-notice-filter-v3" role="group" aria-label="공지 표시 상태"><button type="button" data-notice-filter="active" aria-pressed="true">표시 중</button><button type="button" data-notice-filter="hidden" aria-pressed="false">숨긴 공지</button></div><div class="space"><span class="muted small" data-notice-hint>드래그 또는 화살표로 표시 순서를 변경하세요.</span><span class="chip" data-dirty>게시됨</span></div><div data-list></div><div class="row mws-notice-manager-actions"><button type="button" class="secondary" data-add>공지 추가</button><button type="button" class="primary" data-publish>변경사항 게시</button><button type="button" class="secondary" data-reset>변경 취소</button></div><p class="muted small" role="status" data-status></p></div>';
    (document.getElementById('mwsSettingsAdminV2')||settings).prepend(panel);
    const $=s=>panel.querySelector(s),list=$('[data-list]'),status=$('[data-status]');
    let draft=[],busy=false,dirty=false,decoding=0,dragId=null,noticeFilter='active';
    const isActive=item=>item.enabled!==false&&!item.archived;
    const visible=()=>draft.filter(item=>isActive(item)===(noticeFilter==='active'));
    const setNoticeFilter=key=>{noticeFilter=key==='hidden'?'hidden':'active';dragId=null;render()};
    panel.querySelectorAll('[data-notice-filter]').forEach(b=>b.onclick=()=>setNoticeFilter(b.dataset.noticeFilter));
    panel.mwsSelectNotice=id=>{const item=draft.find(x=>x.id===id);if(item)setNoticeFilter(isActive(item)?'active':'hidden');};
    const pending=new Map();
    const release=id=>{const p=pending.get(id);if(p){URL.revokeObjectURL(p.preview);pending.delete(id)}};
    const reset=()=>{for(const id of [...pending.keys()])release(id);draft=archiveItems().map(x=>({...x}));dirty=false;render()};
    const message=s=>status.textContent=s;
    function action(label,fn,disabled=false){
      const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent=label;b.disabled=busy||disabled;b.addEventListener('click',fn);return b;
    }
    function markDirty(){
      dirty=true;$('[data-dirty]').textContent='게시 전 변경사항';
      $('[data-publish]').disabled=busy||decoding>0||siteState.version==='unavailable';
      $('[data-reset]').disabled=busy;
      message('순서와 내용은 변경사항 게시를 누르면 전체 이용자에게 반영됩니다.');
    }
    function move(id,to){
      if(busy)return;
      const from=draft.findIndex(x=>x.id===id);
      if(from<0||to<0||to>=draft.length||from===to)return;
      if(isActive(draft[from])!==isActive(draft[to]))return;
      // Reorder within this status only, preserving every other status slot.
      const slots=draft.map((x,i)=>isActive(x)===isActive(draft[from])?i:-1).filter(i=>i>=0);
      const items=slots.map(i=>draft[i]),start=slots.indexOf(from),end=slots.indexOf(to);
      const [item]=items.splice(start,1);items.splice(end,0,item);slots.forEach((slot,i)=>{draft[slot]=items[i]});markDirty();render();
    }
    function preview(item){showArchiveImage(item)}
    function render(){
      list.replaceChildren();
      const activeCount=draft.filter(isActive).length,shown=visible();
      $('[data-count]').textContent=activeCount+'개 표시 · 총 '+draft.length+'개';
      for(const b of panel.querySelectorAll('[data-notice-filter]')){const active=b.dataset.noticeFilter==='active';b.textContent=(active?'표시 중':'숨긴 공지')+' '+(active?activeCount:draft.length-activeCount);b.setAttribute('aria-pressed',String(b.dataset.noticeFilter===noticeFilter));}
      $('[data-notice-hint]').textContent=noticeFilter==='active'?'드래그 또는 화살표로 팝업 순서를 변경하세요.':'팝업에 표시되지 않는 공지입니다. 다시 표시할 수 있습니다.';
      $('[data-dirty]').textContent=dirty?'게시 전 변경사항':'게시됨';
      $('[data-add]').disabled=busy||draft.length>=300||siteState.version==='unavailable';
      $('[data-publish]').disabled=busy||decoding>0||!dirty||siteState.version==='unavailable';
      $('[data-reset]').disabled=busy||!dirty;
      if(!shown.length){const empty=document.createElement('p');empty.className='mws-notice-empty-v3 muted small';empty.textContent=noticeFilter==='active'?'표시 중인 공지가 없습니다.':'숨긴 공지가 없습니다.';list.append(empty)}
      shown.forEach((item,position)=>{
        const i=draft.indexOf(item);
        const row=document.createElement('div');row.className='mws-notice-editor-row';row.dataset.noticeId=item.id;
        row.dataset.enabled=String(isActive(item));
        const handle=document.createElement('span');handle.className='mws-notice-reorder-handle';handle.textContent='⋮⋮ '+String(position+1).padStart(2,'0');handle.title='드래그하여 순서 변경';handle.draggable=!busy;
        handle.addEventListener('dragstart',e=>{dragId=item.id;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',item.id);row.classList.add('is-dragging')});
        handle.addEventListener('dragend',()=>{dragId=null;list.querySelectorAll('.is-dragging,.is-drop-target').forEach(el=>el.classList.remove('is-dragging','is-drop-target'))});
        row.addEventListener('dragover',e=>{if(!dragId||busy)return;e.preventDefault();e.dataTransfer.dropEffect='move';row.classList.add('is-drop-target')});
        row.addEventListener('dragleave',e=>{if(!row.contains(e.relatedTarget))row.classList.remove('is-drop-target')});
        row.addEventListener('drop',e=>{if(!dragId||busy)return;e.preventDefault();const id=dragId;dragId=null;move(id,i)});
        const img=document.createElement('img');img.alt=item.title;img.className='mws-notice-editor-thumb';img.loading='lazy';if(item.src)img.src=item.src;
        const body=document.createElement('div');body.className='mws-notice-editor-fields';
        const title=document.createElement('input');title.value=item.title;title.maxLength=120;title.placeholder='공지 제목';title.setAttribute('aria-label',(i+1)+'번 공지 제목');title.disabled=busy;
        title.addEventListener('input',()=>{item.title=title.value;markDirty()});
        const date=document.createElement('input');date.type='date';date.value=item.date||'';date.setAttribute('aria-label','공지 날짜');date.disabled=busy;date.addEventListener('change',()=>{item.date=date.value;markDirty()});
        const controls=document.createElement('div');controls.className='row';controls.style.flexWrap='wrap';
        const file=document.createElement('input');file.type='file';file.accept='image/png,image/jpeg,image/webp';file.hidden=true;
        file.addEventListener('change',async()=>{
          const selected=file.files?.[0];if(!selected)return;
          if(!['image/png','image/jpeg','image/webp'].includes(selected.type)||selected.size>8*1024*1024){message('PNG, JPG, WEBP 이미지 8MB 이하만 가능합니다.');return}
          const preview=URL.createObjectURL(selected);decoding++;$('[data-publish]').disabled=true;
          try{const probe=new Image();probe.src=preview;await probe.decode();if(!draft.includes(item)||!panel.isConnected){URL.revokeObjectURL(preview);return}if(probe.naturalWidth>12000||probe.naturalHeight>12000)throw Error();
            release(item.id);pending.set(item.id,{file:selected,preview});item.src=preview;item.width=probe.naturalWidth;item.height=probe.naturalHeight;dirty=true;render();message('이미지 선택 완료. 게시하면 모든 이용자에게 적용됩니다.');
          }catch{URL.revokeObjectURL(preview);message('이미지를 읽을 수 없습니다.')}finally{decoding--;render()}
        });
        const up=action('위로',()=>move(item.id,draft.indexOf(shown[position-1])),position===0);up.dataset.noticeMove='up';up.setAttribute('aria-label',(i+1)+'번 공지 위로 이동');
        const down=action('아래로',()=>move(item.id,draft.indexOf(shown[position+1])),position===shown.length-1);down.dataset.noticeMove='down';down.setAttribute('aria-label',(i+1)+'번 공지 아래로 이동');
        const toggle=action(isActive(item)?'팝업 숨기기':'다시 표시',()=>{item.enabled=!isActive(item);item.archived=!item.enabled;markDirty();render()});toggle.dataset.noticeToggle='1';
        controls.append(action(item.src?'이미지 교체':'이미지 선택',()=>file.click()),file,action('미리보기',()=>preview(item),!item.src),up,down,toggle);
        if(!archiveItems().some(x=>x.id===item.id)){const remove=action('추가 취소',()=>{release(item.id);draft.splice(i,1);markDirty();render()});remove.className='danger';controls.append(remove);}
        body.append(title,date,controls);row.append(handle,img,body);list.append(row);
      });
    }
    $('[data-add]').addEventListener('click',()=>{draft.push({id:crypto.randomUUID(),title:'',src:'',width:0,height:0,enabled:true,date:dayKST(),archived:false});markDirty();setNoticeFilter('active');list.lastElementChild?.querySelector('input')?.focus()});
    $('[data-reset]').addEventListener('click',()=>{reset();message('게시하지 않은 변경사항을 취소했습니다.')});
    $('[data-publish]').addEventListener('click',async()=>{
      if(busy||decoding>0||!dirty||document.body.dataset.mwsMode!=='admin')return;
      if(draft.some(x=>!x.title.trim()||!x.src)){message('모든 공지에 제목과 이미지를 등록하세요.');return}
      const form=new FormData();
      form.append('manifest',JSON.stringify({version:siteState.version,items:draft.map(({id,title,width,height,enabled,date,archived})=>({id,title,width,height,enabled:enabled!==false,date,archived:archived===true}))}));
      let size=0;for(const [id,p] of pending){size+=p.file.size;form.append('image-'+id,p.file)}
      if(size>32*1024*1024){message('한 번에 최대 32MB까지 업로드할 수 있습니다.');return}
      busy=true;render();message('게시 중…');
      try{const res=await fetch('/api/site-announcements',{method:'POST',credentials:'same-origin',body:form});const data=await res.json();if(!res.ok)throw Error(data.error||'게시 실패');
        siteState=data;announcements=data.items.filter(item=>item.enabled!==false);document.body.dataset.siteAnnouncements=encodeURIComponent(JSON.stringify(data));reset();renderArchive();message('공지 게시 완료. 새 접속부터 저장된 순서와 표시 상태가 적용됩니다.');
      }catch(error){message(error.message||'게시 실패. 다시 시도하세요.')}
      finally{busy=false;render()}
    });
    const modeObserver=new MutationObserver(()=>{if(document.body.dataset.mwsMode!=='admin'){modeObserver.disconnect();for(const id of [...pending.keys()])release(id);panel.remove()}});
    modeObserver.observe(document.body,{attributes:true,attributeFilter:['data-mws-mode']});
    reset();
    if(!document.getElementById('mwsSettingsAdminV2')?.hidden)panel.open=true;
    if(siteState.version==='unavailable')message('공지 데이터를 불러오지 못했습니다. 새로고침 후 다시 시도하세요.');
  }
  const managerObserver=new MutationObserver(mountAnnouncementManager);
  managerObserver.observe(document.body,{attributes:true,attributeFilter:['data-mws-mode','class']});
  window.addEventListener('mws:app-ready',mountAnnouncementManager);
  mountAnnouncementManager();

})();

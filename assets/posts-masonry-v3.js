/* Local-only applicant masonry. Keep original DOM, sort, filters and menu handlers. */
(()=>{
  'use strict';
  const init=()=>{
    const grid=document.getElementById('postApplicantGrid');
    const section=document.getElementById('posts');
    if(!grid||!section||!('ResizeObserver' in window))return;
    let raf=0,lastWidth=-1;
    const watched=new Set();
    const active=()=>section.classList.contains('active')&&grid.classList.contains('view-card')&&grid.clientWidth>0;
    function schedule(){if(!raf&&!document.hidden)raf=requestAnimationFrame(layout);}
    const observer=new ResizeObserver(records=>{
      let changed=false;
      for(const record of records){
        if(record.target===grid){const w=grid.clientWidth;if(w!==lastWidth){lastWidth=w;changed=true;}}
        else if(watched.has(record.target))changed=true;
      }
      if(changed)schedule();
    });
    function layout(){
      raf=0;
      const cards=[...grid.children].filter(e=>e.classList.contains('post-applicant-card'));
      if(!active()||!cards.length){
        if(grid.classList.contains('mws-post-masonry-v3'))grid.classList.remove('mws-post-masonry-v3');
        for(const card of watched)observer.unobserve(card);
        watched.clear();return;
      }
      const next=new Set(cards);
      for(const card of watched)if(!next.has(card)){observer.unobserve(card);watched.delete(card);}
      // Read all untransformed heights before writing spans. Four-pixel tracks
      // keep the number of implicit rows small even for long applicant lists.
      const spans=cards.map(card=>Math.max(1,Math.ceil((card.offsetHeight+12)/4)));
      for(let i=0;i<cards.length;i++){
        const card=cards[i],span=String(spans[i]);
        if(card.style.getPropertyValue('--post-masonry-span')!==span)card.style.setProperty('--post-masonry-span',span);
        if(!watched.has(card)){watched.add(card);observer.observe(card);}
      }
      if(!grid.classList.contains('mws-post-masonry-v3'))grid.classList.add('mws-post-masonry-v3');
    }
    observer.observe(grid);
    new MutationObserver(schedule).observe(grid,{childList:true,attributes:true,attributeFilter:['class','style']});
    new MutationObserver(schedule).observe(section,{attributes:true,attributeFilter:['class']});
    document.addEventListener('visibilitychange',()=>{if(document.hidden){if(raf)cancelAnimationFrame(raf);raf=0;}else schedule();});
    schedule();
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();

(()=>{
'use strict';
const toggle=document.getElementById('mwsQuickDisplayToggle');if(!toggle)return;
document.body.dataset.mwsQuickDisplay='true';
const version=document.getElementById('mwsBuildVersion');
if(version&&version.parentNode===toggle.parentNode&&!toggle.parentElement.classList.contains('mws-quick-display-footer')){
 const footer=document.createElement('div');footer.className='mws-quick-display-footer';
 toggle.before(footer);footer.append(toggle,version);
 version.title=version.textContent.trim();
}
const rail=toggle.closest('.sidebar');
function fitRail(){
 if(!rail||!rail.offsetHeight)return;
 const scale=rail.getBoundingClientRect().height/rail.offsetHeight;
 const mobile=document.body.dataset.deviceMode==='mobile'||document.body.dataset.resolution==='mobile'||innerWidth<=760;
 const value=!mobile&&scale>1.01?Math.floor((document.documentElement.clientHeight-Math.max(0,rail.getBoundingClientRect().top))/scale)+'px':'';
 if(rail.style.getPropertyValue('--qd-rail-max-height')!==value){if(value)rail.style.setProperty('--qd-rail-max-height',value);else rail.style.removeProperty('--qd-rail-max-height')}
}
const syncOpaque=()=>{document.body.dataset.mwsQuickOpaque=String(Number(prefs().neoTransparency??10)===0)};
const layer=document.createElement('div');layer.id='mwsQuickWallpaperLayer';layer.setAttribute('aria-hidden','true');document.body.prepend(layer);
const panel=document.createElement('section');panel.id='mwsQuickDisplayPanel';panel.setAttribute('aria-label','화면 조절');panel.inert=true;panel.innerHTML='<div class="qd-head"><strong>화면 조절</strong><button type="button" data-qd-reset-all>초기화</button></div>';document.body.append(panel);
const clamp=(v,min,max,fallback)=>Math.max(min,Math.min(max,Number.isFinite(Number(v))?Number(v):fallback));
const prefs=()=>typeof data==='object'&&data?data:{};
const hasWallpaper=()=>Boolean(prefs().backgroundImage);
const specs=[
 ['page','페이지 크기',70,180,5,'%',()=>window.getPageTextScaleV54?.()??100,100],
 ['text','글자 크기',80,200,5,'%',()=>prefs().textScale??100,100],
 ['alpha','UI 투명도',0,100,5,'%',()=>prefs().neoTransparency??10,()=>hasWallpaper()?35:10],
 ['dim','배경 어둡기',0,85,5,'%',()=>prefs().backgroundDim??45,()=>hasWallpaper()?25:45],
 ['blur','배경 흐림',0,20,1,'px',()=>prefs().backgroundBlur??0,0],
 ['space','UI 간격',70,130,5,'%',()=>prefs().uiSpacing??100,100]
];
const defaultValue=s=>typeof s[7]==='function'?s[7]():s[7];
let opened=false,frame=0,saveTimer=0;
function save(){clearTimeout(saveTimer);saveTimer=0;if(typeof mwsSaveDevicePrefs==='function')mwsSaveDevicePrefs(prefs())}
function scheduleSave(){clearTimeout(saveTimer);saveTimer=setTimeout(save,180)}
function apply(s,value,saveLater=true){
 const v=clamp(value,s[2],s[3],defaultValue(s)),p=prefs();
 switch(s[0]){
  case 'page':window.setPageTextScaleV54?.(v);break;
  case 'text':window.applyTextScale?.(v,true);break;
  case 'alpha':p.neoTransparency=v;p.wallpaperDisplayInitialized=true;window.applyNeoTransparency?.(false);break;
  case 'dim':p.backgroundDim=v;applyBackground();break;
  case 'blur':p.backgroundBlur=v;applyBackground();break;
  case 'space':p.uiSpacing=v;applyBackground();break;
 }
 if(saveLater)scheduleSave();
 sync();if(opened)position();
}
for(const [i,s] of specs.entries()){
 const row=document.createElement('div');row.className='qd-control';row.style.setProperty('--qd-i',i);row.innerHTML='<div class="qd-line"><label for="qd-'+s[0]+'">'+s[1]+'</label><output for="qd-'+s[0]+'"></output><button type="button" class="qd-reset" aria-label="'+s[1]+' 기본값 복원" title="기본값 복원">↺</button></div><input id="qd-'+s[0]+'" type="range" min="'+s[2]+'" max="'+s[3]+'" step="'+s[4]+'">';
 const slider=row.querySelector('input');slider.addEventListener('input',()=>apply(s,Number(slider.value)));slider.addEventListener('change',save);row.querySelector('button').addEventListener('click',()=>{apply(s,defaultValue(s));save()});panel.append(row);
}
function sync(){syncOpaque();for(const s of specs){const input=panel.querySelector('#qd-'+s[0]),v=clamp(s[6](),s[2],s[3],defaultValue(s));input.value=String(v);input.closest('.qd-control').querySelector('output').textContent=v+s[5]}}
function position(){
 const a=toggle.getBoundingClientRect();if(!a.width||!a.height)return;
 const viewport=window.visualViewport;
 const vx=viewport?.offsetLeft??0,vy=viewport?.offsetTop??0;
 const vw=viewport?.width??document.documentElement.clientWidth,vh=viewport?.height??document.documentElement.clientHeight;
 const margin=8;
 const scale=panel.getBoundingClientRect().width/Math.max(1,panel.offsetWidth)||1;
 panel.style.maxWidth=Math.max(1,(vw-2*margin)/scale)+'px';
 const above=a.top-vy-margin*2,below=vy+vh-a.bottom-margin*2;
 const available=Math.max(above,below);
 panel.style.maxHeight=Math.max(1,Math.min(vh-2*margin,available>100?available:vh-2*margin)/scale)+'px';
 const rect=panel.getBoundingClientRect(),width=rect.width,height=rect.height;
 const left=Math.max(vx+margin,Math.min(vx+vw-width-margin,a.left));
 const ideal=above>=height||above>=below?a.top-height-margin:a.bottom+margin;
 const top=Math.max(vy+margin,Math.min(vy+vh-height-margin,ideal));
 panel.style.left=left/scale+'px';panel.style.top=top/scale+'px';panel.style.bottom='auto';
}
function show(v,focus=false){
 if(opened===v)return;opened=v;toggle.setAttribute('aria-expanded',String(v));document.body.dataset.mwsQuickDisplayOpen=String(v);panel.inert=!v;panel.classList.toggle('is-open',v);
 if(v){sync();position();cancelAnimationFrame(frame);frame=requestAnimationFrame(position)}
 else{save();if(focus)toggle.focus({preventScroll:true})}
}
toggle.addEventListener('click',()=>show(!opened));
panel.querySelector('[data-qd-reset-all]').addEventListener('click',()=>{for(const s of specs)apply(s,defaultValue(s),false);save();sync()});
document.addEventListener('pointerdown',e=>{if(opened&&!panel.contains(e.target)&&!toggle.contains(e.target))show(false)},true);
document.addEventListener('keydown',e=>{if(opened&&e.key==='Escape'){e.preventDefault();e.stopPropagation();show(false,true)}},true);
window.addEventListener('resize',()=>{fitRail();if(opened)position()},{passive:true});
window.visualViewport?.addEventListener('resize',()=>{if(opened)position()},{passive:true});
window.visualViewport?.addEventListener('scroll',()=>{if(opened)position()},{passive:true});
window.addEventListener('scroll',()=>{if(opened)position()},{passive:true,capture:true});
new ResizeObserver(()=>{if(opened)position()}).observe(toggle);
if(rail)new ResizeObserver(()=>{fitRail();if(opened)position()}).observe(rail);
fitRail();
window.addEventListener('mws:workspace-tab-v1',()=>{if(opened)show(false);sync()});
window.addEventListener('mws:background-changed',sync);
window.addEventListener('mws:app-ready',()=>{if(opened)show(false);sync()});
window.addEventListener('pagehide',()=>{if(saveTimer)save()});
sync();
})();

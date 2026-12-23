'use strict';
const $ = selector => document.querySelector(selector);
const viewer = $('#viewer'), gallery = $('#gallery'), filters = $('#filters');
const media = matchMedia('(max-width:650px)');
const tablet = matchMedia('(max-width:960px)');
let group = 'all', mode = 'grid', active = photographs, current = 0, openedHere = false;
const groups = ['all','city','coast','nature'];
const formatDate = new Intl.DateTimeFormat('en-GB', {day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
function theme(dark){
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  $('#theme use').setAttribute('href',dark ? '#sun':'#moon');
  $('#theme').setAttribute('aria-pressed',dark);
  $('meta[name="theme-color"]').content = dark ? '#171716':'#faf9f6';
}
theme(document.documentElement.dataset.theme === 'dark');
$('#theme').onclick = ()=>{
  theme(document.documentElement.dataset.theme !== 'dark');
  try{localStorage.setItem('kanrw-theme',document.documentElement.dataset.theme)}catch{}
};
function describe(p, detail=false){
  return `<div><h2 ${detail?'id="current-title"':''}>${p.title}</h2>
    <time datetime="${p.date}">${formatDate.format(new Date(p.date))}</time></div>
    <div><div class="settings"><span>${p.mm} mm</span><span>ƒ/${p.aperture}</span><span>${p.shutter} s</span><span>ISO ${p.iso}</span></div>
    <div class="gear">${p.model}${p.lens?' · '+p.lens:''}</div></div>`;
}
function tile(p,i){
  const small = mode === 'grid';
  return `<button class="tile" style="--r:${p.w/p.h}" data-index="${i}" aria-label="View ${p.title}">
    <img alt="${p.alt}" width="${p.w}" height="${p.h}" src="images/${p.id}${small?'-s':''}.webp"
      loading="${i<(small?3:1)?'eager':'lazy'}" decoding="async" ${i===0?'fetchpriority="high"':''}>
    ${small?'<span class="caption">'+p.title+'</span>':''}</button>`;
}
// Flex weights match the original aspect ratios, so each row fits without cropping.
function rows(){
  const result = [];
  let i=0;
  while(i < active.length){
    let count=tablet.matches?2:3;
    if(media.matches) count = active[i].w/active[i].h > 1.7 || (active[i+1] && active[i+1].w/active[i+1].h > 1.7) ? 1:2;
    if(!media.matches && active.length-i === count+1 && count===3) count=2;
    const row=active.slice(i,i+count);
    result.push('<div class="row">'+row.map((p,j)=>tile(p,i+j)).join('')+'</div>');
    i+=count;
  }
  return result.join('');
}
function render(){
  active=photographs.filter(p=>group==='all'||p.group===group);
  for (const item of filters.children) item.setAttribute('aria-pressed',item.dataset.group===group);
  for (const item of document.querySelectorAll('[data-mode]')) item.setAttribute('aria-pressed',item.dataset.mode===mode);
  gallery.innerHTML=mode==='grid'?rows():active.map((p,i)=>`<article>${tile(p,i)}<div>${describe(p)}</div></article>`).join('');
}
for(const tag of groups){
  const btn=document.createElement('button');
  btn.dataset.group=tag;
  btn.innerHTML=tag[0].toUpperCase()+tag.slice(1)+'<sup>'+photographs.filter(p=>tag==='all'||p.group===tag).length+'</sup>';
  btn.onclick=()=>{group=tag;render()};
  filters.append(btn);
}
for(const item of document.querySelectorAll('[data-mode]')) item.onclick=()=>{mode=item.dataset.mode;render()};
for(const mq of [tablet,media]) mq.addEventListener('change',render);
$('#top').onclick=()=>window.scrollTo(0,0);
function show(i){
  current=(i+active.length)%active.length;
  const p=active[current];
  $('#position').textContent=String(current+1).padStart(2,'0')+' / '+active.length;
  $('#info').innerHTML=describe(p,true);
  const full=new Image();
  full.alt=p.alt;
  full.src='images/'+p.id+'.webp';
  const thumb=new Image();
  thumb.alt='';
  thumb.src='images/'+p.id+'-s.webp';
  $('.frame').replaceChildren(thumb,full);
  full.onload=()=>thumb.remove();
  document.title=p.title+' — Kanrw';
  if(!viewer.open) viewer.showModal();
}
function fromUrl(){
  const id=location.hash.slice(1);
  if(!active.some(p=>p.id===id) && photographs.some(p=>p.id===id)){group='all';render()}
  const index=active.findIndex(p=>p.id===id);
  if(index>=0) show(index);
  else{
    viewer.close();
    document.title='London & Beyond — Kanrw';
    openedHere=false;
  }
}
function closePhoto(){
  if(openedHere) history.back();
  else{history.replaceState(null,'',location.pathname+location.search);fromUrl()}
}
function step(n){
  show(current+n);
  history.replaceState(null,'','#'+active[current].id);
}
gallery.onclick=e=>{
  const item=e.target.closest('.tile');
  if(!item) return;
  openedHere=true;
  history.pushState(null,'','#'+active[item.dataset.index].id);
  fromUrl();
};
window.addEventListener('popstate',fromUrl);
$('#previous').onclick=()=>step(-1);
$('#next').onclick=()=>step(1);
$('#dismiss').onclick=closePhoto;
viewer.oncancel=e=>{e.preventDefault();closePhoto()};
viewer.onkeydown=e=>{
  if(e.key==='ArrowRight') step(1);
  if(e.key==='ArrowLeft') step(-1);
};
let touch;
$('.frame').addEventListener('touchstart',e=>{touch=e.touches.length===1?e.touches[0]:null},{passive:true});
$('.frame').addEventListener('touchend',e=>{
  if(!touch || e.touches.length || (window.visualViewport && visualViewport.scale>1)) return;
  const dx=e.changedTouches[0].clientX-touch.clientX,dy=e.changedTouches[0].clientY-touch.clientY;
  if(Math.abs(dx)>45 && Math.abs(dx)>1.5*Math.abs(dy)) step(dx>0?-1:1);
  touch=null;
},{passive:true});
render();
fromUrl();

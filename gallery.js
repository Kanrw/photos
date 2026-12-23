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
  $('#theme').title=dark?'Light mode':'Dark mode';
  $('#theme use').setAttribute('href',dark ? '#sun':'#moon');
  $('#theme').setAttribute('aria-pressed',dark);
  $('meta[name="theme-color"]').content = dark ? '#171716':'#ffffff';
}
theme(document.documentElement.dataset.theme === 'dark');
$('#theme').onclick = ()=>{
  theme(document.documentElement.dataset.theme !== 'dark');
  try{localStorage.setItem('kanrw-theme',document.documentElement.dataset.theme)}catch{}
};
const escapeText = value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
let sortKey='uploaded', direction='desc', tagFilter='';
const labels={taken:'Taken at', uploaded:'Uploaded', ratio:'Aspect ratio'};
try {
  const settings=JSON.parse(localStorage.getItem('kanrw-sort'));
  if(settings && Object.keys(labels).includes(settings.key) && ['asc','desc'].includes(settings.order)){
    sortKey=settings.key;
    direction=settings.order;
  }
}catch{}
const choices=$('#choices'), sorting=$('#sorting');
function menu(open){
  choices.hidden=!open;
  sorting.setAttribute('aria-expanded',open);
}
function updateSort(){
  const names=sortKey==='ratio'?['Widest first','Tallest first']:['Newest first','Oldest first'];
  choices.querySelectorAll('[data-order]').forEach((button,i)=>{
    button.textContent=names[i];
    button.setAttribute('aria-pressed',direction===button.dataset.order);
  });
  choices.querySelectorAll('[data-key]').forEach(b=>b.setAttribute('aria-pressed',sortKey===b.dataset.key));
  sorting.title=labels[sortKey]+' · '+names[direction==='asc'?1:0];
  sorting.setAttribute('aria-label','Sort photographs · '+sorting.title);
}
function sortedValue(p){
  if(sortKey==='ratio') return p.w/p.h;
  if(sortKey==='uploaded') return p.uploaded ? Date.parse(p.uploaded) : null;
  return p.date ? Date.parse(p.date)+(p.dayOrder||0) : null;
}
function compare(a,b){
  const x=sortedValue(a),y=sortedValue(b);
  if(x===null || y===null) return Number(x===null)-Number(y===null);
  return direction==='asc'?x-y:y-x;
}
const folders=$('#collections'), albums=$('#albums'), query=$('#query'), find=$('#find');
function folderMenu(open){
  albums.hidden=!open;
  folders.setAttribute('aria-expanded',open);
}
function search(open){
  $('#findbar').hidden=!open;
  find.setAttribute('aria-expanded',open);
  if(open) query.focus();
  else {query.value='';render();find.focus({preventScroll:true})}
}
function resetFilters(){group='all';tagFilter='';query.value=''}
$('.brand').onclick=e=>{
  e.preventDefault();resetFilters();mode='grid';
  $('#findbar').hidden=true;find.setAttribute('aria-expanded','false');
  render();window.scrollTo(0,0);
};
$('#reset').onclick=()=>{resetFilters();render()};
folders.onclick=()=>folderMenu(albums.hidden);
find.onclick=()=>search($('#findbar').hidden);
$('#endsearch').onclick=()=>search(false);
query.oninput=()=>render();
sorting.onclick=()=>menu(choices.hidden);
choices.onclick=e=>{
  const btn=e.target.closest('button');
  if(!btn)return;
  if(btn.dataset.key) sortKey=btn.dataset.key;
  else direction=btn.dataset.order;
  try{localStorage.setItem('kanrw-sort',JSON.stringify({key:sortKey,order:direction}))}catch{}
  updateSort();render();menu(false);sorting.focus({preventScroll:true});
};
for(const event of ['click','focusin']) document.addEventListener(event,e=>{
  if(!e.target.closest('.sort-wrap'))menu(false);
  if(!e.target.closest('.folder-wrap'))folderMenu(false);
});
document.addEventListener('keydown',e=>{
  if(e.key!=='Escape'||viewer.open)return;
  if(!choices.hidden){menu(false);sorting.focus()}
  else if(!albums.hidden){folderMenu(false);folders.focus()}
  else if(!$('#findbar').hidden)search(false);
});
updateSort();
const tagSelect=$('#tags');
function updateTags(){
  const available=photographs.filter(p=>group==='all'||p.group===group);
  const names=[...new Set(available.flatMap(p=>p.tags||[]))].sort((a,b)=>a.localeCompare(b));
  if(!names.includes(tagFilter)) tagFilter='';
  $('#tagline').hidden=!names.length;
  tagSelect.replaceChildren(new Option('All tags',''),...names.map(t=>new Option('#'+t,t)));
  tagSelect.value=tagFilter;
}
tagSelect.onchange=()=>{tagFilter=tagSelect.value;folderMenu(false);render()};
function describe(p, detail=false){
  const data=[[p.mm,' mm',''],[p.aperture,'','ƒ/'],[p.shutter,' s',''],[p.iso,'','ISO ']]
    .filter(([v])=>v).map(([v,unit,prefix])=>'<span>'+prefix+escapeText(v)+unit+'</span>').join('');
  const gear=[p.model,p.lens].filter(Boolean).map(escapeText).join(' · ');
  const time=p.date?'<time datetime="'+escapeText(p.date)+'">'+formatDate.format(new Date(p.date))+'</time>':'';
  const info=(data?'<div class="settings">'+data+'</div>':'')+(gear?'<div class="gear">'+gear+'</div>':'');
  const tags=p.tags?.length?'<div class="photo-tags">'+p.tags.map(t=>'<button data-tag="'+escapeText(t)+'">#'+escapeText(t)+'</button>').join('')+'</div>':'';
  let note=p.note?'<div class="note">'+escapeText(p.note)+'</div>':'';
  if(note && (p.note.length>150 || p.note.split('\n').length>4)) note='<details><summary>Read note</summary>'+note+'</details>';
  return `<div><h2 ${detail?'id="current-title"':''}>${escapeText(p.title)}</h2>
    ${time}${tags}${note}</div><div>${info}</div>`;
}
function tile(p,i){
  const small = mode === 'grid';
  return `<button class="tile" style="--r:${p.w/p.h}" data-index="${i}" aria-label="View ${escapeText(p.title)}">
    <img alt="${escapeText(p.alt)}" width="${p.w}" height="${p.h}" src="images/${p.id}${small?'-s':''}.webp"
      loading="${i<(small?3:1)?'eager':'lazy'}" decoding="async" ${i===0?'fetchpriority="high"':''}>
    ${small?'<span class="caption">'+escapeText(p.title)+'</span>':''}</button>`;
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
  updateTags();
  const terms=query.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  active=photographs.filter(p=>{
    if((group!=='all'&&p.group!==group)||(tagFilter&&!p.tags?.includes(tagFilter)))return false;
    if(!terms.length)return true;
    const text=[p.title,p.alt,p.date,p.group,p.model,p.lens,p.note,...(p.tags||[])].join(' ').toLowerCase();
    return terms.every(t=>text.includes(t));
  }).sort(compare);
  const label=[group==='all'?'':group[0].toUpperCase()+group.slice(1),tagFilter?'#'+tagFilter:''].filter(Boolean).join(' · ');
  folders.classList.toggle('active',Boolean(label));
  $('#selection').hidden=!label;
  $('#reset span').textContent=label+' ('+active.length+')';
  for (const item of filters.children) item.setAttribute('aria-pressed',item.dataset.group===group);
  for (const item of document.querySelectorAll('[data-mode]')) item.setAttribute('aria-pressed',item.dataset.mode===mode);
  if(!active.length){gallery.textContent=terms.length?'No matching photographs.':'No photographs in this collection.';return}
  gallery.innerHTML=mode==='grid'?rows():active.map((p,i)=>`<article>${tile(p,i)}<div>${describe(p)}</div></article>`).join('');
}
for(const tag of groups){
  const btn=document.createElement('button');
  btn.dataset.group=tag;
  btn.innerHTML=tag[0].toUpperCase()+tag.slice(1)+'<sup>'+photographs.filter(p=>tag==='all'||p.group===tag).length+'</sup>';
  btn.onclick=()=>{group=tag;tagFilter='';folderMenu(false);render()};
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
  $('#info').scrollTop=0;
  const full=new Image();
  full.alt=p.alt;
  full.src='images/'+p.id+'.webp';
  const thumb=new Image();
  thumb.alt='';
  thumb.src='images/'+p.id+'-s.webp';
  $('.frame').replaceChildren(thumb,full);
  full.onload=()=>thumb.remove();
  document.title=p.title+' — Kanrw Photos';
  if(!viewer.open) viewer.showModal();
}
function fromUrl(){
  const id=location.hash.slice(1);
  if(!active.some(p=>p.id===id) && photographs.some(p=>p.id===id)){resetFilters();render()}
  const index=active.findIndex(p=>p.id===id);
  if(index>=0) show(index);
  else{
    viewer.close();
    document.title='Kanrw Photos';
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
function useTag(e){
  const btn=e.target.closest('[data-tag]');
  if(!btn)return;
  tagFilter=btn.dataset.tag;
  if(viewer.open){
    history.replaceState(null,'',location.pathname+location.search);
    fromUrl();
  }
  render();window.scrollTo(0,0);
}
$('#info').onclick=useTag;
gallery.onclick=e=>{
  if(e.target.closest('[data-tag]'))return useTag(e);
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

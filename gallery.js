'use strict';
const $ = selector => document.querySelector(selector);
const viewer = $('#viewer'), gallery = $('#gallery'), filters = $('#filters');
const media = matchMedia('(max-width:650px)');
const tablet = matchMedia('(max-width:960px)');
const zoom = $('#zoom');
let mode = 'grid', active = photographs, sequence = [], current = 0;
let returnTile, returnY=0, openedHere=false;
history.scrollRestoration='manual';
const formatDate = new Intl.DateTimeFormat('en-GB', {day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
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
function resetFilters(){tagFilter='';query.value=''}
$('.brand').onclick=e=>{
  e.preventDefault();leaveDetail();resetFilters();mode='grid';
  $('#findbar').hidden=true;find.setAttribute('aria-expanded','false');
  render();window.scrollTo(0,0);
};
$('#reset').onclick=()=>{resetFilters();render()};
folders.onclick=()=>folderMenu(albums.hidden);
find.onclick=()=>{leaveDetail();search($('#findbar').hidden)};
$('#endsearch').onclick=()=>search(false);
query.oninput=()=>render();
sorting.onclick=()=>menu(choices.hidden);
choices.onclick=e=>{
  const btn=e.target.closest('button');
  if(!btn)return;
  if(btn.dataset.key) sortKey=btn.dataset.key;
  else direction=btn.dataset.order;
  try{localStorage.setItem('kanrw-sort',JSON.stringify({key:sortKey,order:direction}))}catch{}
  leaveDetail();updateSort();render();menu(false);sorting.focus({preventScroll:true});
};
for(const event of ['click','focusin']) document.addEventListener(event,e=>{
  if(!e.target.closest('.sort-wrap'))menu(false);
  if(!e.target.closest('.folder-wrap'))folderMenu(false);
});
document.addEventListener('keydown',e=>{
  if(zoom.open)return;
  if(!viewer.hidden && choices.hidden && albums.hidden && !e.altKey && !e.metaKey){
    if(e.key==='ArrowLeft')return step(-1);
    if(e.key==='ArrowRight')return step(1);
    if(e.key==='Escape')return closePhoto();
  }
  if(e.key!=='Escape')return;
  if(!choices.hidden){menu(false);sorting.focus()}
  else if(!albums.hidden){folderMenu(false);folders.focus()}
  else if(!$('#findbar').hidden)search(false);
});
updateSort();
const tagKey=t=>t.normalize('NFC').toLowerCase();
const tags=new Map();
for(const p of photographs){
  for(const tag of p.tags||[]){
    const key=tagKey(tag);
    if(!tags.has(key))tags.set(key,{name:tag,count:0});
    tags.get(key).count++;
  }
}
const byId=new Map(photographs.map(p=>[p.id,p]));
const icon=name=>`<svg aria-hidden="true"><use href="#${name}"/></svg>`;
function tile(p,i){
  return `<a class="tile" style="--r:${p.w/p.h}" href="#${p.id}" aria-label="View ${escapeText(p.title)}">
    <img alt="${escapeText(p.alt)}" width="${p.w}" height="${p.h}" src="images/${p.id}-s.webp"
      loading="${i<3?'eager':'lazy'}" decoding="async" ${i===0?'fetchpriority="high"':''}></a>`;
}
function describe(p){
  const gear=[['camera',p.model],['aperture',p.lens]].filter(([,v])=>v)
    .map(([name,v])=>`<div>${icon(name)}<span>${escapeText(v)}</span></div>`).join('');
  const settings=[[p.mm,'mm',''],[p.aperture,'','ƒ/'],[p.shutter,'s',''],[p.iso,'','ISO ']]
    .filter(([v])=>v).map(([v,unit,prefix])=>`<span>${prefix}${escapeText(v)}${unit}</span>`).join('');
  const time=p.date?`<time datetime="${escapeText(p.date)}">${formatDate.format(new Date(p.date))}</time>`:'';
  const links=(p.tags||[]).map(t=>`<button data-tag="${escapeText(t)}">#${escapeText(t)}</button>`).join('');
  let note=p.note?`<div class="note">${escapeText(p.note)}</div>`:'';
  if(note && (p.note.length>150 || p.note.split('\n').length>4)) note=`<details><summary>Read note</summary>${note}</details>`;
  return `<aside class="info" aria-label="Photo information">
    <div class="gear">${gear}</div>
    <div class="settings">${settings}</div>
    <div class="photo-tags">${links}</div>
    ${time}
    <button class="expand" data-enlarge aria-label="Enlarge photo" title="Enlarge photo">${icon('expand')}</button>
    ${note}</aside>`;
}
// Rank by shared tags, then prefer the same shoot and nearby dates.
function related(p){
  const keys=new Set((p.tags||[]).map(tagKey));
  const ranked=[];
  for(const other of photographs){
    if(other===p)continue;
    const common=(other.tags||[]).filter(t=>keys.has(tagKey(t))).length;
    const days=p.date && other.date?Math.abs(Date.parse(p.date)-Date.parse(other.date))/86400000:Infinity;
    if(!common && days!==0)continue;
    ranked.push({other,score:common+(days===0?1.5:0),days});
  }
  ranked.sort((a,b)=>b.score-a.score || a.days-b.days);
  if(!ranked.length)return '';
  const links=ranked.slice(0,4).map(({other:q})=>`<a href="#${q.id}" aria-label="View ${escapeText(q.title)}">
    <img width="${q.w}" height="${q.h}" alt="${escapeText(q.alt)}" src="images/${q.id}-s.webp" loading="lazy" decoding="async"></a>`);
  return `<nav class="related" aria-label="Related photos">${links.join('')}</nav>`;
}
function article(p,single,i){
  const title=escapeText(p.title);
  const navigation=single?`<nav class="paging" aria-label="Photo navigation">
    <button id="previous" aria-label="Previous photo" ${i===0?'disabled':''}>Prev</button>
    <span aria-hidden="true">/</span>
    <button id="next" aria-label="Next photo" ${i===sequence.length-1?'disabled':''}>Next</button>
    <button id="close-photo" aria-label="Close photo" title="Close photo">${icon('close')}</button>
  </nav>`:'';
  return `<article data-photo="${p.id}" style="--r:${p.w/p.h}">
    <div class="title-row"><h2 ${single?'tabindex="-1" aria-live="polite"':''}><a href="#${p.id}">${title}</a></h2>${navigation}</div>
    <button class="frame" data-enlarge aria-label="Enlarge ${title}">
      <img src="images/${p.id}.webp" alt="${escapeText(p.alt)}" width="${p.w}" height="${p.h}"
        ${single||!i?'fetchpriority="high"':'loading="lazy"'} decoding="async">
    </button>
    ${describe(p)}
    ${related(p)}
  </article>`;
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
  const terms=query.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  active=photographs.filter(p=>{
    if(tagFilter&&!p.tags?.some(t=>tagKey(t)===tagFilter))return false;
    if(!terms.length)return true;
    const text=[p.title,p.alt,p.date,p.model,p.lens,p.note,...(p.tags||[])].join(' ').toLowerCase();
    return terms.every(t=>text.includes(t));
  }).sort(compare);
  const label=tagFilter?'#'+tags.get(tagFilter).name:'';
  folders.classList.toggle('active',Boolean(label));
  $('#selection').hidden=!label;
  $('#reset span').textContent=label+' ('+active.length+')';
  for (const item of filters.children) item.setAttribute('aria-pressed',item.dataset.tag===tagFilter);
  for (const item of document.querySelectorAll('[data-mode]')) item.setAttribute('aria-pressed',item.dataset.mode===mode);
  if(!active.length){gallery.textContent=terms.length?'No matching photographs.':'No photographs in this collection.';return}
  gallery.innerHTML=mode==='grid'?rows():active.map((p,i)=>article(p,false,i)).join('');
}
const choicesByTag=[...tags].sort((a,b)=>a[1].name.localeCompare(b[1].name));
for(const [key,{name,count}] of [['',{name:'All',count:photographs.length}],...choicesByTag]){
  const btn=document.createElement('button'),total=document.createElement('sup');
  btn.dataset.tag=key;
  btn.textContent=key?'#'+name:name;
  total.textContent=count;
  btn.append(total);
  btn.onclick=()=>{leaveDetail();tagFilter=key;folderMenu(false);render();folders.focus({preventScroll:true})};
  filters.append(btn);
}
for(const item of document.querySelectorAll('[data-mode]')) item.onclick=()=>{leaveDetail();mode=item.dataset.mode;render();window.scrollTo(0,0)};
for(const mq of [tablet,media]) mq.addEventListener('change',()=>{if(mode==='grid')render()});
$('#top').onclick=()=>window.scrollTo(0,0);
const brandTitle='Kanrw Photos';
function show(p){
  sequence=active.includes(p)?active:photographs.slice().sort(compare);
  current=sequence.indexOf(p);
  gallery.hidden=true;
  $('#selection').hidden=true;
  $('#findbar').hidden=true;
  find.setAttribute('aria-expanded','false');
  for(const b of document.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',false);
  document.body.style.setProperty('--focus-r',p.w/p.h);
  viewer.hidden=false;
  viewer.innerHTML=article(p,true,current);
  document.title=p.title+' — '+brandTitle;
  window.scrollTo(0,0);
  if(!zoom.open)$('#viewer h2').focus({preventScroll:true});
}
function restoreGallery(){
  document.body.style.removeProperty('--focus-r');
  viewer.hidden=true;
  viewer.replaceChildren();
  gallery.hidden=false;
  document.title=brandTitle;
  $('#selection').hidden=!tagFilter;
  $('#findbar').hidden=!query.value;
  find.setAttribute('aria-expanded',Boolean(query.value));
  for(const b of document.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',b.dataset.mode===mode);
  openedHere=false;
}
function leaveDetail(){
  if(viewer.hidden)return;
  history.replaceState(null,'',location.pathname+location.search);
  restoreGallery();
  window.scrollTo(0,0);
}
function fromUrl(){
  if(zoom.open)zoom.close();
  const p=byId.get(location.hash.slice(1));
  if(p){
    if(viewer.hidden)openedHere=Boolean(history.state?.photo);
    show(p);
  }else if(!viewer.hidden){
    restoreGallery();
    window.scrollTo(0,returnY);
    returnTile?.focus({preventScroll:true});
  }
}
function closePhoto(){
  if(openedHere)history.back();
  else leaveDetail();
}
function openPhoto(p,link){
  if(viewer.hidden){
    returnY=window.scrollY;
    returnTile=link;
    openedHere=true;
    history.pushState({photo:true},'','#'+p.id);
  }else history.replaceState(history.state,'','#'+p.id);
  show(p);
}
function step(n){
  const next=sequence[current+n];
  if(!next)return;
  const id=document.activeElement.id;
  openPhoto(next);
  if(id==='previous'||id==='next')document.getElementById(id).focus({preventScroll:true});
}
function enlarge(p){
  $('#zoom img').alt=p.alt;
  $('#zoom img').src='images/'+p.id+'.webp';
  $('#zoom-prev').disabled=current===0;
  $('#zoom-next').disabled=current===sequence.length-1;
  if(!zoom.open)zoom.showModal();
}
function zoomStep(n){
  if(!sequence[current+n])return;
  if(viewer.hidden)current+=n;
  else step(n);
  enlarge(sequence[current]);
}
function interact(e){
  const btn=e.target.closest('button,a');
  if(!btn)return;
  if(btn.matches('[data-tag]')){
    if(!viewer.hidden)query.value='';
    leaveDetail();
    tagFilter=tagKey(btn.dataset.tag);
    render();window.scrollTo(0,0);
  }else if(btn.matches('[data-enlarge]')){
    const p=byId.get(btn.closest('article').dataset.photo);
    if(viewer.hidden){sequence=active;current=sequence.indexOf(p)}
    enlarge(p);
  }else if(btn.id==='previous')step(-1);
  else if(btn.id==='next')step(1);
  else if(btn.id==='close-photo')closePhoto();
  else if(btn.hash && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey){
    e.preventDefault();
    openPhoto(byId.get(btn.hash.slice(1)),btn);
  }
}
gallery.onclick=viewer.onclick=interact;
window.addEventListener('popstate',fromUrl);
zoom.onclose=()=>{
  if(!viewer.hidden)$('#viewer .frame').focus({preventScroll:true});
};
$('#zoom-prev').onclick=()=>zoomStep(-1);
$('#zoom-next').onclick=()=>zoomStep(1);
$('#dismiss').onclick=$('#zoom img').onclick=()=>zoom.close();
zoom.onkeydown=e=>{
  if(!zoom.open)return;
  if(e.key==='ArrowRight')zoomStep(1);
  if(e.key==='ArrowLeft')zoomStep(-1);
};
function swipe(el,move){
  let touch;
  el.addEventListener('touchstart',e=>{
    touch=e.touches.length===1 && e.target.closest('.frame,#zoom img')?e.touches[0]:null;
  },{passive:true});
  el.addEventListener('touchend',e=>{
    if(!touch || e.touches.length || (window.visualViewport && visualViewport.scale>1)) return;
    const dx=e.changedTouches[0].clientX-touch.clientX,dy=e.changedTouches[0].clientY-touch.clientY;
    if(Math.abs(dx)>45 && Math.abs(dx)>1.5*Math.abs(dy))move(dx>0?-1:1);
    touch=null;
  },{passive:true});
}
swipe(viewer,step);
swipe(zoom,zoomStep);
render();
fromUrl();

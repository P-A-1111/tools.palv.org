(async()=>{
const q=document.getElementById('q'),wrap=document.getElementById('results'),featured=document.getElementById('featured'),
chips=document.getElementById('chips'),count=document.getElementById('count');
const tools=await(await fetch('/index.json')).json();
const cats=[...new Set(tools.map(t=>t.c))].sort();
let active='';
const params=new URLSearchParams(location.search);
if(params.get('q'))q.value=params.get('q');
const savedOnly=params.get('saved')==='1';
const esc=s=>s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[-_]+/g,' ');
function card(t){return `<a class="card" href="/${t.s}"><b>${esc(t.n)}</b><span>${esc(t.c)}</span></a>`;}
function section(title,list){return list.length?`<section class="sec"><h2>${esc(title)}</h2><div class="grid">${list.map(card).join('')}</div></section>`:'';}
/* Lazy batches: tools mount into the DOM 36 at a time as the visitor
   scrolls, instead of all 340 at once. Data stays in /index.json and
   search still sees every tool; featured/categories are server HTML. */
let lazyObs=null;
function mountLazy(queue){
 if(lazyObs){lazyObs.disconnect();lazyObs=null;}
 wrap.innerHTML='';
 let i=0,grid=null;
 const sentinel=document.createElement('div');
 sentinel.className='lazy-sentinel';sentinel.setAttribute('aria-hidden','true');
 const note=document.createElement('p');note.className='lazy-note';
 function batch(){
  let mounted=0;
  while(i<queue.length&&mounted<36){
   const item=queue[i++];
   if(item.h!==undefined){
    const sec=document.createElement('section');sec.className='sec';
    const h=document.createElement('h2');h.textContent=item.h;sec.append(h);
    grid=document.createElement('div');grid.className='grid';sec.append(grid);
    wrap.insertBefore(sec,sentinel);
   }else{
    if(!grid){grid=document.createElement('div');grid.className='grid';wrap.insertBefore(grid,sentinel);}
    grid.insertAdjacentHTML('beforeend',item.c);mounted++;
   }
  }
  const left=queue.slice(i).filter(x=>x.c!==undefined).length;
  note.textContent=left?('Scroll for more — '+left+' still to load'):'';
  if(!left&&lazyObs){lazyObs.disconnect();lazyObs=null;sentinel.remove();}
 }
 wrap.append(sentinel,note);
 batch();
 if(i<queue.length&&'IntersectionObserver' in window){
  lazyObs=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting))batch();},{rootMargin:'700px 0px'});
  lazyObs.observe(sentinel);
 }else{while(i<queue.length)batch();}
}
function queueOf(sections){
 const queue=[];
 for(const [title,list] of sections){
  if(!list.length)continue;
  queue.push({h:title});
  for(const t of list)queue.push({c:typeof t==='string'?t:card(t)});
 }
 return queue;
}
function savedSections(){
 const bySlug=Object.fromEntries(tools.map(t=>[t.s,t]));const out=[];
 try{const fav=JSON.parse(localStorage.getItem('tb-fav')||'[]');
  const rec=JSON.parse(localStorage.getItem('tb-recent')||'[]');
  const f=fav.map(s=>bySlug[s]).filter(Boolean),r=rec.map(s=>bySlug[s]).filter(Boolean);
  if(f.length)out.push(['Saved',f]);
  if(r.length)out.push(['Recent',r]);}catch(e){}
 return out;}
/* Pagefind: static full-text index of every published page, searched
   locally in the browser. Instant name matching stays as the fast path
   and fallback if the index fails to load. */
let pf=null,pfFailed=false,searchSeq=0;
async function pagefind(){
 if(pf||pfFailed)return pf;
 try{const load=(async()=>{const m=await import((window.TOOLS_ASSET_BASE||'/static/')+'pagefind/pagefind.js');await m.init();return m;})();
  pf=await Promise.race([load,new Promise((_,rej)=>setTimeout(()=>rej(new Error('timeout')),4000))]);}
 catch(e){pfFailed=true;pf=null;}
 return pf;}
function pfUrl(u){
 /* Pagefind derives result URLs from where its bundle is loaded, which
    is the R2 asset base in production. Page links must always land on
    tools.palv.org, so strip any asset prefix back to the site path. */
 let path=u;
 try{path=new URL(u,location.origin).pathname;}catch(e){}
 path=path.replace(/^\/tools\/[^/]+\//,'/');
 try{const base=new URL(window.TOOLS_ASSET_BASE||'/static/',location.origin).pathname;
  if(base!=='/'&&path.startsWith(base))path='/'+path.slice(base.length);}catch(e){}
 path=path.replace(/\/index\.html$/,'/').replace(/(.)\/$/,'$1');
 return path||'/';}
function cleanExcerpt(x){
 return (x||'').replace(/<\/?mark>/g,'')
  .replace(/^\s*\/?\s*[^.]{0,60}?\/\s*/,'')
  .replace(/☆\s*Save\s*(Copy link)?/g,'')
  .replace(/\s+/g,' ').trim();}
function pfCard(r){
 const url=pfUrl(r.url);
 const title=(r.meta&&r.meta.title||url).replace(/ — Free Online Tool \| tools\.palv\.org$/,'').replace(/ — tools\.palv\.org$/,'');
 const excerpt=cleanExcerpt(r.excerpt);
 return `<a class="card" href="${esc(url)}"><b>${esc(title)}</b><span>${esc(excerpt)}</span></a>`;}
async function renderSearch(term,raw){
 const seq=++searchSeq;
 const instant=tools.filter(t=>norm(t.n).includes(term)||norm(t.c).includes(term)||norm(t.s).includes(term)||norm(t.k||'').includes(term));
 const engine=await pagefind();
 if(seq!==searchSeq)return;
 if(!engine){renderInstant(instant);return;}
 let results=[];
 try{const s=await Promise.race([engine.search(raw),new Promise((_,rej)=>setTimeout(()=>rej(new Error('timeout')),4000))]);
  results=await Promise.all(s.results.slice(0,60).map(r=>r.data()));}
 catch(e){renderInstant(instant);return;}
 if(seq!==searchSeq)return;
 const seen=new Set();const cards=[];
 for(const t of instant.slice(0,12)){seen.add('/'+t.s);cards.push(card(t));}
 for(const r of results){
  const url=pfUrl(r.url);
  if(seen.has(url)||/-downloader$/.test(url)||url==='/category/downloaders')continue;seen.add(url);cards.push(pfCard(r));}
 count.textContent=cards.length+(cards.length===1?' result':' results');
 if(cards.length)mountLazy(queueOf([['Results',cards]]));
 else{wrap.innerHTML=emptyHTML();bindClear();}}
function emptyHTML(){return '<div class="empty"><p>Nothing found for that search.</p><button class="btn" id="clear-q" type="button">Clear search</button></div>';}
function bindClear(){const c=document.getElementById('clear-q');
 if(c)c.addEventListener('click',()=>{q.value='';active='';
  chips.querySelectorAll('.chip').forEach(x=>x.classList.toggle('on',x.dataset.c===''));render();q.focus();});}
function renderInstant(list){
 count.textContent=list.length+(list.length===1?' tool':' tools');
 if(list.length)mountLazy(queueOf([[active||'Results',list]]));
 else{wrap.innerHTML=emptyHTML();bindClear();}}
let debounce=null;
function render(){
 const raw=q.value.trim(),term=norm(raw);
 if(featured)featured.style.display=(term||active||savedOnly)?'none':'';
 if(term&&!active){
  clearTimeout(debounce);
  debounce=setTimeout(()=>renderSearch(term,raw),120);
  return;}
 searchSeq++;
 let list=tools.filter(t=>(!active||t.c===active)&&(!term||norm(t.n).includes(term)||norm(t.c).includes(term)||norm(t.s).includes(term)||norm(t.k||'').includes(term)));
 if(term||active){renderInstant(list);return;}
 if(savedOnly){const secs=savedSections();
  if(secs.length)mountLazy(queueOf(secs));
  else wrap.innerHTML='<div class="empty"><p>No saved or recent tools yet. Open a tool and tap Save.</p><a class="btn btn-p" href="/">Browse all tools</a></div>';
  count.textContent='Saved & recent';return;}
 count.textContent=tools.length+' tools';
 const secs=savedSections();
 for(const c of cats)secs.push([c,tools.filter(t=>t.c===c)]);
 mountLazy(queueOf(secs));}
chips.innerHTML='<button class="chip on" data-c="">All</button>'+cats.map(c=>`<button class="chip" data-c="${esc(c)}">${esc(c)}</button>`).join('');
chips.addEventListener('click',e=>{const b=e.target.closest('.chip');if(!b)return;
 active=b.dataset.c;chips.querySelectorAll('.chip').forEach(x=>x.classList.toggle('on',x===b));render();});
q.addEventListener('input',render);
q.addEventListener('keydown',e=>{if(e.key==='Enter'){const first=wrap.querySelector('.card');
 if(first){e.preventDefault();location.href=first.getAttribute('href');}}});
render();
})();

(async()=>{
const q=document.getElementById('q'),wrap=document.getElementById('results'),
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
function savedSections(){
 const bySlug=Object.fromEntries(tools.map(t=>[t.s,t]));let html='';
 try{const fav=JSON.parse(localStorage.getItem('tb-fav')||'[]');
  const rec=JSON.parse(localStorage.getItem('tb-recent')||'[]');
  html+=section('Saved',fav.map(s=>bySlug[s]).filter(Boolean));
  html+=section('Recent',rec.map(s=>bySlug[s]).filter(Boolean));}catch(e){}
 return html;}
function render(){
 const term=norm(q.value.trim());
 let list=tools.filter(t=>(!active||t.c===active)&&(!term||norm(t.n).includes(term)||norm(t.c).includes(term)||norm(t.s).includes(term)||norm(t.k||'').includes(term)));
 count.textContent=list.length+(list.length===1?' tool':' tools');
 if(term||active){
  wrap.innerHTML=list.length?section(active||'Results',list.slice(0,240))+
   (list.length>240?'<p class="note">Showing the first 240 matches. Keep typing to narrow it down.</p>':'')
   :'<div class="empty"><p>Nothing found for that search.</p><button class="btn" id="clear-q" type="button">Clear search</button></div>';
  const c=document.getElementById('clear-q');
  if(c)c.addEventListener('click',()=>{q.value='';active='';
   chips.querySelectorAll('.chip').forEach(x=>x.classList.toggle('on',x.dataset.c===''));render();q.focus();});
  return;}
 if(savedOnly){const html=savedSections();
  wrap.innerHTML=html||'<div class="empty"><p>No saved or recent tools yet. Open a tool and tap Save.</p><a class="btn btn-p" href="/">Browse all tools</a></div>';
  count.textContent='Saved & recent';return;}
 let html=savedSections();
 const pop=['fancy-text-generator','case-converter','word-counter','json-formatter','base64-encode-decode','qr-code-generator','password-generator','uuid-generator','jpg-to-png-converter','images-to-pdf','image-resizer','spin-the-wheel'];
 const byS=Object.fromEntries(tools.map(t=>[t.s,t]));
 html+=section('Popular',pop.map(s=>byS[s]).filter(Boolean));
 for(const c of cats)html+=section(c,tools.filter(t=>t.c===c));
 wrap.innerHTML=html;}
chips.innerHTML='<button class="chip on" data-c="">All</button>'+cats.map(c=>`<button class="chip" data-c="${esc(c)}">${esc(c)}</button>`).join('');
chips.addEventListener('click',e=>{const b=e.target.closest('.chip');if(!b)return;
 active=b.dataset.c;chips.querySelectorAll('.chip').forEach(x=>x.classList.toggle('on',x===b));render();});
q.addEventListener('input',render);
q.addEventListener('keydown',e=>{if(e.key==='Enter'){const first=wrap.querySelector('.card');
 if(first){e.preventDefault();location.href=first.getAttribute('href');}}});
render();
})();

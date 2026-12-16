(async()=>{
const q=document.getElementById('q'),wrap=document.getElementById('results'),
chips=document.getElementById('chips'),count=document.getElementById('count');
const tools=await(await fetch('/index.json')).json();
const cats=[...new Set(tools.map(t=>t.c))].sort();
let active='';
const esc=s=>s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function card(t){return `<a class="card" href="/${t.s}"><b>${esc(t.n)}</b><span>${esc(t.c)}</span></a>`;}
function section(title,list){return list.length?`<section class="sec"><h2>${esc(title)}</h2><div class="grid">${list.map(card).join('')}</div></section>`:'';}
function render(){
 const term=q.value.trim().toLowerCase();
 let list=tools.filter(t=>(!active||t.c===active)&&(!term||t.n.toLowerCase().includes(term)||t.c.toLowerCase().includes(term)||t.s.includes(term)));
 count.textContent=list.length+' tools';
 if(term||active){wrap.innerHTML=list.length?section(active||'Results',list):'<p class="empty">Nothing found. Try another word.</p>';return;}
 let html='';
 try{const fav=JSON.parse(localStorage.getItem('tb-fav')||'[]');
  const rec=JSON.parse(localStorage.getItem('tb-recent')||'[]');
  const bySlug=Object.fromEntries(tools.map(t=>[t.s,t]));
  html+=section('Saved',fav.map(s=>bySlug[s]).filter(Boolean));
  html+=section('Recent',rec.map(s=>bySlug[s]).filter(Boolean));}catch(e){}
 for(const c of cats)html+=section(c,tools.filter(t=>t.c===c));
 wrap.innerHTML=html;}
chips.innerHTML='<button class="chip on" data-c="">All</button>'+cats.map(c=>`<button class="chip" data-c="${esc(c)}">${esc(c)}</button>`).join('');
chips.addEventListener('click',e=>{const b=e.target.closest('.chip');if(!b)return;
 active=b.dataset.c;chips.querySelectorAll('.chip').forEach(x=>x.classList.toggle('on',x===b));render();});
q.addEventListener('input',render);render();
})();

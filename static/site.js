(()=>{const top=document.getElementById('to-top');
if(top)top.addEventListener('click',()=>window.scrollTo({top:0,behavior:'smooth'}));
const share=document.getElementById('share');
if(share)share.addEventListener('click',async()=>{const url=location.href;
 if(navigator.share){try{await navigator.share({title:document.title,url});return;}catch(e){if(e.name==='AbortError')return;}}
 try{await navigator.clipboard.writeText(url);}catch(e){const t=document.createElement('textarea');
  t.value=url;t.style.cssText='position:fixed;opacity:0';document.body.append(t);t.select();
  document.execCommand('copy');t.remove();}
 const o=share.textContent;share.textContent='Link copied';share.classList.add('ok');
 setTimeout(()=>{share.textContent=o;share.classList.remove('ok');},1400);});
})();
(()=>{const b=document.getElementById('burger'),m=document.getElementById('top-menu');
if(!b||!m)return;
function set(open){m.hidden=!open;b.setAttribute('aria-expanded',open?'true':'false');b.setAttribute('aria-label',open?'Close menu':'Open menu');}
b.addEventListener('click',e=>{e.stopPropagation();set(m.hidden);});
document.addEventListener('click',e=>{if(!m.hidden&&!m.contains(e.target))set(false);});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!m.hidden){set(false);b.focus();}});
m.addEventListener('click',e=>{if(e.target.closest('a'))set(false);});})();
/* Search popup: one search surface for the whole site. The header
   field is the trigger; typing anywhere it is focused opens the
   overlay. Instant catalog matches render first, Pagefind full-text
   results merge in after, deduplicated by path. */
(()=>{
const overlay=document.getElementById('search-overlay');
const input=document.getElementById('popup-q');
const list=document.getElementById('search-results');
const topQ=document.getElementById('top-q');
if(!overlay||!input||!list)return;
let tools=null,pf=null,pfFailed=false,seq=0,items=[],selected=0,lastFocus=null;
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const norm=s=>String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[-_]+/g,' ');
async function catalog(){
 if(tools)return tools;
 try{tools=await(await fetch('/index.json')).json();}catch(e){tools=[];}
 return tools;}
async function pagefind(){
 if(pf||pfFailed)return pf;
 try{const load=(async()=>{const m=await import((window.TOOLS_ASSET_BASE||'/static/')+'pagefind/pagefind.js');await m.init();return m;})();
  pf=await Promise.race([load,new Promise((_,rej)=>setTimeout(()=>rej(new Error('timeout')),4000))]);}
 catch(e){pfFailed=true;pf=null;}
 return pf;}
function pfUrl(u){
 let path=u;
 try{path=new URL(u,location.origin).pathname;}catch(e){}
 path=path.replace(/^\/tools\/[^/]+\//,'/');
 try{const base=new URL(window.TOOLS_ASSET_BASE||'/static/',location.origin).pathname;
  if(base!=='/'&&path.startsWith(base))path='/'+path.slice(base.length);}catch(e){}
 path=path.replace(/\/index\.html$/,'/').replace(/(.)\/$/,'$1');
 return path||'/';}
function cleanExcerpt(x){
 return (x||'').replace(/<\/?mark>/g,'').replace(/^\s*\/?\s*[^.]{0,60}?\/\s*/,'')
  .replace(/☆\s*Save\s*(Copy link)?/g,'').replace(/\s+/g,' ').trim();}
function paint(){
 list.innerHTML=items.length?items.map((it,i)=>
  `<a class="search-item${i===selected?' on':''}" id="search-item-${i}" role="option" aria-selected="${i===selected}" href="${esc(it.url)}"><span class="search-item-main"><b>${esc(it.title)}</b>${it.sub?`<small>${esc(it.sub)}</small>`:''}</span><span class="search-item-cat">${esc(it.cat||'')}</span></a>`).join('')
  :'<p class="search-empty">No tools found. Try a shorter word.</p>';
 input.setAttribute('aria-activedescendant',items.length?'search-item-'+selected:'');
 const on=list.querySelector('.search-item.on');
 if(on)on.scrollIntoView({block:'nearest'});}
function defaults(all){
 const picks=['fancy-text-generator','case-converter','word-counter','json-formatter','qr-code-generator','password-generator'];
 const by=Object.fromEntries(all.map(t=>[t.s,t]));
 return picks.map(s=>by[s]).filter(Boolean).map(t=>({url:'/'+t.s,title:t.n,cat:t.c,sub:''}));}
async function search(){
 const my=++seq,raw=input.value.trim(),term=norm(raw),all=await catalog();
 if(my!==seq)return;
 if(!term){items=defaults(all);selected=0;paint();return;}
 const instant=all.filter(t=>norm(t.n).includes(term)||norm(t.c).includes(term)||norm(t.s).includes(term)||norm(t.k||'').includes(term));
 items=instant.slice(0,10).map(t=>({url:'/'+t.s,title:t.n,cat:t.c,sub:''}));
 selected=0;paint();
 const engine=await pagefind();
 if(my!==seq||!engine)return;
 let results=[];
 try{const s=await Promise.race([engine.search(raw),new Promise((_,rej)=>setTimeout(()=>rej(new Error('timeout')),4000))]);
  results=await Promise.all(s.results.slice(0,30).map(r=>r.data()));}
 catch(e){return;}
 if(my!==seq)return;
 const seen=new Set(items.map(i=>i.url));
 for(const r of results){
  const url=pfUrl(r.url);
  if(seen.has(url)||url==='/'||/-downloader$/.test(url)||url==='/category/downloaders')continue;
  seen.add(url);
  const title=(r.meta&&r.meta.title||url).replace(/ — Free Online Tool \| tools\.palv\.org$/,'').replace(/ — tools\.palv\.org$/,'');
  items.push({url,title,cat:'',sub:cleanExcerpt(r.excerpt).slice(0,120)});
  if(items.length>=14)break;}
 paint();}
let debounce=null;
function open(value){
 if(overlay.hidden){lastFocus=document.activeElement;overlay.hidden=false;document.body.classList.add('search-open');}
 if(typeof value==='string')input.value=value;
 input.focus();input.setSelectionRange(input.value.length,input.value.length);
 search();}
function close(){
 if(overlay.hidden)return;
 overlay.hidden=true;document.body.classList.remove('search-open');seq++;
 if(lastFocus&&lastFocus.focus)lastFocus.focus();}
input.addEventListener('input',()=>{clearTimeout(debounce);debounce=setTimeout(search,90);});
input.addEventListener('keydown',e=>{
 if(e.key==='ArrowDown'||e.key==='ArrowUp'){
  e.preventDefault();
  if(!items.length)return;
  selected=(selected+(e.key==='ArrowDown'?1:-1)+items.length)%items.length;paint();}
 else if(e.key==='Enter'){
  if(items[selected]){e.preventDefault();location.href=items[selected].url;}}
 else if(e.key==='Escape'){e.preventDefault();close();}});
list.addEventListener('mousemove',e=>{
 const a=e.target.closest('.search-item');if(!a)return;
 const i=[...list.children].indexOf(a);
 if(i>=0&&i!==selected){selected=i;paint();}});
overlay.addEventListener('mousedown',e=>{if(e.target===overlay)close();});
document.getElementById('search-close').addEventListener('click',close);
if(topQ){
 topQ.addEventListener('focus',()=>open(topQ.value));
 topQ.addEventListener('click',()=>open(topQ.value));
 const form=topQ.closest('form');
 if(form)form.addEventListener('submit',e=>{e.preventDefault();open(topQ.value);});}
document.addEventListener('keydown',e=>{
 const tag=(e.target.tagName||'').toLowerCase();
 const typing=tag==='input'||tag==='textarea'||tag==='select'||e.target.isContentEditable;
 if(e.key==='Escape'&&!overlay.hidden){close();return;}
 if(typing&&e.target!==input)return;
 if(e.key==='/'||((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k')){
  e.preventDefault();open('');}});
})();

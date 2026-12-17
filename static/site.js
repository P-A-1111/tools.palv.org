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
document.addEventListener('keydown',e=>{const tag=(e.target.tagName||'').toLowerCase();
 const typing=tag==='input'||tag==='textarea'||tag==='select'||e.target.isContentEditable;
 if(typing)return;
 if(e.key==='/'||((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k')){
  const q=document.getElementById('q')||document.getElementById('top-q');
  if(q){e.preventDefault();q.focus();q.select&&q.select();}}});
})();
(()=>{const b=document.getElementById('burger'),m=document.getElementById('top-menu');
if(!b||!m)return;
function set(open){m.hidden=!open;b.setAttribute('aria-expanded',open?'true':'false');b.setAttribute('aria-label',open?'Close menu':'Open menu');}
b.addEventListener('click',e=>{e.stopPropagation();set(m.hidden);});
document.addEventListener('click',e=>{if(!m.hidden&&!m.contains(e.target))set(false);});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!m.hidden){set(false);b.focus();}});
m.addEventListener('click',e=>{if(e.target.closest('a'))set(false);});})();

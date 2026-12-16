window.TB=(()=>{
const el=(tag,attrs,children)=>{const n=document.createElement(tag);attrs=attrs||{};
 for(const k in attrs){const v=attrs[k];if(v==null)continue;
  if(k==='class')n.className=v;else if(k==='text')n.textContent=v;else if(k==='html')n.innerHTML=v;
  else if(k==='on')for(const e in v)n.addEventListener(e,v[e]);
  else if(k==='style')n.style.cssText=v;else n.setAttribute(k,v);}
 (Array.isArray(children)?children:children?[children]:[]).forEach(c=>{if(c!=null)n.append(c.nodeType?c:document.createTextNode(c));});
 return n;};
const field=(label,control)=>el('label',{class:'fld'},[el('span',{class:'fld-l',text:label}),control]);
const textarea=(ph,rows)=>el('textarea',{class:'in ta',placeholder:ph||'',rows:rows||7,spellcheck:'false'});
const input=(type,ph)=>el('input',{class:'in',type:type||'text',placeholder:ph||''});
const number=(val,step)=>{const i=input('number');if(val!=null)i.value=val;if(step)i.step=step;return i;};
const range=(min,max,val,step)=>{const i=input('range');i.min=min;i.max=max;i.value=val;i.step=step||1;i.className='rng';return i;};
const select=opts=>{const s=el('select',{class:'in sel'});opts.forEach(o=>s.append(el('option',{value:o.value,text:o.label})));return s;};
const checkbox=(label,checked)=>{const c=input('checkbox');c.checked=!!checked;c.className='chk';
 return el('label',{class:'chk-w'},[c,el('span',{text:label})]);};
const button=(label,fn,primary)=>el('button',{class:'btn'+(primary?' btn-p':''),type:'button',text:label,on:{click:fn}});
const note=text=>el('p',{class:'note',text});
const row=(...c)=>el('div',{class:'row'},c);
const stats=pairs=>el('div',{class:'stats'},pairs.map(p=>el('div',{class:'stat'},[el('b',{text:String(p[1])}),el('span',{text:p[0]})])));
async function copy(text,btn){try{await navigator.clipboard.writeText(text);}catch(e){
 const t=el('textarea',{style:'position:fixed;opacity:0'});t.value=text;document.body.append(t);t.select();
 document.execCommand('copy');t.remove();}
 if(btn){const o=btn.textContent;btn.textContent='Copied';btn.classList.add('ok');
 setTimeout(()=>{btn.textContent=o;btn.classList.remove('ok');},1200);}}
function download(name,data,type){const blob=data instanceof Blob?data:new Blob([data],{type:type||'text/plain;charset=utf-8'});
 const a=el('a',{href:URL.createObjectURL(blob),download:name});document.body.append(a);a.click();
 setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},400);}
function output(){const ta=textarea('Result',7);ta.readOnly=true;ta.classList.add('out');
 const cp=button('Copy',e=>copy(ta.value,e.currentTarget),true);
 const dl=button('Download',()=>download('result.txt',ta.value));
 const root=el('div',{class:'out-w'},[ta,row(cp,dl)]);
 return{root,set:v=>{ta.value=v==null?'':String(v);},get:()=>ta.value,ta};}
function onInput(controls,fn){controls.flat().forEach(c=>{if(!c)return;
 const t=c.querySelector&&c.querySelector('input[type=checkbox]')?c.querySelector('input'):c;
 t.addEventListener('input',fn);t.addEventListener('change',fn);});fn();}
return{el,field,textarea,input,number,range,select,checkbox,button,note,row,stats,copy,download,output,onInput};
})();
// favorites + recents
(()=>{const slug=document.body.dataset.slug;if(!slug)return;
 try{const r=JSON.parse(localStorage.getItem('tb-recent')||'[]').filter(s=>s!==slug);
 r.unshift(slug);localStorage.setItem('tb-recent',JSON.stringify(r.slice(0,12)));}catch(e){}
 const fav=document.getElementById('fav');if(!fav)return;
 const get=()=>{try{return JSON.parse(localStorage.getItem('tb-fav')||'[]');}catch(e){return[];}};
 const paint=()=>{const on=get().includes(slug);fav.textContent=on?'★ Saved':'☆ Save';fav.classList.toggle('ok',on);};
 fav.addEventListener('click',()=>{let f=get();f=f.includes(slug)?f.filter(s=>s!==slug):[slug,...f];
 try{localStorage.setItem('tb-fav',JSON.stringify(f.slice(0,60)));}catch(e){}paint();});paint();})();

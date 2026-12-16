/* tools.palv.org — DEV family. Plain JS, no libs, no network. All client-side. */
(() => {
'use strict';
/* ================= pure helpers ================= */
const enc = new TextEncoder(), dec = new TextDecoder();
const utf8 = s => enc.encode(String(s));
const escHtml = s => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
const bytesToHex = b => [...b].map(x => x.toString(16).padStart(2,'0')).join('');
const clamp = (v,a,b) => Math.min(b, Math.max(a, v));
const slugify = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
  .replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').replace(/-{2,}/g,'-');
function b64encode(str){ const b=utf8(str); let s=''; b.forEach(x=>s+=String.fromCharCode(x)); return btoa(s); }
function b64decode(str){ const s=atob(String(str).replace(/\s+/g,'')); const b=new Uint8Array(s.length);
  for(let i=0;i<s.length;i++) b[i]=s.charCodeAt(i); return dec.decode(b); }
const b64urlEncodeBytes = b => { let s=''; b.forEach(x=>s+=String.fromCharCode(x));
  return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''); };
const b64urlEncode = str => b64urlEncodeBytes(utf8(str));
function b64urlDecodeBytes(str){ let s=String(str).replace(/-/g,'+').replace(/_/g,'/');
  while(s.length%4) s+='='; const bin=atob(s); const b=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++) b[i]=bin.charCodeAt(i); return b; }
const b64urlDecode = str => dec.decode(b64urlDecodeBytes(str));

/* ================= color ================= */
function hexToRgba(hex){
  let h=String(hex).trim().replace(/^#/,'');
  if(/^[0-9a-f]{3}$/i.test(h)) h=[...h].map(c=>c+c).join('');
  if(/^[0-9a-f]{4}$/i.test(h)) h=[...h].map(c=>c+c).join('');
  if(!/^[0-9a-f]{6}([0-9a-f]{2})?$/i.test(h)) throw new Error('Invalid HEX color (use #RGB, #RRGGBB or #RRGGBBAA)');
  const n=parseInt(h.slice(0,6),16);
  return {r:(n>>16)&255,g:(n>>8)&255,b:n&255,a:h.length===8?parseInt(h.slice(6),16)/255:1};
}
function rgbaToHex(r,g,b,a){
  const c=v=>clamp(Math.round(+v||0),0,255).toString(16).padStart(2,'0');
  let out='#'+c(r)+c(g)+c(b);
  if(a!=null && +a<1) out+=c(clamp(+a,0,1)*255);
  return out;
}
function parseRgba(str){
  const m=String(str).trim().match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+%?))?\s*\)$/i);
  if(!m) throw new Error('Invalid RGB/RGBA value, e.g. rgba(255, 0, 0, 0.5)');
  let a=m[4]==null?1:parseFloat(m[4]); if(m[4]&&m[4].endsWith('%')) a/=100;
  return {r:+m[1],g:+m[2],b:+m[3],a};
}
const mixColors=(c1,c2,t)=>({r:Math.round(c1.r+(c2.r-c1.r)*t),g:Math.round(c1.g+(c2.g-c1.g)*t),
  b:Math.round(c1.b+(c2.b-c1.b)*t),a:1});
function colorShades(hex,count){
  const c=hexToRgba(hex), out=[];
  for(let i=0;i<count;i++){ const t=count===1?0:i/(count-1); // white -> color -> black
    const m=t<0.5?mixColors({r:255,g:255,b:255},c,t*2):mixColors(c,{r:0,g:0,b:0},(t-0.5)*2);
    out.push(rgbaToHex(m.r,m.g,m.b)); }
  return out;
}

/* ================= CSV ================= */
function parseCSV(text, delim){
  text=String(text).replace(/^\uFEFF/,'');
  if(!delim){ const first=text.split(/\r?\n/)[0]||'';
    delim=['\t',';',','].sort((a,b)=>first.split(b).length-first.split(a).length)[0]; }
  const rows=[]; let row=[],cur='',q=false;
  for(let i=0;i<text.length;i++){ const ch=text[i];
    if(q){ if(ch==='"'){ if(text[i+1]==='"'){cur+='"';i++;} else q=false; } else cur+=ch; }
    else if(ch==='"' && cur==='') q=true;
    else if(ch===delim){ row.push(cur); cur=''; }
    else if(ch==='\n'||ch==='\r'){ if(ch==='\r'&&text[i+1]==='\n')i++;
      row.push(cur); cur=''; if(row.length>1||row[0]!=='') rows.push(row); row=[]; }
    else cur+=ch; }
  if(q) throw new Error('Unclosed quoted field in CSV');
  row.push(cur); if(row.length>1||row[0]!=='') rows.push(row);
  return rows;
}
const csvCell=v=>{ const s=v==null?'':String(v);
  return /[",\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s; };
function csvToJson(text, opts){
  opts=opts||{}; const rows=parseCSV(text, opts.delimiter);
  if(!rows.length) return [];
  const coerce=v=>{ if(!opts.types) return v;
    if(v==='') return null; if(v==='true')return true; if(v==='false')return false;
    if(/^-?\d+(\.\d+)?([eE][+-]?\d+)?$/.test(v)) return Number(v); return v; };
  if(opts.header===false) return rows.map(r=>r.map(coerce));
  const head=rows[0].map((h,i)=>h||('column'+(i+1)));
  return rows.slice(1).map(r=>{ const o={}; head.forEach((h,i)=>o[h]=coerce(r[i]==null?'':r[i])); return o; });
}
function jsonToCsv(data){
  const arr=Array.isArray(data)?data:[data];
  if(!arr.length) return '';
  if(arr.every(x=>x==null||typeof x!=='object')) return arr.map(csvCell).join('\n');
  const keys=[]; arr.forEach(o=>{ if(o&&typeof o==='object'&&!Array.isArray(o))
    Object.keys(o).forEach(k=>{ if(!keys.includes(k)) keys.push(k); }); });
  if(!keys.length) throw new Error('JSON to CSV needs an array of objects (or scalars)');
  const lines=[keys.map(csvCell).join(',')];
  arr.forEach(o=>lines.push(keys.map(k=>{ const v=o?o[k]:null;
    return csvCell(v!=null&&typeof v==='object'?JSON.stringify(v):v); }).join(',')));
  return lines.join('\n');
}

/* ================= YAML (honest subset) =================
   Supported: indentation maps/lists, list-of-maps, inline []/{}, quoted and
   plain scalars, numbers/booleans/null, block scalars | and >, comments.
   Anchors/aliases/tags/multi-doc throw a clear error instead of guessing. */
function yamlScalar(s){
  s=s.trim();
  if(s===''||s==='~'||s==='null'||s==='Null'||s==='NULL') return null;
  if(s==='true'||s==='True') return true; if(s==='false'||s==='False') return false;
  if(/^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(s)) return Number(s);
  if(s.startsWith('"')){ try{ return JSON.parse(s); }catch(e){ throw new Error('Bad double-quoted YAML string: '+s); } }
  if(s.startsWith("'")&&s.endsWith("'")&&s.length>=2) return s.slice(1,-1).replace(/''/g,"'");
  if(s.startsWith('[')||s.startsWith('{')) return yamlFlow(s);
  if(/^[&*!|>@`]/.test(s)) throw new Error('YAML anchors/tags/block scalars here are outside the supported subset: '+s);
  return s;
}
function yamlFlow(s){
  let i=0; const ws=()=>{ while(s[i]===' ') i++; };
  function val(){ ws();
    if(s[i]==='['){ i++; const a=[]; ws(); if(s[i]===']'){i++;return a;}
      for(;;){ a.push(val()); ws(); if(s[i]===','){i++;continue;} if(s[i]===']'){i++;return a;}
        throw new Error('Bad YAML flow sequence'); } }
    if(s[i]==='{'){ i++; const o={}; ws(); if(s[i]==='}'){i++;return o;}
      for(;;){ ws(); let k;
        if(s[i]==='"'||s[i]==="'"){ const q=s[i]; let j=i+1; while(j<s.length&&s[j]!==q)j++;
          k=yamlScalar(s.slice(i,j+1)); i=j+1; }
        else { let j=i; while(j<s.length&&s[j]!==':'&&s[j]!==',')j++; k=s.slice(i,j).trim(); i=j; }
        ws(); if(s[i]!==':') throw new Error('Bad YAML flow mapping'); i++;
        o[k]=val(); ws(); if(s[i]===','){i++;continue;} if(s[i]==='}'){i++;return o;}
        throw new Error('Bad YAML flow mapping'); } }
    if(s[i]==='"'||s[i]==="'"){ const q=s[i]; let j=i+1;
      while(j<s.length){ if(q==='"'&&s[j]==='\\')j++; else if(s[j]===q)break; j++; }
      const out=yamlScalar(s.slice(i,j+1)); i=j+1; return out; }
    let j=i; while(j<s.length&&s[j]!==','&&s[j]!==']'&&s[j]!=='}')j++;
    const out=yamlScalar(s.slice(i,j)); i=j; return out; }
  const out=val(); ws();
  if(i<s.length) throw new Error('Trailing characters in YAML flow value');
  return out;
}
function parseYAML(text){
  const raw=String(text).replace(/\r\n?/g,'\n').split('\n');
  const lines=[];
  raw.forEach((ln,idx)=>{ if(/^ *\t/.test(ln))
      throw new Error('YAML line '+(idx+1)+': tabs are not supported for indentation');
    if(/^\s*(#|$)/.test(ln)) return;
    const indent=ln.match(/^ */)[0].length;
    let content=ln.slice(indent);
    if(content==='---') { if(lines.length) throw new Error('Multi-document YAML is outside the supported subset'); return; }
    if(content==='...') return;
    // strip trailing comment outside quotes
    let q=null; for(let i=0;i<content.length;i++){ const c=content[i];
      if(q){ if(c===q)q=null; } else if(c==='"'||c==="'")q=c;
      else if(c==='#'&&i>0&&content[i-1]===' '){ content=content.slice(0,i).trimEnd(); break; } }
    lines.push({indent,content,line:idx+1}); });
  if(!lines.length) return null;
  let pos=0;
  const splitKey=c=>{ // returns [key, rest] or null
    if(c[0]==='"'||c[0]==="'"){ const q=c[0]; let j=1; while(j<c.length&&c[j]!==q)j++;
      if(c[j+1]===':'&&(j+2>=c.length||c[j+2]===' ')) return [yamlScalar(c.slice(0,j+1)),c.slice(j+2).trim()]; return null; }
    const m=c.match(/^([^:\[\]{},#]+?):(?:\s+(.*))?$/);
    return m?[m[1].trim(),(m[2]||'').trim()]:null; };
  function blockScalar(ind, style){
    const parts=[]; let base=null;
    while(pos<lines.length&&lines[pos].indent>ind){ if(base==null)base=lines[pos].indent;
      parts.push(' '.repeat(Math.max(0,lines[pos].indent-base))+lines[pos].content); pos++; }
    return style==='>'?parts.join(' ')+'\n':parts.join('\n')+(parts.length?'\n':''); }
  function parseBlock(ind){
    if(pos>=lines.length||lines[pos].indent<ind) return null;
    const cur=lines[pos];
    if(cur.content==='-'||cur.content.startsWith('- ')){
      const arr=[];
      while(pos<lines.length&&lines[pos].indent===ind&&(lines[pos].content==='-'||lines[pos].content.startsWith('- '))){
        const rest=lines[pos].content.slice(1).trim(); const ln=lines[pos].line;
        if(rest===''){ pos++; arr.push(pos<lines.length&&lines[pos].indent>ind?parseBlock(lines[pos].indent):null); }
        else if(splitKey(rest)){ // list of maps: rewrite line as map entry at deeper indent
          lines[pos]={indent:ind+2,content:rest,line:ln}; arr.push(parseBlock(ind+2)); }
        else { pos++; arr.push(yamlScalar(rest)); } }
      return arr; }
    if(splitKey(cur.content)){
      const obj={};
      while(pos<lines.length&&lines[pos].indent===ind&&splitKey(lines[pos].content)){
        const [k,rest]=splitKey(lines[pos].content); const ln=lines[pos].line; pos++;
        if(rest==='|'||rest==='>'||rest==='|-'||rest==='>-')
          obj[k]=blockScalar(ind,rest[0]).replace(/\n$/,'')+(rest.endsWith('-')?'':'\n');
        else if(rest!=='') obj[k]=yamlScalar(rest);
        else if(pos<lines.length&&lines[pos].indent>ind) obj[k]=parseBlock(lines[pos].indent);
        else if(pos<lines.length&&lines[pos].indent===ind&&(lines[pos].content==='-'||lines[pos].content.startsWith('- ')))
          obj[k]=parseBlock(ind); // sequence at same indent as key
        else obj[k]=null;
        if(k==null) throw new Error('YAML line '+ln+': empty key'); }
      return obj; }
    pos++; return yamlScalar(cur.content);
  }
  const out=parseBlock(lines[0].indent);
  if(pos<lines.length) throw new Error('YAML line '+lines[pos].line+': unexpected indentation/content outside the supported subset');
  return out;
}
function yamlNeedsQuote(s){
  return s===''||/^\s|\s$/.test(s)||/[:#\[\]{},&*!|>'"%@`]/.test(s)||
    /^(true|false|null|~|[-+]?[\d.]+)$/i.test(s)||s.startsWith('- ')||s==='-';
}
function toYAML(v, ind){
  ind=ind||0; const pad=' '.repeat(ind);
  if(v===null||v===undefined) return 'null';
  if(typeof v==='number'||typeof v==='boolean') return String(v);
  if(typeof v==='string') return yamlNeedsQuote(v)?JSON.stringify(v):v;
  if(Array.isArray(v)){ if(!v.length) return '[]';
    return v.map(item=>{ if(item&&typeof item==='object'){
        const s=toYAML(item,ind+2); return pad+'- '+s.slice(ind+2); }
      return pad+'- '+toYAML(item,0); }).join('\n'); }
  const keys=Object.keys(v); if(!keys.length) return '{}';
  return keys.map(k=>{ const key=yamlNeedsQuote(k)?JSON.stringify(k):k; const val=v[k];
    if(val&&typeof val==='object'&&Object.keys(val).length)
      return pad+key+':\n'+toYAML(val,ind+2);
    return pad+key+': '+toYAML(val,0); }).join('\n');
}
const jsonToYamlText = obj => toYAML(obj,0)+'\n';

/* ================= JSON diff ================= */
function jsonDiff(a,b,path,out){
  path=path||'$'; out=out||[];
  if(JSON.stringify(a)===JSON.stringify(b)) return out;
  const bothObj=a&&b&&typeof a==='object'&&typeof b==='object'&&Array.isArray(a)===Array.isArray(b);
  if(!bothObj){ out.push({path,type:'changed',from:a,to:b}); return out; }
  const keys=new Set([...Object.keys(a),...Object.keys(b)]);
  keys.forEach(k=>{ const p=Array.isArray(a)?path+'['+k+']':path+'.'+k;
    if(!(k in a)) out.push({path:p,type:'added',to:b[k]});
    else if(!(k in b)) out.push({path:p,type:'removed',from:a[k]});
    else jsonDiff(a[k],b[k],p,out); });
  return out;
}
function lineDiff(aText,bText){ // LCS over lines -> ops [{type:' '|'-'|'+',text}]
  const a=String(aText).split('\n'), b=String(bText).split('\n');
  if(a.length*b.length>4000000) throw new Error('Inputs too large for line diff (limit ~2000x2000 lines)');
  const dp=Array.from({length:a.length+1},()=>new Uint32Array(b.length+1));
  for(let i=a.length-1;i>=0;i--) for(let j=b.length-1;j>=0;j--)
    dp[i][j]=a[i]===b[j]?dp[i+1][j+1]+1:Math.max(dp[i+1][j],dp[i][j+1]);
  const ops=[]; let i=0,j=0;
  while(i<a.length&&j<b.length){ if(a[i]===b[j]){ops.push({type:' ',text:a[i]});i++;j++;}
    else if(dp[i+1][j]>=dp[i][j+1]){ops.push({type:'-',text:a[i]});i++;}
    else {ops.push({type:'+',text:b[j]});j++;} }
  while(i<a.length) ops.push({type:'-',text:a[i++]});
  while(j<b.length) ops.push({type:'+',text:b[j++]});
  return ops;
}

/* ================= Markdown subset ================= */
function mdInline(s){
  const codes=[];
  s=escHtml(s).replace(/`([^`]+)`/g,(m,c)=>{ codes.push(c); return '\u0001'+(codes.length-1)+'\u0001'; });
  s=s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g,(m,alt,url)=>
    /^(https?:|data:image\/|\/|\.|#)/i.test(url)?'<img src="'+url+'" alt="'+alt+'">':escHtml(m));
  s=s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g,(m,t,url)=>
    /^(https?:|mailto:|\/|\.|#)/i.test(url)?'<a href="'+url+'">'+t+'</a>':t);
  s=s.replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>').replace(/__([^_]+)__/g,'<strong>$1</strong>')
     .replace(/\*([^*]+)\*/g,'<em>$1</em>').replace(/(^|\W)_([^_]+)_/g,'$1<em>$2</em>')
     .replace(/~~([^~]+)~~/g,'<del>$1</del>');
  return s.replace(/\u0001(\d+)\u0001/g,(m,i)=>'<code>'+codes[+i]+'</code>');
}
function markdownToHtml(md){
  const lines=String(md).replace(/\r\n?/g,'\n').split('\n'); const out=[]; let i=0;
  const isTableSep=s=>/^\s*\|?[\s:|-]+\|?\s*$/.test(s)&&s.includes('-');
  const cells=s=>s.trim().replace(/^\||\|$/g,'').split('|').map(c=>c.trim());
  while(i<lines.length){ const ln=lines[i];
    if(/^\s*```/.test(ln)){ const buf=[]; i++;
      while(i<lines.length&&!/^\s*```/.test(lines[i])) buf.push(lines[i++]);
      i++; out.push('<pre><code>'+escHtml(buf.join('\n'))+'</code></pre>'); continue; }
    if(/^\s*$/.test(ln)){ i++; continue; }
    const h=ln.match(/^(#{1,6})\s+(.*)$/);
    if(h){ out.push('<h'+h[1].length+'>'+mdInline(h[2].trim())+'</h'+h[1].length+'>'); i++; continue; }
    if(/^\s*([-*_])(\s*\1){2,}\s*$/.test(ln)){ out.push('<hr>'); i++; continue; }
    if(ln.includes('|')&&i+1<lines.length&&isTableSep(lines[i+1])){
      const head=cells(ln), aligns=cells(lines[i+1]).map(c=>
        c.startsWith(':')&&c.endsWith(':')?'center':c.endsWith(':')?'right':'left');
      i+=2; const body=[];
      while(i<lines.length&&lines[i].includes('|')&&lines[i].trim()) body.push(cells(lines[i++]));
      out.push('<table><thead><tr>'+head.map((c,j)=>'<th style="text-align:'+aligns[j]+'">'+mdInline(c)+'</th>').join('')+
        '</tr></thead><tbody>'+body.map(r=>'<tr>'+head.map((_,j)=>'<td style="text-align:'+aligns[j]+'">'+mdInline(r[j]||'')+'</td>').join('')+'</tr>').join('')+'</tbody></table>');
      continue; }
    if(/^\s*>\s?/.test(ln)){ const buf=[];
      while(i<lines.length&&/^\s*>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^\s*>\s?/,''));
      out.push('<blockquote>'+markdownToHtml(buf.join('\n'))+'</blockquote>'); continue; }
    if(/^\s*[-*+]\s+/.test(ln)||/^\s*\d+[.)]\s+/.test(ln)){
      const ordered=/^\s*\d+[.)]\s+/.test(ln); const items=[];
      const re=ordered?/^\s*\d+[.)]\s+(.*)$/:/^\s*[-*+]\s+(.*)$/;
      while(i<lines.length&&re.test(lines[i])) items.push(lines[i++].match(re)[1]);
      out.push((ordered?'<ol>':'<ul>')+items.map(t=>'<li>'+mdInline(t)+'</li>').join('')+(ordered?'</ol>':'</ul>'));
      continue; }
    const buf=[ln.trim()]; i++;
    while(i<lines.length&&lines[i].trim()&&!/^(#{1,6}\s|\s*[-*+]\s|\s*\d+[.)]\s|\s*>|\s*```)/.test(lines[i])
      &&!(lines[i].includes('|')&&i+1<lines.length&&isTableSep(lines[i+1]))) buf.push(lines[i++].trim());
    out.push('<p>'+mdInline(buf.join(' '))+'</p>'); }
  return out.join('\n');
}
function markdownTable(rows, align){
  if(!rows.length) return '';
  const w=rows[0].length;
  const esc=c=>String(c==null?'':c).replace(/\|/g,'\\|').replace(/\n/g,' ');
  const sep=align==='center'?':---:':align==='right'?'---:':'---';
  return ['| '+rows[0].map(esc).join(' | ')+' |',
    '| '+Array(w).fill(sep).join(' | ')+' |',
    ...rows.slice(1).map(r=>'| '+Array.from({length:w},(_,j)=>esc(r[j])).join(' | ')+' |')].join('\n');
}
/* HTML -> Markdown (basic, common tags; unknown tags keep their text) */
function htmlToMarkdown(html){
  const VOID=new Set(['br','hr','img','input','meta','link']);
  const decode=s=>s.replace(/&nbsp;/g,' ').replace(/&lt;/g,'<').replace(/&gt;/g,'>')
    .replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&amp;/g,'&');
  const tokens=String(html).replace(/<!--[\s\S]*?-->/g,'')
    .match(/<[^>]+>|[^<]+/g)||[];
  let out='', listStack=[], inPre=false, href=null, skip=0;
  const nl=n=>{ out=out.replace(/\n+$/,'')+'\n'.repeat(n); };
  for(const tok of tokens){
    if(tok[0]!=='<'){ if(skip) continue;
      out+=inPre?decode(tok):decode(tok).replace(/\s+/g,' '); continue; }
    const m=tok.match(/^<\s*(\/?)\s*([a-zA-Z0-9]+)([^>]*)>/); if(!m) continue;
    const close=m[1]==='/', tag=m[2].toLowerCase(), attrs=m[3]||'';
    if(tag==='script'||tag==='style'){ skip+=close?-1:1; continue; }
    if(skip) continue;
    if(/^h[1-6]$/.test(tag)){ if(!close){ nl(2); out+='#'.repeat(+tag[1])+' '; } else nl(2); }
    else if(tag==='p'||tag==='div'||tag==='section'||tag==='article'){ nl(2); }
    else if(tag==='br'){ out+='  \n'; }
    else if(tag==='hr'){ nl(2); out+='---'; nl(2); }
    else if(tag==='strong'||tag==='b'){ out+='**'; }
    else if(tag==='em'||tag==='i'){ out+='*'; }
    else if(tag==='del'||tag==='s'){ out+='~~'; }
    else if(tag==='code'&&!inPre){ out+='`'; }
    else if(tag==='pre'){ inPre=!close; nl(2); out+='```'+(close?'':'\n'); if(close)nl(2); }
    else if(tag==='blockquote'){ if(!close){ nl(2); out+='> '; } else nl(2); }
    else if(tag==='ul'||tag==='ol'){ if(!close) listStack.push({tag,n:0}); else { listStack.pop(); nl(2); } }
    else if(tag==='li'&&!close){ const l=listStack[listStack.length-1];
      nl(1); out+='  '.repeat(Math.max(0,listStack.length-1))+
        (l&&l.tag==='ol'?(++l.n)+'. ':'- '); }
    else if(tag==='a'){ if(!close){ const hm=attrs.match(/href\s*=\s*["']([^"']*)["']/i);
        href=hm?hm[1]:null; if(href) out+='['; }
      else if(href){ out+=']('+href+')'; href=null; } }
    else if(tag==='img'&&!close){ const src=(attrs.match(/src\s*=\s*["']([^"']*)["']/i)||[])[1]||'';
      const alt=(attrs.match(/alt\s*=\s*["']([^"']*)["']/i)||[])[1]||'';
      out+='!['+alt+']('+src+')'; }
    else if(tag==='tr'){ nl(1); out+='| '; }
    else if(tag==='td'||tag==='th'){ if(close) out+=' | '; }
    else if(tag==='table'){ nl(2); }
  }
  return out.replace(/[ \t]+\n/g,'\n').replace(/\n{3,}/g,'\n\n').trim()+'\n';
}

/* ================= formatters / minifiers (light, conservative) =================
   Tokenizers preserve strings, template literals and comments verbatim.
   JS regex literals are detected heuristically (previous-token rule). */
function tokenizeCode(src, lang){
  const toks=[]; let i=0; const n=src.length;
  const prevSig=()=>{ for(let j=toks.length-1;j>=0;j--) if(toks[j].t!=='ws'&&toks[j].t!=='comment') return toks[j]; return null; };
  while(i<n){ const c=src[i], c2=src[i+1]||'';
    if(/\s/.test(c)){ let j=i; while(j<n&&/\s/.test(src[j]))j++;
      toks.push({t:'ws',v:src.slice(i,j)}); i=j; continue; }
    if(c==='/'&&c2==='*'){ let j=src.indexOf('*/',i+2); j=j<0?n:j+2;
      toks.push({t:'comment',v:src.slice(i,j)}); i=j; continue; }
    if(lang==='js'&&c==='/'&&c2==='/'){ let j=src.indexOf('\n',i); j=j<0?n:j;
      toks.push({t:'comment',v:src.slice(i,j)}); i=j; continue; }
    if(c==='"'||c==="'"||(lang==='js'&&c==='`')){
      let j=i+1, depth=0;
      while(j<n){ const ch=src[j];
        if(ch==='\\'){ j+=2; continue; }
        if(c==='`'&&ch==='$'&&src[j+1]==='{'){ depth++; j+=2; continue; }
        if(c==='`'&&ch==='}'&&depth>0){ depth--; j++; continue; }
        if(ch===c&&depth===0){ j++; break; }
        if(c!=='`'&&ch==='\n') break;
        j++; }
      toks.push({t:'string',v:src.slice(i,j)}); i=j; continue; }
    if(lang==='js'&&c==='/'){ const p=prevSig();
      const regexOk=!p||(p.t==='punct'&&![')',']','}'].includes(p.v))||
        (p.t==='word'&&['return','typeof','case','in','of','new','delete','void','instanceof','do','else'].includes(p.v));
      if(regexOk){ let j=i+1,inClass=false,ok=false;
        while(j<n){ const ch=src[j]; if(ch==='\\'){j+=2;continue;}
          if(ch==='\n')break; if(ch==='[')inClass=true; if(ch===']')inClass=false;
          if(ch==='/'&&!inClass){ ok=true; j++; break; } j++; }
        if(ok){ while(j<n&&/[a-z]/i.test(src[j]))j++;
          toks.push({t:'string',v:src.slice(i,j)}); i=j; continue; } } }
    if(/[\w$]/.test(c)||(lang==='css'&&(c==='-'||c==='#'||c==='@'||c==='%'))){
      let j=i; while(j<n&&/[\w$%#@.-]/.test(src[j])){ if(lang==='js'&&src[j]==='.')break; j++; }
      if(j===i)j++;
      toks.push({t:'word',v:src.slice(i,j)}); i=j; continue; }
    const three=src.slice(i,i+3), two=src.slice(i,i+2);
    if(['===','!==','...','**=','<<=','>>=','&&=','||=','??='].includes(three)){ toks.push({t:'punct',v:three}); i+=3; continue; }
    if(['==','!=','<=','>=','&&','||','++','--','+=','-=','*=','/=','%=','=>','**','<<','>>','?.','??','::','~=','|=','^=','$=','*='].includes(two)){ toks.push({t:'punct',v:two}); i+=2; continue; }
    toks.push({t:'punct',v:c}); i++; }
  return toks;
}
function minifyCode(src, lang){
  const toks=tokenizeCode(String(src),lang).filter(t=>t.t!=='comment');
  let out='';
  for(let i=0;i<toks.length;i++){ const t=toks[i];
    if(t.t==='ws'){ const p=toks[i-1], nx=toks[i+1]; if(!p||!nx) continue;
      const need=(p.t==='word'||p.t==='string')&&(nx.t==='word'||nx.t==='string')||
        (p.v==='+'&&nx.v.startsWith('+'))||(p.v==='-'&&nx.v.startsWith('-'))||
        (lang==='css'&&(p.t==='word'||p.v===')'||p.v==='*')&&(nx.t==='word'||nx.v==='.'||nx.v==='#'||nx.v===':'||nx.v==='['))||
        (lang==='css'&&/\b(calc|min|max|clamp)\($/.test(out.slice(-12))&&(p.v==='+'||p.v==='-'||nx.v==='+'||nx.v==='-'));
      if(need) out+=' '; continue; }
    if(lang==='css'&&t.v===';'){ let j=i+1; while(toks[j]&&toks[j].t==='ws')j++;
      if(toks[j]&&toks[j].v==='}') continue; }
    out+=t.v; }
  return out.trim();
}
function formatJS(src){
  const toks=tokenizeCode(String(src),'js').filter(t=>t.t!=='ws');
  let out='', indent=0, lineStart=true, paren=0;
  const nl=()=>{ out=out.replace(/[ ]+$/,'')+'\n'+'  '.repeat(Math.max(0,indent)); lineStart=true; };
  for(let i=0;i<toks.length;i++){ const t=toks[i], nx=toks[i+1], pv=toks[i-1];
    if(t.v==='}'&&pv&&pv.v!=='{'){ indent=Math.max(0,indent-1);
      if(!lineStart)nl(); else out=out.replace(/ +$/,'')+'  '.repeat(indent); }
    if(!lineStart){ const noSpace=[';',',',')',']','.','?.','(','['].includes(t.v)||
        (pv&&['(','[','.','?.','!','~'].includes(pv.v))||
        (t.v==='('&&pv&&pv.t==='word'&&!['if','for','while','switch','catch','return','function'].includes(pv.v));
      if(!noSpace) out+=' '; }
    out+=t.v; lineStart=false;
    if(t.v==='(')paren++; if(t.v===')')paren=Math.max(0,paren-1);
    if(t.v==='{'){ indent++; if(nx&&nx.v!=='}') nl(); }
    else if(t.v==='}'){ if(nx&&![';',',',')',']','.'].includes(nx.v)&&
        !(nx.t==='word'&&['else','catch','finally','while'].includes(nx.v))) nl(); }
    else if(t.v===';'&&paren===0){ if(nx) nl(); }
    else if(t.t==='comment'&&t.v.startsWith('//')){ if(nx) nl(); } }
  return out.trim()+'\n';
}
function formatCSS(src){
  const toks=tokenizeCode(String(src),'css').filter(t=>t.t!=='ws');
  let out='', indent=0, lineStart=true;
  const nl=()=>{ out=out.replace(/[ ]+$/,'')+'\n'+'  '.repeat(Math.max(0,indent)); lineStart=true; };
  for(let i=0;i<toks.length;i++){ const t=toks[i], nx=toks[i+1], pv=toks[i-1];
    if(t.v==='}'){ indent=Math.max(0,indent-1);
      if(!lineStart)nl(); else out=out.replace(/ +$/,'')+'  '.repeat(indent); }
    if(!lineStart){ const noSpace=[';',',',')',':'].includes(t.v)||(pv&&['(','.',':','#'].includes(pv.v))||
        (t.v==='('&&pv&&pv.t==='word');
      if(!noSpace) out+=' '; }
    out+=t.v; lineStart=false;
    if(t.v==='{'){ indent++; if(nx&&nx.v!=='}') nl(); }
    else if(t.v===';'&&indent>0){ if(nx&&nx.v!=='}') nl(); }
    else if(t.v==='}'){ if(nx) nl(); } }
  return out.trim()+'\n';
}
const VOID_TAGS=new Set(['area','base','br','col','embed','hr','img','input','link','meta','source','track','wbr']);
const RAW_TAGS=new Set(['pre','textarea','script','style']);
function htmlTokens(src){
  const toks=[]; const re=/<!--[\s\S]*?-->|<!DOCTYPE[^>]*>|<\/?[a-zA-Z][^>]*>|[^<]+|</gi; let m;
  while((m=re.exec(src))) toks.push(m[0]);
  return toks;
}
const tagName=t=>{ const m=t.match(/^<\s*(\/?)\s*([a-zA-Z0-9-]+)/); return m?{close:m[1]==='/',name:m[2].toLowerCase()}:null; };
function formatHTML(src){
  const toks=htmlTokens(String(src)); let out='', indent=0, raw=null;
  const line=s=>{ out+='  '.repeat(Math.max(0,indent))+s+'\n'; };
  for(const t of toks){
    if(raw){ out+=t; if(tagName(t)&&tagName(t).close&&tagName(t).name===raw){ raw=null; indent=Math.max(0,indent-1); out+='\n'; } continue; }
    const tg=tagName(t);
    if(!tg){ const txt=t.replace(/\s+/g,' ').trim(); if(txt) line(txt); continue; }
    if(tg.close){ indent=Math.max(0,indent-1); line(t.trim()); }
    else if(VOID_TAGS.has(tg.name)||/\/>$/.test(t)){ line(t.trim()); }
    else { line(t.trim()); indent++; if(RAW_TAGS.has(tg.name)) raw=tg.name; } }
  return out.trim()+'\n';
}
function minifyHTML(src){
  const toks=htmlTokens(String(src)); let out='', raw=null;
  for(const t of toks){
    if(raw){ out+=t; if(tagName(t)&&tagName(t).close&&tagName(t).name===raw) raw=null; continue; }
    if(t.startsWith('<!--')) continue;
    const tg=tagName(t);
    if(!tg){ const txt=t.replace(/\s+/g,' ');
      if(txt.trim()) out+=out.endsWith('>')?txt.trimStart():txt; continue; }
    out+=t.replace(/\s+/g,' ').replace(/\s+>/g,'>').replace(/\s+\/>/g,'/>');
    if(!tg.close&&RAW_TAGS.has(tg.name)) raw=tg.name; }
  return out.trim();
}
function formatSQL(src){
  const stash=[];
  let s=String(src).replace(/'(?:[^']|'')*'|"(?:[^"]|"")*"|`[^`]*`|--[^\n]*|\/\*[\s\S]*?\*\//g,
    m=>{ stash.push(m); return '\u0001'+(stash.length-1)+'\u0002'; });
  s=s.replace(/\s+/g,' ').trim();
  const kw=['LEFT OUTER JOIN','RIGHT OUTER JOIN','FULL OUTER JOIN','INSERT INTO','DELETE FROM',
    'CREATE TABLE','DROP TABLE','ALTER TABLE','GROUP BY','ORDER BY','INNER JOIN','LEFT JOIN',
    'RIGHT JOIN','CROSS JOIN','SELECT','FROM','WHERE','HAVING','LIMIT','OFFSET','VALUES',
    'UPDATE','SET','JOIN','UNION','AND','OR','ON'];
  kw.forEach(k=>{ const guard=k==='JOIN'?
      '(?<!LEFT |RIGHT |INNER |CROSS |FULL |OUTER )':'';
    s=s.replace(new RegExp(guard+'\\b'+k.replace(/ /g,'\\s+')+'\\b','gi'),'\n'+k); });
  let depth=0, out='';
  for(let i=0;i<s.length;i++){ const c=s[i];
    if(c==='(')depth++; if(c===')')depth=Math.max(0,depth-1);
    out+=c;
    if(c===','&&depth===0){ out+='\n  '; while(s[i+1]===' ') i++; } }
  s=out.replace(/ +\n/g,'\n').replace(/^\n/,'')
    .replace(/,\n {2}(?=(?:FROM|WHERE|GROUP|ORDER|HAVING|LIMIT|OFFSET|JOIN|LEFT|RIGHT|INNER|CROSS|FULL|UNION|AND|OR|ON|VALUES|SET)\b)/g,',\n')
    .trim();
  s=s.replace(/\u0001(\d+)\u0002/g,(_,i)=>stash[+i]);
  return s+(s.endsWith(';')?'':';')+'\n';
}
function formatXML(src){
  const toks=String(src).match(/<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\?[\s\S]*?\?>|<![^>]*>|<\/?[A-Za-z_][\w:.-]*(?:\s(?:[^<>"']|"[^"]*"|'[^']*')*)?\/?>|[^<]+/g)||[];
  if(toks.join('')!==String(src)) throw new Error('Invalid XML: stray "<" or malformed tag');
  const lines=[]; const stack=[]; let roots=0;
  const pad=()=> '  '.repeat(stack.length);
  for(let i=0;i<toks.length;i++){ const t=toks[i];
    if(!t.startsWith('<')){ const txt=t.replace(/\s+/g,' ').trim();
      if(txt) lines.push(pad()+txt); continue; }
    if(t.startsWith('<!--')||t.startsWith('<?')||t.startsWith('<![')||/^<!DOCTYPE/i.test(t)){
      lines.push(pad()+t.trim()); continue; }
    const m=t.match(/^<(\/?)([A-Za-z_][\w:.-]*)/); const name=m[2];
    if(m[1]==='/'){ const open=stack.pop();
      if(open!==name) throw new Error('Mismatched closing tag </'+name+'>'+
        (open?' — expected </'+open+'>':' with no opening tag'));
      lines.push(pad()+t.trim()); }
    else if(/\/>$/.test(t)){ if(!stack.length)roots++; lines.push(pad()+t.trim()); }
    else { if(!stack.length)roots++;
      const next=toks[i+1], after=toks[i+2];
      if(next&&!next.startsWith('<')&&after&&after.trim()==='</'+name+'>'){
        lines.push(pad()+t.trim()+next.replace(/\s+/g,' ').trim()+after.trim());
        i+=2; }
      else { lines.push(pad()+t.trim()); stack.push(name); } } }
  if(stack.length) throw new Error('Unclosed tag <'+stack[stack.length-1]+'>');
  if(!roots) throw new Error('No XML element found');
  return lines.join('\n')+'\n';
}
/* ================= hashes (pure) ================= */
const rotl=(x,n)=>(x<<n)|(x>>>(32-n)), rotr=(x,n)=>(x>>>n)|(x<<(32-n));
function mdPad(bytes, littleEndianLen){
  const bitLen=bytes.length*8; const total=Math.ceil((bytes.length+9)/64)*64;
  const buf=new Uint8Array(total); buf.set(bytes); buf[bytes.length]=0x80;
  const dv=new DataView(buf.buffer);
  if(littleEndianLen){ dv.setUint32(total-8,bitLen>>>0,true); dv.setUint32(total-4,Math.floor(bitLen/4294967296),true); }
  else { dv.setUint32(total-4,bitLen>>>0,false); dv.setUint32(total-8,Math.floor(bitLen/4294967296),false); }
  return buf;
}
const MD5_S=[7,12,17,22,7,12,17,22,7,12,17,22,7,12,17,22,5,9,14,20,5,9,14,20,5,9,14,20,5,9,14,20,
  4,11,16,23,4,11,16,23,4,11,16,23,4,11,16,23,6,10,15,21,6,10,15,21,6,10,15,21,6,10,15,21];
const MD5_K=[]; for(let i=0;i<64;i++) MD5_K[i]=Math.floor(Math.abs(Math.sin(i+1))*4294967296);
function md5Bytes(bytes){
  const buf=mdPad(bytes,true), dv=new DataView(buf.buffer);
  let a0=0x67452301,b0=0xefcdab89,c0=0x98badcfe,d0=0x10325476;
  for(let off=0;off<buf.length;off+=64){
    const M=[]; for(let i=0;i<16;i++) M[i]=dv.getUint32(off+i*4,true);
    let A=a0,B=b0,C=c0,D=d0;
    for(let i=0;i<64;i++){ let F,g;
      if(i<16){ F=(B&C)|(~B&D); g=i; } else if(i<32){ F=(D&B)|(~D&C); g=(5*i+1)%16; }
      else if(i<48){ F=B^C^D; g=(3*i+5)%16; } else { F=C^(B|~D); g=(7*i)%16; }
      const tmp=D; D=C; C=B;
      B=(B+rotl((A+F+MD5_K[i]+M[g])|0,MD5_S[i]))|0; A=tmp; }
    a0=(a0+A)|0; b0=(b0+B)|0; c0=(c0+C)|0; d0=(d0+D)|0; }
  const out=new Uint8Array(16), odv=new DataView(out.buffer);
  [a0,b0,c0,d0].forEach((v,i)=>odv.setUint32(i*4,v>>>0,true));
  return out;
}
const md5 = s => bytesToHex(md5Bytes(utf8(s)));
function md4Bytes(bytes){
  const buf=mdPad(bytes,true), dv=new DataView(buf.buffer);
  let a0=0x67452301,b0=0xefcdab89,c0=0x98badcfe,d0=0x10325476;
  const F=(x,y,z)=>(x&y)|(~x&z), G=(x,y,z)=>(x&y)|(x&z)|(y&z), H=(x,y,z)=>x^y^z;
  for(let off=0;off<buf.length;off+=64){
    const X=[]; for(let i=0;i<16;i++) X[i]=dv.getUint32(off+i*4,true);
    let A=a0,B=b0,C=c0,D=d0;
    const rounds=[[F,0,[3,7,11,19],[...Array(16).keys()]],
      [G,0x5a827999,[3,5,9,13],[0,4,8,12,1,5,9,13,2,6,10,14,3,7,11,15]],
      [H,0x6ed9eba1,[3,9,11,15],[0,8,4,12,2,10,6,14,1,9,5,13,3,11,7,15]]];
    for(const [fn,K,sh,ord] of rounds) for(let i=0;i<16;i++){
      const k=ord[i], s=sh[i%4];
      if(i%4===0) A=rotl((A+fn(B,C,D)+X[k]+K)|0,s);
      else if(i%4===1) D=rotl((D+fn(A,B,C)+X[k]+K)|0,s);
      else if(i%4===2) C=rotl((C+fn(D,A,B)+X[k]+K)|0,s);
      else B=rotl((B+fn(C,D,A)+X[k]+K)|0,s); }
    a0=(a0+A)|0; b0=(b0+B)|0; c0=(c0+C)|0; d0=(d0+D)|0; }
  const out=new Uint8Array(16), odv=new DataView(out.buffer);
  [a0,b0,c0,d0].forEach((v,i)=>odv.setUint32(i*4,v>>>0,true));
  return out;
}
function ntlm(password){ // MD4 of UTF-16LE
  const s=String(password), b=new Uint8Array(s.length*2);
  for(let i=0;i<s.length;i++){ const c=s.charCodeAt(i); b[i*2]=c&255; b[i*2+1]=c>>8; }
  return bytesToHex(md4Bytes(b)).toUpperCase();
}
const SHA256_K=[0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,
0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,
0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,
0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,
0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
function sha256Core(bytes, H){
  const buf=mdPad(bytes,false), dv=new DataView(buf.buffer);
  const h=H.slice(); const w=new Uint32Array(64);
  for(let off=0;off<buf.length;off+=64){
    for(let i=0;i<16;i++) w[i]=dv.getUint32(off+i*4,false);
    for(let i=16;i<64;i++){ const s0=rotr(w[i-15],7)^rotr(w[i-15],18)^(w[i-15]>>>3);
      const s1=rotr(w[i-2],17)^rotr(w[i-2],19)^(w[i-2]>>>10);
      w[i]=(w[i-16]+s0+w[i-7]+s1)>>>0; }
    let [a,b,c,d,e,f,g,hh]=h;
    for(let i=0;i<64;i++){
      const S1=rotr(e,6)^rotr(e,11)^rotr(e,25), ch=(e&f)^(~e&g);
      const t1=(hh+S1+ch+SHA256_K[i]+w[i])>>>0;
      const S0=rotr(a,2)^rotr(a,13)^rotr(a,22), maj=(a&b)^(a&c)^(b&c);
      const t2=(S0+maj)>>>0;
      hh=g;g=f;f=e;e=(d+t1)>>>0;d=c;c=b;b=a;a=(t1+t2)>>>0; }
    [a,b,c,d,e,f,g,hh].forEach((v,i)=>h[i]=(h[i]+v)>>>0); }
  return h;
}
function sha224(s){ // SubtleCrypto has no SHA-224; pure JS, SHA-256 core + own IV
  const H=[0xc1059ed8,0x367cd507,0x3070dd17,0xf70e5939,0xffc00b31,0x68581511,0x64f98fa7,0xbefa4fa4];
  return sha256Core(utf8(s),H).slice(0,7).map(v=>v.toString(16).padStart(8,'0')).join('');
}
const sha256Pure = s => sha256Core(utf8(s),
  [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19])
  .map(v=>v.toString(16).padStart(8,'0')).join('');
/* SHA-3 (Keccak-f1600, BigInt lanes) */
function sha3(s, bits){
  bits=bits||256;
  const rate=(1600-2*bits)/8, outLen=bits/8;
  const RC=[0x1n,0x8082n,0x800000000000808an,0x8000000080008000n,0x808bn,0x80000001n,0x8000000080008081n,
    0x8000000000008009n,0x8an,0x88n,0x80008009n,0x8000000an,0x8000808bn,0x800000000000008bn,0x8000000000008089n,
    0x8000000000008003n,0x8000000000008002n,0x8000000000000080n,0x800an,0x800000008000000an,0x8000000080008081n,
    0x8000000000008080n,0x80000001n,0x8000000080008008n];
  const R=[[0,36,3,41,18],[1,44,10,45,2],[62,6,43,15,61],[28,55,25,21,56],[27,20,39,8,14]];
  const MASK=(1n<<64n)-1n;
  const rol=(x,n)=>n===0?x:((x<<BigInt(n))|(x>>BigInt(64-n)))&MASK;
  function permute(A){
    for(let round=0;round<24;round++){
      const C=[],D=[];
      for(let x=0;x<5;x++) C[x]=A[x]^A[x+5]^A[x+10]^A[x+15]^A[x+20];
      for(let x=0;x<5;x++) D[x]=C[(x+4)%5]^rol(C[(x+1)%5],1);
      for(let x=0;x<5;x++) for(let y=0;y<5;y++) A[x+5*y]^=D[x];
      const B=new Array(25);
      for(let x=0;x<5;x++) for(let y=0;y<5;y++)
        B[y+5*((2*x+3*y)%5)]=rol(A[x+5*y],R[x][y]);
      for(let x=0;x<5;x++) for(let y=0;y<5;y++)
        A[x+5*y]=(B[x+5*y]^((~B[(x+1)%5+5*y])&B[(x+2)%5+5*y]))&MASK;
      A[0]^=RC[round]; } }
  const data=typeof s==='string'?utf8(s):s;
  const padded=new Uint8Array(Math.ceil((data.length+1)/rate)*rate);
  padded.set(data); padded[data.length]=0x06; padded[padded.length-1]|=0x80;
  const A=new Array(25).fill(0n);
  for(let off=0;off<padded.length;off+=rate){
    for(let i=0;i<rate;i++) A[(i/8)|0]^=BigInt(padded[off+i])<<BigInt((i%8)*8);
    permute(A); }
  const out=new Uint8Array(outLen);
  for(let i=0;i<outLen;i++) out[i]=Number((A[(i/8)|0]>>BigInt((i%8)*8))&255n);
  return bytesToHex(out);
}
const CRC_TABLE=(()=>{ const t=new Uint32Array(256);
  for(let i=0;i<256;i++){ let c=i; for(let k=0;k<8;k++) c=c&1?0xedb88320^(c>>>1):c>>>1; t[i]=c>>>0; } return t; })();
function crc32(s){ const b=typeof s==='string'?utf8(s):s; let c=0xffffffff;
  for(let i=0;i<b.length;i++) c=CRC_TABLE[(c^b[i])&255]^(c>>>8);
  return ((c^0xffffffff)>>>0).toString(16).padStart(8,'0'); }
function identifyHash(h){
  h=String(h).trim(); const out=[];
  const hex=/^[0-9a-f]+$/i.test(h);
  if(/^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(h)) out.push('bcrypt ($2a/$2b/$2y$)');
  if(/^\$argon2(id|i|d)\$/.test(h)) out.push('Argon2');
  if(/^\$1\$/.test(h)) out.push('md5crypt ($1$)');
  if(/^\$5\$/.test(h)) out.push('sha256crypt ($5$)');
  if(/^\$6\$/.test(h)) out.push('sha512crypt ($6$)');
  if(/^[0-9a-f]{32}:[0-9a-f]+$/i.test(h)) out.push('MD5 with salt (hash:salt)');
  if(hex){ const map={8:['CRC32 / Adler32'],32:['MD5','NTLM (if uppercase, from Windows)','MD4'],
      40:['SHA-1','RIPEMD-160'],56:['SHA-224','SHA3-224'],64:['SHA-256','SHA3-256','BLAKE2s'],
      96:['SHA-384','SHA3-384'],128:['SHA-512','SHA3-512','BLAKE2b']};
    if(map[h.length]) out.push(...map[h.length]); }
  if(/^[A-Za-z0-9+/]{27}=$/.test(h)) out.push('SHA-1 (base64)');
  if(/^[A-Za-z0-9+/]{43}=$/.test(h)) out.push('SHA-256 (base64)');
  if(h.split('.').length===3&&h.split('.').every(p=>/^[A-Za-z0-9_-]+$/.test(p))) out.push('JWT (header.payload.signature)');
  return out.length?out:['Unknown format — length '+h.length+(hex?', hex':'')];
}
function generatePassword(len, sets, rng){
  const pools={lower:'abcdefghjkmnpqrstuvwxyz',upper:'ABCDEFGHJKMNPQRSTUVWXYZ',
    digits:'23456789',symbols:'!@#$%^&*()-_=+[]{}<>?/'};
  const chosen=Object.keys(pools).filter(k=>sets[k]);
  if(!chosen.length) throw new Error('Select at least one character set');
  const all=chosen.map(k=>pools[k]).join('');
  const rand=n=>{ if(rng) return rng(n);
    const buf=new Uint32Array(1), limit=Math.floor(4294967296/n)*n;
    do{ crypto.getRandomValues(buf); }while(buf[0]>=limit); return buf[0]%n; };
  let pw=chosen.map(k=>pools[k][rand(pools[k].length)]).join('');
  while(pw.length<len) pw+=all[rand(all.length)];
  pw=[...pw]; for(let i=pw.length-1;i>0;i--){ const j=rand(i+1); [pw[i],pw[j]]=[pw[j],pw[i]]; }
  return {password:pw.join('').slice(0,len),
    entropyBits:Math.round(len*Math.log2(all.length))};
}
async function subtleHash(algo, s){
  if(!globalThis.crypto||!crypto.subtle) throw new Error('WebCrypto (SubtleCrypto) is not available in this browser/context');
  const buf=await crypto.subtle.digest(algo, utf8(s));
  return bytesToHex(new Uint8Array(buf));
}
async function hashText(kind, s, opts){
  opts=opts||{};
  switch(kind){
    case 'md5': return md5(s);
    case 'ntlm': return ntlm(s);
    case 'crc32': return crc32(s);
    case 'sha224': return sha224(s);
    case 'sha3': return sha3(s, opts.bits||256);
    case 'sha1': return subtleHash('SHA-1',s);
    case 'sha256': return subtleHash('SHA-256',s);
    case 'sha384': return subtleHash('SHA-384',s);
    case 'sha512': return subtleHash('SHA-512',s);
    default: throw new Error('Unknown hash: '+kind);
  }
}
/* JWT */
function jwtDecode(token){
  const parts=String(token).trim().split('.');
  if(parts.length!==3) throw new Error('A JWT has 3 dot-separated parts (header.payload.signature)');
  return {header:JSON.parse(b64urlDecode(parts[0])),
    payload:JSON.parse(b64urlDecode(parts[1])), signature:parts[2]};
}
async function jwtSignHS256(payloadObj, secret, headerObj){
  const header=Object.assign({alg:'HS256',typ:'JWT'},headerObj||{});
  const data=b64urlEncode(JSON.stringify(header))+'.'+b64urlEncode(JSON.stringify(payloadObj));
  if(!secret) return data+'.';
  if(!globalThis.crypto||!crypto.subtle) throw new Error('WebCrypto is not available for HS256 signing');
  const key=await crypto.subtle.importKey('raw',utf8(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  const sig=await crypto.subtle.sign('HMAC',key,utf8(data));
  return data+'.'+b64urlEncodeBytes(new Uint8Array(sig));
}
async function jwtVerifyHS256(token, secret){
  const parts=String(token).trim().split('.');
  if(parts.length!==3) throw new Error('A JWT has 3 parts');
  const key=await crypto.subtle.importKey('raw',utf8(secret),{name:'HMAC',hash:'SHA-256'},false,['verify']);
  return crypto.subtle.verify('HMAC',key,b64urlDecodeBytes(parts[2]),utf8(parts[0]+'.'+parts[1]));
}

/* ================= QR Code encoder (byte mode, ECC level M, versions 1-10) ================= */
const GF_EXP=new Uint8Array(512), GF_LOG=new Uint8Array(256);
(()=>{ let x=1; for(let i=0;i<255;i++){ GF_EXP[i]=x; GF_LOG[x]=i; x<<=1; if(x&0x100)x^=0x11d; }
  for(let i=255;i<512;i++) GF_EXP[i]=GF_EXP[i-255]; })();
const gfMul=(a,b)=>a&&b?GF_EXP[GF_LOG[a]+GF_LOG[b]]:0;
function rsDivisor(degree){
  const result=new Array(degree).fill(0); result[degree-1]=1;
  let root=1;
  for(let i=0;i<degree;i++){ for(let j=0;j<result.length;j++){
      result[j]=gfMul(result[j],root);
      if(j+1<result.length) result[j]^=result[j+1]; }
    root=gfMul(root,0x02); }
  return result;
}
function rsRemainder(data, divisor){
  const result=new Array(divisor.length).fill(0);
  for(const b of data){ const factor=b^result.shift(); result.push(0);
    divisor.forEach((coef,i)=>result[i]^=gfMul(coef,factor)); }
  return result;
}
const QR_EC_PER_BLOCK_M=[0,10,16,26,18,24,16,18,22,22,26];
const QR_NUM_BLOCKS_M=[0,1,1,1,2,2,4,4,4,5,5];
const QR_ALIGN=[[],[],[6,18],[6,22],[6,26],[6,30],[6,34],[6,22,38],[6,24,42],[6,26,46],[6,28,50]];
const QR_REMAINDER_BITS=[0,0,7,7,7,7,7,0,0,0,0];
function qrTotalCodewords(v){
  let result=(16*v+128)*v+64;
  if(v>=2){ const numAlign=Math.floor(v/7)+2;
    result-=(25*numAlign-10)*numAlign-55; }
  if(v>=7) result-=36;
  return Math.floor(result/8);
}
function qrDataCodewords(bytes, version){
  const dataCw=qrTotalCodewords(version)-QR_EC_PER_BLOCK_M[version]*QR_NUM_BLOCKS_M[version];
  const capBits=dataCw*8, lenBits=version<=9?8:16;
  if(4+lenBits+bytes.length*8>capBits) throw new Error('Text too long for QR version '+version);
  const bits=[];
  const push=(val,len)=>{ for(let i=len-1;i>=0;i--) bits.push((val>>>i)&1); };
  push(0x4,4); push(bytes.length,lenBits);
  bytes.forEach(b=>push(b,8));
  push(0,Math.min(4,capBits-bits.length));
  while(bits.length%8) bits.push(0);
  for(let pad=0xec;bits.length<capBits;pad^=0xec^0x11) push(pad,8);
  const out=[]; for(let i=0;i<bits.length;i+=8)
    out.push(bits.slice(i,i+8).reduce((a,b)=>(a<<1)|b,0));
  return out;
}
function qrInterleaved(bytes, version){
  const data=qrDataCodewords(bytes,version);
  const numBlocks=QR_NUM_BLOCKS_M[version], ecLen=QR_EC_PER_BLOCK_M[version];
  const shortLen=Math.floor(data.length/numBlocks), longCount=data.length%numBlocks;
  const blocks=[]; let k=0; const divisor=rsDivisor(ecLen);
  for(let i=0;i<numBlocks;i++){ const len=shortLen+(i>=numBlocks-longCount?1:0);
    const block=data.slice(k,k+len); k+=len;
    blocks.push({data:block,ecc:rsRemainder(block,divisor)}); }
  const out=[];
  const maxData=Math.max(...blocks.map(b=>b.data.length));
  for(let i=0;i<maxData;i++) blocks.forEach(b=>{ if(i<b.data.length) out.push(b.data[i]); });
  for(let i=0;i<ecLen;i++) blocks.forEach(b=>out.push(b.ecc[i]));
  return out;
}
function qrEncode(text){
  const bytes=utf8(text);
  let version=0;
  for(let v=1;v<=10;v++){ const dataCw=qrTotalCodewords(v)-QR_EC_PER_BLOCK_M[v]*QR_NUM_BLOCKS_M[v];
    if(4+(v<=9?8:16)+bytes.length*8<=dataCw*8){ version=v; break; } }
  if(!version) throw new Error('Text too long: this generator supports up to 213 bytes (version 10, ECC M). Shorten the text.');
  const size=version*4+17;
  const modules=Array.from({length:size},()=>new Array(size).fill(false));
  const isFunc=Array.from({length:size},()=>new Array(size).fill(false));
  const setF=(x,y,v)=>{ if(x>=0&&x<size&&y>=0&&y<size){ modules[y][x]=!!v; isFunc[y][x]=true; } };
  const getBit=(x,i)=>((x>>>i)&1)!==0;
  for(let i=0;i<size;i++){ setF(6,i,i%2===0); setF(i,6,i%2===0); }
  const finder=(cx,cy)=>{ for(let dy=-4;dy<=4;dy++) for(let dx=-4;dx<=4;dx++){
    const dist=Math.max(Math.abs(dx),Math.abs(dy));
    setF(cx+dx,cy+dy,dist!==2&&dist!==4); } };
  finder(3,3); finder(size-4,3); finder(3,size-4);
  const align=QR_ALIGN[version];
  for(const y of align) for(const x of align){
    if((x<=8&&y<=8)||(x>=size-9&&y<=8)||(x<=8&&y>=size-9)) continue; // overlaps a finder
    for(let dy=-2;dy<=2;dy++) for(let dx=-2;dx<=2;dx++)
      setF(x+dx,y+dy,Math.max(Math.abs(dx),Math.abs(dy))!==1); }
  function drawFormat(mask){
    const data=mask; // ECC M format indicator bits are 00
    let rem=data; for(let i=0;i<10;i++) rem=(rem<<1)^(((rem>>>9)&1)?0x537:0);
    const bits=((data<<10)|rem)^0x5412;
    for(let i=0;i<=5;i++) setF(8,i,getBit(bits,i));
    setF(8,7,getBit(bits,6)); setF(8,8,getBit(bits,7)); setF(7,8,getBit(bits,8));
    for(let i=9;i<15;i++) setF(14-i,8,getBit(bits,i));
    for(let i=0;i<8;i++) setF(size-1-i,8,getBit(bits,i));
    for(let i=8;i<15;i++) setF(8,size-15+i,getBit(bits,i));
    setF(8,size-8,true);
    return bits;
  }
  if(version>=7){ let rem=version;
    for(let i=0;i<12;i++) rem=(rem<<1)^(((rem>>>11)&1)?0x1f25:0);
    const bits=(version<<12)|rem;
    for(let i=0;i<18;i++){ const bit=getBit(bits,i);
      setF(size-11+i%3,Math.floor(i/3),bit); setF(Math.floor(i/3),size-11+i%3,bit); } }
  drawFormat(0); // reserve format modules
  const codewords=qrInterleaved(bytes,version);
  let bitIdx=0; const totalBits=codewords.length*8+QR_REMAINDER_BITS[version];
  const nextBit=()=>{ if(bitIdx>=codewords.length*8) return 0;
    const bit=(codewords[bitIdx>>>3]>>>(7-(bitIdx&7)))&1; bitIdx++; return bit; };
  for(let right=size-1;right>=1;right-=2){
    if(right===6) right=5;
    for(let vert=0;vert<size;vert++) for(let j=0;j<2;j++){
      const x=right-j;
      const upward=((right+1)&2)===0;
      const y=upward?size-1-vert:vert;
      if(!isFunc[y][x]&&bitIdx<totalBits) modules[y][x]=nextBit()===1; } }
  const maskBit=(mask,x,y)=>{ switch(mask){
    case 0: return (x+y)%2===0; case 1: return y%2===0; case 2: return x%3===0;
    case 3: return (x+y)%3===0; case 4: return (Math.floor(x/3)+Math.floor(y/2))%2===0;
    case 5: return (x*y)%2+(x*y)%3===0; case 6: return ((x*y)%2+(x*y)%3)%2===0;
    default: return ((x+y)%2+(x*y)%3)%2===0; } };
  const applyMask=mask=>{ for(let y=0;y<size;y++) for(let x=0;x<size;x++)
    if(!isFunc[y][x]&&maskBit(mask,x,y)) modules[y][x]=!modules[y][x]; };
  function penalty(){
    let score=0;
    const lines=[];
    for(let y=0;y<size;y++) lines.push(modules[y]);
    for(let x=0;x<size;x++) lines.push(modules.map(r=>r[x]));
    for(const line of lines){ let runColor=line[0],runLen=1;
      for(let i=1;i<=size;i++){ if(i<size&&line[i]===runColor) runLen++;
        else { if(runLen>=5) score+=3+(runLen-5);
          if(i<size){ runColor=line[i]; runLen=1; } } }
      for(let i=0;i+7<=size;i++){ const p=line.slice(i,i+7).map(b=>b?1:0).join('');
        if(p==='1011101'){ const before=i>=4&&line.slice(i-4,i).every(b=>!b);
          const after=i+11<=size&&line.slice(i+7,i+11).every(b=>!b);
          if(before||after||i===0||i+7===size) score+=40; } } }
    for(let y=0;y<size-1;y++) for(let x=0;x<size-1;x++)
      if(modules[y][x]===modules[y][x+1]&&modules[y][x]===modules[y+1][x]&&modules[y][x]===modules[y+1][x+1]) score+=3;
    const dark=modules.flat().filter(Boolean).length;
    score+=Math.floor(Math.abs(dark*20-size*size*10)/(size*size))*10;
    return score;
  }
  let bestMask=0,bestScore=Infinity;
  for(let mask=0;mask<8;mask++){ applyMask(mask); drawFormat(mask);
    const s=penalty(); if(s<bestScore){ bestScore=s; bestMask=mask; }
    applyMask(mask); }
  applyMask(bestMask);
  const formatBits=drawFormat(bestMask);
  return {version,size,mask:bestMask,formatBits,modules};
}

/* ================= Barcode: Code 128 (subset B) + EAN-13 ================= */
const CODE128_PATTERNS=('212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 '+
'221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 '+
'311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 '+
'132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 '+
'213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 '+
'121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 '+
'111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 '+
'131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112').split(' ');
function code128Bits(text){
  const s=String(text);
  if(!s) throw new Error('Enter text for the barcode');
  const values=[104]; // Start B
  for(const ch of s){ const c=ch.charCodeAt(0);
    if(c<32||c>126) throw new Error('Code 128 subset B supports printable ASCII (32-126); unsupported character: '+JSON.stringify(ch));
    values.push(c-32); }
  let checksum=104; values.slice(1).forEach((v,i)=>checksum+=v*(i+1));
  values.push(checksum%103,106);
  let bits='';
  for(const v of values){ const pat=CODE128_PATTERNS[v];
    [...pat].forEach((w,i)=>bits+=(i%2===0?'1':'0').repeat(+w)); }
  return {bits,values,checksum:checksum%103};
}
const EAN_L=['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011'];
const EAN_G=['0100111','0110011','0011011','0100001','0011101','0111001','0000101','0010001','0001001','0010111'];
const EAN_R=EAN_L.map(p=>[...p].map(c=>c==='1'?'0':'1').join(''));
const EAN_PARITY=['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL'];
function ean13Bits(text){
  let s=String(text).replace(/[\s-]/g,'');
  if(!/^\d{12,13}$/.test(s)) throw new Error('EAN-13 needs 12 digits (checksum is added) or 13 digits');
  const digits=[...s].map(Number);
  const check=(()=>{ let sum=0; for(let i=0;i<12;i++) sum+=digits[i]*(i%2?3:1);
    return (10-sum%10)%10; })();
  if(digits.length===13&&digits[12]!==check)
    throw new Error('Wrong EAN-13 check digit: expected '+check);
  if(digits.length===12) digits.push(check);
  const parity=EAN_PARITY[digits[0]];
  let bits='101';
  for(let i=1;i<=6;i++) bits+=(parity[i-1]==='L'?EAN_L:EAN_G)[digits[i]];
  bits+='01010';
  for(let i=7;i<=12;i++) bits+=EAN_R[digits[i]];
  bits+='101';
  return {bits,digits:digits.join(''),checksum:check};
}

/* ================= HAR ================= */
const SENSITIVE_HEADERS=new Set(['authorization','cookie','set-cookie','x-api-key','api-key',
  'x-auth-token','auth-token','proxy-authorization','x-csrf-token','x-xsrf-token']);
const SENSITIVE_PARAM=/token|key|secret|password|passwd|auth|session|signature/i;
function sanitizeHAR(har){
  const clone=JSON.parse(JSON.stringify(har));
  let removed=0;
  const walk=o=>{ if(!o||typeof o!=='object') return;
    if(Array.isArray(o)){ o.forEach(walk); return; }
    for(const k of Object.keys(o)){
      if(k==='headers'&&Array.isArray(o[k])){
        const before=o[k].length;
        o[k]=o[k].filter(h=>!SENSITIVE_HEADERS.has(String(h.name||'').toLowerCase()));
        removed+=before-o[k].length; }
      else if(k==='cookies'&&Array.isArray(o[k])){ removed+=o[k].length; o[k]=[]; }
      else if(k==='queryString'&&Array.isArray(o[k]))
        o[k].forEach(q=>{ if(SENSITIVE_PARAM.test(q.name||'')){ q.value='REDACTED'; removed++; } });
      else if(k==='params'&&Array.isArray(o[k]))
        o[k].forEach(q=>{ if(SENSITIVE_PARAM.test(q.name||'')){ q.value='REDACTED'; removed++; } });
      else walk(o[k]); } };
  walk(clone);
  return {har:clone,removed};
}
function harEntries(har){
  const entries=har&&har.log&&har.log.entries;
  if(!Array.isArray(entries)) throw new Error('Not a HAR file: log.entries array not found');
  return entries.map(e=>({method:e.request&&e.request.method||'?',
    url:e.request&&e.request.url||'', status:e.response&&e.response.status||0,
    time:Math.round(e.time||0),
    size:(e.response&&e.response.content&&e.response.content.size)||0,
    mime:(e.response&&e.response.content&&e.response.content.mimeType)||''}));
}
/* sorting visualizer steps */
function sortingSteps(arr, algo){
  const a=arr.slice(), steps=[{arr:a.slice(),hi:[]}];
  const snap=(i,j)=>steps.push({arr:a.slice(),hi:[i,j]});
  if(algo==='bubble'){ for(let i=0;i<a.length;i++) for(let j=0;j<a.length-i-1;j++){
      snap(j,j+1); if(a[j]>a[j+1]){ [a[j],a[j+1]]=[a[j+1],a[j]]; snap(j,j+1); } } }
  else if(algo==='selection'){ for(let i=0;i<a.length;i++){ let m=i;
      for(let j=i+1;j<a.length;j++){ snap(m,j); if(a[j]<a[m])m=j; }
      if(m!==i){ [a[i],a[m]]=[a[m],a[i]]; snap(i,m); } } }
  else if(algo==='insertion'){ for(let i=1;i<a.length;i++){ let j=i;
      while(j>0&&a[j-1]>a[j]){ [a[j-1],a[j]]=[a[j],a[j-1]]; snap(j-1,j); j--; } } }
  else throw new Error('Unknown algorithm: '+algo);
  steps.push({arr:a.slice(),hi:[]});
  return steps;
}


/* ================= dev additions (pure) ================= */
const randBytes=n=>{ const b=new Uint8Array(n); crypto.getRandomValues(b); return b; };
const b64FromBytes=b=>{ let s=''; for(let i=0;i<b.length;i+=0x8000)
  s+=String.fromCharCode.apply(null,b.subarray(i,i+0x8000)); return btoa(s); };
function b64ToBytes(s){ const bin=atob(String(s).replace(/\s+/g,''));
  const b=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) b[i]=bin.charCodeAt(i); return b; }
const hexToBytes=h=>{ h=String(h).replace(/\s+/g,'');
  if(!/^([0-9a-f]{2})*$/i.test(h)) throw new Error('Expected even-length hex');
  const b=new Uint8Array(h.length/2);
  for(let i=0;i<b.length;i++) b[i]=parseInt(h.slice(i*2,i*2+2),16); return b; };

function uuidFormat(b){ const h=bytesToHex(b);
  return h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20); }
function uuidV4(bytes){ const b=Uint8Array.from(bytes||randBytes(16));
  b[6]=(b[6]&0x0f)|0x40; b[8]=(b[8]&0x3f)|0x80; return uuidFormat(b); }
function uuidV7(now,bytes){ const b=Uint8Array.from(bytes||randBytes(16));
  let t=BigInt(now==null?Date.now():now);
  for(let i=5;i>=0;i--){ b[i]=Number(t&0xffn); t>>=8n; }
  b[6]=(b[6]&0x0f)|0x70; b[8]=(b[8]&0x3f)|0x80; return uuidFormat(b); }
const ULID_ALPHA='0123456789ABCDEFGHJKMNPQRSTVWXYZ';
function ulid(now,bytes){ let t=BigInt(now==null?Date.now():now); const time=new Array(10);
  for(let i=9;i>=0;i--){ time[i]=ULID_ALPHA[Number(t%32n)]; t/=32n; }
  if(t>0n) throw new Error('Timestamp too large for a ULID');
  const b=bytes||randBytes(10); let bits=0n;
  for(const x of b) bits=(bits<<8n)|BigInt(x);
  const rand=new Array(16);
  for(let i=15;i>=0;i--){ rand[i]=ULID_ALPHA[Number(bits%32n)]; bits/=32n; }
  return time.join('')+rand.join(''); }
function ulidTimestamp(id){ id=String(id).trim().toUpperCase();
  if(!/^[0-9A-HJKMNP-TV-Z]{26}$/.test(id)) throw new Error('A ULID is 26 Crockford Base32 characters');
  let t=0n; for(let i=0;i<10;i++) t=t*32n+BigInt(ULID_ALPHA.indexOf(id[i]));
  return Number(t); }

const TOKEN_SETS={hex:'0123456789abcdef',
  base64url:'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_',
  alphanumeric:'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789',
  letters:'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz',
  digits:'0123456789',
  symbols:'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*()-_=+[]{}'};
function generateToken(length,setName,bytes){
  const set=TOKEN_SETS[setName]; if(!set) throw new Error('Unknown character set: '+setName);
  length=Math.floor(length);
  if(!(length>=1&&length<=4096)) throw new Error('Length must be between 1 and 4096');
  if(setName==='hex'){ const b=bytes||randBytes(Math.ceil(length/2));
    return bytesToHex(b).slice(0,length); }
  const limit=Math.floor(256/set.length)*set.length; let out='';
  while(out.length<length){ const b=bytes||randBytes(Math.max(16,length-out.length));
    for(const x of b){ if(x<limit){ out+=set[x%set.length]; if(out.length===length) break; } }
    if(bytes) break; }
  if(out.length<length) throw new Error('Not enough random bytes supplied');
  return out; }

/* ---- cron ---- */
const CRON_ALIASES={'@yearly':'0 0 1 1 *','@annually':'0 0 1 1 *','@monthly':'0 0 1 * *',
  '@weekly':'0 0 * * 0','@daily':'0 0 * * *','@midnight':'0 0 * * *','@hourly':'0 * * * *'};
const MONTH_NAMES=['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
const DOW_NAMES=['SUN','MON','TUE','WED','THU','FRI','SAT'];
function cronField(str,min,max,names,label){
  const vals=new Set();
  const num=s=>{ const up=s.toUpperCase();
    if(names&&names.includes(up)) return min+names.indexOf(up);
    if(!/^\d+$/.test(s)) throw new Error('Bad '+label+' value: '+s);
    return +s; };
  for(const part of str.split(',')){
    const m=part.match(/^([^/]+)(?:\/(\d+))?$/);
    if(!m) throw new Error('Bad '+label+' field: '+part);
    const step=m[2]?+m[2]:1;
    if(step<1) throw new Error('Step must be at least 1 in '+label);
    let lo,hi;
    if(m[1]==='*'){ lo=min; hi=max; }
    else if(m[1].includes('-')){ const p=m[1].split('-'); lo=num(p[0]); hi=num(p[1]); }
    else { lo=num(m[1]); hi=m[2]?max:lo; }
    if(lo<min||hi>max||lo>hi)
      throw new Error(label+' out of range ('+min+'-'+max+'): '+part);
    for(let v=lo;v<=hi;v+=step) vals.add(v);
  }
  return vals;
}
function parseCron(expr){
  expr=String(expr).trim().toLowerCase();
  if(CRON_ALIASES[expr]) expr=CRON_ALIASES[expr];
  if(expr==='@reboot') throw new Error('@reboot has no schedule — it runs at startup');
  const f=expr.split(/\s+/);
  if(f.length!==5) throw new Error('Cron needs 5 fields: minute hour day-of-month month day-of-week');
  const dow=cronField(f[4],0,7,DOW_NAMES,'day-of-week');
  if(dow.has(7)){ dow.delete(7); dow.add(0); }
  return {minute:cronField(f[0],0,59,null,'minute'),
    hour:cronField(f[1],0,23,null,'hour'),
    dom:cronField(f[2],1,31,null,'day-of-month'),
    month:cronField(f[3],1,12,MONTH_NAMES,'month'), dow,
    domRestricted:f[2]!=='*', dowRestricted:f[4]!=='*', expr:f.join(' ')};
}
function cronDayMatches(c,d){
  if(!c.month.has(d.getMonth()+1)) return false;
  const domOk=c.dom.has(d.getDate()), dowOk=c.dow.has(d.getDay());
  if(c.domRestricted&&c.dowRestricted) return domOk||dowOk; // classic cron OR rule
  if(c.domRestricted) return domOk;
  if(c.dowRestricted) return dowOk;
  return true;
}
function nextCronRuns(expr,from,count){
  const c=parseCron(expr); count=count||5;
  const start=new Date(from==null?Date.now():from);
  start.setSeconds(0,0); start.setMinutes(start.getMinutes()+1);
  const hours=[...c.hour].sort((a,b)=>a-b), mins=[...c.minute].sort((a,b)=>a-b);
  const out=[]; const day=new Date(start); day.setHours(0,0,0,0);
  for(let i=0;i<366*8&&out.length<count;i++){
    if(cronDayMatches(c,day)){
      for(const h of hours) for(const m of mins){
        const t=new Date(day); t.setHours(h,m,0,0);
        if(t>=start){ out.push(t); if(out.length===count) return out; } } }
    day.setDate(day.getDate()+1);
  }
  if(!out.length) throw new Error('No run found in the next 8 years (check day/month combination)');
  return out;
}
function describeCron(expr){
  const c=parseCron(expr); const f=c.expr.split(' ');
  const pad=n=>String(n).padStart(2,'0');
  const list=(set,names)=>[...set].sort((a,b)=>a-b)
    .map(v=>names?names[v-(names===MONTH_NAMES?1:0)]:v).join(', ');
  let when;
  if(c.minute.size===1&&c.hour.size===1)
    when='At '+pad([...c.hour][0])+':'+pad([...c.minute][0]);
  else if(f[0].startsWith('*/')&&c.hour.size===24)
    when='Every '+f[0].slice(2)+' minutes';
  else if(c.minute.size===1&&c.hour.size===24)
    when='Every hour at minute '+[...c.minute][0];
  else when='Minute '+list(c.minute)+' of hour '+list(c.hour);
  const parts=[when];
  if(c.domRestricted) parts.push('on day-of-month '+list(c.dom));
  if(c.month.size<12) parts.push('in '+list(c.month,MONTH_NAMES));
  if(c.dowRestricted) parts.push('on '+list(c.dow,DOW_NAMES));
  if(c.domRestricted&&c.dowRestricted)
    parts.push('(day-of-month OR day-of-week, per classic cron)');
  return parts.join(', ');
}

/* ---- network / permissions ---- */
const ipToInt=ip=>{ const p=String(ip).trim().split('.');
  if(p.length!==4||p.some(x=>!/^\d+$/.test(x)||+x>255))
    throw new Error('Invalid IPv4 address: '+ip);
  return p.reduce((a,x)=>a*256+ +x,0); };
const intToIp=n=>[24,16,8,0].map(s=>Math.floor(n/2**s)%256).join('.');
function subnetCalc(input,maskInput){
  let ip=String(input).trim(), prefix=null;
  if(ip.includes('/')){ const p=ip.split('/'); ip=p[0]; prefix=+p[1]; }
  else if(maskInput!=null&&String(maskInput).trim()!==''){
    const m=String(maskInput).trim().replace(/^\//,'');
    if(/^\d+$/.test(m)) prefix=+m;
    else { const mi=ipToInt(m);
      prefix=mi.toString(2).split('1').length-1;
      if(mi!==2**32-2**(32-prefix)) throw new Error('Netmask is not contiguous: '+m); } }
  if(prefix==null||!(prefix>=0&&prefix<=32))
    throw new Error('Give a CIDR prefix like 192.168.1.10/24 (prefix 0-32)');
  const addr=ipToInt(ip), size=2**(32-prefix);
  const network=Math.floor(addr/size)*size, broadcast=network+size-1;
  const usable=prefix>=31?size:Math.max(0,size-2);
  return {address:ip,prefix,netmask:intToIp(2**32-size),
    wildcard:intToIp(size-1),network:intToIp(network),
    broadcast:intToIp(broadcast),
    firstHost:intToIp(prefix>=31?network:network+1),
    lastHost:intToIp(prefix>=31?broadcast:broadcast-1),
    totalAddresses:size,usableHosts:usable,
    cidr:intToIp(network)+'/'+prefix,
    isPrivate:/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|127\.)/.test(ip),
    binary:ip.split('.').map(x=>(+x).toString(2).padStart(8,'0')).join('.')};
}
function chmodParse(input){
  const s=String(input).trim();
  let mode;
  if(/^[0-7]{3,4}$/.test(s)) mode=parseInt(s,8);
  else { const t=s.length===10?s.slice(1):s;
    if(!/^[rwxstST-]{9}$/.test(t))
      throw new Error('Give octal like 755 or 4755, or symbolic like rwxr-xr-x');
    mode=0; const bits=[0o400,0o200,0o100,0o040,0o020,0o010,0o004,0o002,0o001];
    const want='rwxrwxrwx';
    for(let i=0;i<9;i++){ const c=t[i];
      if(c===want[i]) mode|=bits[i];
      else if(c==='s'||c==='S'){ if(i===2)mode|=0o4000; else if(i===5)mode|=0o2000;
        if(c==='s') mode|=bits[i]; }
      else if(c==='t'||c==='T'){ if(i===8)mode|=0o1000; if(c==='t') mode|=bits[i]; }
      else if(c!=='-') throw new Error('Bad permission character: '+c+' at position '+(i+1)); } }
  const who=['owner','group','others'], names=['read','write','execute'];
  let symbolic='';
  for(let g=0;g<3;g++) for(let i=0;i<3;i++){
    const bit=1<<(8-(g*3+i)); let c=mode&bit?'rwx'[i]:'-';
    if(i===2){ if(g===0&&mode&0o4000) c=mode&bit?'s':'S';
      if(g===1&&mode&0o2000) c=mode&bit?'s':'S';
      if(g===2&&mode&0o1000) c=mode&bit?'t':'T'; }
    symbolic+=c; }
  const perms=[];
  for(let g=0;g<3;g++){ const got=names.filter((_,i)=>mode&(1<<(8-(g*3+i))));
    perms.push(who[g]+': '+(got.length?got.join(', '):'none')); }
  const special=[mode&0o4000?'setuid':null,mode&0o2000?'setgid':null,
    mode&0o1000?'sticky':null].filter(Boolean);
  return {octal:mode.toString(8).padStart(special.length?4:3,'0'),symbolic,perms,special};
}

/* ---- reference tables ---- */
const HTTP_CODES=('100 Continue|101 Switching Protocols|102 Processing|103 Early Hints|'+
'200 OK|201 Created|202 Accepted|203 Non-Authoritative Information|204 No Content|'+
'205 Reset Content|206 Partial Content|207 Multi-Status|208 Already Reported|226 IM Used|'+
'300 Multiple Choices|301 Moved Permanently|302 Found|303 See Other|304 Not Modified|'+
'307 Temporary Redirect|308 Permanent Redirect|400 Bad Request|401 Unauthorized|'+
'402 Payment Required|403 Forbidden|404 Not Found|405 Method Not Allowed|406 Not Acceptable|'+
'407 Proxy Authentication Required|408 Request Timeout|409 Conflict|410 Gone|411 Length Required|'+
'412 Precondition Failed|413 Content Too Large|414 URI Too Long|415 Unsupported Media Type|'+
'416 Range Not Satisfiable|417 Expectation Failed|418 I\u2019m a teapot|421 Misdirected Request|'+
'422 Unprocessable Content|423 Locked|424 Failed Dependency|425 Too Early|426 Upgrade Required|'+
'428 Precondition Required|429 Too Many Requests|431 Request Header Fields Too Large|'+
'451 Unavailable For Legal Reasons|500 Internal Server Error|501 Not Implemented|'+
'502 Bad Gateway|503 Service Unavailable|504 Gateway Timeout|505 HTTP Version Not Supported|'+
'507 Insufficient Storage|508 Loop Detected|510 Not Extended|511 Network Authentication Required')
 .split('|').map(x=>({code:+x.slice(0,3),text:x.slice(4)}));
const httpClass=c=>({1:'Informational',2:'Success',3:'Redirection',
  4:'Client error',5:'Server error'})[Math.floor(c/100)]||'';
function searchHttp(q){ q=String(q||'').trim().toLowerCase();
  return HTTP_CODES.filter(x=>!q||String(x.code).startsWith(q)||
    x.text.toLowerCase().includes(q)); }
const MIME_TYPES=('html text/html|htm text/html|css text/css|js text/javascript|'+
'mjs text/javascript|json application/json|xml application/xml|txt text/plain|'+
'md text/markdown|csv text/csv|png image/png|jpg image/jpeg|jpeg image/jpeg|'+
'gif image/gif|svg image/svg+xml|webp image/webp|avif image/avif|ico image/x-icon|'+
'pdf application/pdf|zip application/zip|gz application/gzip|tar application/x-tar|'+
'rar application/vnd.rar|7z application/x-7z-compressed|mp3 audio/mpeg|wav audio/wav|'+
'ogg audio/ogg|flac audio/flac|mp4 video/mp4|webm video/webm|mov video/quicktime|'+
'woff font/woff|woff2 font/woff2|ttf font/ttf|otf font/otf|doc application/msword|'+
'docx application/vnd.openxmlformats-officedocument.wordprocessingml.document|'+
'xls application/vnd.ms-excel|xlsx application/vnd.openxmlformats-officedocument.spreadsheetml.sheet|'+
'ppt application/vnd.ms-powerpoint|pptx application/vnd.openxmlformats-officedocument.presentationml.presentation|'+
'wasm application/wasm|bin application/octet-stream|exe application/octet-stream|'+
'sh application/x-sh|php application/x-httpd-php|py text/x-python|rb text/x-ruby|'+
'java text/x-java-source|c text/x-c|cpp text/x-c++src|go text/x-go|rs text/rust|'+
'yaml application/yaml|yml application/yaml|toml application/toml|ini text/plain|'+
'log text/plain|rtf application/rtf|epub application/epub+zip|ics text/calendar|'+
'vcf text/vcard|apk application/vnd.android.package-archive|dmg application/x-apple-diskimage|'+
'iso application/x-iso9660-image|mpg video/mpeg|mpeg video/mpeg|avi video/x-msvideo|'+
'mkv video/x-matroska|aac audio/aac|opus audio/opus|mid audio/midi|bmp image/bmp|'+
'tif image/tiff|tiff image/tiff')
 .split('|').map(x=>{ const i=x.indexOf(' '); return {ext:x.slice(0,i),type:x.slice(i+1)}; });
function searchMime(q){ q=String(q||'').trim().toLowerCase().replace(/^\./,'');
  return MIME_TYPES.filter(x=>!q||x.ext===q||x.ext.startsWith(q)||x.type.includes(q)); }

/* ---- converters ---- */
function timestampInfo(seconds){
  const d=new Date(seconds*1000);
  if(isNaN(d)) throw new Error('Timestamp out of range');
  return {seconds,ms:seconds*1000,iso:d.toISOString(),utc:d.toUTCString(),
    local:d.toString(),relative:relativeTime(seconds)};
}
function relativeTime(seconds,now){
  let diff=seconds-(now==null?Date.now()/1000:now);
  const future=diff>0; diff=Math.abs(diff);
  const units=[[31557600,'year'],[2592000,'month'],[604800,'week'],[86400,'day'],
    [3600,'hour'],[60,'minute'],[1,'second']];
  for(const [s,name] of units) if(diff>=s){ const n=Math.floor(diff/s);
    return n+' '+name+(n>1?'s':'')+(future?' from now':' ago'); }
  return 'just now';
}
function parseTimestamp(s,unit){
  s=String(s).trim();
  if(/^-?\d+(\.\d+)?$/.test(s)){ let v=parseFloat(s);
    const u=unit&&unit!=='auto'?unit:(Math.abs(v)>=1e17?'ns':Math.abs(v)>=1e14?'us':
      Math.abs(v)>=1e11?'ms':'s');
    const sec=u==='ms'?v/1e3:u==='us'?v/1e6:u==='ns'?v/1e9:v;
    return Object.assign(timestampInfo(sec),{detectedUnit:u}); }
  const d=new Date(s);
  if(isNaN(d)) throw new Error('Not a Unix timestamp or a date I can parse (try 1700000000 or 2023-11-14T22:13:20Z)');
  return Object.assign(timestampInfo(d.getTime()/1000),{detectedUnit:'date'});
}
function baseConvert(value,from,to){
  from=+from; to=+to;
  if(!(from>=2&&from<=36&&to>=2&&to<=36)) throw new Error('Bases must be 2-36');
  let s=String(value).trim().toLowerCase().replace(/^0x/,'').replace(/_/g,'');
  const neg=s.startsWith('-'); if(neg||s.startsWith('+')) s=s.slice(1);
  if(!s) throw new Error('Enter an integer to convert');
  const digits='0123456789abcdefghijklmnopqrstuvwxyz';
  let n=0n;
  for(const c of s){ const d=digits.indexOf(c);
    if(d<0||d>=from) throw new Error('Digit "'+c+'" is not valid in base '+from);
    n=n*BigInt(from)+BigInt(d); }
  return (neg&&n!==0n?'-':'')+n.toString(to);
}
const ROMAN_TABLE=[[1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],[100,'C'],[90,'XC'],
  [50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']];
function toRoman(n){ n=+n;
  if(!Number.isInteger(n)||n<1||n>3999)
    throw new Error('Roman numerals here cover whole numbers 1-3999');
  let out=''; for(const [v,s] of ROMAN_TABLE) while(n>=v){ out+=s; n-=v; } return out; }
function fromRoman(s){ s=String(s).trim().toUpperCase();
  if(!/^(M{0,3})(CM|CD|D?C{0,3})(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/.test(s)||!s)
    throw new Error('Not a standard Roman numeral (1-3999), e.g. MCMXCIV');
  let n=0,i=0;
  for(const [v,sym] of ROMAN_TABLE) while(s.startsWith(sym,i)){ n+=v; i+=sym.length; }
  return n; }

/* ---- color ---- */
function parseColor(str){
  str=String(str).trim().toLowerCase();
  if(str.startsWith('#')) return hexToRgba(str);
  let m=str.match(/^rgba?\(([^)]+)\)$/);
  if(m){ const p=m[1].split(/[\s,/]+/).filter(Boolean);
    if(p.length<3) throw new Error('rgb() needs three channels');
    const ch=p.slice(0,3).map(x=>x.endsWith('%')?parseFloat(x)*2.55:parseFloat(x));
    if(ch.some(isNaN)) throw new Error('Bad rgb() channel');
    return {r:clamp(Math.round(ch[0]),0,255),g:clamp(Math.round(ch[1]),0,255),
      b:clamp(Math.round(ch[2]),0,255),a:p[3]==null?1:parseFloat(p[3])}; }
  m=str.match(/^hsla?\(([^)]+)\)$/);
  if(m){ const p=m[1].split(/[\s,/]+/).filter(Boolean);
    const h=((parseFloat(p[0])%360)+360)%360, s=parseFloat(p[1])/100, l=parseFloat(p[2])/100;
    if([h,s,l].some(isNaN)) throw new Error('Bad hsl() value');
    const c=(1-Math.abs(2*l-1))*s, x=c*(1-Math.abs((h/60)%2-1)), mm=l-c/2;
    const rgb=h<60?[c,x,0]:h<120?[x,c,0]:h<180?[0,c,x]:h<240?[0,x,c]:h<300?[x,0,c]:[c,0,x];
    return {r:Math.round((rgb[0]+mm)*255),g:Math.round((rgb[1]+mm)*255),
      b:Math.round((rgb[2]+mm)*255),a:p[3]==null?1:parseFloat(p[3])}; }
  throw new Error('Use #hex, rgb(r, g, b) or hsl(h, s%, l%)');
}
function colorFormats(c){
  const {r,g,b}=c, a=c.a==null?1:c.a;
  const mx=Math.max(r,g,b)/255, mn=Math.min(r,g,b)/255, d=mx-mn;
  let h=0; if(d){ const R=r/255,G=g/255,B=b/255;
    h=mx===R?60*(((G-B)/d)%6):mx===G?60*((B-R)/d+2):60*((R-G)/d+4); }
  h=Math.round((h+360)%360);
  const l=(mx+mn)/2, s=d?(l>0.5?d/(2-mx-mn):d/(mx+mn)):0;
  const sv=mx?d/mx:0;
  const k=1-mx, cmyk=k>=1?[0,0,0,100]:[(1-r/255-k)/(1-k),(1-g/255-k)/(1-k),(1-b/255-k)/(1-k),k]
    .map(x=>Math.round(x*100));
  const pct=x=>Math.round(x*100)+'%';
  return {hex:rgbaToHex(r,g,b),hex8:rgbaToHex(r,g,b,a),
    rgb:'rgb('+r+', '+g+', '+b+')',rgba:'rgba('+r+', '+g+', '+b+', '+a+')',
    hsl:'hsl('+h+', '+pct(s)+', '+pct(l)+')',
    hsv:'hsv('+h+', '+pct(sv)+', '+pct(mx)+')',
    cmyk:'cmyk('+cmyk.join('%, ')+'%)'};
}
const relLuminance=c=>{ const f=v=>{ v/=255;
    return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4); };
  return 0.2126*f(c.r)+0.7152*f(c.g)+0.0722*f(c.b); };
function contrastRatio(c1,c2){ const l1=relLuminance(c1), l2=relLuminance(c2);
  return (Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05); }
function contrastVerdict(ratio){
  const y=(ok)=>ok?'pass':'fail';
  return [['AA normal text (4.5:1)',y(ratio>=4.5)],['AA large text (3:1)',y(ratio>=3)],
    ['AAA normal text (7:1)',y(ratio>=7)],['AAA large text (4.5:1)',y(ratio>=4.5)],
    ['UI components / graphics (3:1)',y(ratio>=3)]];
}

/* ---- text encodings ---- */
const NATO={a:'Alfa',b:'Bravo',c:'Charlie',d:'Delta',e:'Echo',f:'Foxtrot',g:'Golf',
  h:'Hotel',i:'India',j:'Juliett',k:'Kilo',l:'Lima',m:'Mike',n:'November',o:'Oscar',
  p:'Papa',q:'Quebec',r:'Romeo',s:'Sierra',t:'Tango',u:'Uniform',v:'Victor',
  w:'Whiskey',x:'X-ray',y:'Yankee',z:'Zulu','0':'Zero','1':'One','2':'Two',
  '3':'Three','4':'Four','5':'Five','6':'Six','7':'Seven','8':'Eight','9':'Niner'};
function natoEncode(text){ return [...String(text)].map(c=>
  NATO[c.toLowerCase()]||(c===' '?'/':c)).join(' '); }
function natoDecode(text){
  const rev={}; Object.entries(NATO).forEach(([k,v])=>rev[v.toLowerCase()]=k);
  rev['alpha']='a'; rev['juliet']='j'; rev['xray']='x'; rev['nine']='9';
  return String(text).trim().split(/[\s,]+/).filter(Boolean).map(w=>{
    if(w==='/') return ' ';
    const c=rev[w.toLowerCase()];
    if(!c) throw new Error('Unknown NATO word: '+w);
    return c; }).join(''); }
function unicodeLines(text){
  return [...String(text)].map(c=>{ const cp=c.codePointAt(0);
    const hex=cp.toString(16).toUpperCase().padStart(4,'0');
    const name=cp<32||cp===127?'control':c===' '?'space':'';
    return c+'  U+'+hex+'  \\u{'+hex.toLowerCase()+'}  &#x'+hex.toLowerCase()+';  '+
      'UTF-8: '+bytesToHex(utf8(c)).replace(/(..)/g,'$1 ').trim()+(name?'  ('+name+')':''); });
}
function decodeUnicodeEscapes(s){
  return String(s)
    .replace(/\\u\{([0-9a-f]+)\}/gi,(_,h)=>String.fromCodePoint(parseInt(h,16)))
    .replace(/\\u([0-9a-f]{4})/gi,(_,h)=>String.fromCharCode(parseInt(h,16)))
    .replace(/\\x([0-9a-f]{2})/gi,(_,h)=>String.fromCharCode(parseInt(h,16)))
    .replace(/&#x([0-9a-f]+);/gi,(_,h)=>String.fromCodePoint(parseInt(h,16)))
    .replace(/&#(\d+);/g,(_,d)=>String.fromCodePoint(+d));
}
const basicAuthHeader=(user,pass)=>'Authorization: Basic '+b64encode(user+':'+pass);
function decodeBasicAuth(s){
  const m=String(s).trim().replace(/^authorization:\s*/i,'').replace(/^basic\s+/i,'');
  const raw=b64decode(m), i=raw.indexOf(':');
  if(i<0) throw new Error('Decoded value has no user:password colon');
  return {user:raw.slice(0,i),password:raw.slice(i+1)}; }
function parseUrlParts(s){
  s=String(s).trim(); if(!s) throw new Error('Enter a URL');
  let assumed=false;
  if(!/^[a-z][a-z0-9+.-]*:/i.test(s)){ s='https://'+s; assumed=true; }
  let u; try{ u=new URL(s); }catch(e){ throw new Error('That does not parse as a URL: '+e.message); }
  const query=[]; u.searchParams.forEach((v,k)=>query.push([k,v]));
  return {href:u.href,protocol:u.protocol,host:u.host,hostname:u.hostname,
    port:u.port||'(default)',pathname:u.pathname,search:u.search,hash:u.hash,
    origin:u.origin,username:u.username,password:u.password?'•••':'',query,assumed};
}

/* ---- base32 / base58 / hexdump ---- */
const B32_ALPHA='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function base32Encode(bytes){
  if(typeof bytes==='string') bytes=utf8(bytes);
  let out='',bits=0,val=0;
  for(const b of bytes){ val=(val<<8)|b; bits+=8;
    while(bits>=5){ out+=B32_ALPHA[(val>>>(bits-5))&31]; bits-=5; } }
  if(bits>0) out+=B32_ALPHA[(val<<(5-bits))&31];
  while(out.length%8) out+='=';
  return out; }
function base32Decode(str){
  const s=String(str).toUpperCase().replace(/[\s-]/g,'').replace(/=+$/,'');
  if(/[^A-Z2-7]/.test(s)) throw new Error('Base32 uses A-Z and 2-7 (padding =)');
  const out=[]; let bits=0,val=0;
  for(const c of s){ val=(val<<5)|B32_ALPHA.indexOf(c); bits+=5;
    if(bits>=8){ out.push((val>>>(bits-8))&255); bits-=8; } }
  return new Uint8Array(out); }
const B58_ALPHA='123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
function base58Encode(bytes){
  if(typeof bytes==='string') bytes=utf8(bytes);
  let zeros=0; while(zeros<bytes.length&&bytes[zeros]===0) zeros++;
  if(zeros===bytes.length) return '1'.repeat(zeros);
  let n=0n; for(const b of bytes) n=n*256n+BigInt(b);
  let out=''; while(n>0n){ out=B58_ALPHA[Number(n%58n)]+out; n/=58n; }
  return '1'.repeat(zeros)+out; }
function base58Decode(str){
  const s=String(str).trim();
  if(!s) throw new Error('Enter a Base58 string');
  let zeros=0; while(zeros<s.length&&s[zeros]==='1') zeros++;
  let n=0n;
  for(const c of s){ const d=B58_ALPHA.indexOf(c);
    if(d<0) throw new Error('Character "'+c+'" is not in the Bitcoin Base58 alphabet (no 0, O, I, l)');
    n=n*58n+BigInt(d); }
  const bytes=[]; while(n>0n){ bytes.unshift(Number(n%256n)); n/=256n; }
  return new Uint8Array([...new Array(zeros).fill(0),...bytes]); }
function hexdump(bytes,width){
  if(typeof bytes==='string') bytes=utf8(bytes);
  width=width||16; const lines=[];
  for(let off=0;off<bytes.length;off+=width){
    const chunk=bytes.subarray(off,off+width);
    const hex=[...chunk].map(b=>b.toString(16).padStart(2,'0')).join(' ');
    const ascii=[...chunk].map(b=>b>=32&&b<127?String.fromCharCode(b):'.').join('');
    lines.push(off.toString(16).padStart(8,'0')+'  '+hex.padEnd(width*3-1)+'  |'+ascii+'|'); }
  return lines.join('\n')||'(empty input)';
}

/* ---- extraction / compare ---- */
function extractIps(text){
  const s=String(text), out=[], seen=new Set();
  const push=v=>{ if(!seen.has(v)){ seen.add(v); out.push(v); } };
  for(const m of s.matchAll(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g))
    if(m[0].split('.').every(x=>+x<=255&&!(x.length>1&&x[0]==='0'))) push(m[0]);
  for(const m of s.matchAll(/(?<![0-9a-fA-F:])(?:[0-9a-fA-F]{0,4}:){2,7}[0-9a-fA-F]{0,4}(?![0-9a-fA-F:])/g)){
    const v=m[0];
    if(v.includes('::')?v.split('::').length===2&&v.split(':').filter(Boolean).length<=7
      :v.split(':').length===8) push(v.toLowerCase()); }
  return out; }
function extractDomains(text){
  const out=[], seen=new Set();
  const re=/\b(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:[a-z]{2,24})\b/gi;
  for(const m of String(text).matchAll(re)){ const d=m[0].toLowerCase();
    if(!seen.has(d)){ seen.add(d); out.push(d); } }
  return out; }
function levenshtein(a,b){
  a=[...String(a)]; b=[...String(b)];
  let prev=Array.from({length:b.length+1},(_,i)=>i);
  for(let i=1;i<=a.length;i++){ const cur=[i];
    for(let j=1;j<=b.length;j++)
      cur[j]=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));
    prev=cur; }
  return prev[b.length]; }
function similarity(a,b){ const max=Math.max([...String(a)].length,[...String(b)].length);
  return max===0?1:1-levenshtein(a,b)/max; }

/* ---- wifi / bytes / hidden / meta ---- */
function wifiPayload(o){
  const esc=s=>String(s).replace(/([\\;,:"])/g,'\\$1');
  if(!o.ssid) throw new Error('SSID (network name) is required');
  const type=o.type||'WPA';
  let p='WIFI:T:'+type+';S:'+esc(o.ssid)+';';
  if(type!=='nopass'){ if(!o.password) throw new Error('Password is required for '+type);
    p+='P:'+esc(o.password)+';'; }
  if(o.hidden) p+='H:true;';
  return p+';'; }
const BYTE_UNITS=[['bit',1/8],['B',1],['KB',1e3],['MB',1e6],['GB',1e9],['TB',1e12],
  ['PB',1e15],['KiB',1024],['MiB',1024**2],['GiB',1024**3],['TiB',1024**4],['PiB',1024**5]];
function byteConvert(value,unit){
  const u=BYTE_UNITS.find(x=>x[0]===unit);
  if(!u) throw new Error('Unknown unit: '+unit);
  if(!(value>=0)||!isFinite(value)) throw new Error('Enter a non-negative number');
  const bytes=value*u[1];
  const fmt=n=>n===0?'0':Math.abs(n)>=0.001&&Math.abs(n)<1e15?
    String(Math.round(n*1e6)/1e6):n.toExponential(6);
  return BYTE_UNITS.map(([name,f])=>[name,fmt(bytes/f)]);
}
const HIDDEN_CHARS={'\u200b':'zero-width space','\u200c':'zero-width non-joiner',
  '\u200d':'zero-width joiner','\ufeff':'byte order mark / zero-width no-break space',
  '\u2060':'word joiner','\u00ad':'soft hyphen','\u00a0':'non-breaking space',
  '\u202a':'left-to-right embedding','\u202b':'right-to-left embedding',
  '\u202c':'pop directional formatting','\u202d':'left-to-right override',
  '\u202e':'right-to-left override','\u2066':'left-to-right isolate',
  '\u2067':'right-to-left isolate','\u2068':'first strong isolate',
  '\u2069':'pop directional isolate','\u180e':'Mongolian vowel separator',
  '\u034f':'combining grapheme joiner','\u061c':'Arabic letter mark',
  '\u200e':'left-to-right mark','\u200f':'right-to-left mark'};
function hiddenChars(text){
  const out=[]; let i=0;
  for(const c of String(text)){ const cp=c.codePointAt(0);
    let name=HIDDEN_CHARS[c];
    if(!name&&cp>=0xfe00&&cp<=0xfe0f) name='variation selector';
    if(!name&&cp>=0xe0100&&cp<=0xe01ef) name='variation selector (supplement)';
    if(!name&&cp>=0xe0000&&cp<=0xe007f) name='tag character (invisible)';
    if(name) out.push({index:i,char:c,code:'U+'+cp.toString(16).toUpperCase().padStart(4,'0'),name});
    i+=c.length; }
  return out; }
const cleanHidden=text=>{ let out='';
  for(const c of String(text)){ const cp=c.codePointAt(0);
    if(c==='\u00a0'){ out+=' '; continue; }
    if(HIDDEN_CHARS[c]||(cp>=0xfe00&&cp<=0xfe0f)||
       (cp>=0xe0100&&cp<=0xe01ef)||(cp>=0xe0000&&cp<=0xe007f)) continue;
    out+=c; } return out; };
function metaTags(o){
  const e=escHtml, lines=[];
  if(o.title) lines.push('<title>'+e(o.title)+'</title>');
  if(o.description) lines.push('<meta name="description" content="'+e(o.description)+'">');
  lines.push('<meta name="viewport" content="width=device-width, initial-scale=1">');
  if(o.url) lines.push('<link rel="canonical" href="'+e(o.url)+'">');
  if(o.keywords) lines.push('<meta name="keywords" content="'+e(o.keywords)+'">');
  if(o.author) lines.push('<meta name="author" content="'+e(o.author)+'">');
  if(o.robots) lines.push('<meta name="robots" content="'+e(o.robots)+'">');
  lines.push('','<!-- Open Graph -->',
    '<meta property="og:type" content="'+e(o.type||'website')+'">');
  if(o.title) lines.push('<meta property="og:title" content="'+e(o.title)+'">');
  if(o.description) lines.push('<meta property="og:description" content="'+e(o.description)+'">');
  if(o.url) lines.push('<meta property="og:url" content="'+e(o.url)+'">');
  if(o.image) lines.push('<meta property="og:image" content="'+e(o.image)+'">');
  if(o.siteName) lines.push('<meta property="og:site_name" content="'+e(o.siteName)+'">');
  lines.push('','<!-- Twitter / X -->',
    '<meta name="twitter:card" content="'+(o.image?'summary_large_image':'summary')+'">');
  if(o.title) lines.push('<meta name="twitter:title" content="'+e(o.title)+'">');
  if(o.description) lines.push('<meta name="twitter:description" content="'+e(o.description)+'">');
  if(o.image) lines.push('<meta name="twitter:image" content="'+e(o.image)+'">');
  if(o.twitter) lines.push('<meta name="twitter:site" content="'+
    e(o.twitter.startsWith('@')?o.twitter:'@'+o.twitter)+'">');
  if(o.themeColor) lines.push('','<meta name="theme-color" content="'+e(o.themeColor)+'">');
  return lines.join('\n'); }
function qrSvg(qr,fg,bg){
  const quiet=4, dim=qr.size+quiet*2; let d='';
  for(let y=0;y<qr.size;y++){ let x=0;
    while(x<qr.size){ if(!qr.modules[y][x]){ x++; continue; }
      let w=1; while(x+w<qr.size&&qr.modules[y][x+w]) w++;
      d+='M'+(x+quiet)+' '+(y+quiet)+'h'+w+'v1h-'+w+'z'; x+=w; } }
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+dim+' '+dim+
    '" shape-rendering="crispEdges"><rect width="'+dim+'" height="'+dim+
    '" fill="'+(bg||'#ffffff')+'"/><path d="'+d+'" fill="'+(fg||'#000000')+'"/></svg>'; }
function keyInfo(e){
  return [['key',e.key],['code',e.code],['keyCode (legacy)',e.keyCode],
    ['which (legacy)',e.which],['location',['standard','left','right','numpad'][e.location]||e.location],
    ['altKey',!!e.altKey],['ctrlKey',!!e.ctrlKey],['metaKey',!!e.metaKey],
    ['shiftKey',!!e.shiftKey],['repeat',!!e.repeat]];
}
function deviceInfoLines(env){
  return Object.entries(env).filter(([,v])=>v!==''&&v!=null)
    .map(([k,v])=>k+': '+(Array.isArray(v)?v.join(', '):v)); }

/* ---- crypto: HMAC / TOTP / AES / gzip / file hash ---- */
async function hmacDigest(algo,keyBytes,msgBytes){
  if(!globalThis.crypto||!crypto.subtle)
    throw new Error('WebCrypto is not available in this browser/context');
  const key=await crypto.subtle.importKey('raw',keyBytes,{name:'HMAC',hash:algo},false,['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC',key,msgBytes)); }
async function hmacHex(algo,key,msg,keyEncoding){
  const kb=keyEncoding==='hex'?hexToBytes(key):
    keyEncoding==='base64'?b64ToBytes(key):utf8(key);
  if(!kb.length) throw new Error('Key is empty');
  return bytesToHex(await hmacDigest(algo,kb,utf8(msg))); }
async function hotp(secretBytes,counter,digits,algo){
  const msg=new Uint8Array(8); let c=BigInt(counter);
  for(let i=7;i>=0;i--){ msg[i]=Number(c&0xffn); c>>=8n; }
  const mac=await hmacDigest(algo||'SHA-1',secretBytes,msg);
  const off=mac[mac.length-1]&0x0f;
  const code=((mac[off]&0x7f)<<24)|((mac[off+1]&0xff)<<16)|
    ((mac[off+2]&0xff)<<8)|(mac[off+3]&0xff);
  return String(code%(10**(digits||6))).padStart(digits||6,'0'); }
async function totp(secretBase32,opts){
  opts=opts||{}; const period=opts.period||30, digits=opts.digits||6;
  const time=opts.time==null?Date.now()/1000:opts.time;
  const counter=Math.floor(time/period);
  const code=await hotp(base32Decode(secretBase32),counter,digits,opts.algo);
  return {code,counter,secondsLeft:period-Math.floor(time%period)}; }
function parseOtpauth(uri){
  let u; try{ u=new URL(String(uri).trim()); }catch(e){
    throw new Error('Not a valid otpauth:// URI'); }
  if(u.protocol!=='otpauth:') throw new Error('URI must start with otpauth://');
  const secret=u.searchParams.get('secret');
  if(!secret) throw new Error('otpauth URI has no secret parameter');
  return {type:u.hostname,label:decodeURIComponent(u.pathname.replace(/^\//,'')),
    secret,issuer:u.searchParams.get('issuer')||'',
    digits:+(u.searchParams.get('digits')||6),
    period:+(u.searchParams.get('period')||30),
    algo:(u.searchParams.get('algorithm')||'SHA1').replace('SHA','SHA-'),
    counter:u.searchParams.get('counter')}; }
/* Format: "aesgcm1:" + base64url(salt[16] || iv[12] || AES-256-GCM ciphertext).
   Key = PBKDF2-HMAC-SHA256(password, salt, 210000 iterations, 256 bits). */
const AES_PREFIX='aesgcm1:', AES_ITERATIONS=210000;
async function aesKey(password,salt){
  if(!globalThis.crypto||!crypto.subtle)
    throw new Error('WebCrypto is not available in this browser/context');
  if(!password) throw new Error('Password is required');
  const base=await crypto.subtle.importKey('raw',utf8(password),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:AES_ITERATIONS,hash:'SHA-256'},
    base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']); }
async function aesEncrypt(text,password){
  const salt=randBytes(16), iv=randBytes(12);
  const key=await aesKey(password,salt);
  const ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,utf8(text)));
  const blob=new Uint8Array(28+ct.length);
  blob.set(salt); blob.set(iv,16); blob.set(ct,28);
  return AES_PREFIX+b64urlEncodeBytes(blob); }
async function aesDecrypt(payload,password){
  const s=String(payload).trim();
  if(!s.startsWith(AES_PREFIX))
    throw new Error('Expected a payload starting with '+AES_PREFIX+' (this tool\u2019s documented format)');
  let blob; try{ blob=b64urlDecodeBytes(s.slice(AES_PREFIX.length)); }
  catch(e){ throw new Error('Payload is not valid base64url'); }
  if(blob.length<29) throw new Error('Payload is too short (salt + IV + ciphertext expected)');
  const key=await aesKey(password,blob.subarray(0,16));
  try{ const pt=await crypto.subtle.decrypt(
      {name:'AES-GCM',iv:blob.subarray(16,28)},key,blob.subarray(28));
    return dec.decode(pt); }
  catch(e){ throw new Error('Decryption failed — wrong password or corrupted/tampered payload'); } }
async function streamThrough(bytes,stream){
  const out=await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer();
  return new Uint8Array(out); }
async function gzipCompress(text){
  if(typeof CompressionStream==='undefined')
    throw new Error('CompressionStream is not supported in this browser');
  const raw=utf8(text);
  const gz=await streamThrough(raw,new CompressionStream('gzip'));
  return {base64:b64FromBytes(gz),rawBytes:raw.length,gzipBytes:gz.length}; }
async function gzipDecompress(base64){
  if(typeof DecompressionStream==='undefined')
    throw new Error('DecompressionStream is not supported in this browser');
  let bytes; try{ bytes=b64ToBytes(base64); }
  catch(e){ throw new Error('Input is not valid Base64'); }
  try{ return dec.decode(await streamThrough(bytes,new DecompressionStream('gzip'))); }
  catch(e){ throw new Error('Could not gunzip — input is not gzip data (or is corrupted)'); } }
async function hashBytesAll(bytes){
  const subtle=async algo=>bytesToHex(new Uint8Array(
    await crypto.subtle.digest(algo,bytes)));
  return [['MD5',bytesToHex(md5Bytes(bytes))],['SHA-1',await subtle('SHA-1')],
    ['SHA-224',sha256Core(bytes,[0xc1059ed8,0x367cd507,0x3070dd17,0xf70e5939,0xffc00b31,0x68581511,0x64f98fa7,0xbefa4fa4]).slice(0,7).map(v=>v.toString(16).padStart(8,'0')).join('')],
    ['SHA-256',await subtle('SHA-256')],['SHA-384',await subtle('SHA-384')],
    ['SHA-512',await subtle('SHA-512')],['SHA3-256',sha3(bytes,256)],
    ['CRC32',crc32(bytes)]]; }
async function hashTextAll(text){ return hashBytesAll(utf8(text)); }


/* ================= UI engines (browser only) ================= */
const chkVal = w => w.querySelector('input[type=checkbox]').checked;
function sortKeysDeep(v){ if(Array.isArray(v)) return v.map(sortKeysDeep);
  if(v&&typeof v==='object'){ const o={}; Object.keys(v).sort().forEach(k=>o[k]=sortKeysDeep(v[k])); return o; }
  return v; }
const parseJsonStrict = s => { try{ return JSON.parse(s); }
  catch(e){ throw new Error('Invalid JSON: '+e.message); } };

function engineTransform(root, cfg){
  const TB=window.TB;
  const defs={
    'base64':{sample:'Hello, world!',modes:[
      ['Encode',s=>b64encode(s)],['Decode',s=>b64decode(s)]],
      note:'UTF-8 safe Base64. Decoding expects valid Base64.'},
    'url':{sample:'example.com/search?q=hello world&lang=en',modes:[
      ['Encode component',s=>encodeURIComponent(s)],
      ['Decode',s=>decodeURIComponent(s.replace(/\+/g,' '))],
      ['Encode full URL',s=>encodeURI(s)]]},
    'slug':{sample:'My Awesome Blog Post! 2026',modes:[
      ['Generate slug',s=>s.split('\n').map(slugify).join('\n')]],
      note:'One slug per line. Accents are stripped, spaces become hyphens.'},
    'json-format':{sample:'{"name":"Ada","skills":["math","code"],"active":true}',modes:[
      ['Format (2 spaces)',s=>JSON.stringify(parseJsonStrict(s),null,2)],
      ['Format (4 spaces)',s=>JSON.stringify(parseJsonStrict(s),null,4)],
      ['Minify',s=>JSON.stringify(parseJsonStrict(s))],
      ['Sort keys',s=>JSON.stringify(sortKeysDeep(parseJsonStrict(s)),null,2)],
      ['Escape as JSON string',s=>JSON.stringify(s)],
      ['Unescape JSON string',s=>{ const v=parseJsonStrict(s);
        if(typeof v!=='string') throw new Error('Input is not a JSON string'); return v; }]]},
    'json-validate':{sample:'{"ok": true, "items": [1, 2, 3]}',modes:[
      ['Validate',s=>{ const v=parseJsonStrict(s);
        const kind=Array.isArray(v)?'array ('+v.length+' items)':
          v&&typeof v==='object'?'object ('+Object.keys(v).length+' keys)':typeof v;
        return 'Valid JSON\nType: '+kind+'\nCharacters: '+s.length+
          '\nMinified size: '+JSON.stringify(v).length+' characters'; }]]},
    'csv-json':{sample:'name,age,city\nAda,36,London\nAlan,41,Manchester',extras:'csv',modes:[
      ['Convert to JSON',(s,o)=>JSON.stringify(csvToJson(s,o),null,2)]],
      note:'Quoted fields, embedded commas/newlines supported. Delimiter auto-detected unless chosen.'},
    'json-csv':{sample:'[{"name":"Ada","age":36},{"name":"Alan","age":41}]',modes:[
      ['Convert to CSV',s=>jsonToCsv(parseJsonStrict(s))]],
      note:'Expects an array of objects. Nested values are JSON-encoded inside the cell.'},
    'json-yaml':{sample:'{"name":"Ada","skills":["math","code"],"address":{"city":"London"}}',modes:[
      ['Convert to YAML',s=>jsonToYamlText(parseJsonStrict(s))]]},
    'yaml-json':{sample:'name: Ada\nskills:\n  - math\n  - code\naddress:\n  city: London',modes:[
      ['Convert to JSON',s=>JSON.stringify(parseYAML(s),null,2)]],
      note:'Supported YAML subset: maps, lists, list-of-maps, inline []/{}, quoted/plain scalars, block scalars | and >. Anchors/tags/multi-document produce a clear error.'},
    'md-html':{sample:'# Hello\n\nThis is **bold**, *italic* and `code`.\n\n- one\n- two\n\n> A quote\n\n[Link](/about)',preview:'md',modes:[
      ['Convert to HTML',s=>markdownToHtml(s)]],
      note:'Subset: headings, bold/italic/strike, links, images, lists, code blocks, blockquotes, tables, rules. Raw HTML in the input is escaped.'},
    'html-md':{sample:'<h1>Hello</h1><p>This is <strong>bold</strong> and a <a href="/about">link</a>.</p><ul><li>one</li><li>two</li></ul>',modes:[
      ['Convert to Markdown',s=>htmlToMarkdown(s)]],
      note:'Basic conversion for common tags; unknown tags keep their text, scripts/styles are dropped.'},
    'css-format':{sample:'body{margin:0;color:#333}.card{display:flex;padding:16px}',modes:[
      ['Format CSS',s=>formatCSS(s)]],
      note:'Light formatter: strings and comments are preserved verbatim.'},
    'css-minify':{sample:'body {\n  margin: 0;\n  color: #333333;\n}\n.card { display: flex; padding: 16px; }',modes:[
      ['Minify CSS',s=>minifyCode(s,'css')]],
      note:'Conservative minifier: removes comments and unneeded whitespace; strings preserved, calc() spacing kept. It does not rename or merge rules.'},
    'html-format':{sample:'<div class="card"><h1>Title</h1><p>Hello <b>world</b></p><ul><li>one</li><li>two</li></ul></div>',modes:[
      ['Format HTML',s=>formatHTML(s)]],
      note:'Light indenter. Content of pre/textarea/script/style is left untouched.'},
    'html-minify':{sample:'<div class="card">\n  <h1>Title</h1>\n  <!-- note -->\n  <p>Hello   world</p>\n</div>',modes:[
      ['Minify HTML',s=>minifyHTML(s)]],
      note:'Collapses whitespace and removes comments. pre/textarea/script/style content is preserved. Attributes are not rewritten.'},
    'js-format':{sample:'function greet(name){if(!name){return "hi";}return "hi "+name;}const x=[1,2,3].map(n=>n*2);',modes:[
      ['Format JavaScript',s=>formatJS(s)]],
      note:'Light formatter: strings, template literals, comments and regex literals are preserved. It does not parse full grammar, so exotic syntax may indent imperfectly — it never rewrites tokens.'},
    'js-minify':{sample:'// greet\nfunction greet(name) {\n  const msg = "hi " + name;\n  return msg;\n}\nconsole.log(greet("Ada"));',modes:[
      ['Minify JavaScript',s=>minifyCode(s,'js')]],
      note:'Conservative minifier: strips comments/whitespace only, no renaming or dead-code removal. Strings, templates and regex literals are preserved; keep semicolons in your source (no ASI guessing).'},
    'sql-format':{sample:'select id, name, email from users left join orders on orders.user_id = users.id where users.active = 1 and orders.total > 100 order by name limit 10',modes:[
      ['Format SQL',s=>formatSQL(s)]],
      note:'Keyword-based layout: strings, quoted identifiers and comments are preserved verbatim. It does not parse or execute SQL, and exotic syntax may indent imperfectly.'},
    'xml-format':{sample:'<catalog><book id="1"><title>Emma</title><author>Jane Austen</author><price>9.99</price></book><book id="2"><title>Dune</title><author>Frank Herbert</author></book></catalog>',modes:[
      ['Format XML',s=>formatXML(s)]],
      note:'Indents elements, keeps text-only elements on one line, and reports mismatched or unclosed tags. Attributes are left exactly as written.'},
    'json-minify':{sample:'{\n  "name": "Ada",\n  "skills": ["math", "code"],\n  "active": true\n}',modes:[
      ['Minify JSON',s=>JSON.stringify(parseJsonStrict(s))]],
      note:'Parses strictly first, so invalid JSON errors instead of being mangled. Duplicate keys collapse to the last value.'},
    'sort-json-keys':{sample:'{"zebra":1,"apple":{"y":2,"b":3},"mango":[3,2,1]}',modes:[
      ['Sort keys (pretty)',s=>JSON.stringify(sortKeysDeep(parseJsonStrict(s)),null,2)],
      ['Sort keys (minified)',s=>JSON.stringify(sortKeysDeep(parseJsonStrict(s)))]],
      note:'Sorts object keys A-Z at every nesting level. Arrays keep their order — array order is data, key order is not.'},
    'base32':{sample:'Hello, world!',modes:[
      ['Encode',s=>base32Encode(s)],
      ['Decode',s=>dec.decode(base32Decode(s))]],
      note:'RFC 4648 Base32 (A-Z, 2-7, = padding) — the alphabet TOTP secrets use. Decoding ignores spaces and hyphens.'},
    'base58':{sample:'Hello, world!',modes:[
      ['Encode',s=>base58Encode(s)],
      ['Decode',s=>dec.decode(base58Decode(s))]],
      note:'Bitcoin alphabet: no 0, O, I or l, so nothing looks like anything else. Leading zero bytes become leading 1s.'},
    'nato':{sample:'Mayday 123',modes:[
      ['Encode',s=>natoEncode(s)],
      ['Decode',s=>natoDecode(s)]],
      note:'ICAO/NATO phonetic alphabet (Alfa and Juliett with those spellings, on purpose). Digits use aviation forms like Niner; / marks a space when decoding.'},
    'unicode':{sample:'héllo ✓ 😀',modes:[
      ['Inspect characters',s=>unicodeLines(s).join('\n')],
      ['Encode as \\u{...} escapes',s=>[...s].map(c=>'\\u{'+c.codePointAt(0).toString(16)+'}').join('')],
      ['Decode escapes',s=>decodeUnicodeEscapes(s)]],
      note:'Inspect shows code point, JS escape, HTML entity and UTF-8 bytes per character. Decode understands \\uXXXX, \\u{...}, \\xXX and &#...; entities.'},
    'extract-ip':{sample:'Server 192.168.1.10 talked to 8.8.8.8 and 999.1.1.1; IPv6 peer 2001:db8::1, again 8.8.8.8.',modes:[
      ['Extract IP addresses',s=>{ const l=extractIps(s);
        return l.length?l.join('\n'):'No valid IP addresses found.'; }]],
      note:'IPv4 octets are range-checked (999.1.1.1 is rejected); IPv6 full and ::-compressed forms are matched. Duplicates are removed, order kept.'},
    'extract-domains':{sample:'Mail ada@example.com, see https://docs.example.co.uk/guide and www.wikipedia.org — twice: example.com.',modes:[
      ['Extract domains',s=>{ const l=extractDomains(s);
        return l.length?l.join('\n'):'No domains found.'; }]],
      note:'Pulls hostnames out of URLs, emails and plain text, lowercases and dedupes them. It does not check that a domain exists or resolves.'},
    'hidden-chars':{sample:'This text looks normal\u200b but hides a zero-width space\u202e and a bidi override.',modes:[
      ['Detect hidden characters',s=>{ const found=hiddenChars(s);
        return found.length?found.length+' hidden character(s) found:\n'+found.map(f=>
          'index '+f.index+'  '+f.code+'  '+f.name).join('\n'):
          'No hidden characters found. (Ordinary spaces, tabs and newlines are not flagged.)'; }],
      ['Clean (remove them)',s=>cleanHidden(s)]],
      note:'Flags zero-width characters, bidi controls (the Trojan Source trick), soft hyphens, tag characters and variation selectors. Non-breaking spaces become regular spaces when cleaning.'},
    'hexdump':{sample:'Hello, hexdump!\nSecond line here.',modes:[
      ['Hexdump text',s=>hexdump(s)],
      ['Hexdump hex input',s=>hexdump(hexToBytes(s))]],
      note:'Classic offset / hex / ASCII layout, 16 bytes per line. Non-printable bytes show as dots in the ASCII gutter.'},
  };
  const def=defs[cfg.kind];
  if(!def){ root.append(TB.note('Unknown transform: '+cfg.kind)); return; }
  const input=TB.textarea('Paste or type here…',9); input.value=def.sample||'';
  const out=TB.output();
  let opts={}; const extraControls=[];
  if(def.extras==='csv'){
    const header=TB.checkbox('First row is header',true);
    const types=TB.checkbox('Detect numbers/booleans/null',true);
    const delim=TB.select([{value:'',label:'Delimiter: auto'},{value:',',label:'Comma (,)'},
      {value:';',label:'Semicolon (;)'},{value:'\t',label:'Tab'}]);
    opts=()=>({header:chkVal(header),types:chkVal(types),delimiter:delim.value||undefined});
    extraControls.push(header,types,delim);
    root.append(TB.row(header,types,delim));
  } else opts=()=>({});
  let mode=0;
  const preview=def.preview?TB.el('div',{style:'border:1px solid var(--border,#8884);border-radius:12px;padding:16px;overflow:auto'}):null;
  const run=()=>{ try{ const r=def.modes[mode][1](input.value,opts());
      out.set(r); if(preview) preview.innerHTML=markdownToHtml(input.value); }
    catch(e){ out.set('Error: '+e.message); if(preview) preview.textContent=''; } };
  const btns=def.modes.map((m,i)=>TB.button(m[0],()=>{ mode=i; run(); },i===0));
  root.append(TB.field('Input',input),TB.row(...btns),TB.field('Output',out.root));
  if(preview) root.append(TB.field('Preview',preview));
  if(def.note) root.append(TB.note(def.note));
  TB.onInput([input,...extraControls],run);
}

function engineJsonDiff(root){
  const TB=window.TB;
  const a=TB.textarea('First JSON',8), b=TB.textarea('Second JSON',8);
  a.value='{"name":"Ada","age":36,"skills":["math"]}';
  b.value='{"name":"Ada","age":37,"city":"London"}';
  const out=TB.output();
  const run=()=>{ try{ const d=jsonDiff(parseJsonStrict(a.value),parseJsonStrict(b.value));
      out.set(d.length?d.map(x=>x.type.toUpperCase()+' '+x.path+
        (x.type!=='added'?'  from: '+JSON.stringify(x.from):'')+
        (x.type!=='removed'?'  to: '+JSON.stringify(x.to):'')).join('\n')
        :'No differences — both JSON values are identical.'); }
    catch(e){ out.set('Error: '+e.message); } };
  root.append(TB.field('JSON A',a),TB.field('JSON B',b),TB.field('Differences',out.root));
  TB.onInput([a,b],run);
}
function engineJsonTree(root){
  const TB=window.TB;
  const input=TB.textarea('Paste JSON…',8);
  input.value='{"name":"Ada","skills":["math","code"],"address":{"city":"London","zip":"12345"},"active":true}';
  const tree=TB.el('div',{style:'font-family:ui-monospace,monospace;font-size:14px;overflow:auto'});
  const msg=TB.note('');
  function node(key,val){
    if(val&&typeof val==='object'){
      const d=TB.el('details',{open:''});
      const label=(key!=null?key+': ':'')+(Array.isArray(val)?'['+val.length+']':'{'+Object.keys(val).length+'}');
      d.append(TB.el('summary',{text:label,style:'cursor:pointer'}));
      const inner=TB.el('div',{style:'margin-left:18px;border-left:1px solid #8883;padding-left:10px'});
      Object.entries(val).forEach(([k,v])=>inner.append(node(k,v)));
      d.append(inner); return d; }
    return TB.el('div',{text:(key!=null?key+': ':'')+JSON.stringify(val)});
  }
  const run=()=>{ tree.textContent='';
    try{ tree.append(node(null,parseJsonStrict(input.value))); msg.textContent=''; }
    catch(e){ msg.textContent='Error: '+e.message; } };
  root.append(TB.field('JSON',input),
    TB.row(TB.button('Expand all',()=>tree.querySelectorAll('details').forEach(d=>d.open=true)),
      TB.button('Collapse all',()=>tree.querySelectorAll('details').forEach(d=>d.open=false))),
    TB.field('Tree',tree),msg);
  TB.onInput([input],run);
}
function engineMdTable(root){
  const TB=window.TB;
  const input=TB.textarea('Paste CSV / TSV data (first row = header)',7);
  input.value='Name,Role,Score\nAda,Engineer,98\nAlan,Scientist,95';
  const align=TB.select([{value:'left',label:'Align left'},{value:'center',label:'Align center'},
    {value:'right',label:'Align right'}]);
  const out=TB.output();
  const preview=TB.el('div',{style:'overflow:auto'});
  const run=()=>{ try{ const rows=parseCSV(input.value);
      const md=markdownTable(rows,align.value); out.set(md);
      preview.innerHTML=markdownToHtml(md); }
    catch(e){ out.set('Error: '+e.message); preview.textContent=''; } };
  root.append(TB.field('Data',input),TB.field('Alignment',align),
    TB.field('Markdown table',out.root),TB.field('Preview',preview),
    TB.note('Delimiter (comma, semicolon or tab) is auto-detected from the first line.'));
  TB.onInput([input,align],run);
}

function engineEditor(root,cfg){
  const TB=window.TB, lang=cfg.lang||'text';
  const samples={text:'Start writing…',code:'function hello() {\n  return "world";\n}',
    json:'{\n  "name": "Ada",\n  "skills": ["math", "code"]\n}',
    yaml:'name: Ada\nskills:\n  - math\n  - code',
    xml:'<note><to>Ada</to><body>Hello</body></note>',
    sql:'select id, name from users where active = 1 order by name limit 10',
    csv:'name,age\nAda,36\nAlan,41',
    markdown:'# Title\n\nWrite **markdown** here.\n\n- item one\n- item two',
    html:'<h1>Hello</h1>\n<p>Edit the HTML and watch the preview. Scripts are blocked in the preview.</p>'};
  const exts={text:'txt',code:'js',json:'json',yaml:'yaml',xml:'xml',sql:'sql',csv:'csv',markdown:'md',html:'html'};
  const input=TB.textarea('Type here…',14); input.value=samples[lang]||'';
  input.style.fontFamily='ui-monospace,monospace'; input.style.width='100%'; input.style.boxSizing='border-box';
  const statsBox=TB.el('div');
  const msg=TB.note('');
  const preview=TB.el('div',{style:'overflow:auto'});
  let iframe=null, codeLang=null;
  const buttons=[];
  const setMsg=(t,ok)=>{ msg.textContent=t; msg.style.color=ok?'':'#c0392b'; };
  if(lang==='code'){ codeLang=TB.select(['js','ts','py','go','rs','java','c','cpp','css','html','json','sh','txt']
    .map(v=>({value:v,label:'.'+v}))); buttons.push(codeLang); }
  if(['json','xml','sql','html','markdown'].includes(lang))
    buttons.push(TB.button('Format',()=>{ try{
      if(lang==='json') input.value=JSON.stringify(parseJsonStrict(input.value),null,2);
      else if(lang==='xml') input.value=formatXML(input.value);
      else if(lang==='sql') input.value=formatSQL(input.value);
      else if(lang==='html') input.value=formatHTML(input.value);
      else if(lang==='markdown') input.value=input.value.replace(/[ \t]+$/gm,'').replace(/\n{3,}/g,'\n\n');
      setMsg('Formatted.',true); refresh(); }catch(e){ setMsg('Error: '+e.message); } }));
  if(['json','yaml','xml','csv'].includes(lang))
    buttons.push(TB.button('Validate',()=>{ try{
      if(lang==='json') parseJsonStrict(input.value);
      else if(lang==='yaml') parseYAML(input.value);
      else if(lang==='csv'){ const r=parseCSV(input.value);
        if(r.some(row=>row.length!==r[0].length)) throw new Error('Rows have different column counts'); }
      else if(lang==='xml'){ const doc=new DOMParser().parseFromString(input.value,'application/xml');
        if(doc.querySelector('parsererror')) throw new Error('XML is not well-formed'); }
      setMsg('Valid '+lang.toUpperCase()+'.',true); }catch(e){ setMsg('Error: '+e.message); } }));
  if(lang==='yaml') buttons.push(TB.button('To JSON',()=>{ try{
    input.value=JSON.stringify(parseYAML(input.value),null,2); setMsg('Converted to JSON (editor now holds JSON).',true); refresh();
  }catch(e){ setMsg('Error: '+e.message); } }));
  if(lang==='json') buttons.push(TB.button('Minify',()=>{ try{
    input.value=JSON.stringify(parseJsonStrict(input.value)); refresh(); }catch(e){ setMsg('Error: '+e.message); } }));
  if(lang==='text'){ buttons.push(
    TB.button('UPPERCASE',()=>{ input.value=input.value.toUpperCase(); refresh(); }),
    TB.button('lowercase',()=>{ input.value=input.value.toLowerCase(); refresh(); })); }
  buttons.push(TB.button('Copy',e=>TB.copy(input.value,e.currentTarget)),
    TB.button('Download',()=>TB.download('document.'+(codeLang?codeLang.value:exts[lang]),input.value),true),
    TB.button('Clear',()=>{ input.value=''; refresh(); }));
  function refresh(){
    const s=input.value;
    statsBox.textContent='';
    statsBox.append(TB.stats([['Lines',s?s.split('\n').length:0],['Characters',s.length],
      ['Words',(s.match(/\S+/g)||[]).length],['Bytes',utf8(s).length]]));
    if(lang==='html'&&iframe) iframe.srcdoc=s;
    else if(lang==='markdown') preview.innerHTML=markdownToHtml(s);
    else if(lang==='csv'){ preview.textContent='';
      try{ const rows=parseCSV(s); const table=TB.el('table',{style:'border-collapse:collapse'});
        rows.slice(0,200).forEach((r,i)=>{ const tr=TB.el('tr');
          r.forEach(c=>tr.append(TB.el(i===0?'th':'td',
            {text:c,style:'border:1px solid #8885;padding:4px 8px;text-align:left'})));
          table.append(tr); });
        preview.append(table);
        if(rows.length>200) preview.append(TB.note('Showing first 200 of '+rows.length+' rows.'));
      }catch(e){ preview.append(TB.note('CSV error: '+e.message)); } }
  }
  root.append(TB.field(lang.toUpperCase()+' editor',input),TB.row(...buttons),statsBox,msg);
  if(lang==='html'){ iframe=TB.el('iframe',{sandbox:'',
      style:'width:100%;height:320px;border:1px solid #8885;border-radius:12px;background:#fff'});
    root.append(TB.field('Preview (sandboxed, scripts blocked)',iframe)); }
  else if(lang==='markdown'||lang==='csv')
    root.append(TB.field(lang==='csv'?'Table preview':'Preview',preview));
  if(lang==='yaml') root.append(TB.note('Validation covers the supported YAML subset (maps, lists, inline flow, block scalars). Anchors/tags are reported as errors.'));
  if(lang==='sql') root.append(TB.note('Format is a light keyword-based layout, not a full SQL parser. Nothing is executed.'));
  TB.onInput([input],refresh);
}
function engineDiffMerge(root){
  const TB=window.TB;
  const a=TB.textarea('Original (A)',9), b=TB.textarea('Changed (B)',9);
  a.value='line one\nline two\nline three\nline four';
  b.value='line one\nline 2\nline three\nline five';
  const diffBox=TB.el('div',{style:'font-family:ui-monospace,monospace;font-size:13px;overflow:auto;white-space:pre'});
  const mergeBox=TB.el('div');
  const out=TB.output(); const msg=TB.note('');
  let blocks=[];
  function compute(){
    try{ const ops=lineDiff(a.value,b.value); blocks=[]; let cur=null;
      ops.forEach(op=>{ const kind=op.type===' '?'same':'change';
        if(!cur||cur.kind!==kind){ cur={kind,lines:[],choice:'b'}; blocks.push(cur); }
        cur.lines.push(op); });
      diffBox.textContent='';
      ops.forEach(op=>{ const d=TB.el('div',{text:(op.type===' '?'  ':op.type+' ')+op.text,
        style:op.type==='-'?'background:#e74c3c33':op.type==='+'?'background:#2ecc7133':''});
        diffBox.append(d); });
      mergeBox.textContent='';
      blocks.forEach((blk,i)=>{ if(blk.kind!=='change') return;
        const sel=TB.select([{value:'b',label:'Use B (changed)'},{value:'a',label:'Use A (original)'},
          {value:'both',label:'Keep both (A then B)'}]);
        sel.value=blk.choice;
        sel.addEventListener('change',()=>{ blk.choice=sel.value; renderMerged(); });
        const removed=blk.lines.filter(l=>l.type==='-').length;
        const added=blk.lines.filter(l=>l.type==='+').length;
        mergeBox.append(TB.field('Change '+(i+1)+' (−'+removed+' / +'+added+' lines)',sel)); });
      msg.textContent=blocks.some(x=>x.kind==='change')?'':'No differences.';
      renderMerged();
    }catch(e){ msg.textContent='Error: '+e.message; out.set(''); } }
  function renderMerged(){
    const lines=[];
    blocks.forEach(blk=>{ if(blk.kind==='same') blk.lines.forEach(l=>lines.push(l.text));
      else { if(blk.choice==='a'||blk.choice==='both')
          blk.lines.filter(l=>l.type==='-').forEach(l=>lines.push(l.text));
        if(blk.choice==='b'||blk.choice==='both')
          blk.lines.filter(l=>l.type==='+').forEach(l=>lines.push(l.text)); } });
    out.set(lines.join('\n')); }
  root.append(TB.field('Original (A)',a),TB.field('Changed (B)',b),
    TB.field('Diff',diffBox),mergeBox,TB.field('Merged result',out.root),msg,
    TB.note('Line-based diff (LCS). Pick A, B or both for each change block; the merged result updates live.'));
  TB.onInput([a,b],compute);
}

/* ---- CSS generators ---- */
function ctlRange(TB,label,min,max,val,step){
  const input=TB.range(min,max,val,step||1);
  const valEl=TB.el('span',{text:String(val),style:'font-variant-numeric:tabular-nums;opacity:.75'});
  const wrap=TB.field(label,TB.row(input,valEl));
  return {wrap,input,get:()=>{ valEl.textContent=input.value; return parseFloat(input.value); }};
}
function ctlColor(TB,label,val){
  const input=TB.input('color'); input.value=val||'#6c5ce7';
  input.style.width='64px'; input.style.height='38px'; input.style.padding='2px';
  return {wrap:TB.field(label,input),input,get:()=>input.value};
}
function ctlSelect(TB,label,options,val){
  const input=TB.select(options.map(o=>({value:o[0],label:o[1]})));
  if(val) input.value=val;
  return {wrap:TB.field(label,input),input,get:()=>input.value};
}
function ctlText(TB,label,val){
  const input=TB.input('text'); input.value=val||'';
  return {wrap:TB.field(label,input),input,get:()=>input.value};
}
function ctlCheck(TB,label,val){
  const wrap=TB.checkbox(label,!!val);
  return {wrap,input:wrap,get:()=>chkVal(wrap)};
}
const rgbaCss=(hex,alpha)=>{ const c=hexToRgba(hex);
  return 'rgba('+c.r+', '+c.g+', '+c.b+', '+alpha+')'; };

function engineCssGen(root,cfg){
  const TB=window.TB, kind=cfg.kind;
  const styleTag=TB.el('style');
  const preview=TB.el('div',{style:'border:1px solid #8884;border-radius:12px;padding:28px;'+
    'display:flex;align-items:center;justify-content:center;min-height:150px;overflow:hidden'});
  const out=TB.output();
  const controlsBox=TB.el('div');
  root.append(styleTag,controlsBox,TB.field('Preview',preview),TB.field('Code',out.root));
  const box=(txt,style)=>TB.el('div',{text:txt||'',style:style||''});
  let controls=[], update=()=>{};
  const R=(l,a,b,v,s)=>ctlRange(TB,l,a,b,v,s), C=(l,v)=>ctlColor(TB,l,v),
        S=(l,o,v)=>ctlSelect(TB,l,o,v), T=(l,v)=>ctlText(TB,l,v), K=(l,v)=>ctlCheck(TB,l,v);

  if(kind==='gradient'){
    const type=S('Type',[['linear','Linear'],['radial','Radial'],['conic','Conic']]);
    const angle=R('Angle (deg)',0,360,135), c1=C('Color 1','#6c5ce7'), c2=C('Color 2','#00cec9'),
          c3=C('Color 3','#fdcb6e'), use3=K('Use third color',false), pos=R('Middle stop (%)',0,100,50);
    controls=[type,angle,c1,c2,use3,c3,pos];
    const el=box('', 'width:100%;height:170px;border-radius:12px'); preview.append(el);
    update=()=>{ const stops=c1.get()+' 0%, '+(use3.get()?c3.get()+' '+pos.get()+'%, ':'')+c2.get()+' 100%';
      const g=type.get()==='linear'?'linear-gradient('+angle.get()+'deg, '+stops+')':
        type.get()==='radial'?'radial-gradient(circle, '+stops+')':
        'conic-gradient(from '+angle.get()+'deg, '+stops+')';
      el.style.background=g; out.set('background: '+g+';'); };
  }
  else if(kind==='box-shadow'){
    const x=R('Offset X (px)',-50,50,0), y=R('Offset Y (px)',-50,50,10), blur=R('Blur (px)',0,80,24),
      spread=R('Spread (px)',-30,50,0), color=C('Shadow color','#000000'), alpha=R('Opacity',0,1,0.25,0.01),
      inset=K('Inset',false), bg=C('Background','#f1f2f6'), boxC=C('Box color','#ffffff');
    controls=[x,y,blur,spread,color,alpha,inset,bg,boxC];
    const el=box('Shadow','width:150px;height:100px;border-radius:12px;display:flex;align-items:center;justify-content:center');
    preview.append(el);
    update=()=>{ const v=(inset.get()?'inset ':'')+x.get()+'px '+y.get()+'px '+blur.get()+'px '+
        spread.get()+'px '+rgbaCss(color.get(),alpha.get());
      preview.style.background=bg.get(); el.style.background=boxC.get(); el.style.boxShadow=v;
      out.set('box-shadow: '+v+';'); };
  }
  else if(kind==='border-radius'){
    const tl=R('Top-left',0,150,24), tr=R('Top-right',0,150,24), br=R('Bottom-right',0,150,24),
      bl=R('Bottom-left',0,150,24), unit=S('Unit',[['px','px'],['%','%']]), color=C('Color','#6c5ce7');
    controls=[tl,tr,br,bl,unit,color];
    const el=box('','width:200px;height:140px'); preview.append(el);
    update=()=>{ const u=unit.get();
      const v=tl.get()+u+' '+tr.get()+u+' '+br.get()+u+' '+bl.get()+u;
      el.style.background=color.get(); el.style.borderRadius=v;
      out.set('border-radius: '+v+';'); };
  }
  else if(kind==='glassmorphism'){
    const blur=R('Blur (px)',0,40,14), alpha=R('Glass opacity',0,1,0.22,0.01),
      sat=R('Saturation (%)',0,250,160), radius=R('Radius (px)',0,60,20),
      borderA=R('Border opacity',0,1,0.35,0.01), c1=C('Backdrop color 1','#6c5ce7'), c2=C('Backdrop color 2','#00b894');
    controls=[blur,alpha,sat,radius,borderA,c1,c2];
    const el=box('Glass card','padding:28px 36px;color:#fff;font-weight:600');
    preview.append(el);
    update=()=>{ preview.style.background='linear-gradient(135deg,'+c1.get()+','+c2.get()+')';
      const css='background: rgba(255, 255, 255, '+alpha.get()+');\n'+
        'backdrop-filter: blur('+blur.get()+'px) saturate('+sat.get()+'%);\n'+
        '-webkit-backdrop-filter: blur('+blur.get()+'px) saturate('+sat.get()+'%);\n'+
        'border: 1px solid rgba(255, 255, 255, '+borderA.get()+');\n'+
        'border-radius: '+radius.get()+'px;';
      el.style.cssText='padding:28px 36px;color:#fff;font-weight:600;'+css;
      out.set('.glass {\n  '+css.replace(/\n/g,'\n  ')+'\n}'); };
  }
  else if(kind==='triangle'){
    const dir=S('Direction',[['up','Up'],['down','Down'],['left','Left'],['right','Right']]);
    const w=R('Width (px)',10,240,100), h=R('Height (px)',10,240,80), color=C('Color','#e17055');
    controls=[dir,w,h,color];
    const el=box('','width:0;height:0'); preview.append(el);
    update=()=>{ const d=dir.get(), W=w.get(), H=h.get(), col=color.get();
      const half=(d==='up'||d==='down'?W:H)/2;
      const borders={up:'border-left: '+half+'px solid transparent;\nborder-right: '+half+'px solid transparent;\nborder-bottom: '+H+'px solid '+col+';',
        down:'border-left: '+half+'px solid transparent;\nborder-right: '+half+'px solid transparent;\nborder-top: '+H+'px solid '+col+';',
        left:'border-top: '+half+'px solid transparent;\nborder-bottom: '+half+'px solid transparent;\nborder-right: '+W+'px solid '+col+';',
        right:'border-top: '+half+'px solid transparent;\nborder-bottom: '+half+'px solid transparent;\nborder-left: '+W+'px solid '+col+';'}[d];
      el.style.cssText='width:0;height:0;'+borders;
      out.set('.triangle {\n  width: 0;\n  height: 0;\n  '+borders.replace(/\n/g,'\n  ')+'\n}'); };
  }
  else if(kind==='clip-path'){
    const shapes={triangle:'polygon(50% 0%, 0% 100%, 100% 100%)',
      trapezoid:'polygon(20% 0%, 80% 0%, 100% 100%, 0% 100%)',
      parallelogram:'polygon(25% 0%, 100% 0%, 75% 100%, 0% 100%)',
      rhombus:'polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)',
      pentagon:'polygon(50% 0%, 100% 38%, 81% 100%, 19% 100%, 0% 38%)',
      hexagon:'polygon(25% 0%, 75% 0%, 100% 50%, 75% 100%, 25% 100%, 0% 50%)',
      star:'polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%)',
      circle:'circle(50% at 50% 50%)', ellipse:'ellipse(50% 35% at 50% 50%)',
      inset:'inset(10% 10% 10% 10% round 24px)'};
    const shape=S('Shape',Object.keys(shapes).map(k=>[k,k[0].toUpperCase()+k.slice(1)]),'hexagon');
    const custom=T('Custom clip-path (overrides shape)','');
    const color=C('Color','#0984e3');
    controls=[shape,custom,color];
    const el=box('','width:190px;height:170px'); preview.append(el);
    update=()=>{ const v=custom.get().trim()||shapes[shape.get()];
      if(!/^(polygon|circle|ellipse|inset)\([\d\s%.,a-z-]*\)$/i.test(v)){
        out.set('Error: custom clip-path must be polygon()/circle()/ellipse()/inset() with numeric values.'); return; }
      el.style.background='linear-gradient(135deg,'+color.get()+',#6c5ce7)';
      el.style.clipPath=v; out.set('clip-path: '+v+';'); };
  }
  else if(kind==='cubic-bezier'){
    const x1=R('x1',0,1,0.25,0.01), y1=R('y1',-0.5,1.5,0.1,0.01),
          x2=R('x2',0,1,0.25,0.01), y2=R('y2',-0.5,1.5,1,0.01),
          dur=R('Duration (ms)',200,3000,900,50);
    controls=[x1,y1,x2,y2,dur];
    const canvas=TB.el('canvas',{width:220,height:220,style:'max-width:100%'});
    const track=box('','width:100%;height:36px;position:relative;margin-top:10px');
    const ball=box('','width:32px;height:32px;border-radius:50%;background:#6c5ce7;position:absolute;left:0;top:2px');
    track.append(ball);
    const wrap=TB.el('div',{style:'width:100%'},[canvas,track,
      TB.button('Replay',()=>{ ball.style.transition='none'; ball.style.left='0';
        requestAnimationFrame(()=>requestAnimationFrame(()=>{ applyBall(); ball.style.left='calc(100% - 32px)'; })); },true)]);
    preview.append(wrap);
    const applyBall=()=>{ ball.style.transition='left '+dur.get()+'ms cubic-bezier('+
      x1.get()+', '+y1.get()+', '+x2.get()+', '+y2.get()+')'; };
    update=()=>{ const v='cubic-bezier('+x1.get()+', '+y1.get()+', '+x2.get()+', '+y2.get()+')';
      applyBall(); out.set('transition-timing-function: '+v+';\n/* or */\nanimation-timing-function: '+v+';');
      const ctx=canvas.getContext('2d'); ctx.clearRect(0,0,220,220);
      ctx.strokeStyle='#8888'; ctx.strokeRect(20,20,180,180);
      ctx.strokeStyle='#6c5ce7'; ctx.lineWidth=3; ctx.beginPath();
      ctx.moveTo(20,200);
      ctx.bezierCurveTo(20+x1.get()*180,200-y1.get()*180,20+x2.get()*180,200-y2.get()*180,200,20);
      ctx.stroke();
      ctx.fillStyle='#e17055';
      [[x1.get(),y1.get()],[x2.get(),y2.get()]].forEach(p=>{
        ctx.beginPath(); ctx.arc(20+p[0]*180,200-p[1]*180,5,0,7); ctx.fill(); }); };
  }
  else if(kind==='loader'){
    const type=S('Type',[['spinner','Spinner'],['dots','Bouncing dots'],['bars','Bars'],['pulse','Pulse ring']]);
    const size=R('Size (px)',16,90,48), color=C('Color','#6c5ce7'), speed=R('Speed (s)',0.3,3,1,0.1);
    controls=[type,size,color,speed];
    const el=box(''); preview.append(el);
    update=()=>{ const t=type.get(), sz=size.get(), col=color.get(), sp=speed.get();
      let css='', html='';
      if(t==='spinner'){ html='<div class="loader"></div>';
        css='.loader{width:'+sz+'px;height:'+sz+'px;border-radius:50%;border:'+Math.max(3,sz/8)+'px solid '+rgbaCss(col,0.2)+';border-top-color:'+col+';animation:spin '+sp+'s linear infinite}\n@keyframes spin{to{transform:rotate(360deg)}}'; }
      else if(t==='dots'){ html='<div class="loader"><span></span><span></span><span></span></div>';
        css='.loader{display:flex;gap:'+sz/4+'px}.loader span{width:'+sz/2.5+'px;height:'+sz/2.5+'px;border-radius:50%;background:'+col+';animation:bounce '+sp+'s ease-in-out infinite}.loader span:nth-child(2){animation-delay:'+(sp/6)+'s}.loader span:nth-child(3){animation-delay:'+(sp/3)+'s}\n@keyframes bounce{0%,100%{transform:translateY(0)}50%{transform:translateY(-'+sz/2+'px)}}'; }
      else if(t==='bars'){ html='<div class="loader"><span></span><span></span><span></span><span></span></div>';
        css='.loader{display:flex;gap:'+sz/8+'px;align-items:flex-end;height:'+sz+'px}.loader span{width:'+sz/5+'px;height:100%;background:'+col+';animation:bars '+sp+'s ease-in-out infinite;transform-origin:bottom}.loader span:nth-child(2){animation-delay:'+(sp/8)+'s}.loader span:nth-child(3){animation-delay:'+(sp/4)+'s}.loader span:nth-child(4){animation-delay:'+(sp*3/8)+'s}\n@keyframes bars{0%,100%{transform:scaleY(.3)}50%{transform:scaleY(1)}}'; }
      else { html='<div class="loader"></div>';
        css='.loader{width:'+sz+'px;height:'+sz+'px;border-radius:50%;border:'+Math.max(3,sz/10)+'px solid '+col+';animation:pulse '+sp+'s ease-out infinite}\n@keyframes pulse{0%{transform:scale(.4);opacity:1}100%{transform:scale(1.15);opacity:0}}'; }
      styleTag.textContent=css.replace(/\.loader/g,'.pv-loader').replace(/@keyframes (\w+)/g,'@keyframes pv-$1')
        .replace(/animation:(\w+)/g,'animation:pv-$1');
      el.className='pv-loader'; el.textContent='';
      if(t==='dots'||t==='bars') for(let i=0;i<(t==='dots'?3:4);i++) el.append(TB.el('span'));
      out.set(html+'\n\n<style>\n'+css+'\n</style>'); };
  }
  else if(kind==='switch'||kind==='checkbox'){
    const isSwitch=kind==='switch';
    const size=R(isSwitch?'Width (px)':'Size (px)',isSwitch?36:16,isSwitch?110:56,isSwitch?56:26);
    const color=C('Active color','#00b894'), off=C('Off color','#b2bec3'),
          radius=R('Radius (px)',0,40,isSwitch?999:6);
    controls=[size,color,off,radius];
    const label=TB.el('label',{class:'pv-ctl'});
    const input=TB.el('input',{type:'checkbox'}); input.checked=true;
    const span=TB.el('span');
    label.append(input,span); preview.append(label);
    update=()=>{ const sz=size.get(), rad=Math.min(radius.get(),sz);
      let css,html;
      if(isSwitch){ const h=Math.round(sz*0.55), knob=h-6;
        css='.switch{position:relative;display:inline-block;width:'+sz+'px;height:'+h+'px}\n'+
        '.switch input{opacity:0;width:0;height:0}\n'+
        '.switch span{position:absolute;inset:0;background:'+off.get()+';border-radius:'+rad+'px;transition:.25s;cursor:pointer}\n'+
        '.switch span:before{content:"";position:absolute;width:'+knob+'px;height:'+knob+'px;left:3px;top:3px;background:#fff;border-radius:50%;transition:.25s}\n'+
        '.switch input:checked+span{background:'+color.get()+'}'+
        '\n.switch input:checked+span:before{transform:translateX('+(sz-h)+'px)}';
        html='<label class="switch"><input type="checkbox"><span></span></label>';
      } else {
        css='.checkbox{appearance:none;-webkit-appearance:none;width:'+sz+'px;height:'+sz+'px;border:2px solid '+off.get()+';border-radius:'+rad+'px;cursor:pointer;position:relative;transition:.15s;background:#fff}\n'+
        '.checkbox:checked{background:'+color.get()+';border-color:'+color.get()+'}\n'+
        '.checkbox:checked:after{content:"";position:absolute;left:'+(sz*0.32)+'px;top:'+(sz*0.14)+'px;width:'+(sz*0.24)+'px;height:'+(sz*0.48)+'px;border:solid #fff;border-width:0 '+Math.max(2,sz/9)+'px '+Math.max(2,sz/9)+'px 0;transform:rotate(45deg)}';
        html='<input type="checkbox" class="checkbox">';
      }
      styleTag.textContent=isSwitch?css.replace(/\.switch/g,'.pv-ctl')
        :css.replace(/\.checkbox/g,'.pv-ctl input');
      out.set(html+'\n\n<style>\n'+css+'\n</style>'); };
  }
  else if(kind==='text-glitch'){
    const text=T('Text','GLITCH'), size=R('Font size (px)',24,110,64),
      c1=C('Color 1','#ff0055'), c2=C('Color 2','#00e5ff'), base=C('Text color','#222222'),
      offset=R('Offset (px)',1,12,3);
    controls=[text,size,c1,c2,base,offset];
    const el=box('GLITCH','font-weight:800;letter-spacing:.04em;position:relative');
    el.className='pv-glitch'; preview.append(el);
    update=()=>{ const o=offset.get();
      const css='.glitch{position:relative;font-size:'+size.get()+'px;font-weight:800;color:'+base.get()+'}\n'+
      '.glitch:before,.glitch:after{content:attr(data-text);position:absolute;inset:0;overflow:hidden}\n'+
      '.glitch:before{color:'+c1.get()+';transform:translate('+o+'px,0);clip-path:inset(15% 0 55% 0);animation:glitch-a .9s steps(2) infinite}\n'+
      '.glitch:after{color:'+c2.get()+';transform:translate(-'+o+'px,0);clip-path:inset(60% 0 10% 0);animation:glitch-b 1.1s steps(2) infinite}\n'+
      '@keyframes glitch-a{0%{clip-path:inset(15% 0 55% 0)}50%{clip-path:inset(45% 0 25% 0)}100%{clip-path:inset(5% 0 75% 0)}}\n'+
      '@keyframes glitch-b{0%{clip-path:inset(60% 0 10% 0)}50%{clip-path:inset(25% 0 50% 0)}100%{clip-path:inset(75% 0 5% 0)}}';
      styleTag.textContent=css.replace(/\.glitch/g,'.pv-glitch')
        .replace(/glitch-a/g,'pv-glitch-a').replace(/glitch-b/g,'pv-glitch-b');
      el.textContent=text.get()||'GLITCH'; el.dataset.text=text.get()||'GLITCH';
      el.style.fontSize=size.get()+'px'; el.style.color=base.get();
      out.set('<div class="glitch" data-text="'+escHtml(text.get())+'">'+escHtml(text.get())+'</div>\n\n<style>\n'+css+'\n</style>'); };
  }
  else if(kind==='background-pattern'){
    const type=S('Pattern',[['dots','Dots'],['grid','Grid'],['diagonal','Diagonal stripes'],
      ['checker','Checkerboard'],['cross','Crosses']]);
    const fg=C('Pattern color','#6c5ce7'), bg=C('Background','#ffffff'),
      size=R('Size (px)',8,90,28), alpha=R('Pattern opacity',0.05,1,0.35,0.05);
    controls=[type,fg,bg,size,alpha];
    const el=box('','width:100%;height:180px;border-radius:12px'); preview.append(el);
    update=()=>{ const sz=size.get(), col=rgbaCss(fg.get(),alpha.get()); let img,bgSize;
      if(type.get()==='dots'){ img='radial-gradient(circle, '+col+' '+Math.max(1,sz/7)+'px, transparent '+Math.max(2,sz/7+1)+'px)'; bgSize=sz+'px '+sz+'px'; }
      else if(type.get()==='grid'){ img='linear-gradient('+col+' 1px, transparent 1px), linear-gradient(90deg, '+col+' 1px, transparent 1px)'; bgSize=sz+'px '+sz+'px'; }
      else if(type.get()==='diagonal'){ img='repeating-linear-gradient(45deg, '+col+' 0, '+col+' '+sz/4+'px, transparent '+sz/4+'px, transparent '+sz/2+'px)'; bgSize='auto'; }
      else if(type.get()==='checker'){ img='conic-gradient('+col+' 25%, transparent 0 50%, '+col+' 0 75%, transparent 0)'; bgSize=sz+'px '+sz+'px'; }
      else { img='linear-gradient('+col+' 2px, transparent 2px), linear-gradient(90deg, '+col+' 2px, transparent 2px)'; bgSize=sz+'px '+sz+'px'; }
      const css='background-color: '+bg.get()+';\nbackground-image: '+img+';'+
        (bgSize!=='auto'?'\nbackground-size: '+bgSize+';':'');
      el.style.cssText='width:100%;height:180px;border-radius:12px;'+css;
      out.set(css); };
  }
  else if(kind==='rn-shadow'){
    const x=R('Offset X',-20,20,0), y=R('Offset Y',-20,30,4), opacity=R('Opacity',0,1,0.3,0.01),
      radius=R('Radius',0,40,6), elevation=R('Android elevation',0,24,6), color=C('Shadow color','#000000');
    controls=[x,y,opacity,radius,elevation,color];
    const el=box('Card','width:160px;height:100px;background:#fff;border-radius:12px;display:flex;align-items:center;justify-content:center;color:#333');
    preview.style.background='#f1f2f6'; preview.append(el);
    update=()=>{ el.style.boxShadow=x.get()+'px '+y.get()+'px '+radius.get()+'px '+rgbaCss(color.get(),opacity.get());
      out.set('{\n  shadowColor: "'+color.get()+'",\n  shadowOffset: { width: '+x.get()+', height: '+y.get()+' },\n'+
        '  shadowOpacity: '+opacity.get()+',\n  shadowRadius: '+radius.get()+',\n'+
        '  elevation: '+elevation.get()+' // Android\n}'); };
  }
  else { root.append(TB.note('Unknown CSS generator: '+kind)); return; }
  controls.forEach(c=>controlsBox.append(c.wrap));
  TB.onInput(controls.map(c=>c.input),()=>{ try{ update(); }catch(e){ out.set('Error: '+e.message); } });
}

/* ---- color tools ---- */
function swatch(TB,hex,label){
  const d=TB.el('div',{style:'flex:1;min-width:70px;text-align:center'});
  const s=TB.el('div',{style:'height:56px;border-radius:10px;border:1px solid #8884;background:'+hex});
  const t=TB.el('div',{text:label||hex,style:'font-size:12px;margin-top:4px;font-family:ui-monospace,monospace'});
  d.append(s,t); d.title='Click to copy '+hex;
  d.addEventListener('click',()=>TB.copy(hex));
  return d;
}
function engineColor(root,cfg){
  const TB=window.TB, kind=cfg.kind;
  const out=TB.output();
  const swatches=TB.el('div',{style:'display:flex;gap:8px;flex-wrap:wrap'});
  if(kind==='mixer'){
    const c1=ctlColor(TB,'Color 1','#e74c3c'), c2=ctlColor(TB,'Color 2','#3498db'),
      ratio=ctlRange(TB,'Mix ratio (%)',0,100,50);
    root.append(c1.wrap,c2.wrap,ratio.wrap,TB.field('Result (click to copy)',swatches),
      TB.field('Values',out.root));
    TB.onInput([c1.input,c2.input,ratio.input],()=>{
      const m=mixColors(hexToRgba(c1.get()),hexToRgba(c2.get()),ratio.get()/100);
      const hex=rgbaToHex(m.r,m.g,m.b);
      swatches.textContent=''; swatches.append(swatch(TB,c1.get()),swatch(TB,hex,'mixed '+hex),swatch(TB,c2.get()));
      out.set(hex+'\nrgb('+m.r+', '+m.g+', '+m.b+')'); });
  }
  else if(kind==='shades'){
    const c=ctlColor(TB,'Base color','#6c5ce7'), count=ctlRange(TB,'Shades',3,21,11);
    root.append(c.wrap,count.wrap,TB.field('Shades (click to copy)',swatches),
      TB.field('Values',out.root));
    TB.onInput([c.input,count.input],()=>{
      const list=colorShades(c.get(),count.get());
      swatches.textContent=''; list.forEach(h=>swatches.append(swatch(TB,h)));
      out.set(list.join('\n')); });
  }
  else if(kind==='hex-rgba'){
    const text=ctlText(TB,'HEX','#6c5ce7'), picker=ctlColor(TB,'Or pick','#6c5ce7'),
      alpha=ctlRange(TB,'Alpha',0,1,1,0.01);
    root.append(text.wrap,picker.wrap,alpha.wrap,TB.field('Preview',swatches),TB.field('Values',out.root));
    picker.input.addEventListener('input',()=>{ text.input.value=picker.get(); });
    TB.onInput([text.input,picker.input,alpha.input],()=>{
      try{ const c=hexToRgba(text.get()); const a=alpha.get();
        const hex8=rgbaToHex(c.r,c.g,c.b,a);
        swatches.textContent=''; swatches.append(swatch(TB,hex8));
        out.set('rgba('+c.r+', '+c.g+', '+c.b+', '+a+')\n'+hex8+
          '\nrgb('+c.r+' '+c.g+' '+c.b+' / '+Math.round(a*100)+'%)');
      }catch(e){ out.set('Error: '+e.message); } });
  }
  else if(kind==='rgba-hex'){
    const r=ctlRange(TB,'Red',0,255,108), g=ctlRange(TB,'Green',0,255,92),
      b=ctlRange(TB,'Blue',0,255,231), a=ctlRange(TB,'Alpha',0,1,1,0.01);
    const text=ctlText(TB,'Or paste rgba()','rgba(108, 92, 231, 1)');
    root.append(r.wrap,g.wrap,b.wrap,a.wrap,text.wrap,
      TB.field('Preview',swatches),TB.field('Values',out.root));
    text.input.addEventListener('input',()=>{ try{ const c=parseRgba(text.get());
      r.input.value=c.r; g.input.value=c.g; b.input.value=c.b; a.input.value=c.a; }catch(e){} });
    TB.onInput([r.input,g.input,b.input,a.input,text.input],()=>{
      const hex=rgbaToHex(r.get(),g.get(),b.get(),a.get());
      swatches.textContent=''; swatches.append(swatch(TB,hex));
      out.set(hex+'\nrgba('+r.get()+', '+g.get()+', '+b.get()+', '+a.get()+')'); });
  }
  else if(kind==='converter'){
    const text=ctlText(TB,'Color (#hex, rgb() or hsl())','#6c5ce7');
    const picker=ctlColor(TB,'Or pick','#6c5ce7');
    root.append(text.wrap,picker.wrap,TB.field('Preview (click to copy HEX)',swatches),
      TB.field('Formats',out.root));
    picker.input.addEventListener('input',()=>{ text.input.value=picker.get(); });
    TB.onInput([text.input,picker.input],()=>{
      try{ const f=colorFormats(parseColor(text.get()));
        swatches.textContent=''; swatches.append(swatch(TB,f.hex));
        out.set(pairsText([['HEX',f.hex],['HEX + alpha',f.hex8],['RGB',f.rgb],
          ['RGBA',f.rgba],['HSL',f.hsl],['HSV/HSB',f.hsv],['CMYK',f.cmyk]]));
      }catch(e){ out.set('Error: '+e.message); } });
  }
  else if(kind==='contrast'){
    const fgT=ctlText(TB,'Text color','#333333'), bgT=ctlText(TB,'Background color','#ffffff');
    const fgP=ctlColor(TB,'Pick text','#333333'), bgP=ctlColor(TB,'Pick background','#ffffff');
    const preview=TB.el('div',{style:'border:1px solid #8884;border-radius:12px;padding:22px'});
    preview.append(TB.el('div',{text:'Large heading text',style:'font-size:26px;font-weight:700'}),
      TB.el('div',{text:'Normal body text — the quick brown fox jumps over the lazy dog.'}));
    root.append(fgT.wrap,fgP.wrap,bgT.wrap,bgP.wrap,
      TB.field('Preview',preview),TB.field('Contrast ratio & WCAG',out.root),
      TB.note('WCAG 2.x relative-luminance ratio. AA needs 4.5:1 for normal text, 3:1 for large text (18pt+, or 14pt+ bold) and UI components.'));
    fgP.input.addEventListener('input',()=>{ fgT.input.value=fgP.get(); });
    bgP.input.addEventListener('input',()=>{ bgT.input.value=bgP.get(); });
    TB.onInput([fgT.input,bgT.input,fgP.input,bgP.input],()=>{
      try{ const fg=parseColor(fgT.get()), bg=parseColor(bgT.get());
        const ratio=contrastRatio(fg,bg);
        preview.style.background=colorFormats(bg).hex;
        preview.style.color=colorFormats(fg).hex;
        out.set('Contrast ratio: '+ratio.toFixed(2)+':1\n\n'+
          contrastVerdict(ratio).map(v=>(v[1]==='pass'?'✓ ':'✗ ')+v[0]+' — '+v[1]).join('\n'));
      }catch(e){ out.set('Error: '+e.message); } });
  }
}

/* ---- QR / barcode ---- */
function drawQrCanvas(canvas,qr,scale,fg,bg){
  const quiet=4, dim=(qr.size+quiet*2)*scale;
  canvas.width=dim; canvas.height=dim;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle=bg; ctx.fillRect(0,0,dim,dim);
  ctx.fillStyle=fg;
  for(let y=0;y<qr.size;y++) for(let x=0;x<qr.size;x++)
    if(qr.modules[y][x]) ctx.fillRect((x+quiet)*scale,(y+quiet)*scale,scale,scale);
}
function engineQr(root,cfg){
  const TB=window.TB, wifi=cfg&&cfg.kind==='wifi';
  const input=TB.textarea('Text or URL to encode',4); input.value='tools.palv.org';
  const ssid=ctlText(TB,'Network name (SSID)','MyWiFi');
  const pass=TB.input('text','Wi-Fi password'); pass.value='correct horse battery';
  const secType=ctlSelect(TB,'Security',[['WPA','WPA/WPA2/WPA3'],['WEP','WEP'],['nopass','Open (no password)']]);
  const hidden=ctlCheck(TB,'Hidden network',false);
  const scale=ctlRange(TB,'Module size (px)',4,24,10);
  const fg=ctlColor(TB,'Foreground','#000000'), bg=ctlColor(TB,'Background','#ffffff');
  const canvas=TB.el('canvas',{style:'max-width:100%;height:auto;image-rendering:pixelated'});
  const info=TB.note(''); const payloadOut=TB.output();
  let current=null;
  const content=()=>wifi?wifiPayload({ssid:ssid.get(),password:pass.value,
    type:secType.get(),hidden:hidden.get()}):input.value;
  const run=()=>{ try{ const text=content(); const qr=qrEncode(text); current=qr;
      drawQrCanvas(canvas,qr,scale.get(),fg.get(),bg.get());
      if(wifi) payloadOut.set(text);
      info.textContent='Version '+qr.version+' \u00b7 '+qr.size+'\u00d7'+qr.size+
        ' modules \u00b7 byte mode \u00b7 error correction M \u00b7 '+
        utf8(text).length+' bytes';
    }catch(e){ current=null; info.textContent='Error: '+e.message; } };
  if(wifi) root.append(ssid.wrap,TB.field('Password',pass),secType.wrap,hidden.wrap);
  else root.append(TB.field('Content',input));
  root.append(scale.wrap,fg.wrap,bg.wrap,TB.field('QR code',canvas),info,
    TB.row(TB.button('Download PNG',()=>canvas.toBlob(b=>TB.download('qr-code.png',b,'image/png')),true),
      TB.button('Download SVG',()=>{ if(current)
        TB.download('qr-code.svg',qrSvg(current,fg.get(),bg.get()),'image/svg+xml'); })));
  if(wifi) root.append(TB.field('Encoded payload (what scanners read)',payloadOut.root),
    TB.note('Guests scan and join without typing the password. Anyone who can see the code can read the password from it — treat a printed code like the password itself.'));
  else root.append(TB.note('Generated locally (pure JS encoder, versions 1\u201310, up to 213 bytes). SVG scales cleanly for print; keep a light background and the quiet zone for reliable scanning.'));
  TB.onInput([input,ssid.input,pass,secType.input,hidden.input,scale.input,fg.input,bg.input],run);
}
function engineBulkQr(root){
  const TB=window.TB;
  const input=TB.textarea('One text/URL per line',7);
  input.value='example.com/a\nexample.com/b\nHello from bulk QR';
  const grid=TB.el('div',{style:'display:flex;flex-wrap:wrap;gap:16px'});
  const info=TB.note('');
  const run=()=>{ grid.textContent='';
    const lines=input.value.split('\n').map(s=>s.trim()).filter(Boolean).slice(0,50);
    let errors=0;
    lines.forEach((line,i)=>{ const cell=TB.el('div',{style:'text-align:center;max-width:180px'});
      try{ const qr=qrEncode(line); const canvas=TB.el('canvas',
          {style:'width:auto;height:150px;image-rendering:pixelated;cursor:pointer',title:'Click to download PNG'});
        drawQrCanvas(canvas,qr,6,'#000000','#ffffff');
        canvas.addEventListener('click',()=>canvas.toBlob(b=>
          TB.download('qr-'+(i+1)+'.png',b,'image/png')));
        cell.append(canvas,TB.el('div',{text:line,style:'font-size:12px;word-break:break-all'}));
      }catch(e){ errors++; cell.append(TB.note('Error: '+e.message)); }
      grid.append(cell); });
    info.textContent=lines.length+' QR code(s)'+(errors?', '+errors+' error(s)':'')+
      '. Click a code to download its PNG. Max 50 lines, 213 bytes each.'; };
  root.append(TB.field('Lines',input),TB.field('QR codes',grid),info);
  TB.onInput([input],run);
}
function engineBarcode(root){
  const TB=window.TB;
  const type=ctlSelect(TB,'Type',[['code128','Code 128 (subset B, printable ASCII)'],
    ['ean13','EAN-13 (12–13 digits)']]);
  const input=TB.input('text','Barcode content'); input.value='HELLO-123';
  const barW=ctlRange(TB,'Bar width (px)',1,6,3), height=ctlRange(TB,'Height (px)',40,220,110);
  const showLabel=ctlCheck(TB,'Show label',true);
  const canvas=TB.el('canvas',{style:'max-width:100%;height:auto;background:#fff'});
  const info=TB.note('');
  const run=()=>{ try{
      const res=type.get()==='ean13'?ean13Bits(input.value):code128Bits(input.value);
      const label=type.get()==='ean13'?res.digits:input.value;
      const quiet=10*barW.get(), w=res.bits.length*barW.get()+quiet*2;
      const h=height.get()+(showLabel.get()?28:0);
      canvas.width=w; canvas.height=h;
      const ctx=canvas.getContext('2d');
      ctx.fillStyle='#ffffff'; ctx.fillRect(0,0,w,h); ctx.fillStyle='#000000';
      [...res.bits].forEach((bit,i)=>{ if(bit==='1')
        ctx.fillRect(quiet+i*barW.get(),0,barW.get(),height.get()); });
      if(showLabel.get()){ ctx.font='18px ui-monospace,monospace'; ctx.textAlign='center';
        ctx.fillText(label,w/2,height.get()+22); }
      info.textContent=(type.get()==='ean13'?'EAN-13 · check digit '+res.checksum:
        'Code 128B · checksum value '+res.checksum)+' · '+res.bits.length+' modules';
    }catch(e){ info.textContent='Error: '+e.message; } };
  root.append(type.wrap,TB.field('Content',input),barW.wrap,height.wrap,showLabel.wrap,
    TB.field('Barcode',canvas),info,
    TB.button('Download PNG',()=>canvas.toBlob(b=>TB.download('barcode.png',b,'image/png')),true));
  TB.onInput([type.input,input,barW.input,height.input,showLabel.input],run);
}

/* ---- security ---- */
function engineHash(root,cfg){
  const TB=window.TB, algo=cfg.algo||'all';
  const input=TB.textarea('Text to hash',5); input.value='hello world';
  const out=TB.output();
  const verify=TB.input('text','Optional: paste an expected hash to compare');
  const verdict=TB.note('');
  let bitsCtl=null;
  if(algo==='sha3'){ bitsCtl=ctlSelect(TB,'Variant',[['224','SHA3-224'],['256','SHA3-256'],
    ['384','SHA3-384'],['512','SHA3-512']],'256'); root.append(bitsCtl.wrap); }
  let current=''; const linesBox=TB.el('div');
  const run=async()=>{ try{
      if(algo==='all'){ const pairs=await hashTextAll(input.value);
        current=pairs.map(p=>p[1]).join('\n');
        out.set(pairsText(pairs));
        linesBox.textContent='';
        linesBox.append(TB.field('Click a hash to copy',
          copyLinesBox(TB,pairs.map(p=>p[1]))));
        const want=verify.value.trim().toLowerCase();
        verdict.textContent=want?(pairs.some(p=>p[1].toLowerCase()===want)?
          '✓ Match — the input produces this hash.':'✗ No match with any hash above.'):'';
        return; }
      current=await hashText(algo,input.value,
        {bits:bitsCtl?+bitsCtl.get():256});
      out.set(current);
      verdict.textContent=verify.value.trim()?
        (verify.value.trim().toLowerCase()===current.toLowerCase()?
          '✓ Match — the input produces this hash.':'✗ No match.'):'';
    }catch(e){ out.set('Error: '+e.message); } };
  root.append(TB.field('Input',input),TB.field('Hash',out.root),linesBox,
    TB.field('Verify against',verify),verdict,
    TB.note('Hashes are one-way: there is no decryption. This tool hashes your input and can verify it against a hash you paste. Everything runs locally.'));
  TB.onInput([input,verify,...(bitsCtl?[bitsCtl.input]:[])],run);
}
function engineHashId(root){
  const TB=window.TB;
  const input=TB.input('text','Paste a hash…');
  input.value='5d41402abc4b2a76b9719d911017c592';
  const out=TB.output();
  const run=()=>{ const list=identifyHash(input.value);
    out.set('Possible formats (by shape only — this cannot prove which algorithm was used):\n'+
      list.map(x=>'• '+x).join('\n')); };
  root.append(TB.field('Hash',input),TB.field('Identification',out.root));
  TB.onInput([input],run);
}
function engineJwt(root){
  const TB=window.TB;
  const token=TB.textarea('Paste a JWT to decode',4);
  const decoded=TB.output();
  const payload=TB.textarea('Payload JSON',5);
  payload.value='{\n  "sub": "1234567890",\n  "name": "Ada",\n  "admin": true\n}';
  const secret=TB.input('text','HS256 secret (leave empty for unsigned)');
  const encoded=TB.output(); const verdict=TB.note('');
  const decode=async()=>{ if(!token.value.trim()){ decoded.set(''); return; }
    try{ const d=jwtDecode(token.value);
      decoded.set('Header:\n'+JSON.stringify(d.header,null,2)+
        '\n\nPayload:\n'+JSON.stringify(d.payload,null,2)+
        '\n\nSignature (base64url):\n'+d.signature);
      if(secret.value){ const ok=await jwtVerifyHS256(token.value,secret.value);
        verdict.textContent=ok?'✓ HS256 signature valid for the secret below.':
          '✗ HS256 signature does NOT match the secret below.'; }
      else verdict.textContent='Decoding does not verify the signature — add the secret below to verify HS256.';
    }catch(e){ decoded.set('Error: '+e.message); verdict.textContent=''; } };
  const encode=async()=>{ try{ const obj=JSON.parse(payload.value);
      encoded.set(await jwtSignHS256(obj,secret.value));
    }catch(e){ encoded.set('Error: '+e.message); } };
  root.append(TB.field('Decode — token',token),TB.field('Decoded',decoded.root),verdict,
    TB.field('Encode — payload',payload),TB.field('Secret (HS256)',secret),
    TB.field('Encoded token',encoded.root),
    TB.note('HS256 signing/verification uses WebCrypto locally. The secret never leaves your browser. Other algorithms (RS256 etc.) are decode-only here.'));
  TB.onInput([token,payload,secret],()=>{ decode(); encode(); });
}
function enginePassword(root){
  const TB=window.TB;
  const len=ctlRange(TB,'Length',6,64,20);
  const lower=ctlCheck(TB,'Lowercase',true), upper=ctlCheck(TB,'Uppercase',true),
    digits=ctlCheck(TB,'Digits',true), symbols=ctlCheck(TB,'Symbols',true);
  const count=ctlRange(TB,'How many',1,20,5);
  const out=TB.output(); const info=TB.note('');
  const gen=()=>{ try{ const sets={lower:lower.get(),upper:upper.get(),
        digits:digits.get(),symbols:symbols.get()};
      const list=[]; let entropy=0;
      for(let i=0;i<count.get();i++){ const r=generatePassword(len.get(),sets);
        list.push(r.password); entropy=r.entropyBits; }
      out.set(list.join('\n'));
      info.textContent='~'+entropy+' bits of entropy each (crypto.getRandomValues, ambiguous characters like 0/O/1/l excluded).';
    }catch(e){ out.set('Error: '+e.message); } };
  root.append(len.wrap,lower.wrap,upper.wrap,digits.wrap,symbols.wrap,count.wrap,
    TB.button('Generate new',gen,true),TB.field('Passwords',out.root),info);
  TB.onInput([len.input,lower.input,upper.input,digits.input,symbols.input,count.input],gen);
}

/* ---- HAR ---- */
function engineHar(root,cfg){
  const TB=window.TB;
  const input=TB.textarea('Paste HAR JSON here, or load a .har file below',9);
  const file=TB.input('file'); file.accept='.har,.json,application/json';
  file.addEventListener('change',()=>{ const f=file.files[0]; if(!f) return;
    f.text().then(t=>{ input.value=t; run(); }); });
  const out=TB.output(); const list=TB.el('div',{style:'overflow:auto'});
  const msg=TB.note('');
  function run(){ list.textContent='';
    if(!input.value.trim()){ out.set(''); msg.textContent=''; return; }
    try{ const har=JSON.parse(input.value);
      if(cfg.mode==='sanitize'){ const r=sanitizeHAR(har);
        out.set(JSON.stringify(r.har,null,2));
        msg.textContent='Removed/redacted '+r.removed+' item(s): Authorization/Cookie/API-key style headers, all cookies, and sensitive query/post parameters. Review before sharing — URLs and bodies may still contain private data.';
      } else { const entries=harEntries(har);
        const totalTime=entries.reduce((a,e)=>a+e.time,0);
        const totalSize=entries.reduce((a,e)=>a+e.size,0);
        list.append(TB.stats([['Requests',entries.length],
          ['Total time',totalTime+' ms'],['Content size',(totalSize/1024).toFixed(1)+' KB'],
          ['Errors (4xx/5xx)',entries.filter(e=>e.status>=400).length]]));
        const table=TB.el('table',{style:'border-collapse:collapse;width:100%;font-size:13px'});
        const head=TB.el('tr');
        ['Method','Status','Time','Size','URL'].forEach(h=>head.append(
          TB.el('th',{text:h,style:'text-align:left;border-bottom:1px solid #8885;padding:4px 6px'})));
        table.append(head);
        entries.slice(0,500).forEach(e=>{ const tr=TB.el('tr');
          [e.method,String(e.status),e.time+' ms',(e.size/1024).toFixed(1)+' KB',e.url].forEach((v,i)=>
            tr.append(TB.el('td',{text:v,style:'padding:4px 6px;border-bottom:1px solid #8882;'+
              (i===4?'word-break:break-all':'white-space:nowrap')+
              (i===1&&e.status>=400?';color:#c0392b;font-weight:700':'')})));
          table.append(tr); });
        list.append(table);
        if(entries.length>500) list.append(TB.note('Showing first 500 of '+entries.length+' entries.'));
        out.set(entries.map(e=>e.method+' '+e.status+' '+e.time+'ms '+e.url).join('\n'));
        msg.textContent='Parsed locally — the file never leaves your browser.'; }
    }catch(e){ msg.textContent='Error: '+e.message; out.set(''); } }
  root.append(TB.field('HAR content',input),TB.field('Or load file',file));
  if(cfg.mode==='viewer') root.append(list);
  root.append(TB.field(cfg.mode==='sanitize'?'Sanitized HAR':'Summary (text)',out.root),msg);
  TB.onInput([input],run);
}

/* ---- code to image ---- */
function engineCodeImage(root){
  const TB=window.TB;
  const input=TB.textarea('Paste code',9);
  input.value='function greet(name) {\n  return "Hello, " + name + "!";\n}\n\nconsole.log(greet("world"));';
  const theme=ctlSelect(TB,'Theme',[['dark','Dark'],['midnight','Midnight'],
    ['sunset','Sunset'],['light','Light']]);
  const fontSize=ctlRange(TB,'Font size',11,28,16);
  const padding=ctlRange(TB,'Padding',16,90,48);
  const title=ctlText(TB,'Window title','snippet.js');
  const lineNumbers=ctlCheck(TB,'Line numbers',true);
  const canvas=TB.el('canvas',{style:'max-width:100%;height:auto;border-radius:8px'});
  const themes={dark:{bg:'#1e1e2e',win:'#282a36',fg:'#f8f8f2',muted:'#6272a4'},
    midnight:{bg:'#0b1026',win:'#141a38',fg:'#e6e9ff',muted:'#7a82b8'},
    sunset:{bg:'#3b1d4e',win:'#2a1438',fg:'#ffe9f3',muted:'#b07aa1'},
    light:{bg:'#e8eaf2',win:'#ffffff',fg:'#24292f',muted:'#8b949e'}};
  function draw(){
    const t=themes[theme.get()], fs=fontSize.get(), pad=padding.get();
    const lines=input.value.replace(/\t/g,'  ').split('\n');
    const font=fs+'px ui-monospace, SFMono-Regular, Menlo, monospace';
    const meas=document.createElement('canvas').getContext('2d'); meas.font=font;
    const charW=meas.measureText('M').width;
    const gutter=lineNumbers.get()?charW*(String(lines.length).length+2):0;
    const codeW=Math.max(...lines.map(l=>meas.measureText(l).width),charW*10);
    const winW=Math.ceil(codeW+gutter+56), lineH=Math.round(fs*1.55);
    const winH=44+lines.length*lineH+28;
    canvas.width=winW+pad*2; canvas.height=winH+pad*2;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle=t.bg; ctx.fillRect(0,0,canvas.width,canvas.height);
    const rr=(x,y,w,h,r)=>{ ctx.beginPath(); if(ctx.roundRect)ctx.roundRect(x,y,w,h,r); else ctx.rect(x,y,w,h); };
    ctx.fillStyle=t.win; rr(pad,pad,winW,winH,14); ctx.fill();
    ['#ff5f57','#febc2e','#28c840'].forEach((c,i)=>{ ctx.fillStyle=c;
      ctx.beginPath(); ctx.arc(pad+24+i*22,pad+22,7,0,7); ctx.fill(); });
    ctx.fillStyle=t.muted; ctx.font=(fs-2)+'px ui-monospace,monospace'; ctx.textAlign='center';
    ctx.fillText(title.get(),pad+winW/2,pad+27); ctx.textAlign='left';
    ctx.font=font;
    lines.forEach((line,i)=>{ const y=pad+44+i*lineH+fs;
      if(lineNumbers.get()){ ctx.fillStyle=t.muted;
        ctx.fillText(String(i+1).padStart(String(lines.length).length),pad+20,y); }
      ctx.fillStyle=t.fg; ctx.fillText(line,pad+28+gutter,y); });
  }
  root.append(TB.field('Code',input),theme.wrap,fontSize.wrap,padding.wrap,title.wrap,
    lineNumbers.wrap,TB.field('Image',canvas),
    TB.button('Download PNG',()=>canvas.toBlob(b=>TB.download('code.png',b,'image/png')),true),
    TB.note('Rendered locally on canvas. Plain (non-highlighted) text for exact fidelity.'));
  TB.onInput([input,theme.input,fontSize.input,padding.input,title.input,lineNumbers.input],draw);
}

/* ---- sorting visualizer ---- */
function engineSorting(root){
  const TB=window.TB;
  const algo=ctlSelect(TB,'Algorithm',[['bubble','Bubble sort'],
    ['selection','Selection sort'],['insertion','Insertion sort']]);
  const size=ctlRange(TB,'Array size',6,60,28);
  const speed=ctlRange(TB,'Speed (steps/sec)',1,120,30);
  const bars=TB.el('div',{style:'display:flex;align-items:flex-end;gap:2px;height:220px;'+
    'border:1px solid #8884;border-radius:12px;padding:12px'});
  const info=TB.note('');
  let steps=[],idx=0,timer=null,values=[];
  function shuffle(){ values=Array.from({length:size.get()},()=>5+Math.floor(Math.random()*95));
    reset(); }
  function reset(){ stop(); steps=sortingSteps(values,algo.get()); idx=0; draw(); }
  function draw(){ const step=steps[idx]; if(!step) return;
    bars.textContent='';
    const max=Math.max(...step.arr);
    step.arr.forEach((v,i)=>{ bars.append(TB.el('div',{style:'flex:1;border-radius:3px 3px 0 0;'+
      'height:'+(v/max*100)+'%;background:'+(step.hi.includes(i)?'#e17055':'#6c5ce7')})); });
    info.textContent='Step '+idx+' / '+(steps.length-1)+' · '+algo.get()+' sort · n='+values.length; }
  function stop(){ if(timer){ clearInterval(timer); timer=null; } }
  const playBtn=TB.button('Play',()=>{ if(timer){ stop(); playBtn.textContent='Play'; return; }
    if(idx>=steps.length-1) idx=0;
    playBtn.textContent='Pause';
    timer=setInterval(()=>{ if(!document.contains(root)){ stop(); return; }
      idx++; draw();
      if(idx>=steps.length-1){ stop(); playBtn.textContent='Play'; } },
      Math.max(8,1000/speed.get())); },true);
  root.append(algo.wrap,size.wrap,speed.wrap,
    TB.row(playBtn,TB.button('Step',()=>{ stop(); playBtn.textContent='Play';
        idx=Math.min(idx+1,steps.length-1); draw(); }),
      TB.button('Reset',reset),TB.button('Shuffle',shuffle)),
    TB.field('Array',bars),info);
  algo.input.addEventListener('change',reset);
  size.input.addEventListener('change',shuffle);
  shuffle();
}


/* ---- dev additions UI ---- */
const MONO='font-family:ui-monospace,monospace;font-size:14px';
function copyLinesBox(TB,lines){
  const box=TB.el('div');
  lines.forEach(l=>{ const d=TB.el('div',{text:l,title:'Click to copy',
    style:MONO+';padding:7px 10px;border:1px solid #8884;border-radius:8px;'+
      'margin:4px 0;cursor:pointer;word-break:break-all'});
    d.addEventListener('click',()=>TB.copy(l,d)); box.append(d); });
  return box; }
function formTool(root,fields,run,opts){
  const TB=window.TB; opts=opts||{};
  const controls={}, wraps=[];
  fields.forEach(f=>{ let c;
    if(f.type==='select') c=TB.select(f.options.map(o=>({value:o[0],label:o[1]})));
    else if(f.type==='textarea'){ c=TB.textarea(f.placeholder||'',f.rows||6); }
    else if(f.type==='check'){ c=TB.checkbox(f.label,!!f.value);
      controls[f.id]=c; wraps.push(c); return; }
    else { c=TB.input(f.type||'text',f.placeholder||'');
      if(f.type==='color'){ c.style.width='64px'; c.style.height='38px'; c.style.padding='2px'; } }
    if(f.value!=null) c.value=f.value;
    if(f.min!=null)c.min=f.min; if(f.max!=null)c.max=f.max; if(f.step!=null)c.step=f.step;
    controls[f.id]=c; wraps.push(TB.field(f.label,c)); });
  const out=TB.output(); const linesBox=TB.el('div'); const dynNote=TB.note('');
  const values=()=>{ const v={};
    fields.forEach(f=>{ v[f.id]=f.type==='check'?chkVal(controls[f.id]):
      f.type==='number'?parseFloat(controls[f.id].value):controls[f.id].value; });
    return v; };
  let timer=null, seq=0;
  const exec=async()=>{ const my=++seq;
    try{ const r=await run(values(),controls);
      if(my!==seq) return;
      const res=typeof r==='string'?{text:r}:r||{};
      out.set(res.text||'');
      linesBox.textContent='';
      if(res.lines&&res.lines.length)
        linesBox.append(TB.field('Click a result to copy',copyLinesBox(TB,res.lines)));
      dynNote.textContent=res.note||'';
    }catch(e){ if(my===seq){ out.set('Error: '+e.message); linesBox.textContent=''; } } };
  const debounced=()=>{ clearTimeout(timer); timer=setTimeout(exec,opts.debounce==null?120:opts.debounce); };
  wraps.forEach(w=>root.append(w));
  const btns=[];
  if(opts.button) btns.push(TB.button(opts.button,exec,true));
  (opts.extraButtons||[]).forEach(b=>btns.push(TB.button(b[0],()=>b[1](controls,exec))));
  if(btns.length) root.append(TB.row(...btns));
  root.append(TB.field(opts.outputLabel||'Result',out.root),linesBox,dynNote);
  if(opts.note) root.append(TB.note(opts.note));
  const inputs=fields.map(f=>controls[f.id]);
  TB.onInput(inputs,debounced);
  exec();
  return {controls,exec,values};
}
const pairsText=pairs=>pairs.map(p=>p[0]+': '+p[1]).join('\n');

function engineDevTool(root,cfg){
  const TB=window.TB, kind=cfg.kind;
  if(kind==='uuid') return formTool(root,[
    {id:'version',label:'Version',type:'select',options:[['4','v4 — random'],['7','v7 — time-ordered (sortable)']]},
    {id:'count',label:'How many',type:'number',value:5,min:1,max:100},
    {id:'upper',label:'Uppercase',type:'check'},{id:'braces',label:'Wrap in {braces}',type:'check'}],
    v=>{ const n=clamp(Math.floor(v.count)||1,1,100);
      const list=Array.from({length:n},()=>v.version==='7'?uuidV7():uuidV4())
        .map(u=>(v.braces?'{'+u+'}':u)).map(u=>v.upper?u.toUpperCase():u);
      return {text:list.join('\n'),lines:list,
        note:v.version==='7'?'v7 embeds a millisecond timestamp first, so IDs sort by creation time.':
          'v4 is 122 bits of randomness (crypto.getRandomValues).'}; },
    {button:'Generate new',note:'Generated locally with crypto.getRandomValues.'});
  if(kind==='ulid') return formTool(root,[
    {id:'count',label:'How many',type:'number',value:5,min:1,max:100},
    {id:'decode',label:'Or decode a ULID (shows its timestamp)',placeholder:'01ARZ3NDEKTSV4RRFFQ69G5FAV'}],
    v=>{ if(v.decode.trim()){ const t=ulidTimestamp(v.decode);
        return 'Timestamp: '+new Date(t).toISOString()+'\nUnix ms: '+t+
          '\n('+relativeTime(t/1000)+')'; }
      const list=Array.from({length:clamp(Math.floor(v.count)||1,1,100)},()=>ulid());
      return {text:list.join('\n'),lines:list}; },
    {button:'Generate new',
     note:'26 Crockford Base32 characters: 48-bit millisecond time + 80 bits of randomness. Sorts lexicographically by creation time.'});
  if(kind==='token') return formTool(root,[
    {id:'length',label:'Length (characters)',type:'number',value:32,min:1,max:512},
    {id:'set',label:'Character set',type:'select',options:Object.keys(TOKEN_SETS)
      .map(k=>[k,k+' ('+TOKEN_SETS[k].length+' chars)'])},
    {id:'count',label:'How many',type:'number',value:5,min:1,max:50}],
    v=>{ const list=Array.from({length:clamp(Math.floor(v.count)||1,1,50)},
        ()=>generateToken(clamp(Math.floor(v.length)||32,1,512),v.set));
      const bits=Math.round(v.length*Math.log2(TOKEN_SETS[v.set].length));
      return {text:list.join('\n'),lines:list,note:'~'+bits+' bits of entropy each.'}; },
    {button:'Generate new',note:'crypto.getRandomValues with rejection sampling (no modulo bias).'});
  if(kind==='cron') return formTool(root,[
    {id:'expr',label:'Cron expression (minute hour day month weekday)',value:'30 9 * * 1-5'}],
    v=>{ const runs=nextCronRuns(v.expr,Date.now(),5);
      return describeCron(v.expr)+'\n\nNext 5 runs (your local time):\n'+
        runs.map(d=>d.toLocaleString()+'  ·  '+d.toISOString()).join('\n'); },
    {note:'Supports *, lists, ranges, steps (*/15), JAN-DEC / SUN-SAT names and @daily/@hourly style aliases. When both day-of-month and weekday are restricted, classic cron runs when either matches.'});
  if(kind==='subnet') return formTool(root,[
    {id:'input',label:'IP address with CIDR prefix',value:'192.168.1.10/24'},
    {id:'mask',label:'Or netmask / prefix (if not in the address)',placeholder:'255.255.255.0'}],
    v=>{ const s=subnetCalc(v.input,v.mask);
      return pairsText([['CIDR block',s.cidr],['Network address',s.network],
        ['Broadcast address',s.broadcast],['First usable host',s.firstHost],
        ['Last usable host',s.lastHost],['Usable hosts',s.usableHosts.toLocaleString()],
        ['Total addresses',s.totalAddresses.toLocaleString()],
        ['Netmask',s.netmask],['Wildcard mask',s.wildcard],
        ['Private / loopback range',s.isPrivate?'yes':'no'],
        ['Address in binary',s.binary]]); },
    {note:'IPv4 only. /31 and /32 are treated as point-to-point / single-host blocks (no network/broadcast reservation).'});
  if(kind==='chmod'){
    const input=TB.input('text','755 or rwxr-xr-x'); input.value='755';
    const out=TB.output(); const grid=TB.el('div');
    const boxes=[];
    ['Owner','Group','Others'].forEach((who,g)=>{
      const rowBoxes=['Read','Write','Execute'].map((what,i)=>{
        const c=TB.checkbox(what,false); boxes.push({c,bit:1<<(8-(g*3+i))});
        c.querySelector('input').addEventListener('change',()=>{
          let mode=0; try{ mode=parseInt(chmodParse(input.value).octal,8); }catch(e){}
          boxes.forEach(b=>{ if(chkVal(b.c)) mode|=b.bit; else mode&=~b.bit; });
          input.value=mode.toString(8).padStart(3,'0'); run(); });
        return c; });
      grid.append(TB.field(who,TB.row(...rowBoxes))); });
    const run=()=>{ try{ const r=chmodParse(input.value);
        boxes.forEach(b=>b.c.querySelector('input').checked=
          !!(parseInt(r.octal,8)&b.bit));
        out.set(pairsText([['Octal',r.octal],['Symbolic',r.symbolic],
          ['Command','chmod '+r.octal+' file'],
          ['Special bits',r.special.join(', ')||'none'],...r.perms.map(p=>{
            const i=p.indexOf(':'); return [p.slice(0,i),p.slice(i+2)]; })]));
      }catch(e){ out.set('Error: '+e.message); } };
    root.append(TB.field('Permissions (octal or symbolic)',input),grid,
      TB.field('Result',out.root),
      TB.note('Ticking boxes rewrites the octal value (special bits like setuid/sticky are kept). Symbolic input accepts s/S/t/T.'));
    TB.onInput([input],run); return; }
  if(kind==='http') return formTool(root,[
    {id:'q',label:'Search by code or keyword',placeholder:'404, redirect, teapot…'}],
    v=>{ const list=searchHttp(v.q);
      if(!list.length) return 'No status code matches "'+v.q+'".';
      const lines=list.map(x=>x.code+' '+x.text+'  ('+httpClass(x.code)+')');
      return {text:lines.join('\n'),lines}; },
    {note:'The registered IANA status codes. 418 is in there — officially reserved, practically beloved.'});
  if(kind==='mime') return formTool(root,[
    {id:'q',label:'Search by extension or type',placeholder:'png, .json, image/…'}],
    v=>{ const list=searchMime(v.q);
      if(!list.length) return 'No common MIME type matches "'+v.q+'".';
      const lines=list.map(x=>'.'+x.ext+'  →  '+x.type);
      return {text:lines.join('\n'),lines}; },
    {note:'Common extension ↔ MIME type pairs for Content-Type headers and file inputs.'});
  if(kind==='keycode'){
    const pad=TB.el('div',{tabindex:'0',text:'Click here, then press any key…',
      style:'border:2px dashed #8886;border-radius:12px;padding:34px;text-align:center;'+
        'font-size:18px;cursor:pointer;outline:none'});
    const out=TB.output();
    pad.addEventListener('keydown',e=>{ e.preventDefault();
      pad.textContent=e.key===' '?'Space':e.key;
      out.set(pairsText(keyInfo(e))+
        '\n\nJavaScript: event.key === '+JSON.stringify(e.key)+
        '\nJavaScript: event.code === '+JSON.stringify(e.code)); });
    root.append(pad,TB.field('Key event',out.root),
      TB.note('key is layout-dependent (what the key means); code is the physical position. keyCode/which are legacy — prefer key/code in new code. Some browser/OS shortcuts never reach the page.'));
    return; }
  if(kind==='device'){
    const out=TB.output();
    const gather=async()=>{ const n=navigator, s=screen;
      const env={'User agent':n.userAgent,'Platform (legacy)':n.platform||'',
        'Languages':n.languages,'Online':n.onLine?'yes':'no',
        'CPU cores (hardwareConcurrency)':n.hardwareConcurrency,
        'Device memory (GB, approx.)':n.deviceMemory||'not exposed',
        'Touch points':n.maxTouchPoints,
        'Screen':s.width+'×'+s.height+' @ '+(window.devicePixelRatio||1)+'x',
        'Available screen':s.availWidth+'×'+s.availHeight,
        'Viewport':window.innerWidth+'×'+window.innerHeight,
        'Color depth':s.colorDepth+'-bit',
        'Timezone':Intl.DateTimeFormat().resolvedOptions().timeZone,
        'Local time':new Date().toString(),
        'Cookies enabled':n.cookieEnabled?'yes':'no',
        'Do Not Track':n.doNotTrack||'unspecified'};
      if(n.connection) env['Connection']=n.connection.effectiveType+
        ' (~'+n.connection.downlink+' Mbps, RTT ~'+n.connection.rtt+' ms)';
      if(n.userAgentData){ env['UA brands']=n.userAgentData.brands
          .map(b=>b.brand+' '+b.version).join(', ');
        env['Mobile']=n.userAgentData.mobile?'yes':'no'; }
      out.set(deviceInfoLines(env).join('\n'));
      try{ if(n.getBattery){ const b=await n.getBattery();
        out.set(out.get()+'\nBattery: '+Math.round(b.level*100)+'%'+
          (b.charging?' (charging)':'')); } }catch(e){}
      try{ if(n.storage&&n.storage.estimate){ const est=await n.storage.estimate();
        if(est.quota) out.set(out.get()+'\nStorage quota: ~'+
          (est.quota/1073741824).toFixed(1)+' GB'); } }catch(e){} };
    root.append(TB.button('Refresh',gather,true),
      TB.field('This browser / device',out.root),
      TB.note('Read locally from navigator/screen — nothing is sent anywhere. Some values (memory, connection) are intentionally coarse or missing in some browsers.'));
    gather(); return; }
  if(kind==='unix') return formTool(root,[
    {id:'input',label:'Unix timestamp or date',value:'1700000000'},
    {id:'unit',label:'Unit (for numbers)',type:'select',options:[['auto','Auto-detect'],
      ['s','Seconds'],['ms','Milliseconds'],['us','Microseconds'],['ns','Nanoseconds']]}],
    v=>{ const t=parseTimestamp(v.input,v.unit);
      return pairsText([['Unix seconds',t.seconds],['Unix milliseconds',t.ms],
        ['ISO 8601 (UTC)',t.iso],['UTC',t.utc],['Your local time',t.local],
        ['Relative',t.relative],['Interpreted as',t.detectedUnit]]); },
    {extraButtons:[['Use current time',c=>{ c.input.value=
        String(Math.floor(Date.now()/1000)); c.unit.value='s';
        c.input.dispatchEvent(new Event('input')); }]],
     note:'Auto-detect guesses seconds/milliseconds/micro/nanoseconds from the number of digits — pick the unit explicitly when it matters.'});
  if(kind==='base') return formTool(root,[
    {id:'value',label:'Integer',value:'255'},
    {id:'from',label:'From base',type:'number',value:10,min:2,max:36},
    {id:'to',label:'To base',type:'number',value:16,min:2,max:36}],
    v=>{ const main=baseConvert(v.value,v.from,v.to);
      const lines=[2,8,10,16].map(b=>'Base '+b+': '+baseConvert(v.value,v.from,b));
      return {text:'Base '+v.to+': '+main+'\n\n'+lines.join('\n'),
        lines:[main,...lines]}; },
    {note:'Integers only, arbitrary size (BigInt) — no precision loss on long values. Negative numbers keep their sign.'});
  if(kind==='roman') return formTool(root,[
    {id:'value',label:'Number (1-3999) or Roman numeral',value:'1994'}],
    v=>{ const s=v.value.trim();
      if(/^\d+$/.test(s)) return {text:toRoman(+s),lines:[toRoman(+s)]};
      const n=fromRoman(s); return {text:String(n),lines:[String(n)],
        note:s.toUpperCase()+' = '+n}; },
    {note:'Standard subtractive notation (IV, IX, XL, XC, CD, CM). No zero and nothing past 3999 without vinculum overlines.'});
  if(kind==='basic-auth') return formTool(root,[
    {id:'user',label:'Username',value:'ada'},
    {id:'pass',label:'Password',type:'password',value:'s3cret'},
    {id:'decode',label:'Or decode a header / Base64 value',placeholder:'Basic YWRhOnMzY3JldA=='}],
    v=>{ if(v.decode.trim()){ const d=decodeBasicAuth(v.decode);
        return pairsText([['Username',d.user],['Password',d.password]]); }
      const h=basicAuthHeader(v.user,v.pass);
      return {text:h+'\n\ncurl -u '+JSON.stringify(v.user+':'+v.pass)+' https://example.com/',
        lines:[h]}; },
    {note:'Basic auth is Base64, not encryption — only send it over HTTPS. The username cannot contain a colon.'});
  if(kind==='url-parser') return formTool(root,[
    {id:'url',label:'URL',value:'https://user@example.com:8080/path/page?q=hello+world&lang=en#section'}],
    v=>{ const u=parseUrlParts(v.url);
      const lines=[['Full URL',u.href],['Protocol',u.protocol],['Host',u.host],
        ['Hostname',u.hostname],['Port',u.port],['Path',u.pathname],
        ['Query string',u.search||'(none)'],['Fragment',u.hash||'(none)'],
        ['Origin',u.origin]];
      if(u.username) lines.push(['Username',u.username],['Password',u.password]);
      let text=pairsText(lines);
      if(u.query.length) text+='\n\nQuery parameters:\n'+
        u.query.map(q=>'  '+q[0]+' = '+q[1]).join('\n');
      return {text,note:u.assumed?'No scheme given, so https:// was assumed.':''}; },
    {note:'Parsed with the browser URL parser — the same rules your address bar uses, including percent-encoding normalization.'});
  if(kind==='hmac') return formTool(root,[
    {id:'algo',label:'Algorithm',type:'select',options:[['SHA-256','HMAC-SHA-256'],
      ['SHA-1','HMAC-SHA-1'],['SHA-384','HMAC-SHA-384'],['SHA-512','HMAC-SHA-512']]},
    {id:'key',label:'Key / secret',value:'key'},
    {id:'keyEnc',label:'Key encoding',type:'select',options:[['text','Plain text (UTF-8)'],
      ['hex','Hex'],['base64','Base64']]},
    {id:'msg',label:'Message',type:'textarea',rows:4,value:'The quick brown fox jumps over the lazy dog'}],
    async v=>{ const hex=await hmacHex(v.algo,v.key,v.msg,v.keyEnc);
      return {text:hex+'\n\nBase64: '+b64FromBytes(hexToBytes(hex)),lines:[hex]}; },
    {note:'WebCrypto locally; the key never leaves your browser. Known check: HMAC-SHA-256 with key "key" over the sample message starts f7bc83f4…'});
  if(kind==='aes') return formTool(root,[
    {id:'mode',label:'Mode',type:'select',options:[['encrypt','Encrypt'],['decrypt','Decrypt']]},
    {id:'pass',label:'Password',type:'password',value:''},
    {id:'text',label:'Text (or aesgcm1: payload to decrypt)',type:'textarea',rows:6,
      value:'Meet me at the old lighthouse at dawn.'}],
    async v=>{ if(!v.pass) throw new Error('Enter a password first');
      const r=v.mode==='encrypt'?await aesEncrypt(v.text,v.pass):
        await aesDecrypt(v.text,v.pass);
      return {text:r,lines:v.mode==='encrypt'?[r]:[]}; },
    {debounce:350,note:'Format: aesgcm1: + base64url(salt[16] ‖ iv[12] ‖ ciphertext). Key = PBKDF2-HMAC-SHA256, 210,000 iterations, AES-256-GCM. Fresh salt+IV every encryption, so the same text never encrypts twice to the same payload. Lose the password and the data is gone — there is no recovery.'});
  if(kind==='totp'){
    const tool=formTool(root,[
      {id:'secret',label:'Base32 secret or otpauth:// URI',value:'JBSWY3DPEHPK3PXP'},
      {id:'digits',label:'Digits',type:'select',options:[['6','6'],['7','7'],['8','8']]},
      {id:'period',label:'Period (seconds)',type:'number',value:30,min:5,max:300},
      {id:'algo',label:'Algorithm',type:'select',options:[['SHA-1','SHA-1'],
        ['SHA-256','SHA-256'],['SHA-512','SHA-512']]}],
      async v=>{ let secret=v.secret.trim(),digits=+v.digits,period=v.period,algo=v.algo,extra='';
        if(secret.startsWith('otpauth://')){ const p=parseOtpauth(secret);
          secret=p.secret; digits=p.digits; period=p.period; algo=p.algo;
          extra='\nLabel: '+p.label+(p.issuer?'\nIssuer: '+p.issuer:''); }
        const now=Date.now()/1000;
        const cur=await totp(secret,{digits,period,algo,time:now});
        const next=await totp(secret,{digits,period,algo,time:now+period});
        return {text:'Current code: '+cur.code+'\nNext code:    '+next.code+
          '\nRefreshes in: '+cur.secondsLeft+'s'+extra,lines:[cur.code]}; },
      {debounce:200,note:'RFC 6238 TOTP (HMAC-based, same as authenticator apps). The sample secret is the classic "Hello!\xde\xad\xbe\xef" demo — never use it for a real account. Codes refresh automatically.'});
    const timer=setInterval(()=>{ if(!document.contains(root)){ clearInterval(timer); return; }
      tool.exec(); },1000);
    return; }
  if(kind==='gzip') return formTool(root,[
    {id:'mode',label:'Mode',type:'select',options:[['compress','Compress text → Base64 gzip'],
      ['decompress','Decompress Base64 gzip → text']]},
    {id:'text',label:'Input',type:'textarea',rows:8,
      value:'Gzip loves repetition. Gzip loves repetition. Gzip loves repetition.'}],
    async v=>{ if(v.mode==='compress'){ const r=await gzipCompress(v.text);
        return {text:r.base64,lines:[r.base64],
          note:r.rawBytes+' bytes → '+r.gzipBytes+' bytes gzipped ('+
            Math.round((1-r.gzipBytes/r.rawBytes)*100)+'% smaller, before Base64).'}; }
      return gzipDecompress(v.text); },
    {note:'Uses the browser CompressionStream (real gzip). Output is Base64 so it survives copy-paste; the gzip bytes themselves are standard.'});
  if(kind==='levenshtein') return formTool(root,[
    {id:'a',label:'Text A',type:'textarea',rows:4,value:'kitten'},
    {id:'b',label:'Text B',type:'textarea',rows:4,value:'sitting'}],
    v=>{ const d=levenshtein(v.a,v.b);
      return pairsText([['Edit distance',d],
        ['Similarity',Math.round(similarity(v.a,v.b)*1000)/10+'%'],
        ['Length A',[...v.a].length],['Length B',[...v.b].length]])+
        '\n\nMinimum single-character insertions, deletions or substitutions to turn A into B.'; },
    {note:'Counts Unicode code points, so emoji and accented letters each count as one character. Transpositions (swapped neighbours) cost 2 here — that is Damerau\u2019s variant, not this one.'});
  if(kind==='byte') return formTool(root,[
    {id:'value',label:'Value',type:'number',value:1.5,step:'any'},
    {id:'unit',label:'Unit',type:'select',options:BYTE_UNITS.map(u=>[u[0],u[0]]),value:'GB'}],
    v=>{ const rows=byteConvert(v.value,v.unit);
      return {text:pairsText(rows),lines:rows.map(r=>r[1]+' '+r[0])}; },
    {note:'KB/MB/GB are decimal (1000-based, how drive makers count); KiB/MiB/GiB are binary (1024-based, how operating systems often report). That gap is why a "500 GB" disk shows ~465 GiB.'});
  if(kind==='meta') return formTool(root,[
    {id:'title',label:'Page title',value:'My Page — a short, honest title'},
    {id:'description',label:'Description (aim 150-160 chars)',type:'textarea',rows:3,
      value:'What this page is about, in one or two plain sentences a human would click.'},
    {id:'url',label:'Canonical URL',value:'https://example.com/my-page'},
    {id:'image',label:'Social image URL (og:image)',value:'https://example.com/og.png'},
    {id:'siteName',label:'Site name',value:'Example'},
    {id:'type',label:'og:type',type:'select',options:[['website','website'],
      ['article','article'],['product','product'],['profile','profile']]},
    {id:'twitter',label:'Twitter/X handle (optional)',placeholder:'@example'},
    {id:'author',label:'Author (optional)'},
    {id:'keywords',label:'Keywords (optional, mostly ignored today)'},
    {id:'robots',label:'Robots (optional)',placeholder:'index, follow'},
    {id:'themeColor',label:'Theme color (optional)',placeholder:'#6c5ce7'}],
    v=>metaTags(v),
    {outputLabel:'Meta tags (paste into <head>)',
     note:'Title + description + Open Graph + Twitter card cover nearly everything that matters. Values are HTML-escaped. og:image should be an absolute URL, ideally 1200×630.'});
  if(kind==='file-hash'){
    const file=TB.input('file');
    const drop=TB.el('div',{text:'Drop a file here, or pick one below',
      style:'border:2px dashed #8886;border-radius:12px;padding:30px;text-align:center'});
    const out=TB.output(); const linesBox=TB.el('div');
    const verify=TB.input('text','Optional: paste an expected hash to compare');
    const verdict=TB.note(''); let lastPairs=[];
    const check=()=>{ const want=verify.value.trim().toLowerCase();
      verdict.textContent=!want||!lastPairs.length?'':
        lastPairs.some(p=>p[1].toLowerCase()===want)?
          '✓ Match — the file produces this hash.':'✗ No match with any hash above.'; };
    const run=async f=>{ if(!f) return;
      out.set('Hashing '+f.name+' ('+f.size.toLocaleString()+' bytes)…');
      try{ const bytes=new Uint8Array(await f.arrayBuffer());
        lastPairs=await hashBytesAll(bytes);
        out.set('File: '+f.name+'\nSize: '+f.size.toLocaleString()+' bytes\n\n'+
          pairsText(lastPairs));
        linesBox.textContent='';
        linesBox.append(TB.field('Click a hash to copy',
          copyLinesBox(TB,lastPairs.map(p=>p[1]))));
        check();
      }catch(e){ out.set('Error: '+e.message); } };
    file.addEventListener('change',()=>run(file.files[0]));
    ['dragover','dragleave','drop'].forEach(ev=>drop.addEventListener(ev,e=>{
      e.preventDefault();
      drop.style.borderColor=ev==='dragover'?'#6c5ce7':'';
      if(ev==='drop') run(e.dataTransfer.files[0]); }));
    verify.addEventListener('input',check);
    root.append(drop,TB.field('File',file),TB.field('Hashes',out.root),linesBox,
      TB.field('Verify against',verify),verdict,
      TB.note('The file is read and hashed locally — it is never uploaded. Very large files are loaded into memory, so multi-GB files may be slow or fail.'));
    return; }
  root.append(TB.note('Unknown tool: '+kind));
}


/* ---- dispatcher ---- */
const ENGINES={transform:engineTransform,jsonDiff:engineJsonDiff,jsonTree:engineJsonTree,
  mdTable:engineMdTable,editor:engineEditor,diffMerge:engineDiffMerge,cssGen:engineCssGen,
  color:engineColor,qr:engineQr,bulkQr:engineBulkQr,barcode:engineBarcode,hash:engineHash,
  hashId:engineHashId,jwt:engineJwt,password:enginePassword,har:engineHar,
  codeImage:engineCodeImage,sorting:engineSorting,devTool:engineDevTool};
if(typeof window!=='undefined'){
  window.ToolFamilies=window.ToolFamilies||{};
  window.ToolFamilies.dev={mount(root,tool){
    const fn=ENGINES[tool.engine];
    if(!fn){ root.append(window.TB.note('Unknown engine: '+tool.engine)); return; }
    fn(root,tool.config||{});
  }};
}
if(typeof module!=='undefined'&&module.exports){
  module.exports={escHtml,slugify,b64encode,b64decode,b64urlEncode,b64urlDecode,
    hexToRgba,rgbaToHex,parseRgba,mixColors,colorShades,parseCSV,csvToJson,jsonToCsv,
    parseYAML,toYAML,jsonToYamlText,jsonDiff,lineDiff,markdownToHtml,markdownTable,
    htmlToMarkdown,minifyCode,formatJS,formatCSS,formatHTML,minifyHTML,formatSQL,
    md5,ntlm,sha224,sha256Pure,sha3,crc32,identifyHash,generatePassword,hashText,
    jwtDecode,jwtSignHS256,jwtVerifyHS256,qrEncode,qrDataCodewords,qrInterleaved,
    rsDivisor,rsRemainder,code128Bits,ean13Bits,CODE128_PATTERNS,sanitizeHAR,harEntries,
    sortingSteps,uuidV4,uuidV7,ulid,ulidTimestamp,generateToken,parseCron,
    nextCronRuns,describeCron,subnetCalc,chmodParse,searchHttp,searchMime,HTTP_CODES,
    MIME_TYPES,parseTimestamp,timestampInfo,relativeTime,baseConvert,toRoman,fromRoman,
    parseColor,colorFormats,contrastRatio,contrastVerdict,natoEncode,natoDecode,
    unicodeLines,decodeUnicodeEscapes,basicAuthHeader,decodeBasicAuth,parseUrlParts,
    base32Encode,base32Decode,base58Encode,base58Decode,hexdump,extractIps,
    extractDomains,levenshtein,similarity,wifiPayload,byteConvert,hiddenChars,
    cleanHidden,metaTags,qrSvg,keyInfo,deviceInfoLines,hmacHex,hotp,totp,parseOtpauth,
    aesEncrypt,aesDecrypt,gzipCompress,gzipDecompress,hashBytesAll,hashTextAll,
    formatXML,hexToBytes,b64ToBytes,b64FromBytes,sortKeysDeep};
}
})();

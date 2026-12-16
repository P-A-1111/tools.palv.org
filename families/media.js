"use strict";
/* tools.palv.org MEDIA family: Canvas/WebAudio only, local files, no network, no third-party assets. */
/* ---------- pure helpers (Node-tested) ---------- */
function clamp(v,a,b){return Math.min(b,Math.max(a,v));}
function hex2(n){return clamp(Math.round(n),0,255).toString(16).padStart(2,"0");}
function rgbHex(r,g,b){return "#"+hex2(r)+hex2(g)+hex2(b);}
function averageColor(data){let r=0,g=0,b=0,n=0;for(let i=0;i+3<data.length;i+=4){if(data[i+3]<8)continue;r+=data[i];g+=data[i+1];b+=data[i+2];n++;}if(!n)return{r:0,g:0,b:0,hex:"#000000",count:0};r=Math.round(r/n);g=Math.round(g/n);b=Math.round(b/n);return{r,g,b,hex:rgbHex(r,g,b),count:n};}
function extractPalette(data,count){count=count||6;const buckets={};for(let i=0;i+3<data.length;i+=4){if(data[i+3]<128)continue;const r=data[i]&0xe0,g=data[i+1]&0xe0,b=data[i+2]&0xe0,k=r+","+g+","+b;const e=buckets[k]||(buckets[k]={r:0,g:0,b:0,n:0});e.r+=data[i];e.g+=data[i+1];e.b+=data[i+2];e.n++;}
 return Object.values(buckets).sort((a,b)=>b.n-a.n).slice(0,count).map(e=>{const r=Math.round(e.r/e.n),g=Math.round(e.g/e.n),b=Math.round(e.b/e.n);return{r,g,b,hex:rgbHex(r,g,b),count:e.n};});}
const UNI_MAPS=[
 ["bold","𝗔𝗕𝗖𝗗𝗘𝗙𝗚𝗛𝗜𝗝𝗞𝗟𝗠𝗡𝗢𝗣𝗤𝗥𝗦𝗧𝗨𝗩𝗪𝗫𝗬𝗭","𝗮𝗯𝗰𝗱𝗲𝗳𝗴𝗵𝗶𝗷𝗸𝗹𝗺𝗻𝗼𝗽𝗾𝗿𝘀𝘁𝘂𝘃𝘄𝘅𝘆𝘇","𝟬𝟭𝟮𝟯𝟰𝟱𝟲𝟳𝟴𝟵"],
 ["italic","𝘈𝘉𝘊𝘋𝘌𝘍𝘎𝘏𝘐𝘑𝘒𝘓𝘔𝘕𝘖𝘗𝘘𝘙𝘚𝘛𝘜𝘝𝘞𝘟𝘠𝘡","𝘢𝘣𝘤𝘥𝘦𝘧𝘨𝘩𝘪𝘫𝘬𝘭𝘮𝘯𝘰𝘱𝘲𝘳𝘴𝘵𝘶𝘷𝘸𝘹𝘺𝘻","0123456789"],
 ["script","𝒜ℬ𝒞𝒟ℰℱ𝒢ℋℐ𝒥𝒦ℒℳ𝒩𝒪𝒫𝒬ℛ𝒮𝒯𝒰𝒱𝒲𝒳𝒴𝒵","𝒶𝒷𝒸𝒹ℯ𝒻ℊ𝒽𝒾𝒿𝓀𝓁𝓂𝓃ℴ𝓅𝓆𝓇𝓈𝓉𝓊𝓋𝓌𝓍𝓎𝓏","0123456789"],
 ["fraktur","𝔄𝔅ℭ𝔇𝔈𝔉𝔊ℌℑ𝔍𝔎𝔏𝔐𝔑𝔒𝔓𝔔ℝ𝔖𝔗𝔘𝔙𝔚𝔛𝔜ℨ","𝔞𝔟𝔠𝔡𝔢𝔣𝔤𝔥𝔦𝔧𝔨𝔩𝔪𝔫𝔬𝔭𝔮𝔯𝔰𝔱𝔲𝔳𝔴𝔵𝔶𝔷","0123456789"],
 ["double","𝔸𝔹ℂ𝔻𝔼𝔽𝔾ℍ𝕀𝕁𝕂𝕃𝕄ℕ𝕆ℙℚℝ𝕊𝕋𝕌𝕍𝕎𝕏𝕐ℤ","𝕒𝕓𝕔𝕕𝕖𝕗𝕘𝕙𝕚𝕛𝕜𝕝𝕞𝕟𝕠𝕡𝕢𝕣𝕤𝕥𝕦𝕧𝕨𝕩𝕪𝕫","𝟘𝟙𝟚𝟛𝟜𝟝𝟞𝟟𝟠𝟡"],
 ["mono","𝙰𝙱𝙲𝙳𝙴𝙵𝙶𝙷𝙸𝙹𝙺𝙻𝙼𝙽𝙾𝙿𝚀𝚁𝚂𝚃𝚄𝚅𝚆𝚇𝚈𝚉","𝚊𝚋𝚌𝚍𝚎𝚏𝚐𝚑𝚒𝚓𝚔𝚕𝚖𝚗𝚘𝚙𝚚𝚛𝚜𝚝𝚞𝚟𝚠𝚡𝚢𝚣","𝟶𝟷𝟸𝟹𝟺𝟻𝟼𝟽𝟾𝟿"],
 ["circled","ⒶⒷⒸⒹⒺⒻⒼⒽⒾⒿⓀⓁⓂⓃⓄⓅⓆⓇⓈⓉⓊⓋⓌⓍⓎⓏ","ⓐⓑⓒⓓⓔⓕⓖⓗⓘⓙⓚⓛⓜⓝⓞⓟⓠⓡⓢⓣⓤⓥⓦⓧⓨⓩ","⓪①②③④⑤⑥⑦⑧⑨"],
 ["squared","🄰🄱🄲🄳🄴🄵🄶🄷🄸🄹🄺🄻🄼🄽🄾🄿🅀🅁🅂🅃🅄🅅🅆🅇🅈🅉","🄰🄱🄲🄳🄴🄵🄶🄷🄸🄹🄺🄻🄼🄽🄾🄿🅀🅁🅂🅃🅄🅅🅆🅇🅈🅉","0123456789"],
 ["smallcaps","ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀꜱᴛᴜᴠᴡxʏᴢ","ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀꜱᴛᴜᴠᴡxʏᴢ","0123456789"],
 ["fullwidth","ＡＢＣＤＥＦＧＨＩＪＫＬＭＮＯＰＱＲＳＴＵＶＷＸＹＺ","ａｂｃｄｅｆｇｈｉｊｋｌｍｎｏｐｑｒｓｔｕｖｗｘｙｚ","０１２３４５６７８９"]];
function stylizeName(text,style){const m=UNI_MAPS.find(x=>x[0]===style)||UNI_MAPS[0];const U=[...m[1]],L=[...m[2]],D=[...m[3]];
 return [...String(text)].map(c=>{if(c>="A"&&c<="Z")return U[c.charCodeAt(0)-65]||c;if(c>="a"&&c<="z")return L[c.charCodeAt(0)-97]||c;if(c>="0"&&c<="9")return D[c.charCodeAt(0)-48]||c;return c;}).join("");}
function mulberry(seed){let a=seed>>>0;return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
const NAME_A="Shadow,Neon,Pixel,Velvet,Iron,Lunar,Solar,Crimson,Silent,Rogue,Cosmic,Static,Golden,Frost,Ember,Orbit,Phantom,Turbo,Hyper,Ultra,Dark,Bright,Wild,Swift,Prime,Zero,Alpha,Omega,Neo,Retro".split(",");
const NAME_B="Fox,Wolf,Hawk,Viper,Tiger,Blade,Storm,Rider,Runner,Byte,Quest,Drift,Forge,Wave,Peak,Byte,Comet,Raven,Strike,Guard,Sniper,Brawler,Legend,Hunter,Walker,Pilot,Smith,Wizard,Knight,Bot".split(",");
function generateNames(count,rng,opts){opts=opts||{};rng=rng||Math.random;const out=[],seen=new Set();let guard=0;
 while(out.length<count&&guard++<count*50){const a=NAME_A[Math.floor(rng()*NAME_A.length)],b=NAME_B[Math.floor(rng()*NAME_B.length)];
  let n=rng()<0.5?a+b:a+"_"+b;if(opts.number!==false&&rng()<0.45)n+=Math.floor(rng()*100);
  if(opts.tag)n="["+opts.tag+"] "+n;if(opts.symbols&&rng()<0.5)n="✦"+n+"✦";
  if(!seen.has(n)){seen.add(n);out.push(n);}}return out;}
function minecraftCircle(diameter){const d=Math.max(1,Math.round(diameter)),r=d/2,rows=[];let blocks=0;
 for(let y=0;y<d;y++){let row="";for(let x=0;x<d;x++){const dx=x+0.5-r,dy=y+0.5-r,on=dx*dx+dy*dy<=r*r+0.01;row+=on?"#":".";if(on)blocks++;}rows.push(row);}
 return{diameter:d,rows,blocks};}
function sphereLayers(radius){const r=Math.max(1,Math.round(radius)),layers=[];for(let y=-r;y<=r;y++){const rr=Math.sqrt(Math.max(0,r*r-y*y));layers.push({y,diameter:Math.max(1,Math.round(rr*2)),blocks:minecraftCircle(Math.max(1,Math.round(rr*2))).blocks});}return layers;}
function chunkInfo(x,z){const cx=Math.floor(x/16),cz=Math.floor(z/16);return{chunkX:cx,chunkZ:cz,localX:((x%16)+16)%16,localZ:((z%16)+16)%16,minX:cx*16,maxX:cx*16+15,minZ:cz*16,maxZ:cz*16+15,regionX:Math.floor(cx/32),regionZ:Math.floor(cz/32)};}
function netherCoords(x,z,toNether){return toNether?{x:Math.floor(x/8),z:Math.floor(z/8)}:{x:x*8,z:z*8};}
function slimeChunk(seed,cx,cz){let s=(BigInt(Math.trunc(seed))+BigInt(cx*cx)*0x4c1906n+BigInt(cx)*0x5ac0dbn+BigInt(cz*cz)*0x4307a7n+BigInt(cz)*0x5f24fn)^0x3ad8025fn;
 s=(s^0x5DEECE66Dn)&((1n<<48n)-1n);const next=b=>{s=(s*0x5DEECE66Dn+0xBn)&((1n<<48n)-1n);return Number(s>>(48n-BigInt(b)));};
 /* Java Random.nextInt(10) rejection path */
 let bits,val;do{bits=next(31);val=bits%10;}while(bits-val+9<0);return val===0;}
function heartGrid(size){const n=Math.max(5,Math.round(size)),rows=[];for(let y=0;y<n;y++){let row="";for(let x=0;x<n;x++){const u=(x+0.5)/n*2-1,v=1-(y+0.5)/n*2;const q=Math.pow(u*u+v*v-0.55,3)-u*u*Math.pow(v,3);row+=q<=0?"#":".";}rows.push(row);}return rows;}
const CAMELOT={ "C major":"8B","G major":"9B","D major":"10B","A major":"11B","E major":"12B","B major":"1B","F# major":"2B","Db major":"3B","Ab major":"4B","Eb major":"5B","Bb major":"6B","F major":"7B",
 "A minor":"8A","E minor":"9A","B minor":"10A","F# minor":"11A","C# minor":"12A","G# minor":"1A","D# minor":"2A","Bb minor":"3A","F minor":"4A","C minor":"5A","G minor":"6A","D minor":"7A"};
function camelotCode(key){return CAMELOT[key]||null;}
function camelotCompatible(code){const m=/^(\d{1,2})([AB])$/.exec(code||"");if(!m)return[];const n=+m[1],l=m[2],o=l==="A"?"B":"A";
 const wrap=v=>((v-1)%12+12)%12+1;return[code,wrap(n-1)+l,wrap(n+1)+l,n+o];}
function lineDistribution(entries){const total=entries.reduce((s,e)=>s+Math.max(0,+e.seconds||0),0);
 return entries.map(e=>({name:e.name,seconds:Math.max(0,+e.seconds||0),percent:total?Math.max(0,+e.seconds||0)/total*100:0})).sort((a,b)=>b.seconds-a.seconds);}
function cm360(dpi,sens,yaw){if(!dpi||!sens||!yaw)return 0;return 360/(dpi*sens*yaw)*2.54;}
function edpi(dpi,sens){return dpi*sens;}
function sensConvert(sens,yawFrom,yawTo){return yawTo?sens*yawFrom/yawTo:0;}
function discordTimestamp(epochSec,style){return "<t:"+Math.trunc(epochSec)+":"+(style||"F")+">";}
function ansiText(text,fg,bg,bold){const codes=[];if(bold)codes.push(1);if(fg!=null)codes.push(30+fg);if(bg!=null)codes.push(40+bg);
 return "```ansi\n\u001b["+codes.join(";")+"m"+text+"\u001b[0m\n```";}
function alternatingCase(text){let up=false;return [...String(text)].map(c=>{if(/[a-z]/i.test(c)){up=!up;return up?c.toUpperCase():c.toLowerCase();}return c;}).join("");}
function escapeHtml(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
function ogTags(o){const t=[];const add=(p,c)=>{if(c)t.push('<meta property="'+p+'" content="'+escapeHtml(c)+'">');};
 add("og:title",o.title);add("og:description",o.description);add("og:url",o.url);add("og:image",o.image);add("og:type",o.type||"website");
 if(o.title)t.push('<meta name="twitter:card" content="summary_large_image">');return t.join("\n");}
const NOTE_NAMES=["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"];
function noteName(midi){return NOTE_NAMES[((midi%12)+12)%12]+(Math.floor(midi/12)-1);}
function noteFreq(midi){return 440*Math.pow(2,(midi-69)/12);}
const INTERVALS=["Unison","Minor 2nd","Major 2nd","Minor 3rd","Major 3rd","Perfect 4th","Tritone","Perfect 5th","Minor 6th","Major 6th","Minor 7th","Major 7th","Octave"];
function blobPath(cx,cy,r,points,rng){rng=rng||Math.random;const pts=[];for(let i=0;i<points;i++){const a=i/points*Math.PI*2,rr=r*(0.65+rng()*0.5);pts.push([cx+Math.cos(a)*rr,cy+Math.sin(a)*rr]);}
 let d="M"+pts[0][0].toFixed(1)+","+pts[0][1].toFixed(1);
 for(let i=0;i<points;i++){const p0=pts[(i-1+points)%points],p1=pts[i],p2=pts[(i+1)%points],p3=pts[(i+2)%points];
  d+="C"+(p1[0]+(p2[0]-p0[0])/6).toFixed(1)+","+(p1[1]+(p2[1]-p0[1])/6).toFixed(1)+" "+(p2[0]-(p3[0]-p1[0])/6).toFixed(1)+","+(p2[1]-(p3[1]-p1[1])/6).toFixed(1)+" "+p2[0].toFixed(1)+","+p2[1].toFixed(1);}
 return d+"Z";}
function patternSVG(shape,size,color,bg){size=Math.max(8,size|0);let inner="";
 if(shape==="dots")inner='<circle cx="'+size/2+'" cy="'+size/2+'" r="'+size/5+'" fill="'+color+'"/>';
 else if(shape==="stripes")inner='<rect width="'+size/2+'" height="'+size+'" fill="'+color+'"/>';
 else if(shape==="cross")inner='<path d="M'+size/2+' 0V'+size+'M0 '+size/2+'H'+size+'" stroke="'+color+'" stroke-width="'+Math.max(1,size/10)+'"/>';
 else if(shape==="diamond")inner='<path d="M'+size/2+' 0L'+size+' '+size/2+'L'+size/2+' '+size+'L0 '+size/2+'Z" fill="'+color+'"/>';
 else inner='<rect x="'+size/4+'" y="'+size/4+'" width="'+size/2+'" height="'+size/2+'" fill="'+color+'"/>';
 return '<svg xmlns="http://www.w3.org/2000/svg" width="'+size*6+'" height="'+size*6+'"><defs><pattern id="p" width="'+size+'" height="'+size+'" patternUnits="userSpaceOnUse"><rect width="'+size+'" height="'+size+'" fill="'+bg+'"/>'+inner+'</pattern></defs><rect width="100%" height="100%" fill="url(#p)"/></svg>';}
function parseImageMeta(bytes){const out={segments:[]};if(bytes.length>8&&bytes[0]===0x89&&bytes[1]===0x50){out.format="PNG";let o=8;
  while(o+8<=bytes.length){const len=(bytes[o]<<24|bytes[o+1]<<16|bytes[o+2]<<8|bytes[o+3])>>>0;const type=String.fromCharCode(bytes[o+4],bytes[o+5],bytes[o+6],bytes[o+7]);out.segments.push(type+" ("+len+" bytes)");
   if(type==="IHDR"&&len>=8){out.width=(bytes[o+8]<<24|bytes[o+9]<<16|bytes[o+10]<<8|bytes[o+11])>>>0;out.height=(bytes[o+12]<<24|bytes[o+13]<<16|bytes[o+14]<<8|bytes[o+15])>>>0;out.bitDepth=bytes[o+16];out.colorType=bytes[o+17];}
   if(type==="tEXt"){const s=bytes.slice(o+8,o+8+Math.min(len,200));out.text=(out.text||[]).concat([[...s].map(c=>c>=32&&c<127?String.fromCharCode(c):":").join("")]);}
   o+=12+len;if(type==="IEND")break;}}
 else if(bytes.length>2&&bytes[0]===0xFF&&bytes[1]===0xD8){out.format="JPEG";let o=2;
  while(o+4<=bytes.length){if(bytes[o]!==0xFF)break;const marker=bytes[o+1];if(marker===0xD9||marker===0xDA){out.segments.push(marker===0xDA?"SOS (image data)":"EOI");break;}
   const len=(bytes[o+2]<<8)|bytes[o+3];out.segments.push("FF"+marker.toString(16).toUpperCase().padStart(2,"0")+" ("+len+" bytes)");
   if(marker>=0xC0&&marker<=0xCF&&marker!==0xC4&&marker!==0xC8&&marker!==0xCC){out.height=(bytes[o+5]<<8)|bytes[o+6];out.width=(bytes[o+7]<<8)|bytes[o+8];out.bitDepth=bytes[o+4];}
   if(marker===0xE1&&len>10&&String.fromCharCode(...bytes.slice(o+4,o+8))==="Exif")out.exif=parseExif(bytes,o+10,o+2+len);
   o+=2+len;}}
 else if(bytes.length>6&&String.fromCharCode(...bytes.slice(0,4))==="GIF8"){out.format="GIF";out.width=bytes[6]|bytes[7]<<8;out.height=bytes[8]|bytes[9]<<8;}
 else if(bytes.length>12&&String.fromCharCode(...bytes.slice(0,4))==="RIFF")out.format="WebP";
 else out.format="Unknown";
 return out;}
function parseExif(b,start,end){try{const le=b[start]===0x49;const u16=o=>le?b[o]|b[o+1]<<8:b[o]<<8|b[o+1];const u32=o=>le?(b[o]|b[o+1]<<8|b[o+2]<<16|b[o+3]<<24)>>>0:((b[o]<<24)|(b[o+1]<<16)|(b[o+2]<<8)|b[o+3])>>>0;
 const ifd=start+u32(start+4),n=u16(ifd),tags={0x010F:"Make",0x0110:"Model",0x0112:"Orientation",0x0132:"DateTime",0x013B:"Artist",0x010E:"Description"},out={};
 for(let i=0;i<n;i++){const e=ifd+2+i*12,tag=u16(e);if(!tags[tag])continue;const type=u16(e+2),cnt=u32(e+4);
  if(type===2){const off=cnt<=4?e+8:start+u32(e+8);let s="";for(let j=0;j<cnt&&off+j<end;j++){if(!b[off+j])break;s+=String.fromCharCode(b[off+j]);}out[tags[tag]]=s;}
  else if(type===3)out[tags[tag]]=u16(e+8);else if(type===4)out[tags[tag]]=u32(e+8);}
 return out;}catch(e){return{};}}
function parseMidi(bytes){const str=(o,n)=>String.fromCharCode(...bytes.slice(o,o+n));if(str(0,4)!=="MThd")throw new Error("Not a MIDI file");
 const u16=o=>bytes[o]<<8|bytes[o+1],u32=o=>((bytes[o]<<24)|(bytes[o+1]<<16)|(bytes[o+2]<<8)|bytes[o+3])>>>0;
 const format=u16(8),ntracks=u16(10),division=u16(12);let o=14;const notes=[];let tempo=500000;
 for(let t=0;t<ntracks&&o+8<=bytes.length;t++){if(str(o,4)!=="MTrk")break;const len=u32(o+4);let p=o+8;const end=p+len;let tick=0,status=0;const active={};
  const vlq=()=>{let v=0;while(p<end){const c=bytes[p++];v=(v<<7)|(c&0x7f);if(!(c&0x80))break;}return v;};
  while(p<end){tick+=vlq();let st=bytes[p];if(st&0x80){status=st;p++;}else st=status;
   if(st===0xFF){const type=bytes[p++],l=vlq();if(type===0x51&&l===3)tempo=(bytes[p]<<16)|(bytes[p+1]<<8)|bytes[p+2];p+=l;}
   else if(st===0xF0||st===0xF7){p+=vlq();}
   else{const hi=st&0xF0,ch=st&0x0F;const d1=bytes[p++];const d2=(hi===0xC0||hi===0xD0)?0:bytes[p++];
    if(hi===0x90&&d2>0)active[ch+":"+d1]={tick,note:d1,vel:d2,channel:ch};
    if(hi===0x80||(hi===0x90&&d2===0)){const a=active[ch+":"+d1];if(a){notes.push({note:a.note,start:a.tick,duration:Math.max(1,tick-a.tick),velocity:a.vel,channel:ch});delete active[ch+":"+d1];}}}}
  o=end;}
 notes.sort((a,b)=>a.start-b.start);return{format,tracks:ntracks,division,tempo,notes};}
function weightedPick(items,rng){const total=items.reduce((s,i)=>s+Math.max(0,i.weight),0);if(!total)return null;let r=(rng||Math.random)()*total;
 for(const i of items){r-=Math.max(0,i.weight);if(r<0)return i;}return items[items.length-1];}
function tapBpm(times){if(times.length<2)return 0;const span=times[times.length-1]-times[0];return span>0?60000*(times.length-1)/span:0;}
function formatTime(ms){const s=Math.floor(ms/1000);return Math.floor(s/60)+":"+String(s%60).padStart(2,"0")+"."+String(Math.floor(ms%1000/10)).padStart(2,"0");}

/* ---------- pure helpers: convert/rotate/split/favicon/audio/pdf (Node-tested) ---------- */
function rotatedBounds(w,h,deg){const r=(+deg||0)*Math.PI/180,c=Math.abs(Math.cos(r)),sn=Math.abs(Math.sin(r));
 return{width:Math.max(1,Math.round(w*c+h*sn)),height:Math.max(1,Math.round(w*sn+h*c))};}
function resizeFit(w,h,tw,th,keep){tw=clamp(Math.round(+tw)||w,1,8000);th=clamp(Math.round(+th)||h,1,8000);
 if(!keep)return{width:tw,height:th};const sc=Math.min(tw/w,th/h);
 return{width:Math.max(1,Math.round(w*sc)),height:Math.max(1,Math.round(h*sc))};}
function capPixels(w,h,maxPx){if(w*h<=maxPx)return{width:w,height:h,capped:false};
 const sc=Math.sqrt(maxPx/(w*h));return{width:Math.max(1,Math.floor(w*sc)),height:Math.max(1,Math.floor(h*sc)),capped:true};}
function splitTiles(w,h,rows,cols){rows=clamp(Math.round(rows)||1,1,20);cols=clamp(Math.round(cols)||1,1,20);const out=[];
 for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const x=Math.round(c*w/cols),y=Math.round(r*h/rows);
  out.push({row:r,col:c,x:x,y:y,width:Math.round((c+1)*w/cols)-x,height:Math.round((r+1)*h/rows)-y});}return out;}
function watermarkPos(w,h,tw,th,pos,margin){const m=margin==null?Math.round(w*0.03):margin;
 const x=pos==="tl"||pos==="bl"?m:pos==="center"?(w-tw)/2:w-tw-m;
 const y=pos==="tl"||pos==="tr"?m:pos==="center"?(h-th)/2:h-th-m;return{x:Math.round(x),y:Math.round(y)};}
function sniffImageMime(b){const eq=(o,a)=>a.every((v,i)=>b[o+i]===v);
 if(eq(0,[0x89,0x50,0x4E,0x47]))return"image/png";
 if(eq(0,[0xFF,0xD8,0xFF]))return"image/jpeg";
 if(eq(0,[0x47,0x49,0x46,0x38]))return"image/gif";
 if(eq(0,[0x52,0x49,0x46,0x46])&&eq(8,[0x57,0x45,0x42,0x50]))return"image/webp";
 if(eq(0,[0x42,0x4D]))return"image/bmp";
 const head=String.fromCharCode(...b.slice(0,256)).trimStart();
 if(head.startsWith("<")&&head.includes("<svg"))return"image/svg+xml";
 return"application/octet-stream";}
function parseBase64Image(input){let s=String(input||"").trim(),mime=null;
 const m=/^data:([^;,]+)?(;base64)?,([\s\S]*)$/i.exec(s);
 if(m){if(!m[2])throw new Error("That data URI is not base64-encoded.");mime=(m[1]||"").toLowerCase()||null;s=m[3];}
 s=s.replace(/\s+/g,"");
 if(!s)throw new Error("Paste a base64 string first.");
 if(!/^[A-Za-z0-9+/]+={0,2}$/.test(s))throw new Error("That does not look like base64 (bad characters).");
 while(s.length%4)s+="=";
 let bin;try{bin=atob(s);}catch(e){throw new Error("Base64 decoding failed — the string may be truncated.");}
 const bytes=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
 if(!mime)mime=sniffImageMime(bytes);
 const ext={"image/png":"png","image/jpeg":"jpg","image/gif":"gif","image/webp":"webp","image/bmp":"bmp","image/svg+xml":"svg"}[mime]||"bin";
 return{mime:mime,bytes:bytes,ext:ext};}
function buildIco(pngs){if(!pngs.length)throw new Error("No PNG sizes to pack.");
 const head=6+16*pngs.length;let total=head;pngs.forEach(p=>total+=p.bytes.length);
 const out=new Uint8Array(total),v=new DataView(out.buffer);
 v.setUint16(0,0,true);v.setUint16(2,1,true);v.setUint16(4,pngs.length,true);
 let off=head;pngs.forEach((p,i)=>{const e=6+16*i;
  out[e]=p.size>=256?0:p.size;out[e+1]=p.size>=256?0:p.size;out[e+2]=0;out[e+3]=0;
  v.setUint16(e+4,1,true);v.setUint16(e+6,32,true);
  v.setUint32(e+8,p.bytes.length,true);v.setUint32(e+12,off,true);
  out.set(p.bytes,off);off+=p.bytes.length;});
 return out;}
function trimRange(duration,start,end){duration=Math.max(0,+duration||0);
 const a=clamp(+start||0,0,duration);
 const b=(end==null||end==="")?duration:clamp(+end,0,duration);
 return{start:a,end:b,duration:Math.max(0,b-a),valid:b>a};}
function encodeWav(channels,sampleRate){const ch=Math.min(2,channels.length),frames=channels[0].length;
 const len=44+frames*ch*2,out=new Uint8Array(len),v=new DataView(out.buffer);
 const ws=(o,str)=>{for(let i=0;i<str.length;i++)out[o+i]=str.charCodeAt(i);};
 ws(0,"RIFF");v.setUint32(4,len-8,true);ws(8,"WAVEfmt ");v.setUint32(16,16,true);
 v.setUint16(20,1,true);v.setUint16(22,ch,true);v.setUint32(24,sampleRate,true);
 v.setUint32(28,sampleRate*ch*2,true);v.setUint16(32,ch*2,true);v.setUint16(34,16,true);
 ws(36,"data");v.setUint32(40,len-44,true);let o=44;
 for(let i=0;i<frames;i++)for(let c=0;c<ch;c++){v.setInt16(o,clamp(channels[c][i],-1,1)*32767,true);o+=2;}
 return out;}
function latin1(bytes){let s="";for(let i=0;i<bytes.length;i+=32768)
 s+=String.fromCharCode(...bytes.subarray(i,i+32768));return s;}
function buildPdfFromJpegs(images,opts){opts=opts||{};if(!images.length)throw new Error("No images.");
 const margin=opts.margin==null?36:opts.margin,fit=opts.page==="fit";
 const pw=opts.pageWidth||595,ph=opts.pageHeight||842;
 const chunks=[],offsets={};let length=0;
 const push=b=>{chunks.push(b);length+=b.length;};
 const pushStr=str=>{const b=new Uint8Array(str.length);
  for(let i=0;i<str.length;i++)b[i]=str.charCodeAt(i)&0xff;push(b);};
 const obj=(id,body)=>{offsets[id]=length;pushStr(id+" 0 obj\n");body();pushStr("\nendobj\n");};
 pushStr("%PDF-1.4\n%\xe2\xe3\xcf\xd3\n");
 const pageIds=images.map((_,i)=>3+i*3);
 obj(1,()=>pushStr("<< /Type /Catalog /Pages 2 0 R >>"));
 obj(2,()=>pushStr("<< /Type /Pages /Kids ["+pageIds.map(id=>id+" 0 R").join(" ")+
  "] /Count "+images.length+" >>"));
 images.forEach((im,i)=>{const pid=pageIds[i],cid=pid+1,xid=pid+2;
  const W=fit?im.width:pw,H=fit?im.height:ph;
  const sc=fit?1:Math.min((W-2*margin)/im.width,(H-2*margin)/im.height);
  const dw=im.width*sc,dh=im.height*sc,x=(W-dw)/2,y=(H-dh)/2;
  const content="q "+dw.toFixed(2)+" 0 0 "+dh.toFixed(2)+" "+x.toFixed(2)+" "+y.toFixed(2)+
   " cm /Im"+i+" Do Q";
  obj(pid,()=>pushStr("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 "+W+" "+H+
   "] /Resources << /XObject << /Im"+i+" "+xid+" 0 R >> >> /Contents "+cid+" 0 R >>"));
  obj(cid,()=>{pushStr("<< /Length "+content.length+" >>\nstream\n"+content+"\nendstream");});
  obj(xid,()=>{pushStr("<< /Type /XObject /Subtype /Image /Width "+im.width+" /Height "+im.height+
   " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length "+im.jpeg.length+
   " >>\nstream\n");push(im.jpeg);pushStr("\nendstream");});});
 const count=3+images.length*3,xrefAt=length;
 pushStr("xref\n0 "+count+"\n0000000000 65535 f \n");
 for(let id=1;id<count;id++)pushStr(String(offsets[id]).padStart(10,"0")+" 00000 n \n");
 pushStr("trailer\n<< /Size "+count+" /Root 1 0 R >>\nstartxref\n"+xrefAt+"\n%%EOF\n");
 const out=new Uint8Array(length);let o=0;chunks.forEach(c=>{out.set(c,o);o+=c.length;});
 return out;}
function decodePdfBytes(bytes){
 if(bytes[0]===0xFE&&bytes[1]===0xFF){let s="";
  for(let i=2;i+1<bytes.length;i+=2)s+=String.fromCharCode(bytes[i]<<8|bytes[i+1]);return s;}
 return bytes.map(b=>String.fromCharCode(b)).join("");}
function decodePdfString(raw){const bytes=[];
 for(let i=0;i<raw.length;i++){const c=raw[i];
  if(c==="\\"){const n=raw[++i];
   if(n==="n")bytes.push(10);else if(n==="r")bytes.push(13);else if(n==="t")bytes.push(9);
   else if(n>="0"&&n<="7"){let oct=n;for(let k=0;k<2&&raw[i+1]>="0"&&raw[i+1]<="7";k++)oct+=raw[++i];
    bytes.push(parseInt(oct,8)&0xff);}
   else if(n!=null)bytes.push(n.charCodeAt(0)&0xff);}
  else bytes.push(c.charCodeAt(0)&0xff);}
 return decodePdfBytes(bytes);}
function parsePdfMetadata(bytes){const text=latin1(bytes);
 const out={version:null,pages:0,encrypted:/\/Encrypt\b/.test(text),
  objectStreams:/\/ObjStm\b/.test(text),info:{},infoFound:false};
 const vm=/^%PDF-([\d.]+)/.exec(text);if(vm)out.version=vm[1];
 out.pages=(text.match(/\/Type\s*\/Page(?![a-zA-Z])/g)||[]).length;
 const ref=/\/Info\s+(\d+)\s+\d+\s+R/.exec(text);
 if(ref){const om=new RegExp("(?:^|\\n)"+ref[1]+"\\s+\\d+\\s+obj([\\s\\S]*?)endobj").exec(text);
  if(om){out.infoFound=true;const dict=om[1];
   ["Title","Author","Subject","Keywords","Creator","Producer","CreationDate","ModDate"].forEach(k=>{
    const lit=new RegExp("/"+k+"\\s*\\(((?:\\\\.|[^\\\\()])*)\\)").exec(dict);
    const hex=new RegExp("/"+k+"\\s*<([0-9A-Fa-f\\s]+)>").exec(dict);
    if(lit)out.info[k]=decodePdfString(lit[1]);
    else if(hex){const clean=hex[1].replace(/\s+/g,""),hb=[];
     for(let i=0;i+1<clean.length;i+=2)hb.push(parseInt(clean.substr(i,2),16));
     out.info[k]=decodePdfBytes(hb);}});
   const tr=/\/Trapped\s*\/(True|False|Unknown)/.exec(dict);
   if(tr)out.info.Trapped=tr[1];}}
 return out;}

/* ---------- DOM helpers (browser only) ---------- */
function h(tag,attrs,children){return TB.el(tag,attrs||{},children||[]);}
function inp(type,val,extra){const e=h("input",Object.assign({type:type||"text"},extra||{}));if(val!=null)e.value=val;return e;}
function sel(opts,val){const s=h("select",{},opts.map(o=>h("option",{value:o[0],text:o[1]})));if(val!=null)s.value=val;return s;}
function rng(min,max,val,step){const e=inp("range",val,{min:min,max:max,step:step||1});e.style.width="100%";return e;}
function num(val,step,min,max){const e=inp("number",val,{step:step||1});if(min!=null)e.min=min;if(max!=null)e.max=max;e.style.width="110px";return e;}
function area(ph,rows,val){const e=h("textarea",{placeholder:ph||"",rows:rows||5});e.style.width="100%";e.style.boxSizing="border-box";if(val)e.value=val;return e;}
function mkCanvas(w,hh){const c=h("canvas",{width:w,height:hh});c.style.maxWidth="100%";c.style.height="auto";c.style.display="block";c.style.margin="8px 0";return c;}
function dlCanvas(c,name){c.toBlob(b=>{if(b)TB.download(name||"image.png",b,b.type);},"image/png");}
function fileBtn(accept,label,cb,multiple){const f=inp("file",null,{accept:accept});if(multiple)f.multiple=true;f.style.maxWidth="100%";
 f.addEventListener("change",()=>{if(f.files.length)cb(multiple?[...f.files]:f.files[0]);});return TB.field(label||"Choose file (stays on your device)",f);}
function loadImg(file,cb){const url=URL.createObjectURL(file),img=new Image();img.onload=()=>cb(img,url);img.onerror=()=>alert("Could not read that image.");img.src=url;}
function drawCover(ctx,img,x,y,w,hh,zoom,ox,oy){zoom=zoom||1;const s=Math.max(w/img.width,hh/img.height)*zoom,dw=img.width*s,dh=img.height*s;
 ctx.drawImage(img,x+(w-dw)/2+(ox||0),y+(hh-dh)/2+(oy||0),dw,dh);}
function vignette(ctx,w,hh,strength){const g=ctx.createRadialGradient(w/2,hh/2,Math.min(w,hh)*0.35,w/2,hh/2,Math.max(w,hh)*0.75);
 g.addColorStop(0,"rgba(0,0,0,0)");g.addColorStop(1,"rgba(0,0,0,"+strength+")");ctx.fillStyle=g;ctx.fillRect(0,0,w,hh);}
function grain(ctx,w,hh,amount){const id=ctx.getImageData(0,0,w,hh),d=id.data;for(let i=0;i<d.length;i+=4){const n=(Math.random()-0.5)*amount;d[i]+=n;d[i+1]+=n;d[i+2]+=n;}ctx.putImageData(id,0,0);}
function swatch(hex,label){const b=TB.button((label?label+" ":"")+hex,()=>TB.copy(hex,b));b.style.background=hex;b.style.color="#fff";b.style.textShadow="0 1px 2px #000";return b;}
function onAll(els,fn){els.forEach(e=>{e.addEventListener("input",fn);e.addEventListener("change",fn);});fn();}
let AC=null;function audioCtx(){if(!AC)AC=new (window.AudioContext||window.webkitAudioContext)();if(AC.state==="suspended")AC.resume();return AC;}
function tone(freq,dur,type,when,vol){const ac=audioCtx(),o=ac.createOscillator(),g=ac.createGain(),t=when||ac.currentTime;
 o.type=type||"sine";o.frequency.value=freq;g.gain.setValueAtTime(vol||0.18,t);g.gain.exponentialRampToValueAtTime(0.001,t+(dur||0.6));
 o.connect(g).connect(ac.destination);o.start(t);o.stop(t+(dur||0.6)+0.05);return o;}
function noiseBurst(dur,filterFreq,type,vol,when){const ac=audioCtx(),t=when||ac.currentTime,len=ac.sampleRate*(dur||0.15),buf=ac.createBuffer(1,len,ac.sampleRate),d=buf.getChannelData(0);
 for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*(1-i/len);const src=ac.createBufferSource();src.buffer=buf;
 const f=ac.createBiquadFilter();f.type=type||"highpass";f.frequency.value=filterFreq||6000;const g=ac.createGain();g.gain.value=vol||0.25;
 src.connect(f).connect(g).connect(ac.destination);src.start(t);}
function wavBlob(buffer){const chans=[];for(let c=0;c<Math.min(2,buffer.numberOfChannels);c++)
 chans.push(buffer.getChannelData(c));
 return new Blob([encodeWav(chans,buffer.sampleRate)],{type:"audio/wav"});}
/* ---------- image engine ---------- */
function mountImage(root,tool){const cfg=tool.config||{},mode=cfg.mode||"filters";
 if(mode==="base64in")return mountBase64Image(root);
 let img=null,file=null,lastBlob=null,lastName="image.png",batchFiles=[],renderSeq=0;
 const canvas=mkCanvas(800,500),info=TB.note("Choose an image to start. It never leaves your device."),extra=h("div");
 const out=TB.output();
 const ctl={};
 function addCtl(key,label,el){ctl[key]=el;root.appendChild(TB.field(label,el));return el;}
 root.appendChild(fileBtn(cfg.accept||(mode==="svg2png"?"image/svg+xml,.svg":"image/*"),cfg.fromLabel||"Image file",f=>{file=f;loadImg(f,(im)=>{img=im;
   if(mode==="resize"){ctl.w.value=im.width;ctl.h.value=im.height;}
   info.textContent=f.name+" — "+im.width+"×"+im.height+" px, "+(f.size/1024).toFixed(1)+" KB, "+(f.type||"unknown type");render();});}));
 root.appendChild(info);
 const filterPresets={none:[100,100,100,0,0,0,0,0],vivid:[105,115,140,0,0,0,0,0],mono:[100,110,0,100,0,0,0,0],warm:[103,105,115,0,45,0,0,0],cool:[100,105,110,0,0,-15,0,0],fade:[110,85,80,0,20,0,0,0],noir:[95,140,0,100,0,0,0,0],invert:[100,100,100,0,0,0,0,100]};
 if(mode==="resize"||mode==="thumb"){addCtl("w","Width (px)",num(mode==="thumb"?200:800));addCtl("h","Height (px)",num(mode==="thumb"?230:600));
  addCtl("keep","Keep aspect ratio",sel([["1","Yes"],["0","No"]],"1"));
  if(mode==="resize"){addCtl("fmt","Output format",sel([["image/png","PNG"],["image/jpeg","JPEG"],["image/webp","WebP"]],"image/png"));
   addCtl("q","Quality % (JPEG/WebP)",rng(10,100,90));}
  if(mode==="thumb")addCtl("preset","Preset size",sel([["200x230","200×230 (thumb impression)"],["300x300","300×300"],["413x531","413×531 (passport-ish)"],["600x600","600×600"]],"200x230"));}
 if(mode==="crop"){["x","y","w","h"].forEach((k,i)=>addCtl(k,["Left %","Top %","Width %","Height %"][i],rng(0,100,[0,0,100,100][i])));}
 if(mode==="filters"||mode==="instagram"){addCtl("preset","Preset",sel(Object.keys(filterPresets).map(k=>[k,k[0].toUpperCase()+k.slice(1)]),"none"));
  [["bright","Brightness %",50,150,100],["contrast","Contrast %",50,150,100],["sat","Saturation %",0,200,100],["gray","Grayscale %",0,100,0],["sepia","Sepia %",0,100,0],["hue","Hue rotate °",-180,180,0],["blur","Blur px",0,10,0],["invert","Invert %",0,100,0]]
  .forEach(a=>addCtl(a[0],a[1],rng(a[2],a[3],a[4])));}
 if(mode==="preset"){addCtl("strength","Effect strength %",rng(0,100,70));addCtl("stamp","Date stamp text",inp("text",new Date().toISOString().slice(0,10)));}
 if(mode==="compress"){addCtl("kb","Target size (KB)",num(100));addCtl("fmt","Format",sel([["image/jpeg","JPEG"],["image/webp","WebP"]],"image/jpeg"));}
 if(mode==="convert"||mode==="removeMeta"||mode==="svg2png"){
  const fmts=[["image/png","PNG"],["image/jpeg","JPEG"],["image/webp","WebP"]];
  addCtl("fmt","Output format",sel(cfg.to?fmts.filter(f=>f[0]===cfg.to):fmts,cfg.to||(mode==="svg2png"?"image/png":"image/jpeg")));
  if(cfg.to!=="image/png")addCtl("q","Quality % (JPEG/WebP)",rng(10,100,90));
  if(cfg.to==="image/jpeg"||!cfg.to)addCtl("bg","Background where transparent (JPEG)",inp("color","#ffffff"));
  if(mode==="svg2png"){addCtl("w","Width (px)",num(1024));addCtl("h","Height (px)",num(1024));}}
 if(mode==="datestamp"){addCtl("text","Stamp text",inp("text",new Date().toLocaleDateString()));addCtl("pos","Position",sel([["br","Bottom right"],["bl","Bottom left"],["tr","Top right"],["tl","Top left"]],"br"));
  addCtl("color","Color",inp("color","#ff9d00"));addCtl("size","Size %",rng(2,12,5));}
 if(mode==="censor"){["x","y","w","h"].forEach((k,i)=>addCtl(k,["Left %","Top %","Width %","Height %"][i],rng(0,100,[30,30,40,40][i])));
  addCtl("how","Style",sel([["pixel","Pixelate"],["blur","Blur"],["black","Black box"]],"pixel"));root.appendChild(TB.note("Tip: drag on the image to set the censored area."));}
 if(mode==="screenshot"){addCtl("pad","Padding px",num(48));addCtl("bg","Background",inp("color","#20242e"));addCtl("radius","Corner radius",rng(0,60,18));addCtl("caption","Caption (optional)",inp("text",""));}
 if(mode==="profile"||mode==="highlight"||mode==="sticker"){addCtl("zoom","Zoom %",rng(50,300,100));addCtl("ox","Move X",rng(-400,400,0));addCtl("oy","Move Y",rng(-400,400,0));
  addCtl("bg","Background / ring color",inp("color",mode==="highlight"?"#e8b13a":"#ffffff"));
  if(mode==="highlight")addCtl("label","Label text (optional)",inp("text",""));
  if(mode==="sticker")addCtl("border","White border px",rng(0,60,18));}
 if(mode==="grid"){addCtl("rows","Rows",num(3,1,1,10));addCtl("cols","Columns",num(3,1,1,10));}
 if(mode==="polaroid"||mode==="photocard"){addCtl("caption","Caption",inp("text",mode==="photocard"?"★":""));addCtl("bg","Frame color",inp("color","#ffffff"));}
 if(mode==="thumbnail"){addCtl("title","Title text",inp("text","My video title"));addCtl("color","Text color",inp("color","#ffffff"));}
 if(mode==="rotate"){addCtl("angle","Angle (degrees, clockwise)",rng(-180,180,90));
  addCtl("bg","Corner background",inp("color","#ffffff"));
  addCtl("transparent","Corners",sel([["1","Transparent (PNG)"],["0","Fill with background color"]],"1"));}
 if(mode==="flip"){addCtl("dir","Flip",sel([["h","Horizontal (mirror left-right)"],["v","Vertical (upside down)"],["both","Both"]],"h"));}
 if(mode==="watermark"){addCtl("text","Watermark text",inp("text","© your name"));
  addCtl("pos","Position",sel([["br","Bottom right"],["bl","Bottom left"],["tr","Top right"],["tl","Top left"],["center","Center"],["tile","Tiled across the image"]],"br"));
  addCtl("opacity","Opacity %",rng(5,100,45));addCtl("size","Text size % of width",rng(2,20,6));
  addCtl("color","Color",inp("color","#ffffff"));}
 if(mode==="split"){addCtl("rows","Rows",num(2,1,1,20));addCtl("cols","Columns",num(2,1,1,20));}
 if(mode==="compress")root.appendChild(TB.note("Works at your image's full resolution — no silent 1600 px cap. If the KB target is unreachable at full size, dimensions shrink step by step and the result line says the final size."));
 root.appendChild(canvas);root.appendChild(extra);
 const dlBtn=TB.button("Download result",()=>{if(lastBlob)TB.download(lastName,lastBlob,lastBlob.type);else dlCanvas(canvas,lastName);},true);
 root.appendChild(TB.row(dlBtn));
 if(mode==="base64"||mode==="metadata"||mode==="favicon"){root.appendChild(out.root);}
 if(mode==="resize"||mode==="compress"){
  root.append(TB.note("Batch: apply the same settings to several images. Each result downloads as its own file — your browser may ask you to allow multiple downloads."),
   fileBtn("image/*","Batch images",fs=>{batchFiles=fs;info.textContent=fs.length+" batch image(s) ready.";},true),
   TB.button("Process batch & download each",runBatch));}
 function canvasBlob(c,fmt,q){return new Promise(r=>c.toBlob(r,fmt,q));}
 function loadImgP(f){return new Promise((res,rej)=>{const u=URL.createObjectURL(f),im=new Image();
  im.onload=()=>res(im);im.onerror=rej;im.src=u;});}
 async function compressToTarget(src,target,fmt){let scale=1;
  while(scale>0.12){const c=document.createElement("canvas");
   c.width=Math.max(1,Math.round(src.width*scale));c.height=Math.max(1,Math.round(src.height*scale));
   const x=c.getContext("2d");x.fillStyle="#ffffff";x.fillRect(0,0,c.width,c.height);
   x.drawImage(src,0,0,c.width,c.height);
   let lo=0.05,hi=0.95,best=null;
   for(let t=0;t<11&&hi-lo>0.02;t++){const q=(lo+hi)/2,b=await canvasBlob(c,fmt,q);
    if(b&&b.size<=target){best={blob:b,q:q,canvas:c,scale:scale};lo=q;}else hi=q;}
   if(best)return best;scale*=0.7;}
  return null;}
 async function runBatch(){if(!batchFiles.length)return alert("Choose batch images first.");
  let done=0;
  for(const f of batchFiles){try{const im=await loadImgP(f),base=f.name.replace(/\.[^.]+$/,"");
    if(mode==="resize"){const d=resizeFit(im.width,im.height,+ctl.w.value,+ctl.h.value,ctl.keep.value==="1");
     const c=document.createElement("canvas");c.width=d.width;c.height=d.height;
     const x=c.getContext("2d");if(ctl.fmt.value==="image/jpeg"){x.fillStyle="#ffffff";x.fillRect(0,0,d.width,d.height);}
     x.drawImage(im,0,0,d.width,d.height);
     const b=await canvasBlob(c,ctl.fmt.value,+ctl.q.value/100);
     TB.download(base+"-resized."+(ctl.fmt.value==="image/jpeg"?"jpg":ctl.fmt.value.split("/")[1]),b,b.type);}
    else{const cap=capPixels(im.width,im.height,40000000),c=document.createElement("canvas");
     c.width=cap.width;c.height=cap.height;c.getContext("2d").drawImage(im,0,0,cap.width,cap.height);
     const r=await compressToTarget(c,(+ctl.kb.value||100)*1024,ctl.fmt.value);
     if(r)TB.download(base+"-compressed."+(ctl.fmt.value==="image/jpeg"?"jpg":"webp"),r.blob,r.blob.type);
     else info.textContent=f.name+": could not reach the target, skipped.";}
    done++;info.textContent="Batch: "+done+"/"+batchFiles.length+" done.";
    await new Promise(r=>setTimeout(r,350));
   }catch(e){info.textContent=f.name+": could not be read, skipped.";}}}
 function filterStr(){if(mode==="filters"||mode==="instagram"){const p=filterPresets[ctl.preset.value];
   if(ctl.preset.dataset.applied!==ctl.preset.value){["bright","contrast","sat","gray","sepia","hue","blur","invert"].forEach((k,i)=>ctl[k].value=p[i]);ctl.preset.dataset.applied=ctl.preset.value;}
   return "brightness("+ctl.bright.value+"%) contrast("+ctl.contrast.value+"%) saturate("+ctl.sat.value+"%) grayscale("+ctl.gray.value+"%) sepia("+ctl.sepia.value+"%) hue-rotate("+ctl.hue.value+"deg) blur("+ctl.blur.value+"px) invert("+ctl.invert.value+"%)";}
  if(mode==="preset"){const s=+ctl.strength.value/100,kind=tool.config.preset;
   if(kind==="digicam")return "contrast("+(100+25*s)+"%) saturate("+(100+35*s)+"%) brightness("+(100+6*s)+"%)";
   if(kind==="disposable")return "contrast("+(100+15*s)+"%) saturate("+(100+45*s)+"%) sepia("+(35*s)+"%) brightness("+(100+4*s)+"%)";}
  return "none";}
 function baseDraw(maxW){const scale=Math.min(1,(maxW||1400)/img.width);canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);
  const ctx=canvas.getContext("2d");ctx.filter=filterStr();ctx.drawImage(img,0,0,canvas.width,canvas.height);ctx.filter="none";return ctx;}
 function render(){if(!img)return;lastBlob=null;extra.replaceChildren();
  const ctx0=canvas.getContext("2d");
  if(mode==="resize"||mode==="thumb"){if(mode==="thumb"&&ctl.preset.dataset.v!==ctl.preset.value){const[a,b]=ctl.preset.value.split("x");ctl.w.value=a;ctl.h.value=b;ctl.preset.dataset.v=ctl.preset.value;}
   const d=resizeFit(img.width,img.height,+ctl.w.value,+ctl.h.value,ctl.keep.value==="1");
   canvas.width=d.width;canvas.height=d.height;
   if(mode==="resize"&&ctl.fmt.value==="image/jpeg"){ctx0.fillStyle="#ffffff";ctx0.fillRect(0,0,d.width,d.height);}
   ctx0.drawImage(img,0,0,d.width,d.height);
   info.textContent="Output: "+d.width+"×"+d.height+" px (from "+img.width+"×"+img.height+")";
   if(mode==="resize"){const seq=++renderSeq;
    canvas.toBlob(b=>{if(seq!==renderSeq||!b)return;lastBlob=b;
     lastName="resized."+(ctl.fmt.value==="image/jpeg"?"jpg":ctl.fmt.value.split("/")[1]);
     info.textContent="Output: "+d.width+"×"+d.height+" px, "+(b.size/1024).toFixed(1)+" KB (from "+img.width+"×"+img.height+")";},
     ctl.fmt.value,+ctl.q.value/100);}
   return;}
  if(mode==="crop"){const x=img.width*ctl.x.value/100,y=img.height*ctl.y.value/100,w=img.width*ctl.w.value/100,hh=img.height*ctl.h.value/100;
   canvas.width=Math.max(1,w);canvas.height=Math.max(1,hh);ctx0.drawImage(img,x,y,w,hh,0,0,canvas.width,canvas.height);return;}
  if(mode==="convert"||mode==="removeMeta"||mode==="svg2png"){let w=img.width,hh=img.height;
   if(mode==="svg2png"){w=+ctl.w.value||1024;hh=+ctl.h.value||1024;}
   canvas.width=w;canvas.height=hh;if(ctl.fmt.value==="image/jpeg"){ctx0.fillStyle=ctl.bg?ctl.bg.value:"#ffffff";ctx0.fillRect(0,0,w,hh);}
   ctx0.drawImage(img,0,0,w,hh);
   canvas.toBlob(b=>{lastBlob=b;lastName="image."+(ctl.fmt.value.split("/")[1]==="jpeg"?"jpg":ctl.fmt.value.split("/")[1]);
     info.textContent=(mode==="removeMeta"?"Re-encoded without metadata. ":"")+"Output "+w+"×"+hh+", "+(b.size/1024).toFixed(1)+" KB";},ctl.fmt.value,ctl.q?+ctl.q.value/100:undefined);return;}
  if(mode==="compress"){const seq=++renderSeq;
   const cap=capPixels(img.width,img.height,40000000);
   canvas.width=cap.width;canvas.height=cap.height;ctx0.drawImage(img,0,0,cap.width,cap.height);
   const warn=cap.capped?"Note: "+img.width+"×"+img.height+" is over 40 megapixels, so this runs at "+cap.width+"×"+cap.height+" to keep your browser alive. ":"";
   info.textContent=warn+"Compressing at "+cap.width+"×"+cap.height+"…";
   compressToTarget(canvas,(+ctl.kb.value||100)*1024,ctl.fmt.value).then(r=>{
    if(seq!==renderSeq)return;
    if(!r){info.textContent=warn+"Could not reach that target even after shrinking; try a larger KB value.";return;}
    lastBlob=r.blob;lastName="compressed."+(ctl.fmt.value==="image/jpeg"?"jpg":"webp");
    canvas.width=r.canvas.width;canvas.height=r.canvas.height;
    canvas.getContext("2d").drawImage(r.canvas,0,0);
    info.textContent=warn+"Result: "+(r.blob.size/1024).toFixed(1)+" KB at quality "+Math.round(r.q*100)+
     "%, "+r.canvas.width+"×"+r.canvas.height+" px"+
     (r.scale<1?" (dimensions reduced to "+Math.round(r.scale*100)+"% to hit the target)":" (full dimensions kept)");});
   return;}
  if(mode==="profile"||mode==="highlight"||mode==="sticker"){const S=mode==="sticker"?512:800;canvas.width=S;canvas.height=S;const ctx=ctx0;
   if(mode==="sticker"){ctx.clearRect(0,0,S,S);const b=+ctl.border.value;ctx.fillStyle="#fff";
     ctx.beginPath();ctx.roundRect(8,8,S-16,S-16,60);ctx.fill();
     ctx.save();ctx.beginPath();ctx.roundRect(8+b,8+b,S-16-2*b,S-16-2*b,48);ctx.clip();
     drawCover(ctx,img,8+b,8+b,S-16-2*b,S-16-2*b,+ctl.zoom.value/100,+ctl.ox.value,+ctl.oy.value);ctx.restore();}
   else{ctx.fillStyle=ctl.bg.value;ctx.fillRect(0,0,S,S);ctx.save();ctx.beginPath();
     ctx.arc(S/2,S/2,S/2-(mode==="highlight"?26:0),0,7);ctx.clip();
     drawCover(ctx,img,0,0,S,S,+ctl.zoom.value/100,+ctl.ox.value,+ctl.oy.value);ctx.restore();
     if(mode==="highlight"){ctx.strokeStyle=ctl.bg.value;ctx.lineWidth=14;ctx.beginPath();ctx.arc(S/2,S/2,S/2-14,0,7);ctx.stroke();
       if(ctl.label.value){ctx.fillStyle="#222";ctx.font="bold 44px sans-serif";ctx.textAlign="center";ctx.fillText(ctl.label.value,S/2,S-8);}}}
   return;}
  if(mode==="polaroid"||mode==="photocard"){const W=800,H=mode==="polaroid"?980:1100;canvas.width=W;canvas.height=H;const ctx=ctx0;
   ctx.fillStyle=ctl.bg.value;ctx.fillRect(0,0,W,H);drawCover(ctx,img,40,40,W-80,H-190);
   ctx.fillStyle="#222";ctx.font=(mode==="photocard"?"bold 54px":"italic 48px")+" sans-serif";ctx.textAlign="center";
   ctx.fillText(ctl.caption.value,W/2,H-55);return;}
  if(mode==="thumbnail"){canvas.width=1280;canvas.height=720;const ctx=ctx0;drawCover(ctx,img,0,0,1280,720);
   ctx.fillStyle="rgba(0,0,0,0.45)";ctx.fillRect(0,520,1280,200);ctx.fillStyle=ctl.color.value;
   ctx.font="bold 72px sans-serif";ctx.textAlign="left";wrapText(ctx,ctl.title.value,48,600,1180,82,2);
   const small=mkCanvas(320,180);small.getContext("2d").drawImage(canvas,0,0,320,180);
   extra.append(TB.note("Preview at small size (how it reads in a feed):"),small);return;}
  if(mode==="rotate"){const deg=+ctl.angle.value,d=rotatedBounds(img.width,img.height,deg);
   canvas.width=d.width;canvas.height=d.height;
   if(ctl.transparent.value==="0"){ctx0.fillStyle=ctl.bg.value;ctx0.fillRect(0,0,d.width,d.height);}
   ctx0.save();ctx0.translate(d.width/2,d.height/2);ctx0.rotate(deg*Math.PI/180);
   ctx0.drawImage(img,-img.width/2,-img.height/2);ctx0.restore();
   lastName="rotated.png";info.textContent="Rotated "+deg+"° → "+d.width+"×"+d.height+" px (full resolution).";return;}
  if(mode==="flip"){canvas.width=img.width;canvas.height=img.height;ctx0.save();
   ctx0.translate(ctl.dir.value!=="v"?img.width:0,ctl.dir.value!=="h"?img.height:0);
   ctx0.scale(ctl.dir.value!=="v"?-1:1,ctl.dir.value!=="h"?-1:1);
   ctx0.drawImage(img,0,0);ctx0.restore();lastName="flipped.png";
   info.textContent="Flipped at full resolution: "+img.width+"×"+img.height+" px.";return;}
  if(mode==="watermark"){canvas.width=img.width;canvas.height=img.height;ctx0.drawImage(img,0,0);
   const fs=Math.max(10,Math.round(img.width*+ctl.size.value/100)),text=ctl.text.value||"©";
   ctx0.font="bold "+fs+"px sans-serif";ctx0.fillStyle=ctl.color.value;
   ctx0.globalAlpha=+ctl.opacity.value/100;ctx0.shadowColor="rgba(0,0,0,.45)";ctx0.shadowBlur=Math.max(2,fs/12);
   const tw=ctx0.measureText(text).width;
   if(ctl.pos.value==="tile"){ctx0.save();ctx0.translate(img.width/2,img.height/2);ctx0.rotate(-Math.PI/6);
    const diag=Math.hypot(img.width,img.height);
    for(let y=-diag/2;y<diag/2;y+=fs*4)for(let x=-diag/2;x<diag/2;x+=tw+fs*3)ctx0.fillText(text,x,y);
    ctx0.restore();}
   else{const pos=watermarkPos(img.width,img.height,tw,fs,ctl.pos.value);
    ctx0.textBaseline="top";ctx0.fillText(text,pos.x,pos.y);ctx0.textBaseline="alphabetic";}
   ctx0.globalAlpha=1;ctx0.shadowBlur=0;lastName="watermarked.png";
   info.textContent="Watermark drawn at full resolution ("+img.width+"×"+img.height+"). It is burned into the pixels — anyone can crop a corner mark off, so use the tiled option for previews you care about.";return;}
  if(mode==="split"){const rows=clamp(+ctl.rows.value||2,1,20),cols=clamp(+ctl.cols.value||2,1,20);
   const sc=Math.min(1,1200/img.width);canvas.width=Math.round(img.width*sc);canvas.height=Math.round(img.height*sc);
   ctx0.drawImage(img,0,0,canvas.width,canvas.height);
   ctx0.strokeStyle="rgba(255,60,60,.9)";ctx0.lineWidth=2;
   for(let i=1;i<cols;i++){ctx0.beginPath();ctx0.moveTo(canvas.width*i/cols,0);ctx0.lineTo(canvas.width*i/cols,canvas.height);ctx0.stroke();}
   for(let i=1;i<rows;i++){ctx0.beginPath();ctx0.moveTo(0,canvas.height*i/rows);ctx0.lineTo(canvas.width,canvas.height*i/rows);ctx0.stroke();}
   info.textContent="Preview is scaled; tiles download at full resolution. "+(rows*cols)+" tiles from "+img.width+"×"+img.height+".";
   extra.appendChild(TB.note("Download each tile (row by row, left to right):"));
   const rowEl=TB.row();splitTiles(img.width,img.height,rows,cols).forEach((t,i)=>{
    rowEl.appendChild(TB.button("Tile "+(i+1)+" ("+t.width+"×"+t.height+")",()=>{
     const c=document.createElement("canvas");c.width=t.width;c.height=t.height;
     c.getContext("2d").drawImage(img,t.x,t.y,t.width,t.height,0,0,t.width,t.height);
     dlCanvas(c,"tile-"+(i+1)+".png");}));});
   extra.appendChild(rowEl);return;}
  if(mode==="favicon"){const makeIcon=size=>{const c=document.createElement("canvas");
     c.width=size;c.height=size;drawCover(c.getContext("2d"),img,0,0,size,size);return c;};
   canvas.width=256;canvas.height=256;drawCover(ctx0,img,0,0,256,256);
   info.textContent="Center-cropped to a square. "+(Math.min(img.width,img.height)<512?
    "Heads up: your source is "+img.width+"×"+img.height+", so the 512 px icon will be upscaled and soft — a 512×512 or larger square source looks best.":
    "Source is big enough for every size below.");
   const rowEl=TB.row();
   [16,32,48,180,192,512].forEach(size=>rowEl.appendChild(TB.button("PNG "+size+"×"+size,
    ()=>dlCanvas(makeIcon(size),"favicon-"+size+"x"+size+".png"))));
   rowEl.appendChild(TB.button("favicon.ico (16+32+48)",async()=>{
     const pngs=[];for(const size of[16,32,48]){
      const b=await canvasBlob(makeIcon(size),"image/png");
      pngs.push({size:size,bytes:new Uint8Array(await b.arrayBuffer())});}
     TB.download("favicon.ico",new Blob([buildIco(pngs)],{type:"image/x-icon"}),"image/x-icon");},true));
   extra.append(TB.note("Download the sizes you need, then paste this into your page <head>:"),rowEl);
   out.set('<link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48">\n'+
    '<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">\n'+
    '<link rel="apple-touch-icon" sizes="180x180" href="/favicon-180x180.png">\n'+
    '<link rel="icon" type="image/png" sizes="192x192" href="/favicon-192x192.png">\n'+
    '<link rel="icon" type="image/png" sizes="512x512" href="/favicon-512x512.png">');
   lastName="favicon-256x256.png";return;}
  const ctx=baseDraw(mode==="preset"&&tool.config.preset==="fisheye"?900:1400);
  if(mode==="preset"){const s=+ctl.strength.value/100,kind=tool.config.preset,w=canvas.width,hh=canvas.height;
   if(kind==="fisheye"){const src=ctx.getImageData(0,0,w,hh),dst=ctx.createImageData(w,hh),cx=w/2,cy=hh/2,R=Math.min(w,hh)/2;
     for(let y=0;y<hh;y++)for(let x=0;x<w;x++){const dx=(x-cx)/R,dy=(y-cy)/R,r2=dx*dx+dy*dy,f=1+s*0.9*r2;
       const sx=Math.round(cx+dx*R/f),sy=Math.round(cy+dy*R/f),di=(y*w+x)*4;
       if(sx>=0&&sx<w&&sy>=0&&sy<hh){const si=(sy*w+sx)*4;dst.data.set(src.data.subarray(si,si+4),di);}else dst.data[di+3]=255;}
     ctx.putImageData(dst,0,0);}
   else{vignette(ctx,w,hh,0.45*s);if(w*hh<4000000)grain(ctx,w,hh,26*s);
     if(ctl.stamp.value){ctx.fillStyle="#ff9d00";ctx.font="bold "+Math.max(16,w*0.035)+"px monospace";ctx.textAlign="right";ctx.fillText(ctl.stamp.value,w-18,hh-18);}}}
  if(mode==="datestamp"){const w=canvas.width,hh=canvas.height;ctx.fillStyle=ctl.color.value;
   ctx.font="bold "+Math.max(14,w*ctl.size.value/100)+"px monospace";
   const right=ctl.pos.value[1]==="r",bottom=ctl.pos.value[0]==="b";ctx.textAlign=right?"right":"left";
   ctx.shadowColor="rgba(0,0,0,.6)";ctx.shadowBlur=4;ctx.fillText(ctl.text.value,right?w-18:18,bottom?hh-18:44);}
  if(mode==="censor"){const w=canvas.width,hh=canvas.height,x=w*ctl.x.value/100,y=hh*ctl.y.value/100,cw=w*ctl.w.value/100,ch=hh*ctl.h.value/100;
   if(ctl.how.value==="black"){ctx.fillStyle="#000";ctx.fillRect(x,y,cw,ch);}
   else if(ctl.how.value==="blur"){ctx.save();ctx.beginPath();ctx.rect(x,y,cw,ch);ctx.clip();ctx.filter="blur(18px)";ctx.drawImage(canvas,0,0);ctx.restore();}
   else{const t=document.createElement("canvas");t.width=Math.max(1,cw/18);t.height=Math.max(1,ch/18);
     t.getContext("2d").drawImage(canvas,x,y,cw,ch,0,0,t.width,t.height);ctx.imageSmoothingEnabled=false;ctx.drawImage(t,x,y,cw,ch);ctx.imageSmoothingEnabled=true;}}
  if(mode==="screenshot"){const pad=+ctl.pad.value,cap=ctl.caption.value?70:0,src=document.createElement("canvas");
   src.width=canvas.width;src.height=canvas.height;src.getContext("2d").drawImage(canvas,0,0);
   canvas.width=src.width+pad*2;canvas.height=src.height+pad*2+cap;ctx.fillStyle=ctl.bg.value;ctx.fillRect(0,0,canvas.width,canvas.height);
   ctx.save();ctx.shadowColor="rgba(0,0,0,.45)";ctx.shadowBlur=28;ctx.beginPath();
   ctx.roundRect(pad,pad,src.width,src.height,+ctl.radius.value);ctx.clip();ctx.drawImage(src,pad,pad);ctx.restore();
   if(ctl.caption.value){ctx.fillStyle="#fff";ctx.font="bold 34px sans-serif";ctx.textAlign="center";ctx.fillText(ctl.caption.value,canvas.width/2,canvas.height-24);}}
  if(mode==="average"||mode==="palette"){const t=document.createElement("canvas");t.width=120;t.height=Math.max(1,Math.round(120*img.height/img.width));
   const tx=t.getContext("2d");tx.drawImage(img,0,0,t.width,t.height);const data=tx.getImageData(0,0,t.width,t.height).data;
   if(mode==="average"){const a=averageColor(data);extra.append(TB.note("Average color (click to copy):"),swatch(a.hex,"Average"));}
   else{extra.appendChild(TB.note("Dominant colors (click to copy):"));const row=TB.row();extractPalette(data,8).forEach(p=>row.appendChild(swatch(p.hex)));extra.appendChild(row);}}
  if(mode==="picker"){extra.appendChild(TB.note("Click anywhere on the image to pick its color."));}
  if(mode==="base64"){canvas.toBlob(b=>{const r=new FileReader();r.onload=()=>out.set(r.result);r.readAsDataURL(b);},"image/png");}
  if(mode==="metadata"&&file){file.arrayBuffer().then(ab=>{const m=parseImageMeta(new Uint8Array(ab));const lines=[
     "File: "+file.name,"Type: "+(file.type||"?"),"Size: "+(file.size/1024).toFixed(1)+" KB",
     "Dimensions: "+img.width+"×"+img.height+" px","Detected format: "+m.format];
     if(m.bitDepth)lines.push("Bit depth: "+m.bitDepth);if(m.colorType!=null)lines.push("PNG color type: "+m.colorType);
     if(m.exif)Object.entries(m.exif).forEach(([k,v])=>lines.push("EXIF "+k+": "+v));
     if(m.text)m.text.forEach(t=>lines.push("Text chunk: "+t));
     if(m.segments.length)lines.push("Structure: "+m.segments.join(", "));
     out.set(lines.join("\n"));});}
  if(mode==="grid"){const rows=clamp(+ctl.rows.value||3,1,10),cols=clamp(+ctl.cols.value||3,1,10);
   ctx.strokeStyle="rgba(255,255,255,.85)";ctx.lineWidth=2;
   for(let i=1;i<cols;i++){ctx.beginPath();ctx.moveTo(canvas.width*i/cols,0);ctx.lineTo(canvas.width*i/cols,canvas.height);ctx.stroke();}
   for(let i=1;i<rows;i++){ctx.beginPath();ctx.moveTo(0,canvas.height*i/rows);ctx.lineTo(canvas.width,canvas.height*i/rows);ctx.stroke();}
   extra.appendChild(TB.note("Download each tile (post them in reverse order for a profile grid):"));
   const row=TB.row();for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const rr=r,cc=c;
     row.appendChild(TB.button("Tile "+(r*cols+c+1),()=>{const t=document.createElement("canvas");
       t.width=img.width/cols;t.height=img.height/rows;
       t.getContext("2d").drawImage(img,cc*t.width,rr*t.height,t.width,t.height,0,0,t.width,t.height);
       dlCanvas(t,"tile-"+(rr*cols+cc+1)+".png");}));}
   extra.appendChild(row);}
 }
 canvas.addEventListener("click",e=>{if(mode!=="picker"||!img)return;const r=canvas.getBoundingClientRect();
  const x=Math.floor((e.clientX-r.left)/r.width*canvas.width),y=Math.floor((e.clientY-r.top)/r.height*canvas.height);
  const d=canvas.getContext("2d").getImageData(clamp(x,0,canvas.width-1),clamp(y,0,canvas.height-1),1,1).data;
  const hex=rgbHex(d[0],d[1],d[2]);extra.replaceChildren(TB.note("Picked at "+x+","+y+":"),swatch(hex));});
 let drag=null;
 canvas.addEventListener("pointerdown",e=>{if(mode!=="censor")return;const r=canvas.getBoundingClientRect();
  drag={x:(e.clientX-r.left)/r.width*100,y:(e.clientY-r.top)/r.height*100};});
 canvas.addEventListener("pointerup",e=>{if(mode!=="censor"||!drag)return;const r=canvas.getBoundingClientRect();
  const x2=(e.clientX-r.left)/r.width*100,y2=(e.clientY-r.top)/r.height*100;
  ctl.x.value=Math.min(drag.x,x2);ctl.y.value=Math.min(drag.y,y2);
  ctl.w.value=Math.abs(x2-drag.x);ctl.h.value=Math.abs(y2-drag.y);drag=null;render();});
 onAll(Object.values(ctl),render);
}
function wrapText(ctx,text,x,y,maxW,lh,maxLines){const words=String(text).split(/\s+/);let line="",lines=0;
 for(const w of words){const test=line?line+" "+w:w;
  if(ctx.measureText(test).width>maxW&&line){ctx.fillText(line,x,y);y+=lh;line=w;if(++lines>=(maxLines||99))return y;}
  else line=test;}
 if(line)ctx.fillText(line,x,y);return y+lh;}
/* ---------- multi-image engine ---------- */
function mountMulti(root,tool){const mode=tool.config.mode;let imgs=[],files=[];
 const canvas=mkCanvas(1000,1000),info=TB.note("Choose several images. They stay on your device.");
 const cols=num(mode==="stitch"?1:3,1,1,8),gap=num(mode==="stitch"?0:16,1,0,80),bg=inp("color","#111418"),
  title=inp("text",mode==="year"?"My year in review":mode==="albumChart"?"Top albums":""),
  labels=area("Optional labels, one per line (album chart)",4),dir=sel([["v","Vertical"],["h","Horizontal"]],"v");
 root.append(fileBtn("image/*","Images",fs=>{files=fs;imgs=[];let done=0;
   fs.forEach((f,i)=>loadImg(f,im=>{imgs[i]=im;if(++done===fs.length){info.textContent=fs.length+" images loaded.";render();}}));},true),info);
 if(mode!=="stitch"){root.append(TB.field("Columns",cols),TB.field("Gap px",gap),TB.field("Background",bg),TB.field("Title",title));}
 else root.append(TB.field("Direction",dir),TB.field("Gap px",gap));
 if(mode==="albumChart")root.appendChild(TB.field("Labels (one per line)",labels));
 root.append(canvas,TB.button("Download PNG",()=>dlCanvas(canvas,mode+".png"),true));
 function render(){const list=imgs.filter(Boolean);if(!list.length)return;const ctx=canvas.getContext("2d");
  if(mode==="stitch"){const g=+gap.value;
   if(dir.value==="v"){const W=Math.max(...list.map(i=>i.width));canvas.width=W;
     canvas.height=list.reduce((s,i)=>s+i.height*W/i.width,0)+g*(list.length-1);let y=0;
     list.forEach(im=>{const hh=im.height*W/im.width;ctx.drawImage(im,0,y,W,hh);y+=hh+g;});}
   else{const Hh=Math.min(...list.map(i=>i.height));canvas.height=Hh;
     canvas.width=list.reduce((s,i)=>s+i.width*Hh/i.height,0)+g*(list.length-1);let x=0;
     list.forEach(im=>{const w=im.width*Hh/im.height;ctx.drawImage(im,x,0,w,Hh);x+=w+g;});}
   return;}
  const c=clamp(+cols.value||3,1,8),rows=Math.ceil(list.length/c),g=+gap.value,cell=360,labH=mode==="albumChart"?44:0,
   titleH=title.value?90:0,frame=mode==="printPolaroid"||mode==="photoDump"?26:0;
  canvas.width=c*cell+(c+1)*g;canvas.height=titleH+rows*(cell+labH+frame)+(rows+1)*g;
  ctx.fillStyle=bg.value;ctx.fillRect(0,0,canvas.width,canvas.height);
  if(title.value){ctx.fillStyle="#fff";ctx.font="bold 52px sans-serif";ctx.textAlign="center";ctx.fillText(title.value,canvas.width/2,62);}
  const labs=labels.value.split("\n");
  list.forEach((im,i)=>{const x=g+(i%c)*(cell+g),y=titleH+g+Math.floor(i/c)*(cell+labH+frame+g);
   if(frame){ctx.fillStyle="#fff";ctx.fillRect(x-frame/2,y-frame/2,cell+frame,cell+frame+30);}
   ctx.save();ctx.beginPath();ctx.rect(x,y,cell,cell);ctx.clip();drawCover(ctx,im,x,y,cell,cell);ctx.restore();
   if(mode==="albumChart"){ctx.fillStyle="#fff";ctx.font="26px sans-serif";ctx.textAlign="center";
     ctx.fillText(labs[i]||files[i].name.replace(/\.[^.]+$/,""),x+cell/2,y+cell+32);}});}
 onAll([cols,gap,bg,title,labels,dir],render);
}
/* ---------- poster / card engine (generic, no logos or characters) ---------- */
function mountPoster(root,tool){const v=tool.config.variant;let img=null;
 const defaults={wasted:["WASTED",""],mission:["MISSION PASSED","Respect +"],youdied:["YOU DIED",""],wanted:["WANTED","Reward: $10,000"],
  missing:["MISSING","Last seen: downtown\nContact: 555-0100"],departure:["DEPARTURES","08:10  LISBON      ON TIME\n09:25  TOKYO       BOARDING\n10:40  NEW YORK    DELAYED"],
  splitflap:["HELLO WORLD",""],newspaper:["The Daily Post","Local hero saves the day\nIt happened this morning, witnesses say. The whole town is talking about it."],
  textbox:["* You found a key.","NARRATOR"],timecard:["A FEW MOMENTS LATER",""],receipt:["MY TOP TRACKS","1. Song One — Artist\n2. Song Two — Artist\n3. Song Three — Artist\nTotal plays: 1,234"],
  lyrics:["we were golden\nin the summer light","Artist — Song"],albumCover:["ALBUM TITLE","Artist name"],
  monogram:["AB",""],tweet:["Your name","@handle\nWrite your post here."],chat:["CHAT","ana: hello!\nleo: nice play\nmia: gg"],
  title:["MY WORLD","A blocky adventure"]};
 const d=defaults[v]||["Title",""];
 const title=inp("text",d[0]),body=area("Text / details",5,d[1]),bg=inp("color",v==="wanted"||v==="missing"?"#e8dcc0":v==="receipt"?"#ffffff":"#14161c"),
  fg=inp("color",v==="wasted"?"#e33":v==="mission"?"#e8b13a":v==="youdied"?"#c0272d":v==="receipt"||v==="wanted"||v==="missing"?"#222222":"#ffffff"),
  size=rng(40,200,110),canvas=mkCanvas(1000,700);
 root.append(TB.field(v==="monogram"?"Letters":"Title / main text",title),TB.field("Details / body",body),
  TB.field("Background",bg),TB.field("Text color",fg),TB.field("Main text size",size));
 if(["wasted","wanted","missing","newspaper","albumCover","title","lyrics"].includes(v))
  root.appendChild(fileBtn("image/*","Optional photo / cover image",f=>loadImg(f,im=>{img=im;render();})));
 root.append(canvas,TB.button("Download PNG",()=>dlCanvas(canvas,v+".png"),true),
  TB.note("Generic design made locally — no logos, characters or brand artwork."));
 function center(ctx,text,y,font,color,spacing){ctx.font=font;ctx.fillStyle=color;ctx.textAlign="center";
  if(spacing){try{ctx.letterSpacing=spacing+"px";}catch(e){}}
  ctx.fillText(text,canvas.width/2,y);try{ctx.letterSpacing="0px";}catch(e){}}
 function render(){const ctx=canvas.getContext("2d");const S=+size.value;
  const tall=["wanted","missing","receipt","albumCover","newspaper"].includes(v);
  canvas.width=v==="receipt"?640:1000;canvas.height=v==="albumCover"?1000:tall?1250:700;
  const W=canvas.width,Hh=canvas.height;
  ctx.fillStyle=bg.value;ctx.fillRect(0,0,W,Hh);
  if(v==="lyrics"&&!img){const g=ctx.createLinearGradient(0,0,W,Hh);g.addColorStop(0,"#3b2d6b");g.addColorStop(1,"#b13a6b");ctx.fillStyle=g;ctx.fillRect(0,0,W,Hh);}
  if(v==="timecard"){ctx.fillStyle="#2e7d6b";ctx.fillRect(0,0,W,Hh);ctx.fillStyle="rgba(255,255,255,.08)";
   for(let i=0;i<40;i++){ctx.beginPath();ctx.arc((i*173)%W,(i*311)%Hh,46,0,7);ctx.fill();}}
  if(img&&["wasted","albumCover","title","lyrics"].includes(v)){ctx.save();
   if(v==="wasted")ctx.filter="grayscale(80%) brightness(65%)";
   drawCover(ctx,img,0,0,W,Hh);ctx.restore();}
  const lines=body.value.split("\n");
  if(v==="wasted"||v==="mission"||v==="youdied"){if(v==="youdied"){ctx.fillStyle="rgba(0,0,0,.55)";ctx.fillRect(0,Hh/2-110,W,220);}
   ctx.shadowColor="#000";ctx.shadowBlur=18;center(ctx,title.value,Hh/2+40,"bold "+S+"px Georgia,serif",fg.value,14);ctx.shadowBlur=0;
   if(body.value)center(ctx,body.value,Hh/2+130,"36px sans-serif","#fff");}
  else if(v==="wanted"||v==="missing"){center(ctx,title.value,150,"bold "+S+"px Georgia,serif",fg.value,8);
   if(img)drawCover(ctx,img,250,200,500,560);else{ctx.strokeStyle=fg.value;ctx.lineWidth=4;ctx.strokeRect(250,200,500,560);
     center(ctx,"PHOTO",490,"40px sans-serif",fg.value);}
   ctx.font="40px Georgia,serif";ctx.fillStyle=fg.value;ctx.textAlign="center";
   lines.forEach((l,i)=>ctx.fillText(l,W/2,850+i*56));}
  else if(v==="departure"||v==="splitflap"){center(ctx,title.value,110,"bold 64px monospace","#ffb000",6);
   ctx.font="bold 44px monospace";ctx.textAlign="left";
   lines.forEach((l,i)=>{const y=220+i*84;
     if(v==="splitflap"){[...l.toUpperCase()].forEach((ch,j)=>{ctx.fillStyle="#262a33";ctx.fillRect(40+j*52,y-46,46,64);
       ctx.fillStyle="#f5f5f5";ctx.textAlign="center";ctx.fillText(ch,63+j*52,y+4);ctx.textAlign="left";});}
     else{ctx.fillStyle=i%2?"#7ee787":"#ffb000";ctx.fillText(l,60,y);}});}
  else if(v==="newspaper"){center(ctx,title.value,120,"bold 84px Georgia,serif","#111");
   ctx.fillStyle="#111";ctx.fillRect(60,150,W-120,4);ctx.fillRect(60,162,W-120,2);
   const head=lines[0]||"",rest=lines.slice(1).join(" ");
   ctx.font="bold 56px Georgia,serif";ctx.textAlign="center";wrapText(ctx,head,W/2,250,W-160,66,3);
   if(img)drawCover(ctx,img,180,470,640,420);
   ctx.font="30px Georgia,serif";ctx.textAlign="left";wrapText(ctx,rest,90,img?960:520,W-180,42,8);}
  else if(v==="textbox"){ctx.fillStyle="#000";ctx.fillRect(40,Hh-300,W-80,260);ctx.strokeStyle="#fff";ctx.lineWidth=5;ctx.strokeRect(40,Hh-300,W-80,260);
   ctx.fillStyle="#fff";ctx.font="bold 34px monospace";ctx.textAlign="left";ctx.fillText(body.value||"",80,Hh-240);
   ctx.font="40px monospace";wrapText(ctx,title.value,80,Hh-170,W-160,52,3);}
  else if(v==="timecard"){ctx.shadowColor="rgba(0,0,0,.5)";ctx.shadowBlur=10;
   center(ctx,title.value.toUpperCase(),Hh/2,"bold "+Math.min(S,84)+"px Georgia,serif","#fff3b0",2);ctx.shadowBlur=0;}
  else if(v==="receipt"){ctx.fillStyle=fg.value;ctx.font="bold 40px monospace";ctx.textAlign="center";ctx.fillText(title.value,W/2,90);
   ctx.font="28px monospace";ctx.textAlign="left";lines.forEach((l,i)=>ctx.fillText(l,50,180+i*52));
   ctx.fillText("-".repeat(28),50,220+lines.length*52);ctx.textAlign="center";
   ctx.fillText("THANK YOU FOR LISTENING",W/2,300+lines.length*52);}
  else if(v==="lyrics"){ctx.shadowColor="rgba(0,0,0,.6)";ctx.shadowBlur=12;ctx.textAlign="left";ctx.fillStyle=fg.value;
   ctx.font="bold "+Math.min(S,76)+"px sans-serif";wrapText(ctx,title.value.replace(/\n/g," "),70,Hh-260,W-140,92,4);
   ctx.font="36px sans-serif";ctx.fillText(body.value,70,Hh-70);ctx.shadowBlur=0;}
  else if(v==="albumCover"){if(!img){const g=ctx.createLinearGradient(0,0,W,Hh);g.addColorStop(0,"#20242e");g.addColorStop(1,"#6b2d5b");ctx.fillStyle=g;ctx.fillRect(0,0,W,Hh);}
   ctx.fillStyle="rgba(0,0,0,.35)";ctx.fillRect(0,Hh-300,W,300);
   center(ctx,title.value,Hh-170,"bold "+Math.min(S,92)+"px sans-serif",fg.value,2);
   center(ctx,body.value,Hh-90,"44px sans-serif","#ddd");}
  else if(v==="monogram"){const style=tool.config.style||"circle",letters=title.value.toUpperCase().slice(0,3)||"AB";
   ctx.strokeStyle=fg.value;ctx.lineWidth=8;
   if(style==="circle"){ctx.beginPath();ctx.arc(W/2,Hh/2,240,0,7);ctx.stroke();ctx.beginPath();ctx.arc(W/2,Hh/2,214,0,7);ctx.stroke();}
   if(style==="split"){ctx.beginPath();ctx.moveTo(180,Hh/2);ctx.lineTo(W-180,Hh/2);ctx.stroke();}
   center(ctx,letters,Hh/2+S*0.36,"bold "+S*1.4+"px Georgia,serif",fg.value,style==="split"?26:6);
   if(body.value)center(ctx,body.value,Hh/2+250,"36px sans-serif",fg.value,8);}
  else if(v==="tweet"){ctx.fillStyle="#fff";ctx.beginPath();ctx.roundRect(60,120,W-120,420,28);ctx.fill();
   ctx.fillStyle="#3b82c4";ctx.beginPath();ctx.arc(150,220,46,0,7);ctx.fill();
   ctx.fillStyle="#fff";ctx.font="bold 44px sans-serif";ctx.textAlign="center";ctx.fillText((title.value[0]||"Y").toUpperCase(),150,236);
   ctx.fillStyle="#111";ctx.textAlign="left";ctx.font="bold 40px sans-serif";ctx.fillText(title.value,220,212);
   ctx.fillStyle="#666";ctx.font="32px sans-serif";ctx.fillText(lines[0]||"",220,256);
   ctx.fillStyle="#111";ctx.font="42px sans-serif";wrapText(ctx,lines.slice(1).join(" "),110,350,W-220,56,4);}
  else if(v==="chat"){ctx.fillStyle="rgba(0,0,0,.55)";ctx.fillRect(40,60,620,120+lines.length*58);
   ctx.font="bold 36px sans-serif";ctx.textAlign="left";ctx.fillStyle="#fff";ctx.fillText(title.value,70,120);
   const cols=["#ff7b72","#7ee787","#79c0ff","#ffa657","#d2a8ff"];
   lines.forEach((l,i)=>{const p=l.split(":");ctx.fillStyle=cols[i%cols.length];ctx.font="bold 34px sans-serif";
     ctx.fillText((p[0]||"")+":",70,190+i*58);const w=ctx.measureText((p[0]||"")+": ").width;
     ctx.fillStyle="#fff";ctx.font="34px sans-serif";ctx.fillText(p.slice(1).join(":").trim(),70+w,190+i*58);});}
  else if(v==="title"){ctx.shadowColor="rgba(0,0,0,.75)";ctx.shadowOffsetX=6;ctx.shadowOffsetY=6;
   center(ctx,title.value.toUpperCase(),Hh/2,"bold "+S+"px monospace",fg.value,4);
   ctx.shadowOffsetX=0;ctx.shadowOffsetY=0;center(ctx,body.value,Hh/2+90,"italic 40px sans-serif","#ffe45e");}
 }
 onAll([title,body,bg,fg,size],render);
}
/* ---------- name engine ---------- */
function mountName(root,tool){const cfg=tool.config||{},out=h("div");
 if(cfg.mode==="stylish"){const name=inp("text","ShadowFox"),deco=sel([["none","No decoration"],["stars","✦ stars ✦"],["brackets","『 brackets 』"],["crown","♛ crown ♛"],["fire","꧁༺ clan ༻꧂"]],"stars");
  root.append(TB.field("Your name",name),TB.field("Decoration",deco),out,
   TB.note("Generic Unicode styles. Whether a game accepts them depends on that game — nothing is promised about accounts or availability."));
  const render=()=>{out.replaceChildren();const wraps={none:s=>s,stars:s=>"✦"+s+"✦",brackets:s=>"『"+s+"』",crown:s=>"♛"+s+"♛",fire:s=>"꧁༺"+s+"༻꧂"};
   UNI_MAPS.forEach(m=>{const styled=wraps[deco.value](stylizeName(name.value||"Name",m[0]));
     const b=TB.button("Copy",()=>TB.copy(styled,b));out.appendChild(TB.row(h("span",{text:styled}),b));});};
  onAll([name,deco],render);}
 else{const count=num(12,1,1,50),tag=inp("text",cfg.tag||""),sym=sel([["1","With symbols"],["0","Plain"]],"1");
  root.append(TB.field("How many",count),TB.field("Clan / team tag (optional)",tag),TB.field("Style",sym),out,
   TB.button("Generate more",()=>render(),true),
   TB.note("Fresh generic name ideas. Availability on any platform is not checked or promised."));
  function render(){out.replaceChildren();generateNames(clamp(+count.value||12,1,50),Math.random,{tag:tag.value.trim(),symbols:sym.value==="1"})
   .forEach(n=>{const b=TB.button("Copy",()=>TB.copy(n,b));out.appendChild(TB.row(h("span",{text:n}),b));});}
  render();}
}
/* ---------- token engine ---------- */
function mountToken(root,tool){let img=null;const bordersOnly=tool.config&&tool.config.mode==="borders";
 const canvas=mkCanvas(512,512),zoom=rng(50,300,100),ox=rng(-300,300,0),oy=rng(-300,300,0),
  bw=rng(2,60,22),color=inp("color","#c9a227"),style=sel([["solid","Solid"],["double","Double ring"],["dashed","Dashed"],["metal","Metal gradient"]],"metal"),
  size=sel([["256","256 px"],["512","512 px"],["1024","1024 px"]],"512");
 if(!bordersOnly)root.appendChild(fileBtn("image/*","Character / portrait image",f=>loadImg(f,im=>{img=im;render();})));
 root.append(TB.field("Zoom %",zoom),TB.field("Move X",ox),TB.field("Move Y",oy),TB.field("Border width",bw),
  TB.field("Border color",color),TB.field("Border style",style),TB.field("Output size",size),canvas,
  TB.button("Download PNG (transparent corners)",()=>dlCanvas(canvas,"token.png"),true));
 function render(){const S=+size.value;canvas.width=S;canvas.height=S;const ctx=canvas.getContext("2d");ctx.clearRect(0,0,S,S);
  const w=+bw.value*(S/512),R=S/2-w/2-2;
  if(img&&!bordersOnly){ctx.save();ctx.beginPath();ctx.arc(S/2,S/2,R,0,7);ctx.clip();
   drawCover(ctx,img,0,0,S,S,+zoom.value/100,+ox.value*(S/512),+oy.value*(S/512));ctx.restore();}
  let stroke=color.value;
  if(style.value==="metal"){const g=ctx.createLinearGradient(0,0,S,S);g.addColorStop(0,"#f6e27a");g.addColorStop(0.5,color.value);g.addColorStop(1,"#7a5c00");stroke=g;}
  ctx.strokeStyle=stroke;ctx.lineWidth=w;ctx.setLineDash(style.value==="dashed"?[w*1.4,w*0.9]:[]);
  ctx.beginPath();ctx.arc(S/2,S/2,R,0,7);ctx.stroke();ctx.setLineDash([]);
  if(style.value==="double"){ctx.lineWidth=Math.max(2,w/4);ctx.beginPath();ctx.arc(S/2,S/2,R-w*0.85,0,7);ctx.stroke();}}
 onAll([zoom,ox,oy,bw,color,style,size],render);
}
/* ---------- minecraft math engine ---------- */
function mountMinecraft(root,tool){const mode=tool.config.mode,out=TB.output(),canvas=mkCanvas(640,640),info=TB.note("");
 const a=num(mode==="circle"?15:mode==="heart"?15:0),b=num(0),c=num(0);
 const labels={circle:["Diameter (blocks)"],sphere:["Radius (blocks)","Layer Y (offset)"],dome:["Radius (blocks)","Layer Y (0 = base)"],
  heart:["Size (blocks)"],chunk:["Block X","Block Z"],nether:["X","Z"],slime:["World seed","Chunk X","Chunk Z"]}[mode];
 root.append(TB.field(labels[0],a));if(labels[1])root.appendChild(TB.field(labels[1],b));if(labels[2])root.appendChild(TB.field(labels[2],c));
 let dir=null;if(mode==="nether"){dir=sel([["to","Overworld → Nether (÷8)"],["from","Nether → Overworld (×8)"]],"to");root.appendChild(TB.field("Direction",dir));}
 root.append(canvas,info,out.root,TB.note("Pure grid/coordinate math, drawn locally. No game assets."));
 function drawGrid(rows){const n=rows.length,cell=Math.floor(620/n);canvas.width=cell*n;canvas.height=cell*n;const ctx=canvas.getContext("2d");
  ctx.fillStyle="#1a1d24";ctx.fillRect(0,0,canvas.width,canvas.height);
  rows.forEach((row,y)=>{[...row].forEach((ch,x)=>{if(ch==="#"){ctx.fillStyle="#7ac74f";ctx.fillRect(x*cell+1,y*cell+1,cell-2,cell-2);}});});}
 function render(){canvas.style.display="none";
  if(mode==="circle"){const r=minecraftCircle(clamp(+a.value||1,1,101));canvas.style.display="block";drawGrid(r.rows);
   info.textContent="Diameter "+r.diameter+" — "+r.blocks+" blocks in the filled circle.";out.set(r.rows.join("\n"));}
  else if(mode==="sphere"||mode==="dome"){const radius=clamp(+a.value||1,1,50),layers=sphereLayers(radius);
   const usable=mode==="dome"?layers.filter(l=>l.y>=0):layers;
   const idx=clamp(Math.round(+b.value||0)+(mode==="dome"?0:radius),0,usable.length-1),layer=usable[idx];
   const circ=minecraftCircle(layer.diameter);canvas.style.display="block";drawGrid(circ.rows);
   info.textContent="Layer Y offset "+layer.y+": circle diameter "+layer.diameter+", "+layer.blocks+" blocks. Total shell estimate: "+
    usable.reduce((s,l)=>s+l.blocks,0)+" blocks across "+usable.length+" layers.";
   out.set(usable.map(l=>"Y "+l.y+": diameter "+l.diameter+", "+l.blocks+" blocks").join("\n"));}
  else if(mode==="heart"){const rows=heartGrid(clamp(+a.value||15,5,61));canvas.style.display="block";drawGrid(rows);
   info.textContent="Heart pattern, "+rows.join("").split("#").length-1+" blocks.";out.set(rows.join("\n"));}
  else if(mode==="chunk"){const i=chunkInfo(Math.trunc(+a.value||0),Math.trunc(+b.value||0));
   out.set(["Chunk: "+i.chunkX+", "+i.chunkZ,"Position inside chunk: "+i.localX+", "+i.localZ,
    "Chunk block range X: "+i.minX+" to "+i.maxX,"Chunk block range Z: "+i.minZ+" to "+i.maxZ,
    "Region file: r."+i.regionX+"."+i.regionZ+".mca"].join("\n"));info.textContent="";}
  else if(mode==="nether"){const r=netherCoords(Math.trunc(+a.value||0),Math.trunc(+b.value||0),dir.value==="to");
   out.set("Result: X "+r.x+", Z "+r.z);info.textContent="Nether coordinates are Overworld ÷ 8 (rounded down).";}
  else if(mode==="slime"){const seed=+a.value||0,cx=Math.trunc(+b.value||0),cz=Math.trunc(+c.value||0);
   const yes=slimeChunk(seed,cx,cz);info.textContent="Chunk "+cx+", "+cz+" is "+(yes?"a slime chunk ✓":"not a slime chunk")+" for seed "+seed+".";
   canvas.style.display="block";const rows=[];for(let z=cz-8;z<=cz+8;z++){let row="";
     for(let x=cx-8;x<=cx+8;x++)row+=slimeChunk(seed,x,z)?"#":".";rows.push(row);}
   drawGrid(rows);out.set("Map of chunks around "+cx+","+cz+" (# = slime chunk):\n"+rows.join("\n"));}}
 onAll([a,b,c,dir].filter(Boolean),render);
}
/* ---------- calculator engine ---------- */
const YAWS=[["0.022","Counter-Strike style (yaw 0.022)"],["0.07","Valorant style (yaw 0.07)"],["0.0066","Overwatch style (yaw 0.0066)"],["0.0025","Apex / Source style (yaw 0.0025)"]];
function mountCalc(root,tool){const mode=tool.config.mode,out=TB.output();const ctl={};
 const add=(k,label,el)=>{ctl[k]=el;root.appendChild(TB.field(label,el));};
 if(mode==="cm360"||mode==="edpi"){add("dpi","Mouse DPI",num(800));add("sens","In-game sensitivity",num(1,0.01));
  if(mode==="cm360")add("yaw","Game yaw",sel(YAWS,"0.022"));}
 if(mode==="sens"){add("sens","Current sensitivity",num(1,0.01));add("from","From game",sel(YAWS,"0.022"));add("to","To game",sel(YAWS,"0.07"));}
 if(mode==="robux"||mode==="devex"||mode==="tax"){add("amount",mode==="tax"?"Price in Robux":"Robux amount",num(1000));
  if(mode!=="tax")add("rate","USD per Robux (editable rate)",num(0.0038,0.0001));
  if(mode==="tax")add("pct","Marketplace fee % (editable)",num(30));}
 root.append(out.root,TB.note("Rates/yaw values are editable — check the current official rate before relying on money figures."));
 function render(){let s="";
  if(mode==="cm360")s="cm/360: "+cm360(+ctl.dpi.value,+ctl.sens.value,+ctl.yaw.value).toFixed(2)+" cm\n"+
    "inches/360: "+(cm360(+ctl.dpi.value,+ctl.sens.value,+ctl.yaw.value)/2.54).toFixed(2);
  if(mode==="edpi")s="eDPI: "+edpi(+ctl.dpi.value,+ctl.sens.value).toLocaleString();
  if(mode==="sens")s="Converted sensitivity: "+sensConvert(+ctl.sens.value,+ctl.from.value,+ctl.to.value).toFixed(4)+
    "\n(Same physical mouse movement per turn; FOV differences can still change feel.)";
  if(mode==="robux"||mode==="devex"){const usd=+ctl.amount.value*+ctl.rate.value;
   s=(+ctl.amount.value).toLocaleString()+" Robux × $"+ctl.rate.value+" = $"+usd.toFixed(2)+
    (mode==="devex"?"\nNote: cash-out programs have minimums and eligibility rules.":"");}
  if(mode==="tax"){const price=+ctl.amount.value,fee=Math.floor(price*+ctl.pct.value/100);
   s="Price: "+price.toLocaleString()+" Robux\nFee ("+ctl.pct.value+"%): "+fee.toLocaleString()+"\nYou receive: "+(price-fee).toLocaleString()+" Robux";}
  out.set(s);}
 onAll(Object.values(ctl),render);
}
/* ---------- simulator / timer / text-gen ---------- */
function mountSimulator(root,tool){const pack=tool.config.mode==="pack";
 const items=area("One per line: Name, weight",6,pack?"Common card, 70\nRare card, 25\nUltra rare card, 5":"Common, 70\nRare, 25\nEpic, 4\nLegendary, 1");
 const per=num(pack?5:1,1,1,50),out=h("div"),counts={};let total=0;
 root.append(TB.field("Items and weights",items),TB.field(pack?"Cards per pack":"Pulls per click",per),
  TB.button(pack?"Open pack":"Pull",()=>{const list=items.value.split("\n").map(l=>{const p=l.split(",");
     return{name:(p[0]||"").trim(),weight:parseFloat(p[1])||0};}).filter(i=>i.name&&i.weight>0);
    if(!list.length){out.replaceChildren(TB.note("Add at least one item with a weight."));return;}
    const got=[];for(let i=0;i<+per.value;i++){const pick=weightedPick(list);got.push(pick.name);counts[pick.name]=(counts[pick.name]||0)+1;total++;}
    out.replaceChildren(h("p",{text:"You got: "+got.join(", ")}),
     TB.note("Totals after "+total+": "+Object.entries(counts).map(([k,v])=>k+" ×"+v+" ("+(v/total*100).toFixed(1)+"%)").join(" · ")));},true),
  out,TB.note("Generic weighted-random simulator with your own items — no game items, odds are exactly the weights you set."));
}
function mountTimer(root,tool){const mode=tool.config.mode,display=h("div",{text:mode==="tap"?"Tap the button in rhythm":"0:00.00"});
 display.style.fontSize="44px";display.style.fontWeight="bold";const list=h("div");
 if(mode==="tap"){let times=[];root.append(display,TB.row(
   TB.button("TAP",()=>{const now=performance.now();if(times.length&&now-times[times.length-1]>2500)times=[];
     times.push(now);if(times.length>16)times.shift();
     display.textContent=times.length>1?tapBpm(times).toFixed(1)+" BPM":"Keep tapping…";},true),
   TB.button("Reset",()=>{times=[];display.textContent="Tap the button in rhythm";})));return;}
 let start=0,elapsed=0,timer=null,splits=[];
 root.append(display,TB.row(
  TB.button("Start / Pause",()=>{if(timer){elapsed+=performance.now()-start;clearInterval(timer);timer=null;}
    else{start=performance.now();timer=setInterval(()=>display.textContent=formatTime(elapsed+performance.now()-start),31);}},true),
  TB.button("Split",()=>{const t=elapsed+(timer?performance.now()-start:0);splits.push(t);
    list.replaceChildren(...splits.map((s,i)=>h("div",{text:"Split "+(i+1)+": "+formatTime(s)+
      (i?"  (+"+formatTime(s-splits[i-1])+")":"")})));}),
  TB.button("Reset",()=>{clearInterval(timer);timer=null;elapsed=0;splits=[];display.textContent="0:00.00";list.replaceChildren();})),list);
}
function mountTextGen(root,tool){const mode=tool.config.mode,out=TB.output();
 if(mode==="discordColor"){const text=area("Your message",3,"Hello, colored world!"),
   fg=sel([["","Default"],["0","Gray"],["1","Red"],["2","Green"],["3","Yellow"],["4","Blue"],["5","Pink"],["6","Cyan"],["7","White"]],"2"),
   bg=sel([["","No background"],["0","Dark"],["1","Red"],["2","Green"],["3","Yellow"],["4","Blue"],["5","Pink"],["6","Cyan"],["7","White"]],""),
   bold=sel([["0","Normal"],["1","Bold"]],"1");
  root.append(TB.field("Text",text),TB.field("Text color",fg),TB.field("Background",bg),TB.field("Weight",bold),out.root,
   TB.note("Paste the result into a chat that supports ANSI code blocks."));
  onAll([text,fg,bg,bold],()=>out.set(ansiText(text.value,fg.value===""?null:+fg.value,bg.value===""?null:+bg.value,bold.value==="1")));return;}
 if(mode==="discordTimestamp"){const dt=inp("datetime-local"),style=sel([["F","Full date + time"],["f","Date + time"],["D","Long date"],["d","Short date"],["T","Long time"],["t","Short time"],["R","Relative (in 2 hours)"]],"F");
  const now=new Date();dt.value=new Date(now-now.getTimezoneOffset()*60000).toISOString().slice(0,16);
  root.append(TB.field("Date & time (your timezone)",dt),TB.field("Style",style),out.root,
   TB.note("The code shows each reader the time in their own timezone."));
  onAll([dt,style],()=>{const t=new Date(dt.value);out.set(isNaN(t)?"Pick a date":discordTimestamp(t.getTime()/1000,style.value)+"\nPreview: "+t.toLocaleString());});return;}
 if(mode==="og"){const t=inp("text","My page title"),d=inp("text","A short description"),u=inp("text",""),im=inp("text","");
  root.append(TB.field("Title",t),TB.field("Description",d),TB.field("Page URL",u),TB.field("Image URL",im),out.root,
   TB.note("Paste into your page <head>. Values are HTML-escaped."));
  onAll([t,d,u,im],()=>out.set(ogTags({title:t.value,description:d.value,url:u.value,image:im.value})));return;}
 const text=inp("text",mode==="block"?"HELLO":"mocking text here");
 root.append(TB.field("Text",text),out.root);
 onAll([text],()=>out.set(mode==="block"?stylizeName(text.value,"squared"):alternatingCase(text.value)));
}
/* ---------- art engine ---------- */
function mountArt(root,tool){const mode=tool.config.mode,canvas=mkCanvas(900,900),out=TB.output();
 const ctl={};const add=(k,label,el)=>{ctl[k]=el;root.appendChild(TB.field(label,el));};
 if(mode==="graph"){add("spacing","Grid spacing px",num(36));add("major","Major line every",num(5));add("line","Line color",inp("color","#9db8d2"));add("bg","Paper color",inp("color","#ffffff"));}
 if(mode==="wrapping"){add("text","Repeated text / emoji",inp("text","★"));add("size","Motif size",rng(24,140,64));add("gap","Spacing",rng(60,260,140));add("bg","Paper color",inp("color","#f6e7d8"));add("fg","Motif color",inp("color","#c0392b"));}
 if(mode==="string"){add("points","Points around circle",num(120,1,12,360));add("mult","Multiplier",num(2,0.1,1,20));add("fg","Thread color",inp("color","#e8b13a"));add("bg","Background",inp("color","#14161c"));}
 if(mode==="blob"){add("points","Points",num(7,1,4,14));add("fg","Fill color",inp("color","#6c5ce7"));}
 if(mode==="pattern"){add("shape","Shape",sel([["dots","Dots"],["stripes","Stripes"],["cross","Cross"],["diamond","Diamond"],["squares","Squares"]],"dots"));
  add("size","Tile size",rng(16,120,48));add("fg","Shape color",inp("color","#6c5ce7"));add("bg","Background",inp("color","#ffffff"));}
 if(mode==="signature"){add("name","Typed signature",inp("text","Your Name"));add("fg","Ink color",inp("color","#1a2a6b"));}
 if(mode==="pose")root.appendChild(TB.note("Drag the joints to pose the figure, then download a PNG reference."));
 root.append(canvas);
 if(mode==="blob"||mode==="pattern")root.appendChild(out.root);
 root.appendChild(TB.row(TB.button("Download PNG",()=>dlCanvas(canvas,mode+".png"),true),
  mode==="blob"||mode==="pattern"?TB.button("Download SVG",()=>TB.download(mode+".svg",out.get(),"image/svg+xml")):h("span"),
  mode==="pose"||mode==="signature"?TB.button("Clear / reset",()=>{if(mode==="pose")resetPose();render();}):h("span")));
 /* pose state */
 let joints=null,dragJ=null;
 function resetPose(){joints={head:[450,150],neck:[450,230],hip:[450,430],shL:[370,250],shR:[530,250],elL:[310,360],elR:[590,360],
  haL:[280,470],haR:[620,470],knL:[390,620],knR:[510,620],ftL:[370,800],ftR:[530,800]};}
 resetPose();
 const bones=[["head","neck"],["neck","hip"],["neck","shL"],["neck","shR"],["shL","elL"],["elL","haL"],["shR","elR"],["elR","haR"],
  ["hip","knL"],["knL","ftL"],["hip","knR"],["knR","ftR"],["shL","shR"]];
 let drawing=false,last=null,seed=7;
 if(mode==="signature"){canvas.width=900;canvas.height=420;
  canvas.addEventListener("pointerdown",e=>{drawing=true;last=pos(e);});
  canvas.addEventListener("pointermove",e=>{if(!drawing)return;const p=pos(e),ctx=canvas.getContext("2d");
   ctx.strokeStyle=ctl.fg.value;ctx.lineWidth=4;ctx.lineCap="round";ctx.beginPath();ctx.moveTo(last[0],last[1]);ctx.lineTo(p[0],p[1]);ctx.stroke();last=p;});
  canvas.addEventListener("pointerup",()=>drawing=false);}
 if(mode==="pose"){canvas.addEventListener("pointerdown",e=>{const p=pos(e);let best=1e9;
   Object.entries(joints).forEach(([k,j])=>{const d=(j[0]-p[0])**2+(j[1]-p[1])**2;if(d<best){best=d;dragJ=k;}});});
  canvas.addEventListener("pointermove",e=>{if(dragJ){joints[dragJ]=pos(e);render();}});
  canvas.addEventListener("pointerup",()=>dragJ=null);}
 function pos(e){const r=canvas.getBoundingClientRect();return[(e.clientX-r.left)/r.width*canvas.width,(e.clientY-r.top)/r.height*canvas.height];}
 function render(){const ctx=canvas.getContext("2d");
  if(mode==="graph"){canvas.width=1240;canvas.height=1754;ctx.fillStyle=ctl.bg.value;ctx.fillRect(0,0,1240,1754);
   const sp=clamp(+ctl.spacing.value||36,8,200),mj=Math.max(2,+ctl.major.value||5);
   for(let x=0,i=0;x<=1240;x+=sp,i++){ctx.strokeStyle=ctl.line.value;ctx.globalAlpha=i%mj===0?0.95:0.4;ctx.lineWidth=i%mj===0?2:1;
     ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,1754);ctx.stroke();}
   for(let y=0,i=0;y<=1754;y+=sp,i++){ctx.strokeStyle=ctl.line.value;ctx.globalAlpha=i%mj===0?0.95:0.4;ctx.lineWidth=i%mj===0?2:1;
     ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(1240,y);ctx.stroke();}
   ctx.globalAlpha=1;return;}
  if(mode==="wrapping"){canvas.width=1200;canvas.height=1200;ctx.fillStyle=ctl.bg.value;ctx.fillRect(0,0,1200,1200);
   ctx.fillStyle=ctl.fg.value;ctx.font=+ctl.size.value+"px sans-serif";ctx.textAlign="center";
   const g=+ctl.gap.value;for(let y=g/2,row=0;y<1200;y+=g,row++)for(let x=g/2+(row%2?g/2:0);x<1200;x+=g)
     ctx.fillText(ctl.text.value||"★",x,y+ +ctl.size.value/3);return;}
  if(mode==="string"){canvas.width=900;canvas.height=900;ctx.fillStyle=ctl.bg.value;ctx.fillRect(0,0,900,900);
   const n=clamp(+ctl.points.value||120,12,360),m=+ctl.mult.value||2;ctx.strokeStyle=ctl.fg.value;ctx.globalAlpha=0.55;ctx.lineWidth=1;
   const P=i=>[450+400*Math.cos(i/n*Math.PI*2),450+400*Math.sin(i/n*Math.PI*2)];
   ctx.beginPath();for(let i=0;i<n;i++){const a=P(i),b=P((i*m)%n);ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);}ctx.stroke();ctx.globalAlpha=1;return;}
  if(mode==="blob"){canvas.width=800;canvas.height=800;ctx.clearRect(0,0,800,800);
   const d=blobPath(400,400,300,clamp(+ctl.points.value||7,4,14),mulberry(seed));
   ctx.fillStyle=ctl.fg.value;ctx.fill(new Path2D(d));
   out.set('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800"><path d="'+d+'" fill="'+ctl.fg.value+'"/></svg>');return;}
  if(mode==="pattern"){const svg=patternSVG(ctl.shape.value,+ctl.size.value,ctl.fg.value,ctl.bg.value);out.set(svg);
   const img=new Image();img.onload=()=>{canvas.width=720;canvas.height=720;ctx.drawImage(img,0,0,720,720);};
   img.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg);return;}
  if(mode==="signature"){/* keep hand drawing; only typed text redrawn on name/color change via clear */
   if(document.activeElement===ctl.name||document.activeElement===ctl.fg){ctx.clearRect(0,0,900,420);
     ctx.fillStyle=ctl.fg.value;ctx.font="italic 110px 'Segoe Script','Brush Script MT',cursive";ctx.textAlign="center";
     ctx.fillText(ctl.name.value,450,240);}
   return;}
  if(mode==="pose"){canvas.width=900;canvas.height=900;ctx.fillStyle="#f4f1ea";ctx.fillRect(0,0,900,900);
   ctx.strokeStyle="#333";ctx.lineWidth=16;ctx.lineCap="round";
   bones.forEach(([a,b])=>{ctx.beginPath();ctx.moveTo(joints[a][0],joints[a][1]);ctx.lineTo(joints[b][0],joints[b][1]);ctx.stroke();});
   ctx.beginPath();ctx.arc(joints.head[0],joints.head[1]-46,52,0,7);ctx.fillStyle="#f2c9a0";ctx.fill();ctx.lineWidth=5;ctx.stroke();
   ctx.fillStyle="#c0392b";Object.values(joints).forEach(j=>{ctx.beginPath();ctx.arc(j[0],j[1],13,0,7);ctx.fill();});return;}
 }
 if(mode==="blob")root.appendChild(TB.button("New random blob",()=>{seed=Math.floor(Math.random()*1e9);render();}));
 onAll(Object.values(ctl),render);
}
/* ---------- photo booth ---------- */
function mountBooth(root,tool){const video=h("video",{autoplay:"",playsinline:""});video.style.maxWidth="100%";video.muted=true;
 const canvas=mkCanvas(800,600),filter=sel([["none","None"],["grayscale(100%)","Mono"],["sepia(60%)","Sepia"],["saturate(160%) contrast(110%)","Vivid"],["hue-rotate(90deg)","Hue shift"]],"none");
 let stream=null;
 root.append(TB.field("Filter",filter),video,canvas,TB.row(
  TB.button("Start camera",async()=>{try{stream=await navigator.mediaDevices.getUserMedia({video:true});video.srcObject=stream;}
    catch(e){alert("Camera unavailable or permission denied. You can still use the image tools with a file.");}},true),
  TB.button("Capture",()=>{if(!video.videoWidth)return alert("Start the camera first.");
    canvas.width=video.videoWidth;canvas.height=video.videoHeight;const ctx=canvas.getContext("2d");
    ctx.filter=filter.value;ctx.drawImage(video,0,0);ctx.filter="none";}),
  TB.button("Download photo",()=>dlCanvas(canvas,"photo-booth.png")),
  TB.button("Stop camera",()=>{if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null;})),
  TB.note("Camera runs locally; photos are only downloaded by you."));
}
/* ---------- audio engines ---------- */
function mountDrum(root,tool){const rows=[["Kick","#e74c3c"],["Snare","#f39c12"],["Hat","#3498db"],["Clap","#2ecc71"]];
 const grid=rows.map(()=>Array(16).fill(false));
 grid[0][0]=grid[0][8]=grid[1][4]=grid[1][12]=true;for(let i=0;i<16;i+=2)grid[2][i]=true;
 const bpm=num(120,1,40,240),wrap=h("div");let playing=false,step=0,timer=null;
 rows.forEach((r,ri)=>{const row=TB.row(h("span",{text:r[0]}));row.style.flexWrap="wrap";
  for(let s=0;s<16;s++){const b=TB.button(String(s+1),()=>{grid[ri][s]=!grid[ri][s];paint();});
   b.dataset.r=ri;b.dataset.s=s;b.style.minWidth="38px";row.appendChild(b);}wrap.appendChild(row);});
 function paint(){wrap.querySelectorAll("button").forEach(b=>{const on=grid[b.dataset.r][b.dataset.s];
   b.style.background=on?rows[b.dataset.r][1]:"";b.style.color=on?"#fff":"";b.style.opacity=(+b.dataset.s%4===0)?"1":"0.75";});}
 function playStep(s){if(grid[0][s]){const ac=audioCtx(),o=ac.createOscillator(),g=ac.createGain();
    o.frequency.setValueAtTime(150,ac.currentTime);o.frequency.exponentialRampToValueAtTime(45,ac.currentTime+0.12);
    g.gain.setValueAtTime(0.7,ac.currentTime);g.gain.exponentialRampToValueAtTime(0.001,ac.currentTime+0.16);
    o.connect(g).connect(ac.destination);o.start();o.stop(ac.currentTime+0.2);}
  if(grid[1][s])noiseBurst(0.14,1800,"bandpass",0.5);
  if(grid[2][s])noiseBurst(0.05,8000,"highpass",0.22);
  if(grid[3][s]){noiseBurst(0.09,1200,"bandpass",0.45);setTimeout(()=>noiseBurst(0.09,1200,"bandpass",0.35),35);}}
 root.append(TB.field("Tempo (BPM)",bpm),wrap,TB.row(
  TB.button("Play / Stop",()=>{playing=!playing;step=0;
    if(playing){audioCtx();const tick=()=>{playStep(step);step=(step+1)%16;
      timer=setTimeout(tick,60000/(+bpm.value||120)/4);};tick();}
    else clearTimeout(timer);},true),
  TB.button("Clear",()=>{grid.forEach(r=>r.fill(false));paint();})),
  TB.note("16-step sequencer, all sounds synthesized in your browser."));
 paint();
}
function mountEar(root,tool){const mode=tool.config.mode,msg=h("p",{text:"Press play, then choose what you heard."});
 let answer=null,score=0,total=0;const choices=h("div");
 function quiz(){choices.replaceChildren();
  if(mode==="interval"){const base=57+Math.floor(Math.random()*12),semi=1+Math.floor(Math.random()*12);answer=semi;
   tone(noteFreq(base),0.7);tone(noteFreq(base+semi),0.9,"sine",audioCtx().currentTime+0.75);
   INTERVALS.slice(1).forEach((name,i)=>choices.appendChild(TB.button(name,()=>grade(i+1===answer,name))));}
  else if(mode==="pitch"){const midi=60+Math.floor(Math.random()*12);answer=midi; tone(noteFreq(midi),1.1);
   NOTE_NAMES.forEach((n,i)=>choices.appendChild(TB.button(n,()=>grade(60+i===answer,noteName(answer)))));}
  else{const base=440*(0.8+Math.random()*0.5),same=Math.random()<0.5;answer=same;
   tone(base,0.7);tone(same?base:base*Math.pow(2,(Math.random()<0.5?1:-1)/12),0.7,"sine",audioCtx().currentTime+0.8);
   choices.append(TB.button("Same pitch",()=>grade(answer===true,"same")),TB.button("Different pitch",()=>grade(answer===false,"different")));}
 }
 function grade(ok,label){total++;if(ok)score++;
  msg.textContent=(ok?"Correct! ":"Not quite — it was "+label+". ")+"Score: "+score+"/"+total+". Press play for the next one.";}
 root.append(msg,TB.button("▶ Play",quiz,true),choices,
  TB.note(mode==="pitch"?"Perfect-pitch check: name the note with no reference tone.":
   mode==="interval"?"Two notes play in sequence; name the interval between them.":
   "Two tones play; are they the same pitch or different?"));
}
function mountEngineSim(root,tool){const kind=tool.config.kind;
 const conf={engine:[55,220,"sawtooth"],exhaust:[38,140,"sawtooth"],f1:[180,900,"sawtooth"],harley:[28,95,"square"],motorcycle:[45,260,"sawtooth"]}[kind]||[55,220,"sawtooth"];
 const rpm=rng(0,100,25),label=TB.note("");let nodes=null;
 function freq(){return conf[0]+(conf[1]-conf[0])*(+rpm.value/100);}
 root.append(TB.field("Throttle / RPM",rpm),label,TB.row(
  TB.button("Start engine",()=>{if(nodes)return;const ac=audioCtx(),o=ac.createOscillator(),o2=ac.createOscillator(),
     f=ac.createBiquadFilter(),g=ac.createGain(),lfo=ac.createOscillator(),lg=ac.createGain();
    o.type=conf[2];o2.type="square";f.type="lowpass";f.frequency.value=900;g.gain.value=0.12;
    lfo.frequency.value=kind==="harley"?9:22;lg.gain.value=0.05;lfo.connect(lg).connect(g.gain);
    o.connect(f);o2.connect(f);f.connect(g).connect(ac.destination);o.start();o2.start();lfo.start();
    nodes={o,o2,g,lfo};upd();},true),
  TB.button("Stop",()=>{if(!nodes)return;Object.values(nodes).forEach(n=>{try{n.stop&&n.stop();}catch(e){}});nodes=null;})),
  TB.note("Synthesized with oscillators — a playful approximation, not a recording of any real vehicle."));
 function upd(){label.textContent="≈ "+Math.round(freq()*30)+" RPM (fundamental "+Math.round(freq())+" Hz)";
  if(nodes){nodes.o.frequency.value=freq();nodes.o2.frequency.value=freq()*2.02;}}
 onAll([rpm],upd);
}
function mountAudioFile(root,tool){const mode=tool.config.mode;
 if(mode==="trim")return mountAudioTrim(root);
 let buffer=null,src=null,nodes=null,raf=null;
 const presets={bass:{semi:0,bass:14,rate:1,reverb:0},key:{semi:2,bass:0,rate:1,reverb:0},pitch:{semi:4,bass:0,rate:1,reverb:0},
  nightcore:{semi:0,bass:2,rate:1.28,reverb:0},slowed:{semi:0,bass:4,rate:0.82,reverb:0.55},visualizer:{semi:0,bass:0,rate:1,reverb:0}};
 const p=presets[mode]||presets.key;
 const semi=rng(-12,12,p.semi),bass=rng(-12,24,p.bass),rate=rng(50,160,Math.round(p.rate*100)),rev=rng(0,100,Math.round(p.reverb*100));
 const canvas=mkCanvas(900,300),info=TB.note("Choose an audio file. It stays on your device.");
 root.append(fileBtn("audio/*","Audio file",async f=>{const ac=audioCtx();
   buffer=await ac.decodeAudioData(await f.arrayBuffer());
   info.textContent=f.name+" — "+buffer.duration.toFixed(1)+" s, "+buffer.sampleRate+" Hz, "+buffer.numberOfChannels+" channel(s)";}),info,
  TB.field("Pitch / key shift (semitones, via playback speed)",semi),TB.field("Bass gain (dB, low shelf)",bass),
  TB.field("Speed %",rate),TB.field("Reverb mix %",rev),canvas,TB.row(
  TB.button("Play",()=>{if(!buffer)return alert("Choose an audio file first.");stop();const ac=audioCtx();
    src=ac.createBufferSource();src.buffer=buffer;src.playbackRate.value=(+rate.value/100)*Math.pow(2,+semi.value/12);
    const shelf=ac.createBiquadFilter();shelf.type="lowshelf";shelf.frequency.value=180;shelf.gain.value=+bass.value;
    const analyser=ac.createAnalyser();analyser.fftSize=256;
    const dry=ac.createGain(),wet=ac.createGain(),conv=ac.createConvolver();conv.buffer=impulse(ac,2.4);
    dry.gain.value=1-+rev.value/200;wet.gain.value=+rev.value/100;
    src.connect(shelf);shelf.connect(dry).connect(analyser);shelf.connect(conv).connect(wet).connect(analyser);
    analyser.connect(ac.destination);src.start();nodes={analyser};
    const draw=()=>{const ctx=canvas.getContext("2d");ctx.fillStyle="#111418";ctx.fillRect(0,0,900,300);
      const data=new Uint8Array(analyser.frequencyBinCount);analyser.getByteFrequencyData(data);
      ctx.fillStyle="#7ac74f";const bw=900/data.length;
      data.forEach((v,i)=>ctx.fillRect(i*bw,300-v/255*290,bw-1,v/255*290));
      raf=requestAnimationFrame(draw);};draw();},true),
  TB.button("Stop",stop),
  TB.button("Export WAV with these settings",async()=>{if(!buffer)return alert("Choose an audio file first.");
    const r=(+rate.value/100)*Math.pow(2,+semi.value/12),dur=buffer.duration/r+ (+rev.value>0?2:0);
    const off=new OfflineAudioContext(2,Math.ceil(dur*44100),44100),s=off.createBufferSource();s.buffer=buffer;s.playbackRate.value=r;
    const shelf=off.createBiquadFilter();shelf.type="lowshelf";shelf.frequency.value=180;shelf.gain.value=+bass.value;
    const dry=off.createGain(),wet=off.createGain(),conv=off.createConvolver();conv.buffer=impulse(off,2.4);
    dry.gain.value=1-+rev.value/200;wet.gain.value=+rev.value/100;
    s.connect(shelf);shelf.connect(dry).connect(off.destination);shelf.connect(conv).connect(wet).connect(off.destination);
    s.start();const rendered=await off.startRendering();TB.download(mode+".wav",wavBlob(rendered),"audio/wav");})),
  TB.note("Honest note: pitch/key change here is playback-speed based (tempo changes too), like classic nightcore/slowed edits. Reverb is a generated impulse response."));
 function impulse(ctx,secs){const len=ctx.sampleRate*secs,buf=ctx.createBuffer(2,len,ctx.sampleRate);
  for(let c=0;c<2;c++){const d=buf.getChannelData(c);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/len,2.6);}return buf;}
 function stop(){if(src){try{src.stop();}catch(e){}src=null;}if(raf)cancelAnimationFrame(raf);}
}
function mountCamelot(root,tool){const info=h("p",{text:"Pick a key to see harmonically compatible keys."}),grid=h("div");
 Object.entries(CAMELOT).forEach(([key,code])=>{const b=TB.button(code+" · "+key,()=>{
   const compat=camelotCompatible(code);
   const names=compat.map(c=>c+" ("+(Object.keys(CAMELOT).find(k=>CAMELOT[k]===c)||"")+")");
   info.textContent=key+" is "+code+". Mixes well with: "+names.join(", ")+".";
   grid.querySelectorAll("button").forEach(x=>x.style.outline=compat.includes(x.dataset.code)?"3px solid #7ac74f":"");});
  b.dataset.code=code;b.style.margin="3px";grid.appendChild(b);});
 root.append(info,grid,TB.note("Camelot wheel: same code, ±1 on the wheel, or the relative major/minor (A↔B) blend harmonically."));
}
function mountDistribution(root,tool){const mode=tool.config.mode;
 if(mode==="bias"){const names=area("One name per line",6,"Ana\nBen\nCleo\nDan"),stage=h("div");let pairs=[],wins={},idx=0;
  root.append(TB.field("Names",names),TB.button("Start sorting",()=>{
    const list=[...new Set(names.value.split("\n").map(s=>s.trim()).filter(Boolean))];
    if(list.length<2)return alert("Add at least two names.");
    pairs=[];wins={};list.forEach(n=>wins[n]=0);
    for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++)pairs.push([list[i],list[j]]);
    pairs.sort(()=>Math.random()-0.5);idx=0;next();},true),stage,
   TB.note("Every pair faces off once; ranking is by wins. Ties share a rank."));
  function next(){if(idx>=pairs.length){const ranked=Object.entries(wins).sort((a,b)=>b[1]-a[1]);
     stage.replaceChildren(h("h3",{text:"Your ranking"}),
      ...ranked.map(([n,w],i)=>h("div",{text:(i+1)+". "+n+" — "+w+" win"+(w===1?"":"s")})));
     return;}
   const[a,b]=pairs[idx];stage.replaceChildren(
    TB.note("Match "+(idx+1)+" of "+pairs.length+" — who do you prefer?"),
    TB.row(TB.button(a,()=>{wins[a]++;idx++;next();},true),TB.button(b,()=>{wins[b]++;idx++;next();},true)));}return;}
 const entries=area("One per line: Name, seconds",6,"Ana, 42\nBen, 35\nCleo, 28\nDan, 15"),
  canvas=mkCanvas(900,420),list=h("div");
 root.append(TB.field("Singers and line seconds",entries),canvas,list);
 function render(){const parsed=entries.value.split("\n").map(l=>{const p=l.split(",");
    return{name:(p[0]||"").trim(),seconds:parseFloat(p[1])||0};}).filter(e=>e.name);
  const dist=lineDistribution(parsed),ctx=canvas.getContext("2d");
  canvas.height=Math.max(120,dist.length*64+30);ctx.fillStyle="#111418";ctx.fillRect(0,0,900,canvas.height);
  const cols=["#e74c3c","#f39c12","#2ecc71","#3498db","#9b59b6","#e67e22","#1abc9c","#fd79a8"];
  dist.forEach((e,i)=>{const y=24+i*64;ctx.fillStyle="#fff";ctx.font="bold 26px sans-serif";ctx.textAlign="left";
    ctx.fillText(e.name,24,y+8);ctx.fillStyle=cols[i%cols.length];
    ctx.fillRect(220,y-20,Math.max(2,e.percent/100*560),34);
    ctx.fillStyle="#fff";ctx.fillText(e.percent.toFixed(1)+"%",800,y+8);});
  list.replaceChildren(...dist.map(e=>h("div",{text:e.name+": "+e.seconds+"s ("+e.percent.toFixed(1)+"%)"})));}
 onAll([entries],render);
}
function mountMidi(root,tool){const play=tool.config.mode==="player";let midi=null,timers=[];
 const info=TB.note("Choose a .mid file. It stays on your device."),out=TB.output();
 root.append(fileBtn(".mid,.midi,audio/midi","MIDI file",async f=>{
   try{midi=parseMidi(new Uint8Array(await f.arrayBuffer()));
     info.textContent=f.name+": format "+midi.format+", "+midi.tracks+" track(s), division "+midi.division+
      " ticks/beat, tempo "+Math.round(60000000/midi.tempo)+" BPM, "+midi.notes.length+" notes.";
     out.set(midi.notes.slice(0,200).map(n=>noteName(n.note)+" @tick "+n.start+" len "+n.duration+" ch "+n.channel).join("\n")+
      (midi.notes.length>200?"\n…":""));
   }catch(e){info.textContent="Could not parse: "+e.message;}}),info);
 if(play)root.appendChild(TB.row(
  TB.button("▶ Play",()=>{if(!midi)return alert("Load a MIDI file first.");stop();
    const ac=audioCtx(),secPerTick=(midi.tempo/1e6)/(midi.division||480),t0=ac.currentTime+0.1;
    midi.notes.slice(0,2000).forEach(n=>tone(noteFreq(n.note),Math.max(0.12,n.duration*secPerTick),
      n.channel===9?"square":"triangle",t0+n.start*secPerTick,0.05+n.velocity/127*0.14));},true),
  TB.button("Stop (reload page for long files)",stop)));
 root.append(out.root,TB.note("Notes are synthesized with simple oscillators; drum channel 10 uses a square blip."));
 function stop(){timers.forEach(clearTimeout);timers=[];}
}
function mountVocal(root,tool){const mode=tool.config.mode,msg=h("p",{text:mode==="vocal"?"Sing a low note, then a high note.":"Record a phrase, then hear it reversed."});
 let stream=null,raf=null,lo=1e9,hi=0,recorder=null,chunks=[],buffer=null;
 root.append(msg,TB.row(
  TB.button(mode==="vocal"?"Start microphone":"● Record",async()=>{
    try{stream=await navigator.mediaDevices.getUserMedia({audio:true});}
    catch(e){return alert("Microphone unavailable or permission denied.");}
    if(mode==="reverse"){chunks=[];recorder=new MediaRecorder(stream);
      recorder.ondataavailable=e=>chunks.push(e.data);
      recorder.onstop=async()=>{const blob=new Blob(chunks),ac=audioCtx();
        buffer=await ac.decodeAudioData(await blob.arrayBuffer());reverseBuffer();
        msg.textContent="Recorded "+buffer.duration.toFixed(1)+" s. Play it reversed or download the WAV.";};
      recorder.start();msg.textContent="Recording… press Stop when done.";return;}
    const ac=audioCtx(),src=ac.createMediaStreamSource(stream),an=ac.createAnalyser();an.fftSize=2048;src.connect(an);
    const data=new Float32Array(an.fftSize);
    const loop=()=>{an.getFloatTimeDomainData(data);const f=autocorrelate(data,ac.sampleRate);
      if(f>50&&f<1200){lo=Math.min(lo,f);hi=Math.max(hi,f);
        const midi=Math.round(69+12*Math.log2(f/440));
        msg.textContent="Now: "+noteName(midi)+" ("+f.toFixed(0)+" Hz) · Range so far: "+
          noteName(Math.round(69+12*Math.log2(lo/440)))+" – "+noteName(Math.round(69+12*Math.log2(hi/440)));}
      raf=requestAnimationFrame(loop);};loop();},true),
  TB.button("Stop",()=>{if(recorder&&recorder.state!=="inactive")recorder.stop();
    if(stream)stream.getTracks().forEach(t=>t.stop());if(raf)cancelAnimationFrame(raf);}),
  mode==="reverse"?TB.button("▶ Play reversed",()=>{if(!buffer)return alert("Record first.");
    const ac=audioCtx(),s=ac.createBufferSource();s.buffer=buffer;s.connect(ac.destination);s.start();}):h("span"),
  mode==="reverse"?TB.button("Download reversed WAV",()=>{if(buffer)TB.download("reversed.wav",wavBlob(buffer),"audio/wav");}):h("span")),
  TB.note("Microphone audio is processed locally and never uploaded."));
 function reverseBuffer(){for(let c=0;c<buffer.numberOfChannels;c++){const d=buffer.getChannelData(c);
   for(let i=0;i<d.length/2;i++){const t=d[i];d[i]=d[d.length-1-i];d[d.length-1-i]=t;}}}
 function autocorrelate(buf,sr){let rms=0;for(const v of buf)rms+=v*v;if(Math.sqrt(rms/buf.length)<0.01)return -1;
  let best=-1,bestCorr=0,lastCorr=1,found=false;
  for(let lag=20;lag<buf.length/2;lag++){let corr=0;for(let i=0;i<buf.length-lag;i++)corr+=buf[i]*buf[i+lag];
   corr/=(buf.length-lag);
   if(corr>0.9&&corr>lastCorr){found=true;if(corr>bestCorr){bestCorr=corr;best=lag;}}
   else if(found)break;lastCorr=corr;}
  return best>0?sr/best:-1;}
}

/* ---------- base64 -> image ---------- */
function mountBase64Image(root){let blob=null,ext="png";
 const text=area("Paste base64 here — a full data:image/png;base64,… URI or the raw string",6),
  info=TB.note("Decoding happens in your browser; nothing is uploaded."),
  preview=h("img",{alt:"Decoded image preview"});
 preview.style.maxWidth="100%";preview.style.display="none";
 root.append(TB.field("Base64 string",text),TB.row(
  TB.button("Decode & preview",()=>{try{const r=parseBase64Image(text.value);
    blob=new Blob([r.bytes],{type:r.mime});ext=r.ext;
    preview.src=URL.createObjectURL(blob);preview.style.display="block";
    preview.onload=()=>{info.textContent="Decoded: "+r.mime+", "+preview.naturalWidth+"×"+
     preview.naturalHeight+" px, "+(r.bytes.length/1024).toFixed(1)+" KB.";};
    preview.onerror=()=>{info.textContent="Decoded "+r.bytes.length+" bytes ("+r.mime+
     "), but the browser cannot display it as an image — it may be truncated or not an image at all. You can still download the raw bytes.";};
   }catch(e){info.textContent=e.message;preview.style.display="none";blob=null;}},true),
  TB.button("Download image",()=>{if(!blob)return alert("Decode something first.");
   TB.download("image."+ext,blob,blob.type);})),info,preview,
  TB.note("Raw base64 with no data: prefix is fine too — the format is sniffed from the first bytes (PNG, JPEG, GIF, WebP, BMP, SVG)."));
}
/* ---------- audio trimmer ---------- */
function mountAudioTrim(root){let buffer=null,src=null;
 const info=TB.note("Choose an audio file. It stays on your device."),
  start=num(0,0.1,0),end=num(0,0.1,0),canvas=mkCanvas(900,160);
 root.append(fileBtn("audio/*","Audio file",async f=>{try{
   buffer=await audioCtx().decodeAudioData(await f.arrayBuffer());
   start.value=0;end.value=buffer.duration.toFixed(2);
   info.textContent=f.name+" — "+buffer.duration.toFixed(2)+" s, "+buffer.sampleRate+
    " Hz, "+buffer.numberOfChannels+" channel(s). Set start/end in seconds.";
   draw();}catch(e){info.textContent="Could not decode that file — your browser may not support its format (MP3, WAV, OGG and M4A usually work).";}}),
  info,TB.field("Start (seconds)",start),TB.field("End (seconds)",end),canvas,TB.row(
  TB.button("▶ Play selection",()=>{const r=range();if(!r)return;stop();
   const ac=audioCtx();src=ac.createBufferSource();src.buffer=buffer;
   src.connect(ac.destination);src.start(0,r.start,r.duration);},true),
  TB.button("Stop",stop),
  TB.button("Download trimmed WAV",()=>{const r=range();if(!r)return;
   const chans=[];for(let c=0;c<Math.min(2,buffer.numberOfChannels);c++)
    chans.push(buffer.getChannelData(c).subarray(
     Math.floor(r.start*buffer.sampleRate),Math.floor(r.end*buffer.sampleRate)));
   TB.download("trimmed.wav",new Blob([encodeWav(chans,buffer.sampleRate)],{type:"audio/wav"}),"audio/wav");})),
  TB.note("Output is uncompressed WAV, so a few seconds can be a megabyte or more. Trimming is sample-accurate; there are no fades, so a cut mid-waveform can click."));
 function range(){if(!buffer){alert("Choose an audio file first.");return null;}
  const r=trimRange(buffer.duration,+start.value,end.value===""?null:+end.value);
  if(!r.valid){info.textContent="End must be after start (file is "+buffer.duration.toFixed(2)+" s long).";return null;}
  info.textContent="Selection: "+r.start.toFixed(2)+"s → "+r.end.toFixed(2)+"s ("+r.duration.toFixed(2)+" s).";
  return r;}
 function stop(){if(src){try{src.stop();}catch(e){}src=null;}}
 function draw(){const ctx=canvas.getContext("2d");ctx.fillStyle="#111418";ctx.fillRect(0,0,900,160);
  if(!buffer)return;const d=buffer.getChannelData(0),r=trimRange(buffer.duration,+start.value,
   end.value===""?null:+end.value),step=Math.max(1,Math.floor(d.length/900));
  ctx.fillStyle="#7ac74f";
  for(let x=0;x<900;x++){let peak=0;const o=x*step;
   for(let i=0;i<step;i+=Math.max(1,step>>4))peak=Math.max(peak,Math.abs(d[o+i]||0));
   const inSel=buffer.duration&&(x/900*buffer.duration>=r.start&&x/900*buffer.duration<=r.end);
   ctx.globalAlpha=inSel?1:0.3;ctx.fillRect(x,80-peak*76,1,Math.max(1,peak*152));}
  ctx.globalAlpha=1;}
 onAll([start,end],draw);
}
/* ---------- PDF engine (metadata viewer + images to PDF) ---------- */
function mountPdf(root,tool){const mode=tool.config.mode,out=TB.output();
 if(mode==="metadata"){
  const info=TB.note("Choose a PDF. It is read locally and never uploaded.");
  root.append(fileBtn("application/pdf,.pdf","PDF file",async f=>{
   const bytes=new Uint8Array(await f.arrayBuffer());
   if(latin1(bytes.subarray(0,5))!=="%PDF-"){info.textContent="That file does not start with %PDF- — it is probably not a PDF.";return;}
   const m=parsePdfMetadata(bytes),lines=[
    "File: "+f.name,"Size: "+(f.size/1024).toFixed(1)+" KB",
    "PDF version: "+(m.version||"unknown"),
    "Pages (counted from page objects): "+m.pages,
    "Encrypted: "+(m.encrypted?"yes":"no")];
   const labels={Title:"Title",Author:"Author",Subject:"Subject",Keywords:"Keywords",
    Creator:"Creator",Producer:"Producer",CreationDate:"Created",ModDate:"Modified",Trapped:"Trapped"};
   Object.keys(labels).forEach(k=>{if(m.info[k])lines.push(labels[k]+": "+m.info[k]);});
   if(!m.infoFound)lines.push("No readable document-info dictionary found.");
   if(m.objectStreams)lines.push("Note: this PDF uses compressed object streams. Metadata stored only inside them (common in newer PDFs) cannot be read by this lightweight parser, so fields may be missing even though the file has them.");
   out.set(lines.join("\n"));info.textContent="Done — see below.";}),info,out.root,
   TB.note("Reads the trailer and document-info dictionary directly. XMP-only metadata and info hidden in compressed object streams are not shown; the page count can also be off in files that compress their page tree."));
  return;}
 let files=[];
 const info=TB.note("Choose images — one PDF page per image, in the order you pick them. They stay on your device."),
  page=sel([["a4","A4 page"],["letter","Letter page"],["fit","Page fits each image"]],"a4"),
  margin=num(36,1,0,200),q=rng(40,100,88);
 root.append(fileBtn("image/*","Images",fs=>{files=fs;
   info.textContent=fs.length+" image(s) ready: "+fs.map(f=>f.name).join(", ");},true),info,
  TB.field("Page size",page),TB.field("Margin (points, A4/Letter only)",margin),
  TB.field("JPEG quality %",q),
  TB.button("Build & download PDF",async()=>{if(!files.length)return alert("Choose images first.");
   info.textContent="Building PDF…";const images=[];
   for(const f of files){const im=await new Promise((res,rej)=>{
     const u=URL.createObjectURL(f),i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=u;});
    const cap=capPixels(im.width,im.height,4000000),c=document.createElement("canvas");
    c.width=cap.width;c.height=cap.height;const x=c.getContext("2d");
    x.fillStyle="#ffffff";x.fillRect(0,0,cap.width,cap.height);x.drawImage(im,0,0,cap.width,cap.height);
    const b=await new Promise(r=>c.toBlob(r,"image/jpeg",+q.value/100));
    images.push({jpeg:new Uint8Array(await b.arrayBuffer()),width:cap.width,height:cap.height});}
   const pdf=buildPdfFromJpegs(images,{page:page.value,margin:+margin.value||0,
    pageWidth:page.value==="letter"?612:595,pageHeight:page.value==="letter"?792:842});
   TB.download("images.pdf",new Blob([pdf],{type:"application/pdf"}),"application/pdf");
   info.textContent="PDF built: "+images.length+" page(s), "+(pdf.length/1024).toFixed(1)+" KB.";},true),
  TB.note("Images are re-encoded as JPEG inside the PDF (transparency becomes white), and anything over 4 megapixels is scaled down first so the file stays sane. Page order follows your file selection — there is no reordering step."));
}
/* ---------- dispatch ---------- */
const ENGINES={image:mountImage,multi:mountMulti,poster:mountPoster,name:mountName,token:mountToken,
 minecraft:mountMinecraft,calc:mountCalc,simulator:mountSimulator,timer:mountTimer,textgen:mountTextGen,
 art:mountArt,booth:mountBooth,drum:mountDrum,ear:mountEar,engineSim:mountEngineSim,audioFile:mountAudioFile,
 camelot:mountCamelot,distribution:mountDistribution,midi:mountMidi,vocal:mountVocal,pdf:mountPdf};
if(typeof window!=="undefined"){window.ToolFamilies=window.ToolFamilies||{};
 window.ToolFamilies.media={mount(root,tool){const fn=ENGINES[tool.engine];
   if(!fn){root.appendChild(TB.note("Unknown engine: "+tool.engine));return;}fn(root,tool);}};}
if(typeof module!=="undefined"&&module.exports){module.exports={averageColor,extractPalette,stylizeName,generateNames,mulberry,
 minecraftCircle,sphereLayers,chunkInfo,netherCoords,slimeChunk,heartGrid,camelotCode,camelotCompatible,
 lineDistribution,cm360,edpi,sensConvert,discordTimestamp,ansiText,alternatingCase,ogTags,noteName,noteFreq,
 blobPath,patternSVG,parseImageMeta,parseMidi,weightedPick,tapBpm,formatTime,
 rotatedBounds,resizeFit,capPixels,splitTiles,watermarkPos,parseBase64Image,sniffImageMime,
 buildIco,trimRange,encodeWav,buildPdfFromJpegs,parsePdfMetadata,ENGINES:Object.keys(ENGINES)};}

"use strict";
/* tools.palv.org — PLAY family. Client-side only, no libs, no network. */
(function(){
var TB=(typeof window!=="undefined"&&window.TB)||null;

/* ---------- pure helpers ---------- */
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;var t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
function shuffle(arr,rng){rng=rng||Math.random;var a=arr.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(rng()*(i+1));var t=a[i];a[i]=a[j];a[j]=t;}return a;}
function pickOne(arr,rng){rng=rng||Math.random;return arr[Math.floor(rng()*arr.length)];}
function rollDice(sides,count,rng){rng=rng||Math.random;var out=[];for(var i=0;i<count;i++)out.push(1+Math.floor(rng()*sides));return out;}
function parseNames(text){return String(text||"").split(/[\n,;]+/).map(function(s){return s.trim();}).filter(Boolean);}
function makeGroups(names,n,rng){var s=shuffle(names,rng),g=[];for(var i=0;i<n;i++)g.push([]);s.forEach(function(x,i){g[i%n].push(x);});return g;}
function secretSanta(names,rng){if(names.length<2)return null;for(var t=0;t<200;t++){var s=shuffle(names,rng),ok=true;for(var i=0;i<names.length;i++)if(s[i]===names[i])ok=false;if(ok)return names.map(function(n,i){return{giver:n,receiver:s[i]};});}return null;}
function bracketRounds(names){
  var n=1;while(n<names.length)n*=2;
  var seeds=[];for(var i=0;i<n;i++)seeds.push(i<names.length?names[i]:null);
  /* standard seeding order */
  var order=[0];while(order.length<n){var next=[];order.forEach(function(s){next.push(s);next.push(2*order.length-1-s);});order=next;}
  var first=order.map(function(i){return seeds[i];}),rounds=[],cur=[];
  for(var i=0;i<n;i+=2)cur.push([first[i],first[i+1]]);
  rounds.push(cur);
  var size=n/2;while(size>1){var r=[];for(var j=0;j<size;j+=2)r.push([null,null]);rounds.push(r);size/=2;}
  return rounds;
}
function bingoCard(rng){rng=rng||Math.random;var cols=[],ranges=[[1,15],[16,30],[31,45],[46,60],[61,75]];
  ranges.forEach(function(r){var pool=[];for(var i=r[0];i<=r[1];i++)pool.push(i);cols.push(shuffle(pool,rng).slice(0,5));});
  var rows=[];for(var y=0;y<5;y++){var row=[];for(var x=0;x<5;x++)row.push(x===2&&y===2?"FREE":cols[x][y]);rows.push(row);}return rows;}
function bingoWords(words,rng){var s=shuffle(words,rng).slice(0,24),rows=[],k=0;
  for(var y=0;y<5;y++){var row=[];for(var x=0;x<5;x++)row.push(x===2&&y===2?"FREE":s[k++]);rows.push(row);}return rows;}
function lotteryDraw(mainCount,mainMax,bonusCount,bonusMax,rng){rng=rng||Math.random;
  function draw(c,m){var p=[];for(var i=1;i<=m;i++)p.push(i);return shuffle(p,rng).slice(0,c).sort(function(a,b){return a-b;});}
  return{main:draw(mainCount,mainMax),bonus:bonusCount?draw(bonusCount,bonusMax):[]};}
function dartsCheckout(score){
  if(score<2||score>170||[159,162,163,165,166,168,169].indexOf(score)>=0)return null;
  var singles=[],doubles=[],trebles=[],i;
  for(i=1;i<=20;i++){singles.push([i,""+i]);doubles.push([2*i,"D"+i]);trebles.push([3*i,"T"+i]);}
  singles.push([25,"25"]);doubles.push([50,"Bull"]);
  var all=trebles.concat(singles).concat(doubles);
  function fin(rem,darts){for(var j=0;j<doubles.length;j++)if(doubles[j][0]===rem)return darts.concat([doubles[j][1]]);return null;}
  var r=fin(score,[]);if(r)return r;
  for(var a=0;a<all.length;a++){r=fin(score-all[a][0],[all[a][1]]);if(r)return r;}
  for(var b=0;b<all.length;b++)for(var c=0;c<all.length;c++){r=fin(score-all[b][0]-all[c][0],[all[b][1],all[c][1]]);if(r)return r;}
  return null;
}
var ZODIAC=[["Capricorn",1,19],["Aquarius",2,18],["Pisces",3,20],["Aries",4,19],["Taurus",5,20],["Gemini",6,20],["Cancer",7,22],["Leo",8,22],["Virgo",9,22],["Libra",10,22],["Scorpio",11,21],["Sagittarius",12,21],["Capricorn",12,31]];
function zodiac(month,day){for(var i=0;i<ZODIAC.length;i++){var z=ZODIAC[i];if(month<z[1]||(month===z[1]&&day<=z[2]))return z[0];}return"Capricorn";}
var CN_ANIMALS=["Rat","Ox","Tiger","Rabbit","Dragon","Snake","Horse","Goat","Monkey","Rooster","Dog","Pig"];
var CN_ELEMENTS=["Wood","Fire","Earth","Metal","Water"];
function chineseZodiac(year){var idx=((year-4)%12+12)%12;var el=CN_ELEMENTS[Math.floor((((year-4)%10)+10)%10/2)];return{animal:CN_ANIMALS[idx],element:el};}
function chineseCompatibility(a,b){var ia=CN_ANIMALS.indexOf(a),ib=CN_ANIMALS.indexOf(b);if(ia<0||ib<0)return null;
  var d=Math.abs(ia-ib)%12;if(ia===ib)return{score:85,label:"Same sign — generally harmonious"};
  if(d===4||d===8)return{score:92,label:"Same trine — traditionally very compatible"};
  if(d===6)return{score:35,label:"Opposite signs — traditionally challenging"};
  if(d===3||d===9)return{score:55,label:"Square — traditionally some friction"};
  return{score:70,label:"Neutral — traditionally workable"};}
function capacitorCode(code){code=String(code).trim();if(!/^\d{3}$/.test(code))return null;
  var pf=parseInt(code.slice(0,2),10)*Math.pow(10,parseInt(code[2],10));
  return{pf:pf,nf:pf/1000,uf:pf/1e6};}
var RES_COLORS={black:0,brown:1,red:2,orange:3,yellow:4,green:5,blue:6,violet:7,gray:8,white:9,gold:-1,silver:-2};
var RES_TOL={brown:1,red:2,green:0.5,blue:0.25,violet:0.1,gold:5,silver:10,none:20};
function resistorColor(bands){ /* [d1,d2,mult,tol] or 5-band */
  if(bands.length===5){var v5=(RES_COLORS[bands[0]]*100+RES_COLORS[bands[1]]*10+RES_COLORS[bands[2]])*Math.pow(10,RES_COLORS[bands[3]]);
    return{ohms:v5,tolerance:RES_TOL[bands[4]]};}
  var v=(RES_COLORS[bands[0]]*10+RES_COLORS[bands[1]])*Math.pow(10,RES_COLORS[bands[2]]);
  return{ohms:v,tolerance:RES_TOL[bands[3]]};}
function smdResistor(code){code=String(code).trim().toUpperCase();var m;
  if(m=code.match(/^(\d+)R(\d+)$/))return parseFloat(m[1]+"."+m[2]);
  if(m=code.match(/^R(\d+)$/))return parseFloat("0."+m[1]);
  if(m=code.match(/^(\d{2})(\d)$/))return parseInt(m[1],10)*Math.pow(10,parseInt(m[2],10));
  if(m=code.match(/^(\d{3})(\d)$/))return parseInt(m[1],10)*Math.pow(10,parseInt(m[2],10));
  return null;}
function caratToMm(carat){return 6.5*Math.cbrt(carat);} /* round brilliant approx */
function mmToCarat(mm){return Math.pow(mm/6.5,3);}
function typingStats(target,typed,seconds){var correct=0;for(var i=0;i<Math.min(target.length,typed.length);i++)if(target[i]===typed[i])correct++;
  var mins=seconds/60;return{wpm:mins>0?Math.round((correct/5)/mins):0,
  accuracy:typed.length?Math.round(100*correct/typed.length):100,correct:correct,typed:typed.length};}
function lifeStep(grid){var h=grid.length,w=grid[0].length,out=[];
  for(var y=0;y<h;y++){var row=[];for(var x=0;x<w;x++){var n=0;
    for(var dy=-1;dy<=1;dy++)for(var dx=-1;dx<=1;dx++){if(!dx&&!dy)continue;
      var yy=(y+dy+h)%h,xx=(x+dx+w)%w;if(grid[yy][xx])n++;}
    row.push(grid[y][x]?(n===2||n===3?1:0):(n===3?1:0));}out.push(row);}return out;}
function sieve(n){var prime=new Array(n+1).fill(true);prime[0]=prime[1]=false;
  for(var i=2;i*i<=n;i++)if(prime[i])for(var j=i*i;j<=n;j+=i)prime[j]=false;
  var out=[];for(var k=2;k<=n;k++)if(prime[k])out.push(k);return out;}
function isPrime(n){if(n<2)return false;for(var i=2;i*i<=n;i++)if(n%i===0)return false;return true;}
function mandelEscape(cx,cy,max){var x=0,y=0;for(var i=0;i<max;i++){var x2=x*x-y*y+cx;y=2*x*y+cy;x=x2;if(x*x+y*y>4)return i;}return max;}
function pendulumPeriod(lengthM,g){return 2*Math.PI*Math.sqrt(lengthM/(g||9.81));}
function projectile(v,angleDeg,g,height){g=g||9.81;height=height||0;var a=angleDeg*Math.PI/180;
  var vx=v*Math.cos(a),vy=v*Math.sin(a);
  var t=(vy+Math.sqrt(vy*vy+2*g*height))/g;
  return{range:vx*t,maxHeight:height+vy*vy/(2*g),time:t};}
function galtonBinomial(rows){var dist=[1];for(var r=0;r<rows;r++){var nd=[1];
  for(var i=1;i<dist.length;i++)nd.push(dist[i-1]+dist[i]);nd.push(1);dist=nd;}
  var total=Math.pow(2,rows);return dist.map(function(x){return x/total;});}
function mazeGen(w,h,rng){rng=rng||Math.random;var cells=[],x,y;
  for(y=0;y<h;y++){var row=[];for(x=0;x<w;x++)row.push({v:false,w:[1,1,1,1]});cells.push(row);}
  var stack=[[0,0]];cells[0][0].v=true;
  while(stack.length){var cur=stack[stack.length-1],cx=cur[0],cy=cur[1],opts=[];
    [[0,-1,0,2],[1,0,1,3],[0,1,2,0],[-1,0,3,1]].forEach(function(d){
      var nx=cx+d[0],ny=cy+d[1];
      if(nx>=0&&ny>=0&&nx<w&&ny<h&&!cells[ny][nx].v)opts.push([nx,ny,d[2],d[3]]);});
    if(!opts.length){stack.pop();continue;}
    var o=opts[Math.floor(rng()*opts.length)];
    cells[cy][cx].w[o[2]]=0;cells[o[1]][o[0]].w[o[3]]=0;cells[o[1]][o[0]].v=true;stack.push([o[0],o[1]]);}
  return cells;}
function wordSearch(words,size,rng){rng=rng||Math.random;var grid=[],i;
  for(i=0;i<size;i++)grid.push(new Array(size).fill(""));
  var placed=[],dirs=[[1,0],[0,1],[1,1],[1,-1]];
  words.map(function(w){return w.toUpperCase().replace(/[^A-Z]/g,"");}).filter(function(w){return w&&w.length<=size;})
  .sort(function(a,b){return b.length-a.length;}).forEach(function(w){
    for(var t=0;t<200;t++){var d=dirs[Math.floor(rng()*dirs.length)];
      var x=Math.floor(rng()*size),y=Math.floor(rng()*size),ok=true;
      for(var k=0;k<w.length;k++){var xx=x+d[0]*k,yy=y+d[1]*k;
        if(xx<0||yy<0||xx>=size||yy>=size||(grid[yy][xx]&&grid[yy][xx]!==w[k])){ok=false;break;}}
      if(ok){for(var k2=0;k2<w.length;k2++)grid[y+d[1]*k2][x+d[0]*k2]=w[k2];placed.push(w);break;}}});
  var letters="ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  for(var y=0;y<size;y++)for(var x=0;x<size;x++)if(!grid[y][x])grid[y][x]=letters[Math.floor(rng()*26)];
  return{grid:grid,placed:placed};}
function cutList(stock,pieces,kerf){kerf=kerf||0;var sorted=pieces.slice().sort(function(a,b){return b-a;}),bins=[];
  sorted.forEach(function(p){var placed=false;
    for(var i=0;i<bins.length;i++){var used=bins[i].reduce(function(s,x){return s+x+kerf;},0);
      if(used+p<=stock){bins[i].push(p);placed=true;break;}}
    if(!placed)bins.push([p]);});
  return bins;}
function cousinName(upA,upB){ /* generations from each person up to common ancestor; 1=parent */
  if(upA===0&&upB===0)return"Same person";
  if(upA===0)return upB===1?"Parent / child":upB===2?"Grandparent / grandchild":"Ancestor ("+(upB-1)+"× great-grandparent) / descendant";
  if(upB===0)return cousinName(upB,upA);
  if(upA===1&&upB===1)return"Siblings";
  if(upA===1||upB===1){var d=Math.max(upA,upB);return d===2?"Aunt/uncle — niece/nephew":"Great-".repeat(d-2)+"aunt/uncle — grand-niece/nephew";}
  var deg=Math.min(upA,upB)-1,rem=Math.abs(upA-upB);
  var ord=["","First","Second","Third","Fourth","Fifth","Sixth"][deg]||(deg+"th");
  return ord+" cousins"+(rem?" "+rem+"× removed":"");}
function lunarAge(date){var synodic=29.53058867,known=Date.UTC(2000,0,6,18,14);
  var days=(date.getTime()-known)/864e5;var age=((days%synodic)+synodic)%synodic;
  return{age:age,illumination:(1-Math.cos(2*Math.PI*age/synodic))/2};}
function julianDay(date){return date.getTime()/864e5+2440587.5;}
function dtg(date){var M=["JAN","FEB","MAR","APR","MAY","JUN","JUL","AUG","SEP","OCT","NOV","DEC"];
  function p(n){return String(n).padStart(2,"0");}
  return p(date.getUTCDate())+p(date.getUTCHours())+p(date.getUTCMinutes())+"Z "+M[date.getUTCMonth()]+" "+String(date.getUTCFullYear()).slice(2);}
function rosaryMystery(day){return["Glorious","Joyful","Sorrowful","Glorious","Luminous","Sorrowful","Joyful"][day];}
function tennisPoint(state,who){ /* state {g:[a,b],p:[a,b],sets:[a,b]} simplified, no tiebreak detail beyond 6-6 -> 7 */
  var s=JSON.parse(JSON.stringify(state)),o=1-who;s.p[who]++;
  var pw=s.p[who],po=s.p[o];
  if(pw>=4&&pw-po>=2){s.g[who]++;s.p=[0,0];
    if(s.g[who]>=6&&s.g[who]-s.g[o]>=2||s.g[who]===7){s.sets[who]++;s.g=[0,0];}}
  return s;}
function tennisLabel(p){var names=["0","15","30","40"];
  if(p[0]>=3&&p[1]>=3){if(p[0]===p[1])return"Deuce";return p[0]>p[1]?"Advantage A":"Advantage B";}
  return names[Math.min(p[0],3)]+"–"+names[Math.min(p[1],3)];}
function armyBodyFat(sex,heightIn,neckIn,waistIn,hipIn){
  var v;
  if(sex==="female")v=163.205*Math.log10(waistIn+hipIn-neckIn)-97.684*Math.log10(heightIn)-78.387;
  else v=86.010*Math.log10(waistIn-neckIn)-70.041*Math.log10(heightIn)+36.76;
  return v;}
function fmtTime(sec){sec=Math.max(0,Math.round(sec));var h=Math.floor(sec/3600),m=Math.floor(sec%3600/60),s=sec%60;
  function p(n){return String(n).padStart(2,"0");}
  return h?p(h)+":"+p(m)+":"+p(s):p(m)+":"+p(s);}
function fmtClock(sec){sec=Math.max(0,sec);var m=Math.floor(sec/60),s=sec-m*60;
  return String(m).padStart(2,"0")+":"+(s<10?"0":"")+s.toFixed(sec<20?1:0);}
function savings52(week,base){return base*week*(week+1)/2;}
function envelopeTotal(n,unit){return unit*n*(n+1)/2;}
function printCost(grams,priceKg,hours,watts,kwhPrice,failPct){
  var mat=grams/1000*priceKg,elec=hours*watts/1000*kwhPrice;
  return{material:mat,electricity:elec,total:(mat+elec)*(1+(failPct||0)/100)};}
function scrambleCube(rng){var moves=["U","D","L","R","F","B"],suf=["","'","2"],out=[],last="";
  for(var i=0;i<20;i++){var m;do{m=pickOne(moves,rng);}while(m===last);last=m;out.push(m+pickOne(suf,rng));}
  return out.join(" ");}

/* ---------- everyday calculators (pure) ---------- */
function pr2(x){return Math.round(x*100)/100;}
function cryptoRandomInt(min,max){
  var range=max-min+1;
  if(range<=0)throw new Error("Empty range");
  var limit=Math.floor(4294967296/range)*range,buf=new Uint32Array(1),x;
  do{
    if(typeof crypto!=="undefined"&&crypto.getRandomValues)crypto.getRandomValues(buf);
    else buf[0]=Math.floor(Math.random()*4294967296);
    x=buf[0];
  }while(x>=limit);
  return min+(x%range);
}
function randomNumbers(min,max,count,unique,randInt){
  min=Math.ceil(min);max=Math.floor(max);count=Math.floor(count);
  if(!isFinite(min)||!isFinite(max)||max<min)throw new Error("Check the range: max must be at least min.");
  if(count<1||count>10000)throw new Error("Count must be between 1 and 10000.");
  if(unique&&count>max-min+1)throw new Error("Cannot pick "+count+" different numbers from a range of "+(max-min+1)+".");
  var draw=randInt||cryptoRandomInt,out=[],seen={};
  while(out.length<count){
    var n=draw(min,max);
    if(unique){if(seen[n])continue;seen[n]=true;}
    out.push(n);
  }
  return out;
}
function percentageCalc(a,b){
  return{
    percentOf:a/100*b,
    asPercent:b===0?null:a/b*100,
    change:a===0?null:(b-a)/Math.abs(a)*100,
    increased:a*(1+b/100),
    decreased:a*(1-b/100)
  };
}
function parseISODate(s){
  var m=String(s||"").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if(!m)return null;
  var d=new Date(Date.UTC(+m[1],+m[2]-1,+m[3]));
  return d.getUTCFullYear()===+m[1]&&d.getUTCMonth()===+m[2]-1&&d.getUTCDate()===+m[3]?d:null;
}
function calendarBreakdown(from,to){ /* from <= to, both UTC dates */
  var y=to.getUTCFullYear()-from.getUTCFullYear();
  var mo=to.getUTCMonth()-from.getUTCMonth();
  var d=to.getUTCDate()-from.getUTCDate();
  if(d<0){mo--;d+=new Date(Date.UTC(to.getUTCFullYear(),to.getUTCMonth(),0)).getUTCDate();}
  if(mo<0){y--;mo+=12;}
  return{years:y,months:mo,days:d};
}
function dateDiffCalc(startStr,endStr){
  var a=parseISODate(startStr),b=parseISODate(endStr);
  if(!a||!b)throw new Error("Pick two valid dates.");
  var sign=b>=a?1:-1,from=sign>0?a:b,to=sign>0?b:a;
  var days=Math.round((to-from)/864e5);
  var weekdays=0,fullWeeks=Math.floor(days/7);
  weekdays=fullWeeks*5;
  for(var i=fullWeeks*7+1;i<=days;i++){
    var dow=new Date(from.getTime()+i*864e5).getUTCDay();
    if(dow>0&&dow<6)weekdays++;
  }
  var cal=calendarBreakdown(from,to);
  return{days:sign*days,absDays:days,weeks:Math.floor(days/7),weekRemainder:days%7,
    years:cal.years,months:cal.months,calDays:cal.days,weekdays:weekdays,
    weekendDays:days-weekdays};
}
function ageCalc(birthStr,asOfStr){
  var birth=parseISODate(birthStr),asOf=parseISODate(asOfStr);
  if(!birth||!asOf)throw new Error("Pick valid dates.");
  if(asOf<birth)throw new Error("The 'as of' date is before the birth date.");
  var cal=calendarBreakdown(birth,asOf);
  var next=new Date(Date.UTC(asOf.getUTCFullYear(),birth.getUTCMonth(),birth.getUTCDate()));
  if(next<asOf)next=new Date(Date.UTC(asOf.getUTCFullYear()+1,birth.getUTCMonth(),birth.getUTCDate()));
  var turning=next.getUTCFullYear()-birth.getUTCFullYear();
  return{years:cal.years,months:cal.months,days:cal.days,
    totalDays:Math.round((asOf-birth)/864e5),
    totalMonths:cal.years*12+cal.months,
    bornWeekday:["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"][birth.getUTCDay()],
    nextBirthday:next.toISOString().slice(0,10),
    daysToBirthday:Math.round((next-asOf)/864e5),turning:turning};
}
function statisticsCalc(nums){
  var a=nums.filter(function(x){return isFinite(x);}).slice().sort(function(x,y){return x-y;});
  if(!a.length)throw new Error("Enter at least one number.");
  var n=a.length,sum=a.reduce(function(s,x){return s+x;},0),mean=sum/n;
  function quantile(q){
    var pos=(n-1)*q,base=Math.floor(pos),rest=pos-base;
    return a[base+1]!==undefined?a[base]+rest*(a[base+1]-a[base]):a[base];
  }
  var counts={},best=0;
  a.forEach(function(x){counts[x]=(counts[x]||0)+1;if(counts[x]>best)best=counts[x];});
  var modes=best>1?Object.keys(counts).filter(function(k){return counts[k]===best;}).map(Number):[];
  var sq=a.reduce(function(s,x){return s+(x-mean)*(x-mean);},0);
  var varPop=sq/n,varSample=n>1?sq/(n-1):null;
  var q1=quantile(0.25),q3=quantile(0.75);
  return{count:n,sum:sum,mean:mean,median:quantile(0.5),modes:modes,modeCount:best,
    min:a[0],max:a[n-1],range:a[n-1]-a[0],q1:q1,q3:q3,iqr:q3-q1,
    variancePopulation:varPop,varianceSample:varSample,
    sdPopulation:Math.sqrt(varPop),sdSample:varSample===null?null:Math.sqrt(varSample)};
}
var WORD_ONES="zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
var WORD_TENS=["","","twenty","thirty","forty","fifty","sixty","seventy","eighty","ninety"];
function intWords(n){
  if(n===0)return "zero";
  var parts=[],scales=[[1e12,"trillion"],[1e9,"billion"],[1e6,"million"],[1e3,"thousand"]];
  scales.forEach(function(sc){
    if(n>=sc[0]){parts.push(intWords(Math.floor(n/sc[0])),sc[1]);n%=sc[0];}
  });
  if(n>=100){parts.push(WORD_ONES[Math.floor(n/100)],"hundred");n%=100;}
  if(n>=20)parts.push(WORD_TENS[Math.floor(n/10)]+(n%10?"-"+WORD_ONES[n%10]:""));
  else if(n>0)parts.push(WORD_ONES[n]);
  return parts.join(" ");
}
function ordinalWords(words){
  var irr={one:"first",two:"second",three:"third",five:"fifth",eight:"eighth",
    nine:"ninth",twelve:"twelfth"};
  var parts=words.split(" "),last=parts[parts.length-1];
  if(last.indexOf("-")>-1){
    var hp=last.split("-");
    hp[1]=irr[hp[1]]||hp[1]+"th";
    parts[parts.length-1]=hp.join("-");
  }else if(irr[last])parts[parts.length-1]=irr[last];
  else if(/y$/.test(last))parts[parts.length-1]=last.slice(0,-1)+"ieth";
  else parts[parts.length-1]=last+"th";
  return parts.join(" ");
}
function numberToWords(input,ordinal){
  var s=String(input).trim().replace(/,/g,"");
  if(!/^-?\d+(\.\d+)?$/.test(s))throw new Error("Enter a number like 1234 or -12.5.");
  var neg=s[0]==="-";if(neg)s=s.slice(1);
  var bits=s.split("."),intPart=parseInt(bits[0],10);
  if(intPart>=1e15)throw new Error("That is too large: this tool goes up to 999 trillion.");
  var words=intWords(intPart);
  if(bits[1]){
    if(ordinal)throw new Error("Ordinals only work for whole numbers.");
    words+=" point "+bits[1].split("").map(function(d){return WORD_ONES[+d];}).join(" ");
  }
  if(ordinal)words=ordinalWords(words);
  return (neg?"minus ":"")+words;
}
function tempToCelsius(v,unit){
  if(unit==="f")return (v-32)*5/9;
  if(unit==="k")return v-273.15;
  if(unit==="r")return v*5/9-273.15;
  return v;
}
function tempFromCelsius(c,unit){
  if(unit==="f")return c*9/5+32;
  if(unit==="k")return c+273.15;
  if(unit==="r")return (c+273.15)*9/5;
  return c;
}
function convertTemperature(v,from,to){return tempFromCelsius(tempToCelsius(v,from),to);}
var UNIT_CATEGORIES={
  length:{label:"Length",units:{
    mm:["Millimetres (mm)",0.001],cm:["Centimetres (cm)",0.01],m:["Metres (m)",1],
    km:["Kilometres (km)",1000],in:["Inches (in)",0.0254],ft:["Feet (ft)",0.3048],
    yd:["Yards (yd)",0.9144],mi:["Miles (mi)",1609.344],nmi:["Nautical miles",1852]}},
  mass:{label:"Weight / mass",units:{
    g:["Grams (g)",0.001],kg:["Kilograms (kg)",1],t:["Tonnes (t)",1000],
    oz:["Ounces (oz)",0.028349523125],lb:["Pounds (lb)",0.45359237],
    st:["Stone (st)",6.35029318]}},
  volume:{label:"Volume",units:{
    ml:["Millilitres (ml)",0.001],l:["Litres (L)",1],m3:["Cubic metres (m³)",1000],
    tsp:["Teaspoons (US)",0.00492892159375],tbsp:["Tablespoons (US)",0.01478676478125],
    floz:["Fluid ounces (US)",0.0295735295625],cup:["Cups (US)",0.2365882365],
    pt:["Pints (US)",0.473176473],qt:["Quarts (US)",0.946352946],
    gal:["Gallons (US)",3.785411784]}},
  speed:{label:"Speed",units:{
    ms:["Metres/second (m/s)",1],kmh:["Kilometres/hour (km/h)",1/3.6],
    mph:["Miles/hour (mph)",0.44704],kn:["Knots (kn)",1852/3600],
    fts:["Feet/second (ft/s)",0.3048]}},
  area:{label:"Area",units:{
    cm2:["Square centimetres (cm²)",0.0001],m2:["Square metres (m²)",1],
    ha:["Hectares (ha)",10000],km2:["Square kilometres (km²)",1e6],
    in2:["Square inches (in²)",0.00064516],ft2:["Square feet (ft²)",0.09290304],
    acre:["Acres",4046.8564224],mi2:["Square miles (mi²)",2589988.110336]}}
};
function convertUnit(v,category,from,to){
  var cat=UNIT_CATEGORIES[category];
  if(!cat||!cat.units[from]||!cat.units[to])throw new Error("Unknown unit.");
  return v*cat.units[from][1]/cat.units[to][1];
}
function bmiCalc(weightKg,heightM){
  if(!(weightKg>0)||!(heightM>0))throw new Error("Enter a weight and height above zero.");
  var bmi=weightKg/(heightM*heightM);
  var cat=bmi<18.5?"Underweight":bmi<25?"Healthy weight":bmi<30?"Overweight":"Obese";
  return{bmi:bmi,category:cat,
    healthyMinKg:18.5*heightM*heightM,healthyMaxKg:24.9*heightM*heightM};
}
function tipCalc(bill,tipPct,people){
  people=Math.max(1,Math.floor(people)||1);
  var tip=bill*tipPct/100,total=bill+tip;
  return{tip:tip,total:total,tipPerPerson:tip/people,totalPerPerson:total/people,people:people};
}
function loanCalc(principal,annualRatePct,months){
  months=Math.floor(months);
  if(!(principal>0)||!(months>0)||annualRatePct<0)
    throw new Error("Enter a loan amount, a rate of 0 or more, and a term.");
  var r=annualRatePct/100/12;
  var payment=r===0?principal/months:principal*r/(1-Math.pow(1+r,-months));
  var total=payment*months;
  return{payment:payment,total:total,interest:total-principal,months:months};
}
function fmtStopwatch(sec){
  sec=Math.max(0,sec);
  var h=Math.floor(sec/3600),m=Math.floor(sec%3600/60),s=Math.floor(sec%60);
  var cs=Math.floor((sec-Math.floor(sec))*100);
  function p(n){return String(n).padStart(2,"0");}
  return (h?h+":":"")+p(m)+":"+p(s)+"."+p(cs);
}

/* ---------- UI helpers ---------- */
function E(tag,attrs,children){return TB.el(tag,attrs||{},children||[]);}
function note(t){return TB.note(t);}
function btn(label,fn,primary){return TB.button(label,fn,primary);}
function field(label,control){return TB.field(label,control);}
function numInput(val,step){var i=TB.number(val,step||1);return i;}
function val(el){return parseFloat(el.value)||0;}
function canvas(w,h){var c=E("canvas",{width:w,height:h});
  c.style.maxWidth="100%";c.style.height="auto";c.style.display="block";c.style.margin="8px auto";
  c.style.border="1px solid var(--border,#8884)";c.style.borderRadius="8px";return c;}
function bigText(t,size){var d=E("div",{text:t});d.style.fontSize=(size||28)+"px";d.style.fontWeight="700";
  d.style.textAlign="center";d.style.margin="10px 0";d.style.wordBreak="break-word";return d;}
function table(headers,rows){var t=E("table");t.style.borderCollapse="collapse";t.style.margin="8px auto";t.style.maxWidth="100%";
  var thead=E("tr");headers.forEach(function(h){var th=E("th",{text:String(h)});
    th.style.border="1px solid #8886";th.style.padding="4px 8px";thead.appendChild(th);});t.appendChild(thead);
  rows.forEach(function(r){var tr=E("tr");r.forEach(function(c){var td=E("td",{text:String(c)});
    td.style.border="1px solid #8886";td.style.padding="4px 8px";td.style.textAlign="center";tr.appendChild(td);});
    t.appendChild(tr);});
  var wrap=E("div");wrap.style.overflowX="auto";wrap.appendChild(t);return wrap;}
function gridTable(rows,cell){var t=E("table");t.style.borderCollapse="collapse";t.style.margin="8px auto";
  rows.forEach(function(r){var tr=E("tr");r.forEach(function(c){var td=E("td",{text:String(c)});
    td.style.border="1px solid #8886";td.style.width=(cell||44)+"px";td.style.height=(cell||44)+"px";
    td.style.textAlign="center";td.style.fontWeight="600";tr.appendChild(td);});t.appendChild(tr);});
  var wrap=E("div");wrap.style.overflowX="auto";wrap.appendChild(t);return wrap;}
function beep(freq,ms,type,vol){try{var AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
  var ctx=beep._ctx||(beep._ctx=new AC()),o=ctx.createOscillator(),g=ctx.createGain();
  o.type=type||"sine";o.frequency.value=freq;g.gain.value=vol||0.15;
  o.connect(g);g.connect(ctx.destination);o.start();
  g.gain.exponentialRampToValueAtTime(0.0001,ctx.currentTime+(ms||200)/1000);
  o.stop(ctx.currentTime+(ms||200)/1000+0.05);}catch(e){}}
function rafLoop(cv,fn){var alive=true;function frame(t){if(!cv.isConnected){alive=false;return;}
  fn(t);if(alive)requestAnimationFrame(frame);}requestAnimationFrame(frame);
  return function(){alive=false;};}
function every(ms,fn,anchor){var id=setInterval(function(){
  if(anchor&&!anchor.isConnected){clearInterval(id);return;}fn();},ms);return id;}
var COLORS=["#e74c3c","#3498db","#2ecc71","#f39c12","#9b59b6","#1abc9c","#e67e22","#fd79a8","#00cec9","#6c5ce7","#fdcb6e","#55efc4"];
var DEFAULT_NAMES="Alex\nSam\nJordan\nTaylor\nCasey\nRiley\nJamie\nMorgan";
function namesField(root,label,def){var ta=TB.textarea("One name per line",8);ta.value=def||DEFAULT_NAMES;
  root.appendChild(field(label||"Names (one per line)",ta));return ta;}

/* ---------- word lists (own, small) ---------- */
var CHARADES={Animals:["elephant","penguin","kangaroo","octopus","giraffe","owl","frog","butterfly","shark","monkey","turtle","bee"],
Actions:["swimming","juggling","brushing teeth","riding a bike","fishing","dancing","cooking","skateboarding","typing","gardening","singing","climbing"],
Objects:["umbrella","toothbrush","camera","guitar","backpack","ladder","mirror","kettle","bicycle","telescope","hammer","pillow"],
Places:["beach","library","airport","farm","mountain","castle","market","school","desert","lighthouse","bakery","stadium"],
Food:["pizza","banana","popcorn","pancakes","spaghetti","ice cream","carrot","sandwich","watermelon","cheese","soup","cupcake"],
Jobs:["firefighter","dentist","pilot","chef","teacher","farmer","painter","lifeguard","magician","plumber","astronaut","barber"]};
var BINGO_THEMES={christmas:["Santa","Reindeer","Snowman","Elf","Tree","Star","Gift","Bell","Candle","Wreath","Stocking","Angel","Sleigh","Mistletoe","Carol","Candy cane","Snowflake","Ornament","Chimney","Hot cocoa","Gingerbread","North Pole","Tinsel","Lights","Wreath bow"],
goals:["Read a book","Walk 10k steps","Save money","Learn a word","Drink water","Exercise","Call a friend","Cook at home","Sleep early","Write journal","No phone hour","Stretch","Meditate","Clean desk","Study 30 min","Eat vegetables","Take stairs","Plan week","Practice skill","Gratitude note","Wake up early","Finish a task","Help someone","Try new recipe","Free space goal"]};
var TRIVIA=[
["How many books are in the Bible (Protestant canon)?",["66","72","73","39"],0],
["Who led the Israelites out of Egypt?",["Moses","Aaron","Joshua","Samuel"],0],
["In which town was Jesus born?",["Nazareth","Bethlehem","Jerusalem","Capernaum"],1],
["How many days and nights did it rain in the flood story?",["7","30","40","100"],2],
["Who was swallowed by a great fish?",["Jonah","Job","Ezekiel","Daniel"],0],
["What is the first book of the Bible?",["Exodus","Psalms","Genesis","Leviticus"],2],
["Who built the ark?",["Abraham","Noah","Isaac","Jacob"],1],
["How many apostles did Jesus choose?",["10","12","7","40"],1],
["Who denied Jesus three times?",["John","Judas","Peter","Thomas"],2],
["What is the last book of the Bible?",["Jude","Revelation","Hebrews","Acts"],1],
["Who received the Ten Commandments on Mount Sinai?",["Moses","Elijah","David","Solomon"],0],
["Which king was known for wisdom?",["Saul","David","Solomon","Herod"],2],
["Who was thrown into a den of lions?",["Daniel","Joseph","Samson","Gideon"],0],
["What did Jesus turn water into at Cana?",["Oil","Wine","Milk","Honey"],1],
["Who baptized Jesus?",["Peter","John the Baptist","Paul","Andrew"],1],
["How many loaves fed the five thousand (with two fish)?",["3","5","7","12"],1]];
var BIBLE_BOOKS=["Genesis","Exodus","Leviticus","Numbers","Deuteronomy","Joshua","Judges","Ruth","1 Samuel","2 Samuel","1 Kings","2 Kings","1 Chronicles","2 Chronicles","Ezra","Nehemiah","Esther","Job","Psalms","Proverbs","Ecclesiastes","Song of Songs","Isaiah","Jeremiah","Lamentations","Ezekiel","Daniel","Hosea","Joel","Amos","Obadiah","Jonah","Micah","Nahum","Habakkuk","Zephaniah","Haggai","Zechariah","Malachi","Matthew","Mark","Luke","John","Acts","Romans","1 Corinthians","2 Corinthians","Galatians","Ephesians","Philippians","Colossians","1 Thessalonians","2 Thessalonians","1 Timothy","2 Timothy","Titus","Philemon","Hebrews","James","1 Peter","2 Peter","1 John","2 John","3 John","Jude","Revelation"];
var TYPING_TEXTS={
easy:["the quick brown fox jumps over the lazy dog near the river bank",
"good habits grow slowly with small steps taken every single day",
"a calm mind and steady hands make hard work feel much lighter",
"fresh bread and hot tea make a simple morning feel complete"],
medium:["Practice does not make perfect, but steady practice makes progress visible over time.",
"When the wind picked up, the sailors lowered the sails and steered toward the harbor.",
"Clear writing starts with clear thinking: say what you mean, then stop when you are done.",
"The library was quiet except for the soft turning of pages and rain against the windows."],
hard:["Quantitative easing, juxtaposed with fiscal tightening, creates ambiguous signals for markets.",
"Dr. Alvarez noted 3 exceptions: e.g., the 2nd trial (n=48) yielded p<0.05; the rest did not.",
"\"Seize the day,\" she said, \"but check the forecast first — 70% chance of thunderstorms!\"",
"Mix 250g flour, 1.5 tsp baking powder & a pinch of salt; bake at 180°C for 25–30 minutes."],
code:["const total = items.reduce((sum, x) => sum + x.price, 0);",
"function greet(name) { return `Hello, ${name}!`; }",
"for (let i = 0; i < 10; i++) { console.log(i * i); }",
"if (user && user.isAdmin) { grantAccess(user.id); } else { deny(); }",
"SELECT name, COUNT(*) FROM orders GROUP BY name ORDER BY 2 DESC;"]};

/* ---------- engines: randomizers ---------- */
var ENGINES={};
ENGINES.randomizer=function(root,tool){var mode=(tool.config||{}).mode||"pick";
  var ta=namesField(root,mode==="list"?"Items (one per line)":"Names (one per line)");
  var out=bigText("—",30);var extra=E("div");
  var count=numInput(1);var unique=TB.checkbox("No repeats",true);
  if(mode==="pick")root.appendChild(TB.row(field("How many to pick",count),unique));
  root.appendChild(TB.row(btn(mode==="list"?"Shuffle list":"Pick",function(){
    var names=parseNames(ta.value);extra.textContent="";
    if(!names.length){out.textContent="Add at least one name.";return;}
    if(mode==="list"){out.textContent="Shuffled:";extra.appendChild(table(["#","Item"],
      shuffle(names).map(function(n,i){return[i+1,n];})));return;}
    var n=Math.max(1,Math.min(names.length,Math.floor(val(count))||1));
    var picks=unique.querySelector("input")&&unique.querySelector("input").checked?
      shuffle(names).slice(0,n):Array.from({length:n},function(){return pickOne(names);});
    out.textContent=picks.join(", ");beep(880,120);
  },true)));
  root.appendChild(out);root.appendChild(extra);
  root.appendChild(note("Random selection happens only in your browser."));
};
ENGINES.wheel=function(root,tool){var mode=(tool.config||{}).mode||"wheel";
  var ta=namesField(root,"Entries (one per line)");var cv=canvas(420,420);root.appendChild(cv);
  var out=bigText("Spin to pick a winner",24);root.appendChild(out);
  var angle=0,spinning=false;
  function draw(){var names=parseNames(ta.value);if(!names.length)names=["?"];
    var ctx=cv.getContext("2d"),cx=210,cy=210,r=200,seg=2*Math.PI/names.length;
    ctx.clearRect(0,0,420,420);
    names.forEach(function(n,i){ctx.beginPath();ctx.moveTo(cx,cy);
      ctx.arc(cx,cy,r,angle+i*seg,angle+(i+1)*seg);ctx.closePath();
      ctx.fillStyle=COLORS[i%COLORS.length];ctx.fill();ctx.strokeStyle="#fff";ctx.stroke();
      ctx.save();ctx.translate(cx,cy);ctx.rotate(angle+(i+0.5)*seg);
      ctx.fillStyle="#fff";ctx.font="bold 15px sans-serif";ctx.textAlign="right";
      ctx.fillText(n.slice(0,18),r-12,5);ctx.restore();});
    ctx.beginPath();ctx.moveTo(cx-14,4);ctx.lineTo(cx+14,4);ctx.lineTo(cx,34);ctx.closePath();
    ctx.fillStyle="#222";ctx.fill();
    ctx.beginPath();ctx.arc(cx,cy,26,0,7);ctx.fillStyle="#fff";ctx.fill();ctx.stroke();}
  ta.addEventListener("input",draw);draw();
  root.appendChild(btn(mode==="claw"?"Grab a name":"Spin the wheel",function(){
    if(spinning)return;var names=parseNames(ta.value);if(!names.length)return;
    spinning=true;var target=angle+Math.PI*2*(5+Math.random()*3)+Math.random()*Math.PI*2;
    var start=angle,t0=performance.now(),dur=4200;
    (function anim(t){var p=Math.min(1,(t-t0)/dur),ease=1-Math.pow(1-p,3);
      angle=start+(target-start)*ease;draw();
      if(p<1&&cv.isConnected)requestAnimationFrame(anim);
      else{spinning=false;var seg=2*Math.PI/names.length;
        var idx=Math.floor(((-Math.PI/2-angle)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)/seg)%names.length;
        out.textContent="Winner: "+names[idx];beep(1046,250);}})(t0);
  },true));
};
ENGINES.race=function(root,tool){var mode=(tool.config||{}).mode||"marble";
  var icons={marble:"●",duck:"🦆",horse:"🐎",reindeer:"🦌",drag:"🏎",country:"●"};
  var def=mode==="country"?"Country A\nCountry B\nCountry C\nCountry D\nCountry E\nCountry F":DEFAULT_NAMES;
  var ta=namesField(root,"Racers (one per line, max 12)",def);
  var cv=canvas(640,360);root.appendChild(cv);var out=bigText("",22);root.appendChild(out);
  var racers=[],running=false;
  function setup(){racers=parseNames(ta.value).slice(0,12).map(function(n,i){
    return{name:n,x:0,v:0,color:COLORS[i%COLORS.length]};});draw();}
  function draw(){var ctx=cv.getContext("2d");ctx.clearRect(0,0,640,360);
    var laneH=360/Math.max(1,racers.length);
    racers.forEach(function(r,i){var y=i*laneH;
      ctx.fillStyle=i%2?"#00000010":"#00000005";ctx.fillRect(0,y,640,laneH);
      ctx.fillStyle="#888";ctx.fillRect(590,y,3,laneH);
      ctx.font="bold 14px sans-serif";ctx.fillStyle=r.color;
      ctx.fillText((icons[mode]||"●")+" "+r.name,10+r.x*540,y+laneH/2+5);});}
  ta.addEventListener("input",setup);setup();
  root.appendChild(btn("Start race",function(){if(running)return;setup();running=true;out.textContent="Racing…";
    var finished=[];
    rafLoop(cv,function(){if(!running)return;
      racers.forEach(function(r){if(r.x<1){r.v+= (Math.random()-0.42)*0.0016;
        r.v=Math.max(0.0006,Math.min(0.006,r.v));r.x+=r.v;
        if(r.x>=1&&finished.indexOf(r.name)<0)finished.push(r.name);}});
      draw();
      if(finished.length===racers.length){running=false;
        out.textContent="🏆 "+finished[0]+" wins! Order: "+finished.join(" › ");beep(1046,300);}});
  },true));
  root.appendChild(note("Pure chance: each racer gets random speed changes. Names are editable — no real teams or brands."));
};
ENGINES.elimination=function(root,tool){var ta=namesField(root,"Contestants (one per line)",
  "Alex\nSam\nJordan\nTaylor\nCasey\nRiley\nJamie\nMorgan\nQuinn\nAvery");
  var out=E("div");var alive=[],round=0;
  function render(msg){out.textContent="";out.appendChild(bigText(msg,20));
    out.appendChild(note("Still in: "+(alive.join(", ")||"—"))); }
  root.appendChild(TB.row(btn("Start season",function(){alive=parseNames(ta.value);round=0;
    render(alive.length+" contestants enter. Eliminate one per round.");},true),
    btn("Eliminate one",function(){if(alive.length<=1)return;
      var idx=Math.floor(Math.random()*alive.length),gone=alive.splice(idx,1)[0];round++;
      render(alive.length===1?"🏆 "+alive[0]+" wins the season!":
        "Round "+round+": "+gone+" is eliminated.");beep(520,150);}),
    btn("Simulate all",function(){if(alive.length<2)alive=parseNames(ta.value);
      var order=[];while(alive.length>1){order.push(alive.splice(Math.floor(Math.random()*alive.length),1)[0]);}
      render("🏆 Winner: "+alive[0]+". Elimination order: "+order.join(" → "));})));
  root.appendChild(out);
  root.appendChild(note("Generic elimination simulator with your own names — not affiliated with any TV show."));
};
ENGINES.lottery=function(root,tool){var c=tool.config||{};
  var mainCount=numInput(c.main||6),mainMax=numInput(c.mainMax||49),
      bonusCount=numInput(c.bonus||0),bonusMax=numInput(c.bonusMax||10);
  var tickets=numInput(1);
  root.appendChild(TB.row(field("Main numbers",mainCount),field("Out of",mainMax),
    field("Bonus numbers",bonusCount),field("Bonus out of",bonusMax),field("Tickets",tickets)));
  var out=E("div");root.appendChild(out);
  root.appendChild(TB.row(btn("Generate",function(){out.textContent="";
    var n=Math.max(1,Math.min(20,Math.floor(val(tickets))||1)),rows=[];
    for(var i=0;i<n;i++){var d=lotteryDraw(Math.floor(val(mainCount)),Math.floor(val(mainMax)),
      Math.floor(val(bonusCount)),Math.floor(val(bonusMax)));
      rows.push([i+1,d.main.join("  ")+(d.bonus.length?"  +  "+d.bonus.join("  "):"")]);}
    out.appendChild(table(["Ticket","Numbers"],rows));
  },true),btn("Simulate a draw & check ticket #1",function(){
    var d=lotteryDraw(Math.floor(val(mainCount)),Math.floor(val(mainMax)),
      Math.floor(val(bonusCount)),Math.floor(val(bonusMax)));
    out.textContent="";out.appendChild(bigText(d.main.join("  ")+(d.bonus.length?"  +  "+d.bonus.join("  "):""),26));
    out.appendChild(note("Simulated draw for fun. This does not predict real lottery results."));})));
  root.appendChild(note("Generic number draw. Edit the counts to match any format; odds are not improved by any generator."));
};
ENGINES.dice=function(root,tool){var c=tool.config||{};var sidesSel=null;
  var count=numInput(c.count||2),custom=numInput(c.sides||6);
  if(c.dnd){sidesSel=TB.select([4,6,8,10,12,20,100].map(function(s){
    return{value:s,label:"d"+s};}));sidesSel.value="20";}
  var modifier=numInput(0);
  root.appendChild(TB.row(sidesSel?field("Die",sidesSel):field("Sides",custom),
    field("Dice",count),field("Modifier (+/−)",modifier)));
  var out=bigText("🎲",44),hist=E("div");root.appendChild(out);root.appendChild(hist);
  var rolls=[];
  root.appendChild(btn("Roll",function(){
    var sides=sidesSel?parseInt(sidesSel.value,10):Math.max(2,Math.floor(val(custom))||6);
    var n=Math.max(1,Math.min(50,Math.floor(val(count))||1));
    var r=rollDice(sides,n),sum=r.reduce(function(a,b){return a+b;},0),mod=Math.floor(val(modifier));
    out.textContent=r.join("  ")+(mod?"  ("+(mod>0?"+":"")+mod+") = "+(sum+mod):"  =  "+sum);
    if(sides===20&&n===1&&r[0]===20)out.textContent+="  ✨ Natural 20!";
    if(sides===20&&n===1&&r[0]===1)out.textContent+="  💀 Natural 1!";
    rolls.unshift("d"+sides+"×"+n+": "+r.join(",")+" = "+(sum+mod));
    hist.textContent="";hist.appendChild(note("History: "+rolls.slice(0,8).join("  ·  ")));
    beep(660,80);
  },true));
};
ENGINES.bingo=function(root,tool){var theme=(tool.config||{}).theme;
  var custom=null;
  if(theme==="custom"){custom=TB.textarea("Your bingo items, one per line (at least 24)",8);
    custom.value=BINGO_THEMES.goals.join("\n");root.appendChild(field("Items",custom));}
  var out=E("div");root.appendChild(out);
  function gen(){out.textContent="";
    var card;
    if(theme==="christmas")card=bingoWords(BINGO_THEMES.christmas);
    else if(theme==="goals")card=bingoWords(BINGO_THEMES.goals);
    else if(theme==="custom"){var w=parseNames(custom.value);
      if(w.length<24){out.appendChild(note("Add at least 24 items."));return;}
      card=bingoWords(w);}
    else card=bingoCard();
    out.appendChild(gridTable([["B","I","N","G","O"]].concat(card),theme?86:56));
    var caller=shuffle(theme?(theme==="custom"?parseNames(custom.value):BINGO_THEMES[theme]):
      Array.from({length:75},function(_,i){return i+1;}));
    var called=[],callOut=bigText("",22);
    out.appendChild(TB.row(btn("Call next",function(){
      if(called.length>=caller.length){callOut.textContent="All called!";return;}
      var x=caller[called.length];called.push(x);
      callOut.textContent="Called: "+x+"  ("+called.length+"/"+caller.length+")";
      beep(740,100);}),btn("Print card",function(){window.print();})));
    out.appendChild(callOut);}
  root.appendChild(btn("New card",gen,true));gen();
};
ENGINES.bracket=function(root,tool){var ta=namesField(root,"Entrants (one per line, best seed first)",
  "Team A\nTeam B\nTeam C\nTeam D\nTeam E\nTeam F\nTeam G\nTeam H");
  var out=E("div");root.appendChild(out);
  root.appendChild(TB.row(btn("Build bracket",function(){out.textContent="";
    var names=parseNames(ta.value);if(names.length<2){out.appendChild(note("Add at least 2 entrants."));return;}
    var rounds=bracketRounds(names);
    var labels=["Final","Semifinals","Quarterfinals"];
    rounds.forEach(function(r,i){var label=i===rounds.length-1?"Final":
      (labels[rounds.length-1-i]||("Round "+(i+1)));
      out.appendChild(bigText(label,18));
      out.appendChild(table(["Match","Entrant 1","Entrant 2","Winner (click name in list below)"],
        r.map(function(m,j){return[j+1,m[0]||"(bye / TBD)",m[1]||"(bye / TBD)",""];})));});
    out.appendChild(note("Standard seeding: 1 plays last, 2 plays second-last, etc. Byes go to top seeds. Fill winners as matches are played; print for a paper bracket."));
  },true),btn("Shuffle entrants",function(){ta.value=shuffle(parseNames(ta.value)).join("\n");}),
  btn("Print",function(){window.print();})));
};
ENGINES.groups=function(root,tool){var mode=(tool.config||{}).mode||"groups";
  var ta=namesField(root,mode==="words"?"Words (one per line)":"Names (one per line)",
    mode==="words"?"apple\nbanana\ncat\ndog\neagle\nfrog\ngrape\nhouse":"Alex\nSam\nJordan\nTaylor\nCasey\nRiley\nJamie\nMorgan\nQuinn\nAvery\nRobin\nSkyler");
  var n=numInput(mode==="words"?4:3),out=E("div");
  root.appendChild(TB.row(field(mode==="words"?"Number of word groups":"Number of groups",n),
    btn("Make groups",function(){out.textContent="";
      var names=parseNames(ta.value),g=makeGroups(names,Math.max(1,Math.floor(val(n))||1));
      out.appendChild(table(["Group","Members"],g.map(function(x,i){
        return["Group "+(i+1)+" ("+x.length+")",x.join(", ")];})));
    },true)));
  root.appendChild(out);
};
ENGINES.secretSanta=function(root,tool){var mode=(tool.config||{}).mode||"santa";
  var ta=namesField(root,"Participants (one per line)");var out=E("div");
  root.appendChild(btn(mode==="elephant"?"Draw play order":"Draw Secret Santa pairs",function(){
    out.textContent="";var names=parseNames(ta.value);
    if(names.length<2){out.appendChild(note("Add at least 2 people."));return;}
    if(mode==="elephant"){out.appendChild(table(["Turn","Player"],
      shuffle(names).map(function(n,i){return[i+1,n];})));
      out.appendChild(note("White elephant: player 1 opens a gift; each next player may steal an opened gift or open a new one. Agree your steal limit before starting."));return;}
    var pairs=secretSanta(names);
    out.appendChild(table(["Giver","Buys for"],pairs.map(function(p){return[p.giver,p.receiver];})));
    out.appendChild(note("Nobody draws themselves. Keep this list private — show each person only their own line."));
  },true));
  root.appendChild(out);
};
ENGINES.charades=function(root,tool){var cats=Object.keys(CHARADES);
  var sel=TB.select([{value:"all",label:"All categories"}].concat(cats.map(function(c){return{value:c,label:c};})));
  var timerSec=numInput(60);var out=bigText("Press New word",34);var catOut=note("");
  var timeOut=bigText("",22),interval=null,score=0,scoreOut=note("Score: 0");
  root.appendChild(TB.row(field("Category",sel),field("Seconds per round",timerSec)));
  root.appendChild(out);root.appendChild(catOut);root.appendChild(timeOut);root.appendChild(scoreOut);
  function newWord(){var c=sel.value==="all"?pickOne(cats):sel.value;
    out.textContent=pickOne(CHARADES[c]);catOut.textContent="Category: "+c+" — act it out, no talking!";
    var left=Math.max(5,Math.floor(val(timerSec))||60);timeOut.textContent=fmtTime(left);
    if(interval)clearInterval(interval);
    interval=every(1000,function(){left--;timeOut.textContent=fmtTime(left);
      if(left<=0){clearInterval(interval);timeOut.textContent="Time's up!";beep(440,400);}},out);}
  root.appendChild(TB.row(btn("New word",newWord,true),
    btn("Guessed it (+1)",function(){score++;scoreOut.textContent="Score: "+score;newWord();}),
    btn("Skip",newWord)));
};
ENGINES.imposter=function(root,tool){var ta=namesField(root,"Players (one per line)",
  "Alex\nSam\nJordan\nTaylor\nCasey\nRiley");
  var words=Object.keys(CHARADES).reduce(function(a,c){return a.concat(CHARADES[c]);},[]);
  var out=E("div");var state=null;
  root.appendChild(btn("Start game (pass-and-play)",function(){
    var names=parseNames(ta.value);if(names.length<3){out.textContent="Need at least 3 players.";return;}
    state={names:names,word:pickOne(words),imposter:Math.floor(Math.random()*names.length),i:0,shown:false};
    render();},true));
  function render(){out.textContent="";if(!state)return;
    if(state.i>=state.names.length){
      out.appendChild(bigText("Everyone has seen their card. Discuss and vote!",20));
      out.appendChild(btn("Reveal imposter",function(){out.textContent="";
        out.appendChild(bigText("The imposter was "+state.names[state.imposter]+
          " — the word was “"+state.word+"”.",22));}));
      return;}
    if(!state.shown){out.appendChild(bigText("Pass the device to "+state.names[state.i],22));
      out.appendChild(btn("I'm "+state.names[state.i]+" — show my card",function(){state.shown=true;render();},true));
    }else{out.appendChild(bigText(state.i===state.imposter?
        "🤫 You are the IMPOSTER. Blend in!":"The secret word is: "+state.word,24));
      out.appendChild(btn("Hide & pass on",function(){state.shown=false;state.i++;render();},true));}}
  root.appendChild(out);
  root.appendChild(note("Everyone gets the same secret word except one imposter, who must bluff. Vote after one round of clues."));
};
ENGINES.tierList=function(root,tool){var ta=TB.textarea("Items, one per line",6);
  ta.value="Pizza\nSushi\nBurgers\nSalad\nPasta\nTacos";
  root.appendChild(field("Items",ta));var board=E("div");root.appendChild(board);
  var tiers=[["S","#e74c3c"],["A","#e67e22"],["B","#f1c40f"],["C","#2ecc71"],["D","#3498db"],["Unranked","#888"]];
  function build(){board.textContent="";var items=parseNames(ta.value);
    var state={};items.forEach(function(x){state[x]="Unranked";});
    function render(){board.textContent="";
      tiers.forEach(function(t){var row=E("div");row.style.display="flex";row.style.gap="6px";
        row.style.alignItems="center";row.style.margin="4px 0";row.style.flexWrap="wrap";
        var lab=E("span",{text:t[0]});lab.style.background=t[1];lab.style.color="#fff";
        lab.style.fontWeight="800";lab.style.padding="8px 12px";lab.style.borderRadius="6px";
        row.appendChild(lab);
        items.filter(function(x){return state[x]===t[0];}).forEach(function(x){
          var chip=E("span",{text:x});chip.style.border="1px solid #8888";chip.style.padding="6px 10px";
          chip.style.borderRadius="14px";chip.style.cursor="pointer";chip.title="Click to move up a tier";
          chip.addEventListener("click",function(){
            var idx=tiers.findIndex(function(tt){return tt[0]===state[x];});
            state[x]=tiers[Math.max(0,idx-1)][0];render();});
          row.appendChild(chip);});
        board.appendChild(row);});
      board.appendChild(note("Click an item to move it up one tier. Download a text summary below."));
      var summary=tiers.map(function(t){return t[0]+": "+
        items.filter(function(x){return state[x]===t[0];}).join(", ");}).join("\n");
      board.appendChild(btn("Download tier list (.txt)",function(){
        TB.download("tier-list.txt",summary,"text/plain");}));}
    render();}
  root.appendChild(btn("Build tier list",build,true));build();
};
ENGINES.jeopardy=function(root,tool){var ta=TB.textarea(
  "One clue per line: Category | Points | Clue | Answer",8);
  ta.value="Science | 100 | H2O is better known as this | Water\n"+
    "Science | 200 | The planet closest to the Sun | Mercury\n"+
    "Geography | 100 | Capital of France | Paris\n"+
    "Geography | 200 | Largest ocean on Earth | Pacific\n"+
    "History | 100 | First President of the USA | George Washington\n"+
    "History | 200 | Ancient Egyptians wrote in these picture symbols | Hieroglyphs";
  root.appendChild(field("Clues",ta));var board=E("div");root.appendChild(board);
  root.appendChild(btn("Build board",function(){board.textContent="";
    var clues=ta.value.split("\n").map(function(l){return l.split("|").map(function(s){return s.trim();});})
      .filter(function(p){return p.length>=4;});
    var cats=[];clues.forEach(function(c){if(cats.indexOf(c[0])<0)cats.push(c[0]);});
    var score=0,scoreOut=bigText("Score: 0",20);board.appendChild(scoreOut);
    var grid=E("div");grid.style.display="grid";
    grid.style.gridTemplateColumns="repeat("+Math.max(1,cats.length)+",1fr)";grid.style.gap="6px";
    cats.forEach(function(cat){var h=E("div",{text:cat});h.style.fontWeight="800";
      h.style.textAlign="center";grid.appendChild(h);});
    var maxRows=Math.max.apply(null,cats.map(function(cat){
      return clues.filter(function(c){return c[0]===cat;}).length;}));
    for(var r=0;r<maxRows;r++)cats.forEach(function(cat){
      var clue=clues.filter(function(c){return c[0]===cat;})[r];
      if(!clue){grid.appendChild(E("div"));return;}
      var cell=btn(clue[1],function(){cell.disabled=true;
        var box=E("div");box.appendChild(bigText(clue[2],20));
        var ans=TB.input("text","Your answer");
        box.appendChild(ans);
        box.appendChild(btn("Check",function(){
          var ok=ans.value.trim().toLowerCase()===clue[3].toLowerCase();
          score+=ok?parseInt(clue[1],10)||0:-(parseInt(clue[1],10)||0);
          scoreOut.textContent="Score: "+score;
          box.appendChild(note(ok?"Correct!":"Answer: "+clue[3]));},true));
        board.appendChild(box);});
      cell.style.minHeight="52px";grid.appendChild(cell);});
    board.appendChild(grid);
  },true));
};
ENGINES.maze=function(root,tool){var size=numInput(16);var cv=canvas(560,560);var out=note("");
  root.appendChild(TB.row(field("Maze size (cells)",size),btn("Generate maze",gen,true),
    btn("Show solution",solve),btn("Download PNG",function(){
      cv.toBlob(function(b){TB.download("maze.png",b,"image/png");});})));
  root.appendChild(cv);root.appendChild(out);
  var cells=null,n=16;
  function gen(){n=Math.max(4,Math.min(40,Math.floor(val(size))||16));
    cells=mazeGen(n,n);draw(null);out.textContent="Start top-left, finish bottom-right.";}
  function draw(path){var ctx=cv.getContext("2d"),s=560/n;
    ctx.fillStyle="#fff";ctx.fillRect(0,0,560,560);
    if(path){ctx.strokeStyle="#e74c3c";ctx.lineWidth=Math.max(2,s/4);ctx.beginPath();
      path.forEach(function(p,i){var x=(p[0]+0.5)*s,y=(p[1]+0.5)*s;
        if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);});ctx.stroke();}
    ctx.strokeStyle="#222";ctx.lineWidth=2;
    for(var y=0;y<n;y++)for(var x=0;x<n;x++){var w=cells[y][x].w;
      ctx.beginPath();
      if(w[0]&&!(x===0&&y===0)){ctx.moveTo(x*s,y*s);ctx.lineTo((x+1)*s,y*s);}
      if(w[1]){ctx.moveTo((x+1)*s,y*s);ctx.lineTo((x+1)*s,(y+1)*s);}
      if(w[2]&&!(x===n-1&&y===n-1)){ctx.moveTo(x*s,(y+1)*s);ctx.lineTo((x+1)*s,(y+1)*s);}
      if(w[3]){ctx.moveTo(x*s,y*s);ctx.lineTo(x*s,(y+1)*s);}
      ctx.stroke();}}
  function solve(){if(!cells)return;
    var prev={},seen={},queue=[[0,0]];seen["0,0"]=true;
    while(queue.length){var cur=queue.shift(),cx=cur[0],cy=cur[1];
      if(cx===n-1&&cy===n-1)break;
      [[0,-1,0],[1,0,1],[0,1,2],[-1,0,3]].forEach(function(d){
        if(cells[cy][cx].w[d[2]])return;
        var nx=cx+d[0],ny=cy+d[1],key=nx+","+ny;
        if(nx>=0&&ny>=0&&nx<n&&ny<n&&!seen[key]){seen[key]=true;
          prev[key]=cur;queue.push([nx,ny]);}});}
    var path=[],cur2=[n-1,n-1];
    while(cur2){path.unshift(cur2);cur2=prev[cur2[0]+","+cur2[1]];}
    draw(path);out.textContent="Solution length: "+path.length+" cells.";}
  gen();
};
ENGINES.wordSearch=function(root,tool){var ta=TB.textarea("Words, one per line",8);
  ta.value="PUZZLE\nSEARCH\nHIDDEN\nLETTERS\nGRID\nFIND\nWORDS\nGAME";
  var size=numInput(14),out=E("div");
  root.appendChild(field("Words",ta));
  root.appendChild(TB.row(field("Grid size",size),btn("Generate",function(){
    out.textContent="";var words=parseNames(ta.value);
    var res=wordSearch(words,Math.max(8,Math.min(24,Math.floor(val(size))||14)));
    out.appendChild(gridTable(res.grid,30));
    out.appendChild(note("Find: "+res.placed.join(", ")+
      (res.placed.length<words.length?"  (some words did not fit)":"")));
  },true),btn("Print",function(){window.print();})));
  root.appendChild(out);
};
ENGINES.wordGuess=function(root,tool){var words=["planet","garden","bridge","castle","rocket","puzzle","ocean","forest","camera","guitar","winter","summer","bottle","window","market","silver","golden","travel","coffee","banana"];
  var word="",guessed=[],wrong=0,out=bigText("",36),info=note(""),letters=E("div");
  function render(){out.textContent=word.split("").map(function(ch){
      return guessed.indexOf(ch)>=0?ch:"_";}).join(" ");
    info.textContent="Wrong guesses: "+wrong+" / 6"+
      (wrong>=6?" — the word was "+word:"")+
      (word.split("").every(function(ch){return guessed.indexOf(ch)>=0;})?" — you win! 🎉":"");
    letters.textContent="";
    "abcdefghijklmnopqrstuvwxyz".split("").forEach(function(ch){
      var b=btn(ch.toUpperCase(),function(){if(guessed.indexOf(ch)>=0||wrong>=6)return;
        guessed.push(ch);if(word.indexOf(ch)<0)wrong++;render();});
      b.disabled=guessed.indexOf(ch)>=0;b.style.margin="2px";letters.appendChild(b);});}
  root.appendChild(btn("New word",function(){word=pickOne(words);guessed=[];wrong=0;render();},true));
  root.appendChild(out);root.appendChild(info);root.appendChild(letters);
  word=pickOne(words);render();
};
ENGINES.hackerTyper=function(root,tool){var code=[
"function initializeSystem(config) {","  const kernel = loadKernel(config.mode);",
"  kernel.mount('/dev/core', { secure: true });","  return kernel.start();","}",
"","class DataStream extends EventEmitter {","  constructor(socket) {",
"    super(); this.buffer = []; this.socket = socket;","  }",
"  push(chunk) { this.buffer.push(chunk); this.emit('data', chunk); }","}",
"","const routes = router();","routes.get('/api/status', (req, res) => {",
"  res.json({ uptime: process.uptime(), ok: true });","});",
"","async function fetchAll(urls) {","  const results = await Promise.all(",
"    urls.map(u => loadJson(u)));","  return results.flat();","}",
"","// TODO: refactor the flux capacitor module","export default initializeSystem;"].join("\n");
  var pre=E("pre");pre.style.background="#0a0f0a";pre.style.color="#33ff66";
  pre.style.padding="16px";pre.style.minHeight="300px";pre.style.whiteSpace="pre-wrap";
  pre.style.borderRadius="8px";pre.style.fontFamily="monospace";
  var ta=TB.textarea("Start typing anything here…",3);var pos=0;
  ta.addEventListener("input",function(){pos=Math.min(code.length,pos+3+Math.floor(Math.random()*4));
    pre.textContent=code.slice(0,pos)+(pos>=code.length?"\n\n[ACCESS GRANTED]":"█");});
  root.appendChild(field("Type here (any keys)",ta));root.appendChild(pre);
  root.appendChild(TB.row(btn("Reset",function(){pos=0;pre.textContent="";ta.value="";}),
    note("For fun only — typing reveals pre-written sample code.")));
};
ENGINES.cube=function(root,tool){ /* 2D net simulator, real sticker permutations */
  var faces={U:"white",D:"yellow",F:"green",B:"blue",L:"orange",R:"red"};
  var state={};Object.keys(faces).forEach(function(f){state[f]=new Array(9).fill(faces[f]);});
  var cv=canvas(520,400);root.appendChild(cv);
  var layout={U:[1,0],L:[0,1],F:[1,1],R:[2,1],B:[3,1],D:[1,2]};
  function draw(){var ctx=cv.getContext("2d");ctx.clearRect(0,0,520,400);
    Object.keys(layout).forEach(function(f){var ox=layout[f][0]*130+5,oy=layout[f][1]*130+5;
      for(var i=0;i<9;i++){var x=ox+(i%3)*42,y=oy+Math.floor(i/3)*42;
        ctx.fillStyle=state[f][i];ctx.fillRect(x,y,40,40);
        ctx.strokeStyle="#222";ctx.strokeRect(x,y,40,40);}
      ctx.fillStyle="#888";ctx.font="bold 13px sans-serif";
      ctx.fillText(f,ox+4,oy+16);});}
  function rotFace(f,cw){var a=state[f],b=a.slice();
    var map=cw?[6,3,0,7,4,1,8,5,2]:[2,5,8,1,4,7,0,3,6];
    for(var i=0;i<9;i++)b[i]=a[map[i]];state[f]=b;}
  function cycle(strips){ /* strips: [[face,[idx..]],...] rotate values forward */
    var vals=strips.map(function(s){return s[1].map(function(i){return state[s[0]][i];});});
    strips.forEach(function(s,k){var src=vals[(k+strips.length-1)%strips.length];
      s[1].forEach(function(idx,j){state[s[0]][idx]=src[j];});});}
  var MOVES={
    U:function(){rotFace("U",true);cycle([["F",[0,1,2]],["L",[0,1,2]],["B",[0,1,2]],["R",[0,1,2]]]);},
    D:function(){rotFace("D",true);cycle([["F",[6,7,8]],["R",[6,7,8]],["B",[6,7,8]],["L",[6,7,8]]]);},
    R:function(){rotFace("R",true);cycle([["U",[2,5,8]],["B",[6,3,0]],["D",[2,5,8]],["F",[2,5,8]]]);},
    L:function(){rotFace("L",true);cycle([["U",[0,3,6]],["F",[0,3,6]],["D",[0,3,6]],["B",[8,5,2]]]);},
    F:function(){rotFace("F",true);cycle([["U",[6,7,8]],["R",[0,3,6]],["D",[2,1,0]],["L",[8,5,2]]]);},
    B:function(){rotFace("B",true);cycle([["U",[2,1,0]],["L",[0,3,6]],["D",[6,7,8]],["R",[8,5,2]]]);}};
  function doMove(m){var base=m[0];MOVES[base]();
    if(m[1]==="'"){MOVES[base]();MOVES[base]();}
    if(m[1]==="2")MOVES[base]();draw();}
  var row=E("div");
  ["U","D","L","R","F","B"].forEach(function(m){
    row.appendChild(btn(m,function(){doMove(m);}));
    row.appendChild(btn(m+"'",function(){doMove(m+"'");}));
    row.appendChild(btn(m+"2",function(){doMove(m+"2");}));});
  root.appendChild(row);
  root.appendChild(TB.row(btn("Scramble",function(){
      scrambleCube().split(" ").forEach(doMove);},true),
    btn("Reset",function(){Object.keys(faces).forEach(function(f){
      state[f]=new Array(9).fill(faces[f]);});draw();})));
  root.appendChild(note("Flat net view of a 3×3 cube. Moves use standard notation (U/D/L/R/F/B, ' = counter-clockwise, 2 = half turn)."));
  draw();
};

/* ---------- engines: timers & clocks ---------- */
ENGINES.timer=function(root,tool){var c=tool.config||{};var mode=c.mode||"countdown";
  var mins=numInput(c.minutes||5),secs=numInput(c.seconds||0);
  var display=bigText("00:00",64);display.style.fontVariantNumeric="tabular-nums";
  if(mode==="stopwatch")display.textContent="00:00.00";
  var left=0,running=false,last=0,elapsed=0,laps=[];
  var lapOut=E("div"),phaseOut=note("");
  if(mode!=="stopwatch"&&mode!=="cube"&&mode!=="race")root.appendChild(TB.row(field("Minutes",mins),field("Seconds",secs)));
  if(mode==="breathing"||mode==="phases"){
    var phases=c.phases||[["Breathe in",4],["Hold",4],["Breathe out",4],["Hold",4]];
    var cycles=numInput(c.cycles||10);
    root.appendChild(field("Cycles",cycles));
    root.appendChild(display);root.appendChild(phaseOut);
    var stopFlag={v:false};
    root.appendChild(TB.row(btn("Start",function(){stopFlag.v=false;
      var totalCycles=Math.max(1,Math.floor(val(cycles))||1),cycle=0;
      (function runPhase(pi){if(stopFlag.v||!display.isConnected)return;
        if(pi>=phases.length){pi=0;cycle++;}
        if(cycle>=totalCycles){display.textContent="Done";phaseOut.textContent="Session complete.";beep(880,400);return;}
        var ph=phases[pi],t=ph[1];
        phaseOut.textContent=ph[0]+" — cycle "+(cycle+1)+" of "+totalCycles;
        beep(520,150);
        (function tick(){if(stopFlag.v)return;display.textContent=fmtTime(t);
          if(t<=0){runPhase(pi+1);return;}t--;setTimeout(tick,1000);})();
      })(0);},true),btn("Stop",function(){stopFlag.v=true;display.textContent="Stopped";})));
    if(c.note)root.appendChild(note(c.note));
    return;
  }
  root.appendChild(display);
  function total(){return Math.floor(val(mins))*60+Math.floor(val(secs));}
  function show(){display.textContent=mode==="stopwatch"?fmtStopwatch(elapsed):mode==="cube"||mode==="race"?fmtClock(elapsed):fmtClock(left);}
  if(mode!=="stopwatch"&&mode!=="cube"&&mode!=="race"){left=total();show();
    TB.onInput([mins,secs],function(){if(!running){left=total();show();}});}
  every(mode==="stopwatch"?31:100,function(){var now=performance.now();
    if(running){var dt=(now-last)/1000;
      if(mode==="stopwatch"||mode==="cube"||mode==="race")elapsed+=dt;
      else{left-=dt;if(left<=0){left=0;running=false;beep(880,600);
        phaseOut.textContent="Time's up!";}}
      show();}
    last=now;},display);
  var controls=[btn("Start / Pause",function(){running=!running;phaseOut.textContent="";},true),
    btn("Reset",function(){running=false;elapsed=0;left=total();laps=[];lapOut.textContent="";show();})];
  if(mode==="stopwatch"||mode==="race")controls.push(btn("Lap / split",function(){
    laps.push(elapsed);
    lapOut.textContent="";lapOut.appendChild(table(["#","Split","Lap"],laps.map(function(t,i){
      var f=mode==="stopwatch"?fmtStopwatch:fmtClock;return[i+1,f(t),f(t-(laps[i-1]||0))];})));}));
  if(mode==="cube")controls.push(btn("New scramble",function(){
    phaseOut.textContent="Scramble: "+scrambleCube();elapsed=0;show();}));
  if(mode==="classroom"||mode==="boardgame"){
    [60,120,300,600].forEach(function(s){controls.push(btn(fmtTime(s),function(){
      left=s;running=true;show();}));});}
  root.appendChild(TB.row.apply(null,controls));
  root.appendChild(phaseOut);root.appendChild(lapOut);
  if(mode==="cube")phaseOut.textContent="Scramble: "+scrambleCube()+
    " — press Start/Pause (or hold space mentally) to time your solve.";
  if(c.note)root.appendChild(note(c.note));
};
ENGINES.chessClock=function(root,tool){var mins=numInput(5),inc=numInput(0);
  var times=[300,300],turn=0,running=false,moves=[0,0];
  var disp=[bigText("05:00",48),bigText("05:00",48)];
  var wrap=E("div");wrap.style.display="flex";wrap.style.gap="10px";wrap.style.flexWrap="wrap";
  disp.forEach(function(d,i){var box=E("div");box.style.flex="1";box.style.minWidth="180px";
    box.style.border="2px solid #8886";box.style.borderRadius="10px";box.style.padding="10px";
    box.style.cursor="pointer";box.appendChild(bigText(i===0?"White":"Black",18));box.appendChild(d);
    box.addEventListener("click",function(){press(i);});wrap.appendChild(box);});
  function show(){disp.forEach(function(d,i){d.textContent=fmtClock(times[i]);
    d.style.color=times[i]<=0?"#e74c3c":"";});}
  function press(i){if(!running){running=true;turn=0;show();return;}
    if(i!==turn)return;times[i]+=Math.floor(val(inc));moves[i]++;turn=1-turn;show();}
  root.appendChild(TB.row(field("Minutes per side",mins),field("Increment (sec/move)",inc),
    btn("Reset",function(){times=[val(mins)*60,val(mins)*60];moves=[0,0];turn=0;running=false;show();},true),
    btn("Pause",function(){running=false;})));
  root.appendChild(wrap);root.appendChild(note("Click your side after moving (or press Space). First click starts White's clock."));
  var last=performance.now();
  every(100,function(){var now=performance.now();
    if(running&&times[turn]>0){times[turn]=Math.max(0,times[turn]-(now-last)/1000);
      if(times[turn]<=0){running=false;beep(440,600);}show();}
    last=now;},wrap);
  root.tabIndex=0;
  root.addEventListener("keydown",function(e){if(e.code==="Space"){e.preventDefault();press(turn);}});
  times=[300,300];show();
};
ENGINES.shotClock=function(root,tool){var full=numInput(24),resetTo=numInput(14);
  var left=24,running=false,display=bigText("24",90);
  root.appendChild(TB.row(field("Full clock (sec)",full),field("Reset value (sec)",resetTo)));
  root.appendChild(display);
  var last=performance.now();
  every(50,function(){var now=performance.now();
    if(running){left=Math.max(0,left-(now-last)/1000);
      if(left<=0){running=false;beep(220,800);} 
      display.textContent=left<5?left.toFixed(1):String(Math.ceil(left));
      display.style.color=left<=5?"#e74c3c":"";}
    last=now;},display);
  root.appendChild(TB.row(
    btn("Start / Pause",function(){running=!running;},true),
    btn("Reset full",function(){left=val(full)||24;display.textContent=String(left);}),
    btn("Reset partial",function(){left=val(resetTo)||14;display.textContent=String(left);}),
    btn("+1 sec",function(){left+=1;display.textContent=String(Math.ceil(left));})));
  root.appendChild(note("Keyboard: Space = start/pause, R = full reset (click the tool first)."));
  root.tabIndex=0;root.addEventListener("keydown",function(e){
    if(e.code==="Space"){e.preventDefault();running=!running;}
    if(e.key==="r"||e.key==="R"){left=val(full)||24;display.textContent=String(left);}});
};
ENGINES.scoreboard=function(root,tool){var c=tool.config||{};var mode=c.mode||"generic";
  var nameA=TB.input("text","Home"),nameB=TB.input("text","Away");
  nameA.value=c.a||"Home";nameB.value=c.b||"Away";
  var score=[0,0],period=1,clockLeft=(c.clockMinutes||10)*60,clockRun=false;
  var tennis={g:[0,0],p:[0,0],sets:[0,0]};
  var dispA=bigText("0",64),dispB=bigText("0",64),clockDisp=bigText(fmtClock(clockLeft),40);
  var periodDisp=note("Period 1"),extra=note("");
  function show(){
    if(mode==="tennis"||mode==="padel"){dispA.textContent=tennis.g[0]+"  ("+tennisLabel(tennis.p).split("–")[0]+")";
      dispB.textContent=tennis.g[1]+"  ("+(tennisLabel(tennis.p).split("–")[1]||"")+")";
      extra.textContent="Sets: "+tennis.sets[0]+"–"+tennis.sets[1]+" · Points: "+tennisLabel(tennis.p);
    }else{dispA.textContent=String(score[0]);dispB.textContent=String(score[1]);}
    clockDisp.textContent=fmtClock(clockLeft);
    periodDisp.textContent=(c.periodLabel||"Period")+" "+period;}
  var wrap=E("div");wrap.style.display="flex";wrap.style.gap="10px";wrap.style.flexWrap="wrap";
  [[nameA,dispA,0],[nameB,dispB,1]].forEach(function(cfg){
    var box=E("div");box.style.flex="1";box.style.minWidth="200px";box.style.textAlign="center";
    box.style.border="2px solid #8886";box.style.borderRadius="10px";box.style.padding="10px";
    box.appendChild(cfg[0]);box.appendChild(cfg[1]);
    var pts=c.points||[1];
    pts.forEach(function(p){box.appendChild(btn("+"+p,function(){
      if(mode==="tennis"||mode==="padel"){tennis=tennisPoint(tennis,cfg[2]);}
      else score[cfg[2]]+=p;show();beep(700,60);}));});
    box.appendChild(btn("−1",function(){score[cfg[2]]=Math.max(0,score[cfg[2]]-1);show();}));
    wrap.appendChild(box);});
  root.appendChild(wrap);root.appendChild(clockDisp);root.appendChild(periodDisp);root.appendChild(extra);
  var clockMins=numInput(c.clockMinutes||10);
  root.appendChild(TB.row(field("Clock minutes",clockMins),
    btn("Clock start/pause",function(){clockRun=!clockRun;},true),
    btn("Reset clock",function(){clockLeft=val(clockMins)*60;show();}),
    btn("Next period",function(){period++;clockLeft=val(clockMins)*60;show();}),
    btn("Reset all",function(){score=[0,0];period=1;tennis={g:[0,0],p:[0,0],sets:[0,0]};
      clockLeft=val(clockMins)*60;show();})));
  var last=performance.now();
  every(200,function(){var now=performance.now();
    if(clockRun){clockLeft=Math.max(0,clockLeft-(now-last)/1000);
      if(clockLeft<=0){clockRun=false;beep(880,700);}show();}
    last=now;},wrap);
  if(mode==="pickleball")extra.textContent="Pickleball: only the serving team scores; games usually to 11, win by 2. Use +1 for the serving side and track serve separately.";
  if(c.note)root.appendChild(note(c.note));
  show();
};
ENGINES.dartsScorer=function(root,tool){var mode=(tool.config||{}).mode||"501";
  var start=numInput(mode==="301"?301:501);
  var players=[{name:"Player 1",score:501},{name:"Player 2",score:501}];
  var turn=0,out=E("div"),log=[];
  var throwInput=TB.input("text","e.g. T20 20 D16  or total 100");
  function parseThrow(s){s=s.trim().toUpperCase();if(!s)return null;
    if(/^\d+$/.test(s))return parseInt(s,10);
    var total=0,parts=s.split(/[\s,]+/);
    for(var i=0;i<parts.length;i++){var p=parts[i],m;
      if(p==="BULL"||p==="50")total+=50;
      else if(p==="25")total+=25;
      else if(m=p.match(/^T(\d+)$/))total+=3*parseInt(m[1],10);
      else if(m=p.match(/^D(\d+)$/))total+=2*parseInt(m[1],10);
      else if(m=p.match(/^(\d+)$/))total+=parseInt(m[1],10);
      else return null;}
    return total;}
  function render(){out.textContent="";
    out.appendChild(table(["Player","Remaining","Checkout suggestion"],
      players.map(function(p,i){var co=p.score<=170?dartsCheckout(p.score):null;
        return[(i===turn?"▶ ":"")+p.name,p.score,co?co.join(" "):"—"];})));
    out.appendChild(note(log.slice(-6).join("  ·  ")));}
  root.appendChild(TB.row(field("Starting score",start),
    btn("New game",function(){players.forEach(function(p){p.score=Math.floor(val(start))||501;});
      turn=0;log=[];render();},true)));
  root.appendChild(TB.row(field("Throw (3 darts)",throwInput),
    btn("Enter throw",function(){var t=parseThrow(throwInput.value);
      if(t===null||t<0||t>180){log.push("Invalid throw");render();return;}
      var p=players[turn],rem=p.score-t;
      if(rem<0||rem===1){log.push(p.name+" bust ("+t+")");}
      else{p.score=rem;log.push(p.name+" scored "+t+" → "+rem);
        if(rem===0)log.push("🏆 "+p.name+" wins!");}
      throwInput.value="";turn=1-turn;render();})));
  root.appendChild(out);
  root.appendChild(note("Double-out assumed for checkout suggestions. A bust (below 0 or leaving 1) scores nothing."));
  players.forEach(function(p){p.score=mode==="301"?301:501;});render();
};
ENGINES.cricketDarts=function(root,tool){var nums=[20,19,18,17,16,15,25];
  var marks={0:{},1:{}},points=[0,0],turn=0,out=E("div");
  nums.forEach(function(n){marks[0][n]=0;marks[1][n]=0;});
  function label(m){return m===0?"—":m===1?"/":m===2?"✕":"⦻";}
  function render(){out.textContent="";
    out.appendChild(table(["Number","Player 1","Player 2"],
      nums.map(function(n){return[n===25?"Bull":n,label(marks[0][n]),label(marks[1][n])];})
      .concat([["Points",points[0],points[1]]])));
    var closedAll=[0,1].map(function(p){return nums.every(function(n){return marks[p][n]>=3;});});
    out.appendChild(bigText(closedAll[0]&&points[0]>=points[1]?"🏆 Player 1 wins!":
      closedAll[1]&&points[1]>=points[0]?"🏆 Player 2 wins!":
      "Turn: Player "+(turn+1),20));}
  var sel=TB.select(nums.map(function(n){return{value:n,label:n===25?"Bull":""+n};}));
  var mult=TB.select([{value:1,label:"Single"},{value:2,label:"Double"},{value:3,label:"Treble"}]);
  root.appendChild(TB.row(field("Hit",sel),field("Multiplier",mult),
    btn("Record dart",function(){var n=parseInt(sel.value,10),m=parseInt(mult.value,10);
      if(n===25&&m===3)m=2;
      var before=marks[turn][n];marks[turn][n]=Math.min(3,before+m);
      var extra=(before+m)-3;
      if(extra>0&&marks[1-turn][n]<3)points[turn]+=extra*n;
      render();},true),
    btn("End turn (3 darts)",function(){turn=1-turn;render();}),
    btn("Reset",function(){nums.forEach(function(n){marks[0][n]=0;marks[1][n]=0;});
      points=[0,0];turn=0;render();})));
  root.appendChild(out);
  root.appendChild(note("Close 20–15 and Bull with 3 marks each; extra hits on open numbers score points. Win by closing all with points ≥ opponent."));
  render();
};
ENGINES.rosary=function(root,tool){var mysteries={Joyful:["The Annunciation","The Visitation","The Nativity","The Presentation","Finding in the Temple"],
Sorrowful:["Agony in the Garden","Scourging at the Pillar","Crowning with Thorns","Carrying the Cross","The Crucifixion"],
Glorious:["The Resurrection","The Ascension","Descent of the Holy Spirit","The Assumption","Coronation of Mary"],
Luminous:["Baptism in the Jordan","Wedding at Cana","Proclamation of the Kingdom","The Transfiguration","Institution of the Eucharist"]};
  var today=rosaryMystery(new Date().getDay());
  var sel=TB.select(Object.keys(mysteries).map(function(m){
    return{value:m,label:m+(m===today?" (today)":"")};}));
  sel.value=today;
  var decade=0,bead=0,out=bigText("",22),progress=note("");
  function render(){var list=mysteries[sel.value];
    if(decade>=5){out.textContent="Rosary complete. 🙏";progress.textContent="";return;}
    out.textContent=(decade+1)+". "+list[decade];
    progress.textContent=bead===0?"Our Father, then 10 Hail Marys":
      "Hail Mary "+bead+" of 10"+" ●".repeat(bead)+" ○".repeat(10-bead);}
  root.appendChild(field("Mysteries",sel));
  sel.addEventListener("change",function(){decade=0;bead=0;render();});
  root.appendChild(out);root.appendChild(progress);
  root.appendChild(TB.row(btn("Next bead",function(){
      if(decade>=5)return;bead++;
      if(bead>10){bead=0;decade++;}render();beep(660,60);},true),
    btn("Back",function(){if(bead>0)bead--;else if(decade>0){decade--;bead=10;}render();}),
    btn("Restart",function(){decade=0;bead=0;render();})));
  render();
};

/* ---------- engines: device tests ---------- */
ENGINES.reaction=function(root,tool){var mode=(tool.config||{}).mode||"reaction";
  var box=E("div");box.style.minHeight="260px";box.style.borderRadius="12px";
  box.style.display="flex";box.style.alignItems="center";box.style.justifyContent="center";
  box.style.fontSize="26px";box.style.fontWeight="700";box.style.cursor="pointer";
  box.style.background="#8883";box.style.textAlign="center";box.style.padding="20px";
  var state="idle",t0=0,timer=null,results=[];
  var stats=note("");
  function setBox(text,color){box.textContent=text;box.style.background=color;}
  if(mode==="f1"){setBox("Click to start. Wait for all 5 lights to go out, then click as fast as you can!","#8883");}
  else setBox("Click to start. When the box turns green, click as fast as you can!","#8883");
  box.addEventListener("click",function(){
    if(state==="idle"||state==="done"){state="waiting";
      if(mode==="f1"){var lit=0;setBox("🔴".repeat(1),"#333");setBox("🔴","#333");
        var iv=setInterval(function(){lit++;setBox("🔴".repeat(Math.min(5,lit)),"#333");
          if(lit>=5){clearInterval(iv);
            timer=setTimeout(function(){state="go";t0=performance.now();
              setBox("GO! Click!","#2ecc71");},400+Math.random()*2200);}},600);
        state="lights";box._iv=iv;return;}
      setBox("Wait for green…","#e74c3c");
      timer=setTimeout(function(){state="go";t0=performance.now();
        setBox("CLICK!","#2ecc71");},1200+Math.random()*3500);return;}
    if(state==="waiting"||state==="lights"){clearTimeout(timer);
      if(box._iv)clearInterval(box._iv);
      state="done";setBox("Too soon! Click to try again.","#f39c12");return;}
    if(state==="go"){var ms=Math.round(performance.now()-t0);results.push(ms);
      state="done";setBox(ms+" ms — click to go again","#3498db");
      var best=Math.min.apply(null,results);
      var avg=Math.round(results.reduce(function(a,b){return a+b;},0)/results.length);
      stats.textContent="Attempts: "+results.length+" · Best: "+best+" ms · Average: "+avg+" ms";
      if(mode==="inputlag")stats.textContent+=" · Note: this measures your reaction + display + input delay together; it is an estimate, not a hardware input-lag measurement.";}});
  root.appendChild(box);root.appendChild(stats);
  if(mode==="inputlag")root.appendChild(note("Honest estimate only: a browser cannot isolate hardware input lag. This measures reaction time including display and input delay."));
};
ENGINES.cps=function(root,tool){var dur=numInput(5);var clicks=0,running=false,endAt=0;
  var box=bigText("Click here to start",30);box.style.border="2px solid #8886";
  box.style.borderRadius="12px";box.style.padding="60px 10px";box.style.cursor="pointer";
  box.style.userSelect="none";
  var out=note("");
  box.addEventListener("click",function(){var now=performance.now();
    if(!running){running=true;clicks=0;endAt=now+Math.max(1,val(dur))*1000;
      every(100,function(){if(running&&performance.now()>=endAt){running=false;
        var secs=Math.max(1,val(dur));
        box.textContent="Done! "+clicks+" clicks";
        out.textContent="CPS: "+(clicks/secs).toFixed(2)+" clicks/second over "+secs+"s. Click to retry.";}},box);}
    if(running){clicks++;box.textContent=clicks+" clicks";}});
  root.appendChild(field("Duration (seconds)",dur));
  root.appendChild(box);root.appendChild(out);
};
ENGINES.deviceTest=function(root,tool){var mode=(tool.config||{}).mode||"keyboard";
  var out=E("div");root.appendChild(out);
  if(mode==="keyboard"){var seen={};
    var info=bigText("Press any key…",26);out.appendChild(info);
    var list=note("Keys tested: —");out.appendChild(list);
    root.tabIndex=0;
    function handler(e){e.preventDefault();seen[e.code]=true;
      info.textContent=e.key+"  ("+e.code+")";
      list.textContent="Keys tested ("+Object.keys(seen).length+"): "+
        Object.keys(seen).sort().join(", ");}
    document.addEventListener("keydown",function h(e){
      if(!root.isConnected){document.removeEventListener("keydown",h);return;}
      if(root.contains(document.activeElement)||document.activeElement===document.body)handler(e);});
    out.appendChild(note("Click the tool, then press keys. Some keys (like F-keys) may be captured by the browser/OS."));}
  else if(mode==="mouse"){var pad=E("div");pad.style.minHeight="280px";
    pad.style.border="2px dashed #8888";pad.style.borderRadius="12px";pad.style.position="relative";
    pad.style.cursor="crosshair";var info2=note("Move and click inside the pad.");
    var counts={left:0,middle:0,right:0},moves=0,lastT=0,lastPos=null,dist=0;
    pad.addEventListener("contextmenu",function(e){e.preventDefault();});
    pad.addEventListener("mousedown",function(e){
      counts[e.button===0?"left":e.button===1?"middle":"right"]++;
      info2.textContent="Left: "+counts.left+" · Middle: "+counts.middle+
        " · Right: "+counts.right+" · Moves: "+moves;beep(500+e.button*150,50);});
    pad.addEventListener("mousemove",function(e){moves++;
      if(lastPos)dist+=Math.hypot(e.offsetX-lastPos[0],e.offsetY-lastPos[1]);
      lastPos=[e.offsetX,e.offsetY];
      var now=performance.now();
      if(now-lastT>200){lastT=now;
        info2.textContent="Position: "+e.offsetX+", "+e.offsetY+" · Distance: "+
          Math.round(dist)+" px · Clicks L/M/R: "+counts.left+"/"+counts.middle+"/"+counts.right;}});
    pad.addEventListener("wheel",function(e){e.preventDefault();
      info2.textContent="Scroll deltaY: "+Math.round(e.deltaY);},{passive:false});
    out.appendChild(pad);out.appendChild(info2);}
  else if(mode==="controller"||mode==="drift"){var info3=bigText("Connect a controller and press any button…",20);
    out.appendChild(info3);var cv=canvas(520,300);out.appendChild(cv);
    var btnOut=note("");out.appendChild(btnOut);
    function poll(){if(!cv.isConnected)return;
      var pads=navigator.getGamepads?navigator.getGamepads():[];
      var gp=null;for(var i=0;i<pads.length;i++)if(pads[i]&&pads[i].connected){gp=pads[i];break;}
      var ctx=cv.getContext("2d");ctx.clearRect(0,0,520,300);
      if(!gp){info3.textContent="No controller detected. Connect one and press a button.";}
      else{info3.textContent=gp.id.slice(0,60);
        [[130,150,gp.axes[0]||0,gp.axes[1]||0,"Left stick"],
         [390,150,gp.axes[2]||0,gp.axes[3]||0,"Right stick"]].forEach(function(s){
          ctx.strokeStyle="#888";ctx.beginPath();ctx.arc(s[0],s[1],90,0,7);ctx.stroke();
          ctx.beginPath();ctx.arc(s[0],s[1],9,0,7);ctx.stroke();
          ctx.fillStyle=Math.hypot(s[2],s[3])>0.15?"#e74c3c":"#2ecc71";
          ctx.beginPath();ctx.arc(s[0]+s[2]*85,s[1]+s[3]*85,10,0,7);ctx.fill();
          ctx.fillStyle="#888";ctx.font="13px sans-serif";ctx.textAlign="center";
          ctx.fillText(s[4]+"  x="+s[2].toFixed(3)+" y="+s[3].toFixed(3),s[0],s[1]+115);});
        var pressed=[];
        gp.buttons.forEach(function(b,i){if(b.pressed)pressed.push("B"+i+
          (b.value<1?" ("+b.value.toFixed(2)+")":""));});
        btnOut.textContent="Buttons pressed: "+(pressed.join(", ")||"none")+
          (mode==="drift"?" · Drift check: leave sticks untouched — values near 0.000 (±0.05) are healthy; a resting offset above ~0.15 suggests stick drift.":"");}
      requestAnimationFrame(poll);}
    poll();}
};
ENGINES.deadPixel=function(root,tool){var colors=["#000","#fff","#f00","#0f0","#00f","#0ff","#f0f","#ff0","#808080"];
  var names=["Black","White","Red","Green","Blue","Cyan","Magenta","Yellow","Gray"];
  var idx=0;
  var box=E("div");box.style.height="320px";box.style.borderRadius="10px";
  box.style.background=colors[0];box.style.cursor="pointer";
  var label=bigText("Black — click to cycle colors",20);
  function cycle(){idx=(idx+1)%colors.length;box.style.background=colors[idx];
    label.textContent=names[idx]+" — look for dots that stay a different color. Click for next.";}
  box.addEventListener("click",cycle);
  root.appendChild(box);root.appendChild(label);
  root.appendChild(TB.row(btn("Next color",cycle,true),
    btn("Fullscreen",function(){if(box.requestFullscreen)box.requestFullscreen();})));
  root.appendChild(note("A dead pixel stays black on bright colors; a stuck pixel stays one color on black. Clean the screen first so dust is not mistaken for a defect."));
};
ENGINES.refresh=function(root,tool){var mode=(tool.config||{}).mode||"refresh";
  var display=bigText("Measuring…",40),detail=note("");
  root.appendChild(display);root.appendChild(detail);
  var frames=[],last=performance.now(),cv=canvas(640,120);root.appendChild(cv);
  var x=0;
  rafLoop(cv,function(t){var dt=t-last;last=t;
    if(dt>0&&dt<200)frames.push(dt);
    if(frames.length>240)frames.shift();
    var ctx=cv.getContext("2d");ctx.clearRect(0,0,640,120);
    x=(x+6)%680;ctx.fillStyle="#3498db";ctx.fillRect(x-40,30,60,60);
    if(frames.length>=30){var sorted=frames.slice().sort(function(a,b){return a-b;});
      var median=sorted[Math.floor(sorted.length/2)];
      var avg=frames.reduce(function(a,b){return a+b;},0)/frames.length;
      display.textContent=Math.round(1000/median)+" Hz";
      detail.textContent="Median frame time "+median.toFixed(2)+" ms · Average "+
        (1000/avg).toFixed(1)+" FPS over last "+frames.length+" frames. "+
        "Browsers cap rendering at your display refresh rate, so this estimates it.";}});
  root.appendChild(note(mode==="fps"?"Frames per second your browser is actually rendering right now.":
    "Estimated display refresh rate from requestAnimationFrame timing. Keep this tab focused and visible."));
};
ENGINES.ufo=function(root,tool){var cv=canvas(720,240);root.appendChild(cv);
  var speed=TB.range(1,20,6,1);
  root.appendChild(field("Speed",speed));
  var x=0,last=performance.now();
  rafLoop(cv,function(t){var dt=Math.min(50,t-last);last=t;
    x=(x+dt*0.12*val(speed))%820;
    var ctx=cv.getContext("2d");ctx.clearRect(0,0,720,240);
    ctx.fillStyle="#111";ctx.fillRect(0,0,720,240);
    for(var i=0;i<4;i++){var sx=((x-i*190)%820+820)%820-50;
      ctx.font="44px serif";ctx.fillText("🛸",sx,70+i*48);
      ctx.fillStyle="#fff";ctx.font="12px monospace";
      ctx.fillText(Math.round(1000/Math.max(1,dt))+" fps",10,20);}
    ctx.fillStyle="#fff8";ctx.font="13px sans-serif";
    ctx.fillText("Smooth motion = good refresh rate. Ghosting trails = slow pixel response.",10,228);});
  root.appendChild(note("Moving-object test: watch for blur, ghosting, or stutter as the objects cross the screen."));
};
ENGINES.sound=function(root,tool){var mode=(tool.config||{}).mode||"test";
  if(mode==="clicker"){root.appendChild(bigText("🐶",60));
    root.appendChild(btn("Click!",function(){beep(2200,35,"square",0.2);
      setTimeout(function(){beep(1800,30,"square",0.15);},45);},true));
    root.appendChild(note("A short double-click sound like a training clicker. Pair it with a reward immediately after the behavior you want."));return;}
  if(mode==="whistle"){var freq=TB.range(8000,22000,16000,100);
    var label=note("Frequency: 16000 Hz");
    freq.addEventListener("input",function(){label.textContent="Frequency: "+freq.value+
      " Hz (many adults cannot hear above ~15–17 kHz; dogs hear much higher)";});
    root.appendChild(field("Frequency (Hz)",freq));root.appendChild(label);
    root.appendChild(btn("Play whistle (2s)",function(){beep(val(freq),2000,"sine",0.08);},true));
    root.appendChild(note("Keep volume low. Never use sounds to distress animals; stop if your dog seems bothered."));return;}
  var freq2=TB.range(20,16000,440,1);var label2=note("Frequency: 440 Hz");
  freq2.addEventListener("input",function(){label2.textContent="Frequency: "+freq2.value+" Hz";});
  var wave=TB.select(["sine","square","triangle","sawtooth"].map(function(w){return{value:w,label:w};}));
  root.appendChild(TB.row(field("Frequency (Hz)",freq2),field("Waveform",wave)));
  root.appendChild(label2);
  root.appendChild(TB.row(btn("Play tone (2s)",function(){beep(val(freq2),2000,wave.value,0.12);},true),
    btn("Left channel",function(){panBeep(-1);}),btn("Right channel",function(){panBeep(1);}),
    btn("Sweep 20 Hz → 16 kHz",function(){sweep();})));
  function panBeep(pan){try{var AC=window.AudioContext||window.webkitAudioContext;
    var ctx=beep._ctx||(beep._ctx=new AC()),o=ctx.createOscillator(),
    g=ctx.createGain(),p=ctx.createStereoPanner?ctx.createStereoPanner():null;
    o.frequency.value=440;g.gain.value=0.12;o.connect(g);
    if(p){p.pan.value=pan;g.connect(p);p.connect(ctx.destination);}else g.connect(ctx.destination);
    o.start();o.stop(ctx.currentTime+1);}catch(e){}}
  function sweep(){try{var AC=window.AudioContext||window.webkitAudioContext;
    var ctx=beep._ctx||(beep._ctx=new AC()),o=ctx.createOscillator(),g=ctx.createGain();
    o.type="sine";g.gain.value=0.08;
    o.frequency.setValueAtTime(20,ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(16000,ctx.currentTime+6);
    o.connect(g);g.connect(ctx.destination);o.start();o.stop(ctx.currentTime+6);}catch(e){}}
  root.appendChild(note("Test speakers/headphones: channel balance, frequency range, and distortion. Start at low volume."));
};

/* ---------- engines: typing ---------- */
ENGINES.typing=function(root,tool){var c=tool.config||{};
  var level=TB.select(Object.keys(TYPING_TEXTS).map(function(k){return{value:k,label:k};}));
  level.value=c.level||"easy";
  var target="",started=0,timerId=null,done=false;
  var prompt=E("div");prompt.style.fontSize="20px";prompt.style.lineHeight="1.6";
  prompt.style.padding="14px";prompt.style.border="1px solid #8886";prompt.style.borderRadius="10px";
  prompt.style.fontFamily="monospace";prompt.style.wordBreak="break-word";
  var input=TB.textarea("Start typing here…",3);
  var stats=bigText("",22);var timeLeft=c.minutes?c.minutes*60:0;
  function renderPrompt(){prompt.textContent="";
    var typed=input.value;
    target.split("").forEach(function(ch,i){var s=E("span",{text:ch});
      if(i<typed.length)s.style.color=typed[i]===ch?"#2ecc71":"#e74c3c";
      if(i===typed.length)s.style.background="#f1c40f66";
      prompt.appendChild(s);});}
  function finish(){if(done)return;done=true;if(timerId)clearInterval(timerId);
    var secs=started?(performance.now()-started)/1000:0;
    if(c.minutes)secs=c.minutes*60;
    var st=typingStats(target,input.value,Math.max(1,secs));
    stats.textContent=st.wpm+" WPM · "+st.accuracy+"% accuracy · "+
      st.correct+"/"+target.length+" correct characters";
    beep(880,200);}
  function newTest(){target=pickOne(TYPING_TEXTS[level.value]);
    if(c.minutes){while(target.length<c.minutes*350)target+=" "+pickOne(TYPING_TEXTS[level.value]);}
    input.value="";started=0;done=false;stats.textContent=
      c.minutes?("Type for "+c.minutes+" minute(s). Timer starts on first keystroke."):"Timer starts on first keystroke.";
    renderPrompt();}
  input.addEventListener("input",function(){
    if(done)return;
    if(!started){started=performance.now();
      if(c.minutes){var left=c.minutes*60;
        timerId=every(1000,function(){left--;
          if(left<=0)finish();
          else stats.textContent="Time left: "+fmtTime(left);},input);}}
    renderPrompt();
    if(input.value.length>=target.length)finish();});
  root.appendChild(TB.row(field("Difficulty",level),btn("New text",newTest,true)));
  root.appendChild(prompt);root.appendChild(field("Your typing",input));root.appendChild(stats);
  level.addEventListener("change",newTest);newTest();
};
ENGINES.typingGame=function(root,tool){var words=["apple","river","cloud","stone","light","music","happy","green","water","house","tiger","piano","ocean","bread","smile","plant","storm","quiet","brave","dream"];
  var cv=canvas(640,400);root.appendChild(cv);
  var input=TB.input("text","Type the falling word and press Enter");
  var score=0,lives=3,falling=[],running=false,spawnT=0;
  var info=bigText("Press Start",22);root.appendChild(info);
  input.addEventListener("keydown",function(e){if(e.key!=="Enter")return;
    var w=input.value.trim().toLowerCase();input.value="";
    var idx=falling.findIndex(function(f){return f.word===w;});
    if(idx>=0){falling.splice(idx,1);score+=10;beep(880,80);}
    info.textContent="Score: "+score+" · Lives: "+"❤".repeat(Math.max(0,lives));});
  root.appendChild(field("Type here",input));
  root.appendChild(btn("Start game",function(){score=0;lives=3;falling=[];running=true;
    info.textContent="Score: 0 · Lives: ❤❤❤";input.focus();},true));
  var last=performance.now();
  rafLoop(cv,function(t){var dt=Math.min(50,t-last);last=t;
    var ctx=cv.getContext("2d");ctx.clearRect(0,0,640,400);
    ctx.fillStyle="#e74c3c";ctx.fillRect(0,388,640,3);
    if(running){spawnT-=dt;
      if(spawnT<=0){spawnT=Math.max(700,1800-score*4);
        falling.push({word:pickOne(words),x:30+Math.random()*520,y:-10,
          v:0.03+Math.random()*0.03+score*0.00004});}
      falling=falling.filter(function(f){f.y+=f.v*dt;
        if(f.y>388){lives--;beep(220,200);
          info.textContent="Score: "+score+" · Lives: "+"❤".repeat(Math.max(0,lives));
          if(lives<=0){running=false;info.textContent="Game over! Final score: "+score;}
          return false;}return true;});}
    ctx.font="bold 22px monospace";ctx.fillStyle="#3498db";
    falling.forEach(function(f){ctx.fillText(f.word,f.x,f.y);});});
};
ENGINES.certificate=function(root,tool){var name=TB.input("text","Your name");
  var wpm=numInput(60),acc=numInput(97);
  var cv=canvas(800,560);root.appendChild(cv);
  function draw(){var ctx=cv.getContext("2d");
    ctx.fillStyle="#fffdf5";ctx.fillRect(0,0,800,560);
    ctx.strokeStyle="#b8860b";ctx.lineWidth=6;ctx.strokeRect(24,24,752,512);
    ctx.lineWidth=2;ctx.strokeRect(40,40,720,480);
    ctx.fillStyle="#333";ctx.textAlign="center";
    ctx.font="bold 42px Georgia,serif";ctx.fillText("Typing Certificate",400,130);
    ctx.font="20px Georgia,serif";ctx.fillText("This certifies that",400,190);
    ctx.font="bold 40px Georgia,serif";ctx.fillStyle="#b8860b";
    ctx.fillText(name.value||"Your Name",400,250);
    ctx.fillStyle="#333";ctx.font="20px Georgia,serif";
    ctx.fillText("typed at "+Math.floor(val(wpm))+" words per minute",400,320);
    ctx.fillText("with "+Math.floor(val(acc))+"% accuracy",400,355);
    ctx.font="16px Georgia,serif";
    ctx.fillText(new Date().toLocaleDateString(),400,450);
    ctx.fillText("tools.palv.org",400,485);}
  root.appendChild(TB.row(field("Name",name),field("WPM",wpm),field("Accuracy %",acc),
    btn("Download PNG",function(){cv.toBlob(function(b){
      TB.download("typing-certificate.png",b,"image/png");});},true)));
  TB.onInput([name,wpm,acc],draw);draw();
  root.appendChild(note("Enter your result from a typing test to generate a printable certificate."));
};

/* ---------- engines: calculators ---------- */
function r2(x){return Math.round(x*100)/100;}
var CALC={
print3d:{f:[["g","Filament used (g)",50],["price","Filament price ($/kg)",20],
 ["h","Print time (hours)",4],["w","Printer power (W)",120],["kwh","Electricity ($/kWh)",0.15],
 ["fail","Failure allowance (%)",10]],
 fn:function(v){var c=printCost(v.g,v.price,v.h,v.w,v.kwh,v.fail);
  return[["Material cost","$"+r2(c.material)],["Electricity cost","$"+r2(c.electricity)],
  ["Total with failure allowance","$"+r2(c.total)]];}},
batDrop:{f:[["len","Bat length (inches)",32],["wt","Bat weight (oz)",29]],
 fn:function(v){return[["Drop","-"+(v.len-v.wt)],
  ["Note","Drop = length − weight. Youth leagues often require −10 to −13; high school/college BBCOR is −3. Check your league rules."]];}},
batSize:{f:[["age","Player age",10],["h","Height (inches)",56],["w","Weight (lb)",80]],
 fn:function(v){var table=[[40,24],[44,25],[48,26],[52,27],[56,28],[60,29],[64,30],[68,31],[72,32],[99,33]];
  var len=33;for(var i=0;i<table.length;i++)if(v.h<=table[i][0]){len=table[i][1];break;}
  var drop=v.age<=8?-13:v.age<=10?-12:v.age<=12?-10:v.age<=14?-5:-3;
  return[["Recommended length (estimate)",len+" in"],
   ["Suggested drop for age",drop],["Suggested weight",(len+drop)+" oz"],
   ["Note","Estimate from common height/age charts. The player should swing the bat comfortably with control; league rules on drop/BBCOR/USA stamps override this."]];}},
courseHandicap:{f:[["hi","Handicap Index",18],["slope","Slope Rating",125],["cr","Course Rating",71.5],["par","Par",72]],
 fn:function(v){var ch=v.hi*v.slope/113+(v.cr-v.par);
  return[["Course Handicap",Math.round(ch)],["Exact value",r2(ch)],
  ["Playing Handicap (95%)",Math.round(ch*0.95)]];}},
stableford:{f:[["par","Hole par",4],["strokes","Strokes taken",5],["hc","Handicap strokes on hole",1]],
 fn:function(v){var pts=Math.max(0,2+v.par+v.hc-v.strokes);
  return[["Stableford points",pts],
  ["Net score",v.strokes-v.hc],
  ["Note","2 pts = net par, 3 = net birdie, 1 = net bogey, 0 = net double bogey or worse."]];}},
envelope:{f:[["n","Number of envelopes",100],["unit","Unit amount ($)",1]],
 fn:function(v){return[["Total saved","$"+envelopeTotal(v.n,v.unit)],
  ["Largest envelope","$"+(v.n*v.unit)],["Average envelope","$"+r2(envelopeTotal(v.n,v.unit)/v.n)]];}},
savings52:{f:[["week","Current week",52],["base","Week 1 amount ($)",1]],
 fn:function(v){return[["Saved so far","$"+savings52(v.week,v.base)],
  ["This week's deposit","$"+(v.base*v.week)],
  ["Full 52-week total","$"+savings52(52,v.base)]];}},
savingsChallenge:{f:[["goal","Savings goal ($)",1000],["days","Days",100]],
 fn:function(v){return[["Save per day","$"+r2(v.goal/v.days)],
  ["Save per week","$"+r2(v.goal/v.days*7)],
  ["Envelope-style total (1..n)",v.days+" envelopes averaging $"+r2(v.goal/v.days)]];}},
birdsmouth:{f:[["rise","Roof rise (in per 12 run)",6],["plate","Wall plate width (in)",3.5],
 ["rafter","Rafter depth (in)",7.25]],
 fn:function(v){var ang=Math.atan(v.rise/12);
  var seatDepth=v.plate*Math.tan(ang);
  return[["Roof angle",r2(ang*180/Math.PI)+"°"],
  ["Seat cut (horizontal)",r2(v.plate)+" in"],
  ["Seat cut depth at heel (estimate)",r2(seatDepth)+" in"],
  ["Remaining rafter depth above seat",r2(v.rafter-seatDepth)+" in"],
  ["Note","Estimate only. Do not notch more than 1/3 of rafter depth; verify against local building code."]];}},
capacitor:{f:[["code","3-digit code (e.g. 104)",104]],
 fn:function(v){var c=capacitorCode(String(Math.floor(v.code)).padStart(3,"0"));
  if(!c)return[["Error","Enter a 3-digit code like 104"]];
  return[["Capacitance",c.pf+" pF"],["= ",c.nf+" nF"],["= ",c.uf+" µF"],
  ["Reading","First two digits × 10^third digit, in picofarads."]];}},
caratMm:{f:[["ct","Carat weight",1]],
 fn:function(v){return[["Round diamond diameter (approx)",r2(caratToMm(v.ct))+" mm"],
  ["Note","Approximation for a well-cut round brilliant (1.00 ct ≈ 6.5 mm). Other shapes differ."]];}},
mmCarat:{f:[["mm","Diameter (mm)",6.5]],
 fn:function(v){return[["Carat weight (approx)",r2(mmToCarat(v.mm))+" ct"],
  ["Note","Approximation for a round brilliant."]];}},
chineseYear:{f:[["year","Birth year",2027]],
 fn:function(v){var z=chineseZodiac(Math.floor(v.year));
  return[["Animal",z.animal],["Element",z.element],
  ["Note","Chinese New Year falls in Jan/Feb: if born before it, use the previous year."]];}},
chineseCompat:{f:[["y1","Person 1 birth year",1990],["y2","Person 2 birth year",1992]],
 fn:function(v){var a=chineseZodiac(Math.floor(v.y1)),b=chineseZodiac(Math.floor(v.y2));
  var c=chineseCompatibility(a.animal,b.animal);
  return[["Person 1",a.element+" "+a.animal],["Person 2",b.element+" "+b.animal],
  ["Traditional compatibility",c.score+"% — "+c.label],
  ["Note","For entertainment; traditional zodiac matching, not a relationship prediction."]];}},
cousin:{f:[["a","Generations from you to common ancestor (parent=1, grandparent=2)",3],
 ["b","Generations from them to common ancestor",3]],
 fn:function(v){return[["Relationship",cousinName(Math.floor(v.a),Math.floor(v.b))],
  ["Example","First cousins share grandparents (2 and 2). Second cousins share great-grandparents (3 and 3)."]];}},
feetInches:{f:[["ft1","Feet (A)",5],["in1","Inches (A)",9],["ft2","Feet (B)",2],["in2","Inches (B)",6]],
 fn:function(v){var a=v.ft1*12+v.in1,b=v.ft2*12+v.in2;
  function fi(x){return Math.floor(x/12)+" ft "+r2(x%12)+" in";}
  return[["A + B",fi(a+b)],["A − B",fi(Math.abs(a-b))],
  ["A in cm",r2(a*2.54)],["A × B (area)",""+r2(a*b/144)+" sq ft"]];}},
inchFraction:{f:[["dec","Decimal inches",0.375]],
 fn:function(v){var sixteenths=Math.round(v.dec*16);
  function gcd(a,b){return b?gcd(b,a%b):a;}
  var whole=Math.floor(sixteenths/16),rem=sixteenths%16,g=gcd(rem,16)||1;
  return[["Nearest 1/16",whole+" "+(rem?rem/g+"/"+16/g:"")+" in"],
  ["Millimeters",r2(v.dec*25.4)+" mm"]];}},
fence:{f:[["len","Fence length (ft)",60],["panel","Panel width (ft)",8],["price","Price per panel ($)",60]],
 fn:function(v){var panels=Math.ceil(v.len/v.panel);
  return[["Panels needed",panels],["Posts needed",panels+1],
  ["Panel cost","$"+r2(panels*v.price)],
  ["Note","Add gates, concrete, and hardware separately."]];}},
fencePicket:{f:[["len","Fence length (ft)",60],["picket","Picket width (in)",5.5],["gap","Gap between pickets (in)",0.5]],
 fn:function(v){var n=Math.ceil(v.len*12/(v.picket+v.gap));
  return[["Pickets needed",n],["With 10% waste",Math.ceil(n*1.1)]];}},
paver:{f:[["l","Area length (ft)",10],["w","Area width (ft)",8],
 ["pl","Paver length (in)",12],["pw","Paver width (in)",12],["waste","Waste (%)",10]],
 fn:function(v){var area=v.l*v.w,paverArea=v.pl*v.pw/144;
  var n=Math.ceil(area/paverArea*(1+v.waste/100));
  return[["Area",r2(area)+" sq ft"],["Pavers needed",n]];}},
paverBase:{f:[["l","Length (ft)",10],["w","Width (ft)",8],["d","Base depth (in)",4]],
 fn:function(v){var cuft=v.l*v.w*v.d/12;
  return[["Base material",r2(cuft/27)+" cubic yards"],
  ["Approx weight",r2(cuft/27*1.4)+" tons (compacted gravel estimate)"],
  ["Sand bedding (1 in)",r2(v.l*v.w/12/27)+" cubic yards"]];}},
retaining:{f:[["l","Wall length (ft)",20],["h","Wall height (ft)",3],
 ["bl","Block length (in)",12],["bh","Block height (in)",6]],
 fn:function(v){var perRow=Math.ceil(v.l*12/v.bl),rows=Math.ceil(v.h*12/v.bh);
  return[["Blocks per row",perRow],["Rows",rows],["Total blocks",perRow*rows],
  ["Cap blocks",perRow],
  ["Note","Walls over ~3–4 ft usually need engineering, drainage, and geogrid. Check local code."]];}},
wallpaper:{f:[["l","Room length (ft)",12],["w","Room width (ft)",10],["h","Wall height (ft)",8],
 ["roll","Roll coverage (sq ft)",56],["open","Doors/windows area (sq ft)",40]],
 fn:function(v){var area=2*(v.l+v.w)*v.h-v.open;
  return[["Wall area",r2(area)+" sq ft"],["Rolls needed",Math.ceil(area/v.roll*1.1)],
  ["Note","Includes 10% for pattern matching and waste."]];}},
rafter:{f:[["span","Building span (ft)",24],["rise","Pitch (rise per 12)",6],["over","Overhang (ft)",1]],
 fn:function(v){var ang=Math.atan(v.rise/12),run=v.span/2+v.over;
  return[["Rafter length (estimate)",r2(run/Math.cos(ang))+" ft"],
  ["Roof angle",r2(ang*180/Math.PI)+"°"],
  ["Ridge height above plate",r2(v.span/2*v.rise/12)+" ft"]];}},
roofPitch:{f:[["rise","Rise (in)",6],["run","Run (in)",12]],
 fn:function(v){var ang=Math.atan(v.rise/v.run);
  return[["Pitch",r2(v.rise/v.run*12)+"/12"],
  ["Angle",r2(ang*180/Math.PI)+"°"],["Slope",r2(v.rise/v.run*100)+"%"]];}},
roofDegrees:{f:[["deg","Roof angle (degrees)",26.57]],
 fn:function(v){var ratio=Math.tan(v.deg*Math.PI/180);
  return[["Pitch",r2(ratio*12)+"/12"],["Slope",r2(ratio*100)+"%"]];}},
stair:{f:[["rise","Total rise (in)",108],["tread","Tread depth (in)",10]],
 fn:function(v){var risers=Math.ceil(v.rise/7.5),rh=v.rise/risers;
  var treads=risers-1,run=treads*v.tread;
  return[["Risers",risers],["Riser height",r2(rh)+" in"],
  ["Treads",treads],["Total run",r2(run)+" in ("+r2(run/12)+" ft)"],
  ["Stringer length (estimate)",r2(Math.hypot(v.rise,run)/12)+" ft"],
  ["Note","Keep riser ≤7.75 in and tread ≥10 in for typical residential code; verify locally."]];}},
lug:{f:[["wrist","Wrist circumference (cm)",17],["case","Case diameter (mm)",40],["lug","Lug-to-lug (mm)",48]],
 fn:function(v){var wristWidth=v.wrist*10/Math.PI;
  return[["Approx wrist width",r2(wristWidth)+" mm"],
  ["Lug-to-lug fit",v.lug<=wristWidth?"Within wrist width — should wear well":
    "Longer than wrist width — lugs may overhang"],
  ["Suggested case range",r2(wristWidth*0.65)+"–"+r2(wristWidth*0.85)+" mm"]];}},
watchSize:{f:[["wrist","Wrist circumference (cm)",17]],
 fn:function(v){var w=v.wrist*10/Math.PI;
  return[["Approx wrist width",r2(w)+" mm"],
  ["Classic fit case",r2(w*0.65)+"–"+r2(w*0.75)+" mm"],
  ["Sporty fit case",r2(w*0.75)+"–"+r2(w*0.85)+" mm"]];}},
ringSize:{f:[["dia","Inside diameter (mm)",17.3]],
 fn:function(v){var us=(v.dia-11.63)/0.812;
  return[["US size (approx)",r2(us)],["Circumference",r2(Math.PI*v.dia)+" mm"],
  ["EU size (circumference)",Math.round(Math.PI*v.dia)]];}},
shoelace:{f:[["pairs","Eyelet pairs",6],["spacing","Eyelet spacing (cm)",2.5],["width","Shoe width at laces (cm)",6]],
 fn:function(v){var len=2*v.pairs*Math.hypot(v.width,v.spacing)+30;
  return[["Suggested lace length (estimate)",Math.round(len)+" cm"],
  ["Note","Criss-cross lacing estimate including ~30 cm for tying. Round up to a standard size."]];}},
tire:{f:[["w1","Tire A width (mm)",225],["a1","Tire A aspect (%)",65],["r1","Tire A rim (in)",17],
 ["w2","Tire B width (mm)",235],["a2","Tire B aspect (%)",60],["r2","Tire B rim (in)",18]],
 fn:function(v){function dia(w,a,r){return r*25.4+2*w*a/100;}
  var d1=dia(v.w1,v.a1,v.r1),d2=dia(v.w2,v.a2,v.r2);
  return[["Diameter A",r2(d1)+" mm ("+r2(d1/25.4)+" in)"],
  ["Diameter B",r2(d2)+" mm ("+r2(d2/25.4)+" in)"],
  ["Difference",r2((d2-d1)/d1*100)+"%"],
  ["Speedometer error","At indicated 60, actual ≈ "+r2(60*d2/d1)]];}},
wheelOffset:{f:[["w1","Current width (in)",7],["o1","Current offset ET (mm)",45],
 ["w2","New width (in)",8],["o2","New offset ET (mm)",35]],
 fn:function(v){var inner=(v.w2-v.w1)*25.4/2+(v.o2-v.o1);
  var outer=(v.w2-v.w1)*25.4/2-(v.o2-v.o1);
  return[["Inner edge moves",r2(inner)+" mm "+(inner>0?"toward suspension":"away from suspension")],
  ["Outer edge moves",r2(outer)+" mm "+(outer>0?"outward (more poke)":"inward")]];}},
armyBodyFat:{f:[["h","Height (in)",70],["neck","Neck (in)",15],["waist","Waist (in)",34],
 ["hip","Hip (in, female only)",38],["female","Sex: 0=male, 1=female",0]],
 fn:function(v){var bf=armyBodyFat(v.female?"female":"male",v.h,v.neck,v.waist,v.hip);
  return[["Body fat (tape method estimate)",r2(bf)+"%"],
  ["Note","U.S. Army circumference method estimate. Official measurements follow AR 600-9 procedures."]];}},
ptArmy:{f:[["push","Push-ups / hand-release push-ups (reps)",40],
 ["plank","Plank (seconds) or sit-ups",120],["run","2-mile run (minutes)",16],["age","Age",25]],
 fn:function(v){return ptEstimate([v.push/60,v.plank/180,Math.max(0,(22-v.run)/9)],v.age,
  "AFT/ACFT-style estimate");}},
ptAirForce:{f:[["push","Push-ups in 1 min",40],["sit","Sit-ups in 1 min",45],
 ["run","1.5-mile run (minutes)",11],["age","Age",25]],
 fn:function(v){return ptEstimate([v.push/60,v.sit/60,Math.max(0,(16-v.run)/7)],v.age,
  "Air Force PT estimate");}},
ptMarine:{f:[["pull","Pull-ups",12],["crunch","Crunches in 2 min / plank sec÷4",80],
 ["run","3-mile run (minutes)",24],["age","Age",25]],
 fn:function(v){return ptEstimate([v.pull/20,v.crunch/110,Math.max(0,(28-v.run)/10)],v.age,
  "Marine PFT estimate");}},
ptNavy:{f:[["push","Push-ups in 2 min",60],["plank","Plank (seconds)",150],
 ["run","1.5-mile run (minutes)",11.5],["age","Age",25]],
 fn:function(v){return ptEstimate([v.push/90,v.plank/220,Math.max(0,(16-v.run)/7)],v.age,
  "Navy PRT estimate");}}
};
function ptEstimate(fracs,age,label){
  var ageAdj=age>40?0.85:age>30?0.92:1;
  var scores=fracs.map(function(f){return Math.max(0,Math.min(100,Math.round(f*100/ageAdj)));});
  var total=Math.round(scores.reduce(function(a,b){return a+b;},0)/scores.length);
  return[[label+" — event scores (estimate)",scores.join(" / ")+" of 100"],
  ["Overall (estimate)",total+" / 100"],
  ["Note","Rough estimate from simplified scaling, NOT an official score table. Official scoring depends on exact age/sex tables and event standards — verify with your unit/service chart."]];}
ENGINES.calculator=function(root,tool){var kind=(tool.config||{}).kind;
  if(kind==="resistor")return resistorUI(root);
  if(kind==="smd")return smdUI(root);
  if(kind==="zodiac")return zodiacUI(root);
  if(kind==="lunar")return lunarUI(root);
  var spec=CALC[kind];if(!spec){root.appendChild(note("Unknown calculator."));return;}
  var inputs={};
  spec.f.forEach(function(f){var i=numInput(f[2],f[3]!==undefined?0.1:1);
    if(String(f[2]).indexOf(".")>=0)i.step="0.1";
    inputs[f[0]]=i;root.appendChild(field(f[1],i));});
  var out=E("div");root.appendChild(out);
  function run(){var v={};Object.keys(inputs).forEach(function(k){v[k]=val(inputs[k]);});
    out.textContent="";try{out.appendChild(table(["Result","Value"],spec.fn(v)));}
    catch(e){out.appendChild(note("Check your inputs."));}}
  TB.onInput(Object.keys(inputs).map(function(k){return inputs[k];}),run);run();
};
function resistorUI(root){var colors=Object.keys(RES_COLORS);
  function sel(def){var s=TB.select(colors.map(function(c){return{value:c,label:c};}));s.value=def;return s;}
  var b1=sel("brown"),b2=sel("black"),mult=sel("red"),tol=TB.select(
    Object.keys(RES_TOL).map(function(c){return{value:c,label:c};}));tol.value="gold";
  root.appendChild(TB.row(field("Band 1",b1),field("Band 2",b2),field("Multiplier",mult),field("Tolerance",tol)));
  var out=E("div");root.appendChild(out);
  function run(){var r=resistorColor([b1.value,b2.value,mult.value,tol.value]);
    var fmt=r.ohms>=1e6?r2(r.ohms/1e6)+" MΩ":r.ohms>=1000?r2(r.ohms/1000)+" kΩ":r2(r.ohms)+" Ω";
    out.textContent="";out.appendChild(bigText(fmt+"  ±"+r.tolerance+"%",30));}
  TB.onInput([b1,b2,mult,tol],run);run();
}
function smdUI(root){var input=TB.input("text","e.g. 103, 4701, 4R7, R10");
  var out=bigText("",28);
  root.appendChild(field("SMD code",input));root.appendChild(out);
  function run(){var v=smdResistor(input.value);
    if(v===null){out.textContent=input.value?"Unrecognized code":"Enter a code";return;}
    out.textContent=(v>=1e6?r2(v/1e6)+" MΩ":v>=1000?r2(v/1000)+" kΩ":r2(v)+" Ω");}
  input.addEventListener("input",run);run();
  root.appendChild(note("3-digit: two digits ×10^third. 4-digit: three digits ×10^fourth. R marks the decimal point."));
}
function zodiacUI(root){var d=TB.input("date","");d.value=new Date().toISOString().slice(0,10);
  var out=bigText("",30);root.appendChild(field("Birth date",d));root.appendChild(out);
  function run(){if(!d.value)return;var p=d.value.split("-");
    out.textContent="♈ "+zodiac(parseInt(p[1],10),parseInt(p[2],10))+
      "  ·  "+chineseZodiac(parseInt(p[0],10)).element+" "+
      chineseZodiac(parseInt(p[0],10)).animal+" (Chinese)";}
  d.addEventListener("change",run);run();
  root.appendChild(note("Western zodiac dates vary by a day between sources; Chinese sign changes at Chinese New Year (Jan/Feb)."));
}
function lunarUI(root){var d=TB.input("date","");d.value=new Date().toISOString().slice(0,10);
  var out=E("div");root.appendChild(field("Date",d));root.appendChild(out);
  function run(){if(!d.value)return;var l=lunarAge(new Date(d.value+"T12:00:00Z"));
    var phases=["New Moon","Waxing Crescent","First Quarter","Waxing Gibbous","Full Moon",
      "Waning Gibbous","Last Quarter","Waning Crescent"];
    var phase=phases[Math.floor(((l.age/29.53)*8+0.5))%8];
    out.textContent="";out.appendChild(table(["Result","Value"],
      [["Moon age",r2(l.age)+" days"],["Phase",phase],
       ["Illumination",Math.round(l.illumination*100)+"%"],
       ["Note","Approximation from the mean synodic month (29.53 days)."]])) ;}
  d.addEventListener("change",run);run();
}
ENGINES.datetime=function(root,tool){var mode=(tool.config||{}).mode||"military";
  var input=TB.input("datetime-local","");var out=E("div");
  var now=new Date();input.value=now.toISOString().slice(0,16);
  root.appendChild(field("Local date & time",input));
  root.appendChild(btn("Use now",function(){input.value=new Date().toISOString().slice(0,16);run();}));
  root.appendChild(out);
  function run(){if(!input.value)return;var d=new Date(input.value);
    function p(n){return String(n).padStart(2,"0");}
    var h12=d.getHours()%12||12,ampm=d.getHours()>=12?"PM":"AM";
    var rows=[
      ["12-hour",h12+":"+p(d.getMinutes())+" "+ampm],
      ["24-hour / military",p(d.getHours())+p(d.getMinutes())+" hours"],
      ["Zulu (UTC)",p(d.getUTCHours())+p(d.getUTCMinutes())+"Z"],
      ["Date-Time Group (DTG)",dtg(d)],
      ["Julian date",r2(julianDay(d))],
      ["Day of year",Math.floor((d-new Date(d.getFullYear(),0,0))/864e5)],
      ["ISO 8601 (UTC)",d.toISOString()]];
    out.textContent="";out.appendChild(table(["Format","Value"],rows));
    if(mode==="julian")out.appendChild(note("Julian date counts days since noon UTC on 1 Jan 4713 BC (proleptic Julian calendar); the .5 fraction is because it starts at noon."));
    if(mode==="dtg")out.appendChild(note("DTG format: DDHHMMZ MON YY — day, hour, minute, zone letter (Z = UTC), month, year."));
    if(mode==="zulu")out.appendChild(note("Zulu time is UTC, used so all units share one reference regardless of local time zone."));}
  input.addEventListener("change",run);run();
};
ENGINES.countdownDate=function(root,tool){var display=bigText("",40),sub=note("");
  root.appendChild(display);root.appendChild(sub);
  function tick(){var now=new Date();
    var target=new Date(now.getFullYear()+1,0,1);
    var diff=target-now,days=Math.floor(diff/864e5),
      h=Math.floor(diff/36e5)%24,m=Math.floor(diff/6e4)%60,s=Math.floor(diff/1e3)%60;
    display.textContent=days+" days "+h+"h "+m+"m "+s+"s";
    sub.textContent="until New Year "+target.getFullYear()+" (local time). 🎉";}
  tick();every(1000,tick,display);
};
ENGINES.cutList=function(root,tool){var stock=numInput(96),kerf=numInput(0.125);
  var ta=TB.textarea("Piece lengths, one per line (same unit as stock)",8);
  ta.value="36\n36\n24\n24\n18\n18\n12\n12";
  var out=E("div");
  root.appendChild(TB.row(field("Stock length",stock),field("Kerf (blade width)",kerf)));
  root.appendChild(field("Pieces",ta));
  root.appendChild(btn("Optimize cuts",function(){out.textContent="";
    var pieces=parseNames(ta.value).map(Number).filter(function(x){return x>0;});
    if(pieces.some(function(p){return p>val(stock);})) {
      out.appendChild(note("A piece is longer than the stock."));return;}
    var bins=cutList(val(stock),pieces,val(kerf));
    out.appendChild(table(["Board","Pieces","Used","Waste"],bins.map(function(b,i){
      var used=b.reduce(function(s,x){return s+x;},0)+val(kerf)*Math.max(0,b.length-1);
      return[i+1,b.join(" + "),r2(used),r2(val(stock)-used)];})));
    out.appendChild(note(bins.length+" board(s) needed (first-fit decreasing). 1D optimization for boards/pipes."));
  },true));
  root.appendChild(out);
};

/* ---------- engines: charts & guides ---------- */
var CHARTS={
batChart:{h:["Height","Age (typical)","Bat length","Drop","Weight"],rows:[
 ["3'6\"–3'8\"","5–6","24 in","−13","11 oz"],["3'9\"–4'0\"","7–8","25–26 in","−12/−13","13–14 oz"],
 ["4'1\"–4'4\"","9–10","27–28 in","−11/−12","16–17 oz"],["4'5\"–4'8\"","11–12","29–30 in","−10","19–20 oz"],
 ["4'9\"–5'0\"","13–14","30–31 in","−5/−8","23–26 oz"],["5'1\"+","15+","31–33 in","−3 (BBCOR)","28–30 oz"]],
 note:"General youth chart (estimate). League rules (USA/USSSA/BBCOR stamps and drop limits) override this."},
fastpitch:{h:["Height","Bat length","Weight (typical)"],rows:[
 ["4'0\"","27 in","15–16 oz"],["4'6\"","29 in","17–18 oz"],["5'0\"","30–31 in","19–20 oz"],
 ["5'4\"","32 in","21–22 oz"],["5'8\"+","33–34 in","23–25 oz"]],
 note:"Fastpitch bats are typically −10 to −12 drop. Estimate — swing comfort matters most."},
diamond:{h:["Carat","Round diameter","Face-up area (approx)"],rows:
 [0.25,0.5,0.75,1,1.5,2,3].map(function(c){var d=caratToMm(c);
   return[c.toFixed(2)+" ct",r2(d)+" mm",r2(Math.PI*d*d/4)+" mm²"];}),
 note:"Round brilliant approximation (1.00 ct ≈ 6.5 mm)."},
drillBit:{h:["Fraction","Decimal (in)","mm"],rows:
 [[1,16],[1,8],[3,16],[1,4],[5,16],[3,8],[7,16],[1,2]].map(function(f){
   var d=f[0]/f[1];return[f[0]+"/"+f[1],r2(d*1000)/1000,r2(d*25.4)];}),
 note:"Common fractional drill sizes."},
tapDrill:{h:["Thread","Tap drill (mm)","Tap drill (in)"],rows:[
 ["M3 × 0.5","2.5","0.098"],["M4 × 0.7","3.3","0.130"],["M5 × 0.8","4.2","0.165"],
 ["M6 × 1.0","5.0","0.197"],["M8 × 1.25","6.8","0.268"],["M10 × 1.5","8.5","0.335"],
 ["1/4-20 UNC","5.1","#7 (0.201)"],["3/8-16 UNC","7.9","5/16 (0.313)"]],
 note:"Standard tap drill sizes for ~75% thread."},
screw:{h:["Screw","Major diameter","Pilot hole (softwood)"],rows:[
 ["#6","3.5 mm","2.0 mm"],["#8","4.2 mm","2.5 mm"],["#10","4.8 mm","3.0 mm"],
 ["#12","5.5 mm","3.5 mm"],["1/4\" lag","6.4 mm","4.0 mm"]],
 note:"Approximate wood screw sizes; hardwood needs a larger pilot."},
ringChart:{h:["US size","Diameter (mm)","Circumference (mm)","EU size"],rows:
 [4,5,6,7,8,9,10,11,12,13].map(function(s){var d=11.63+0.812*s;
   return[s,r2(d),r2(Math.PI*d),Math.round(Math.PI*d)];}),
 note:"Measure a ring that fits: inside diameter in mm → US size."},
shoelaceChart:{h:["Eyelet pairs","Typical length"],rows:[
 ["4–5","90 cm"],["6–7","110 cm"],["8–9","130 cm"],["10–11","150 cm"],["12+","180 cm"]],
 note:"Standard criss-cross lacing. High-tops and wide feet: go one size up."},
cousinChart:{h:["Shared ancestor","Relationship"],rows:[
 ["Parents","Siblings"],["Grandparents","First cousins"],
 ["Great-grandparents","Second cousins"],["Great-great-grandparents","Third cousins"],
 ["Your parent's cousin","First cousin once removed (to you)"]],
 note:"“Removed” = generations apart. Use the cousin calculator for exact cases."},
chineseChart:{h:["Animal","Recent years","Element cycle"],rows:
 CN_ANIMALS.map(function(a,i){var y=2020+((i-CN_ANIMALS.indexOf("Rat")+12)%12);
   return[a,y+", "+(y+12),"Wood→Fire→Earth→Metal→Water"];}) ,
 note:"Years begin at Chinese New Year (Jan/Feb), not Jan 1. 2024 Dragon, 2025 Snake, 2026 Horse, 2027 Goat."},
dartsCheckout:{h:["Remaining","Checkout"],rows:
 [170,167,164,161,160,158,157,156,155,154,153,152,151,150,149,148,147,146,145,144,143,142,141,140,138,136,135,134,132,130,129,128,127,126,125,124,123,122,121,120,110,100,90,80,70,60,50,40,32].map(function(s){
   var c=dartsCheckout(s);return[s,c?c.join(" "):"—"];}),
 note:"Standard 3-dart double-out finishes. 159, 162, 163, 165, 166, 168, 169 cannot be finished in 3 darts."}
};
ENGINES.chart=function(root,tool){var spec=CHARTS[(tool.config||{}).kind];
  if(!spec){root.appendChild(note("Unknown chart."));return;}
  root.appendChild(table(spec.h,spec.rows));
  if(spec.note)root.appendChild(note(spec.note));
  root.appendChild(btn("Print chart",function(){window.print();}));
};
var GUIDES={
heelLock:{title:"Heel lock (runner's loop) lacing",steps:[
 "Lace normally until the second-to-last eyelets.",
 "Instead of crossing, run each lace straight up into the last eyelet on the same side, forming a small loop.",
 "Cross the laces and thread each end through the opposite loop.",
 "Pull outward and down to snug the heel, then tie as usual.",
 "Result: heel stays locked, less slipping and fewer blisters."]},
laceShoes:{title:"How to lace shoes (criss-cross)",steps:[
 "Start with laces even, bar across the bottom eyelets.",
 "Cross left over right, feeding each end up through the next eyelet from underneath.",
 "Keep tension even on both sides as you work up.",
 "At the top, tie a standard bow: cross, loop, wrap, pull through.",
 "Double-knot for running so laces stay tied."]},
lacingStyles:{title:"Shoe lacing styles",steps:[
 "Criss-cross: the standard — even pressure, easy to tighten.",
 "Straight bar: laces run horizontally; clean look, less pressure on top of foot.",
 "Heel lock / runner's loop: uses the extra top eyelet to stop heel slip.",
 "Wide-foot lacing: skip crossing over the widest point to relieve pressure.",
 "Narrow-heel lacing: use the heel lock plus tighter lower rows.",
 "Pick based on fit problem: heel slip → heel lock; top-of-foot pain → bar or skip a cross."]}
};
ENGINES.guide=function(root,tool){var g=GUIDES[(tool.config||{}).kind];
  if(!g){root.appendChild(note("Unknown guide."));return;}
  root.appendChild(bigText(g.title,22));
  var ol=E("ol");g.steps.forEach(function(s){var li=E("li",{text:s});
    li.style.margin="8px 0";li.style.lineHeight="1.5";ol.appendChild(li);});
  root.appendChild(ol);
};

/* ---------- engines: science simulators ---------- */
function sliderRow(root,label,min,max,def,step){var s=TB.range(min,max,def,step||1);
  var lab=note(label+": "+def);
  s.addEventListener("input",function(){lab.textContent=label+": "+s.value;});
  root.appendChild(field(label,s));root.appendChild(lab);return s;}
var SIMS={};
SIMS.life=function(root){var N=60,grid=[],running=true;
  function randomize(){grid=[];for(var y=0;y<N;y++){var row=[];
    for(var x=0;x<N;x++)row.push(Math.random()<0.25?1:0);grid.push(row);}}
  randomize();var cv=canvas(600,600);root.appendChild(cv);
  var gen=0,info=note("");root.appendChild(info);
  root.appendChild(TB.row(btn("Pause / Resume",function(){running=!running;},true),
    btn("Randomize",function(){randomize();gen=0;}),
    btn("Clear",function(){grid=grid.map(function(r){return r.map(function(){return 0;});});gen=0;}),
    btn("Glider",function(){grid=grid.map(function(r){return r.map(function(){return 0;});});
      [[1,0],[2,1],[0,2],[1,2],[2,2]].forEach(function(p){grid[p[1]+2][p[0]+2]=1;});gen=0;})));
  cv.addEventListener("click",function(e){var r=cv.getBoundingClientRect();
    var x=Math.floor((e.clientX-r.left)/r.width*N),y=Math.floor((e.clientY-r.top)/r.height*N);
    if(grid[y])grid[y][x]=grid[y][x]?0:1;});
  var last=0;
  rafLoop(cv,function(t){if(t-last<90)return;last=t;
    if(running){grid=lifeStep(grid);gen++;}
    var ctx=cv.getContext("2d"),s=600/N,pop=0;
    ctx.fillStyle="#111";ctx.fillRect(0,0,600,600);ctx.fillStyle="#2ecc71";
    for(var y=0;y<N;y++)for(var x=0;x<N;x++)if(grid[y][x]){pop++;ctx.fillRect(x*s,y*s,s-1,s-1);}
    info.textContent="Generation "+gen+" · Population "+pop+
      " · Conway's Game of Life (B3/S23, wrapping edges). Click cells to toggle.";});};
SIMS.sand=function(root){var W=180,H=130,grid=new Uint8Array(W*H),pouring=false,mx=90;
  var cv=canvas(720,520);root.appendChild(cv);
  var brush=sliderRow(root,"Brush size",1,8,3);
  function pos(e){var r=cv.getBoundingClientRect();
    mx=Math.floor((e.clientX-r.left)/r.width*W);}
  cv.addEventListener("pointerdown",function(e){pouring=true;pos(e);});
  cv.addEventListener("pointermove",pos);
  window.addEventListener("pointerup",function(){pouring=false;});
  rafLoop(cv,function(){
    if(pouring){var b=Math.floor(val(brush));
      for(var dx=-b;dx<=b;dx++){var x=mx+dx;
        if(x>=0&&x<W&&Math.random()<0.7)grid[x]=1;}}
    for(var y=H-2;y>=0;y--)for(var x=0;x<W;x++){
      if(!grid[y*W+x])continue;
      var below=(y+1)*W+x;
      if(!grid[below]){grid[below]=1;grid[y*W+x]=0;}
      else{var dir=Math.random()<0.5?-1:1,nx=x+dir;
        if(nx>=0&&nx<W&&!grid[below+dir]&&!grid[y*W+nx]){
          grid[below+dir]=1;grid[y*W+x]=0;}}}
    var ctx=cv.getContext("2d"),img=ctx.createImageData(W,H);
    for(var i=0;i<W*H;i++){var o=i*4;
      if(grid[i]){img.data[o]=240;img.data[o+1]=200;img.data[o+2]=90;}
      else{img.data[o]=20;img.data[o+1]=24;img.data[o+2]=34;}
      img.data[o+3]=255;}
    var tmp=document.createElement("canvas");tmp.width=W;tmp.height=H;
    tmp.getContext("2d").putImageData(img,0,0);
    ctx.imageSmoothingEnabled=false;ctx.drawImage(tmp,0,0,720,520);});
  root.appendChild(TB.row(btn("Clear",function(){grid.fill(0);},true),
    note("Hold mouse / touch on the canvas to pour sand.")));};
SIMS.pendulum=function(root){var len=sliderRow(root,"Length (m)",0.2,3,1,0.1);
  var ang=sliderRow(root,"Release angle (°)",5,80,45);
  var grav=sliderRow(root,"Gravity (m/s²)",1,25,9.81,0.01);
  var cv=canvas(560,420);root.appendChild(cv);var info=note("");root.appendChild(info);
  var theta=0.8,omega=0,last=performance.now();
  function reset(){theta=val(ang)*Math.PI/180;omega=0;}
  root.appendChild(btn("Release",reset,true));reset();
  rafLoop(cv,function(t){var dt=Math.min(0.033,(t-last)/1000);last=t;
    var L=val(len),g=val(grav);
    for(var i=0;i<4;i++){var alpha=-(g/L)*Math.sin(theta);
      omega+=alpha*dt/4;theta+=omega*dt/4;}
    var ctx=cv.getContext("2d");ctx.clearRect(0,0,560,420);
    var px=280,py=40,scale=110, x=px+Math.sin(theta)*L*scale,y=py+Math.cos(theta)*L*scale;
    ctx.strokeStyle="#888";ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(x,y);ctx.stroke();
    ctx.fillStyle="#e74c3c";ctx.beginPath();ctx.arc(x,y,18,0,7);ctx.fill();
    info.textContent="Period (small-angle) ≈ "+pendulumPeriod(L,g).toFixed(2)+
      " s · Angle now "+(theta*180/Math.PI).toFixed(1)+"°";});};
SIMS.doublePendulum=function(root){var cv=canvas(560,520);root.appendChild(cv);
  var trail=[],state=null;
  function reset(){state={t1:2.2,t2:2.6,w1:0,w2:0};trail=[];}
  root.appendChild(TB.row(btn("Restart",reset,true),
    note("Chaotic: tiny changes in release angle produce completely different motion.")));
  reset();var last=performance.now();
  rafLoop(cv,function(t){var dt=Math.min(0.02,(t-last)/1000);last=t;
    var L1=1.1,L2=1.1,m1=1,m2=1,g=9.81,s=state;
    for(var step=0;step<4;step++){var h=dt/4;
      var d=s.t1-s.t2,den=2*m1+m2-m2*Math.cos(2*d);
      var a1=(-g*(2*m1+m2)*Math.sin(s.t1)-m2*g*Math.sin(s.t1-2*s.t2)
        -2*Math.sin(d)*m2*(s.w2*s.w2*L2+s.w1*s.w1*L1*Math.cos(d)))/(L1*den);
      var a2=(2*Math.sin(d)*(s.w1*s.w1*L1*(m1+m2)+g*(m1+m2)*Math.cos(s.t1)
        +s.w2*s.w2*L2*m2*Math.cos(d)))/(L2*den);
      s.w1+=a1*h;s.w2+=a2*h;s.t1+=s.w1*h;s.t2+=s.w2*h;}
    var ctx=cv.getContext("2d");ctx.clearRect(0,0,560,520);
    var px=280,py=200,sc=130;
    var x1=px+Math.sin(s.t1)*L1*sc,y1=py+Math.cos(s.t1)*L1*sc;
    var x2=x1+Math.sin(s.t2)*L2*sc,y2=y1+Math.cos(s.t2)*L2*sc;
    trail.push([x2,y2]);if(trail.length>400)trail.shift();
    ctx.strokeStyle="#3498db88";ctx.beginPath();
    trail.forEach(function(p,i){if(i===0)ctx.moveTo(p[0],p[1]);else ctx.lineTo(p[0],p[1]);});
    ctx.stroke();
    ctx.strokeStyle="#888";ctx.lineWidth=2;ctx.beginPath();
    ctx.moveTo(px,py);ctx.lineTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
    ctx.fillStyle="#e74c3c";ctx.beginPath();ctx.arc(x1,y1,12,0,7);ctx.fill();
    ctx.fillStyle="#f39c12";ctx.beginPath();ctx.arc(x2,y2,12,0,7);ctx.fill();});};
SIMS.cradle=function(root){var nBalls=sliderRow(root,"Balls",3,7,5);
  var cv=canvas(640,400);root.appendChild(cv);
  var balls=[];
  function reset(){var n=Math.floor(val(nBalls));balls=[];
    for(var i=0;i<n;i++)balls.push({a:i===0?-0.7:0,w:0});}
  root.appendChild(btn("Pull & release",reset,true));reset();
  var last=performance.now();
  rafLoop(cv,function(t){var dt=Math.min(0.033,(t-last)/1000);last=t;
    if(balls.length!==Math.floor(val(nBalls)))reset();
    balls.forEach(function(b){b.w+=-(9.81/1.6)*Math.sin(b.a)*dt;b.a+=b.w*dt;});
    /* simple elastic collisions between neighbours */
    for(var i=0;i<balls.length-1;i++){var a=balls[i],b=balls[i+1];
      if(a.a>b.a-0.001&&a.w>b.w){var tmp=a.w;a.w=b.w;b.w=tmp;
        var mid=(a.a+b.a)/2;a.a=mid-0.0005;b.a=mid+0.0005;}}
    var ctx=cv.getContext("2d");ctx.clearRect(0,0,640,400);
    var n=balls.length,cx=320-(n-1)*26,L=240;
    balls.forEach(function(b,i){var px=cx+i*52;
      var x=px+Math.sin(b.a)*L,y=40+Math.cos(b.a)*L;
      ctx.strokeStyle="#888";ctx.beginPath();ctx.moveTo(px,40);ctx.lineTo(x,y);ctx.stroke();
      var grad=ctx.createRadialGradient(x-8,y-8,4,x,y,26);
      grad.addColorStop(0,"#eee");grad.addColorStop(1,"#778");
      ctx.fillStyle=grad;ctx.beginPath();ctx.arc(x,y,25,0,7);ctx.fill();});});
  root.appendChild(note("Momentum and energy transfer through elastic collisions (simplified model)."));};
SIMS.galton=function(root){var rows=10,bins=new Array(rows+1).fill(0),balls=[],total=0;
  var cv=canvas(640,520);root.appendChild(cv);var info=note("");root.appendChild(info);
  function drop(n){for(var i=0;i<n;i++)balls.push({x:320,y:10,row:0,bin:0,vy:0});}
  root.appendChild(TB.row(btn("Drop 1",function(){drop(1);},true),
    btn("Drop 50",function(){drop(50);}),btn("Drop 500",function(){drop(500);}),
    btn("Reset",function(){bins.fill(0);balls=[];total=0;})));
  rafLoop(cv,function(){var ctx=cv.getContext("2d");ctx.clearRect(0,0,640,520);
    ctx.fillStyle="#888";
    for(var r=0;r<rows;r++)for(var i=0;i<=r;i++){
      ctx.beginPath();ctx.arc(320+(i-r/2)*52,60+r*34,5,0,7);ctx.fill();}
    balls=balls.filter(function(b){b.y+=4;
      var rowAt=Math.floor((b.y-60)/34);
      if(rowAt>b.row&&b.row<rows){b.row++;
        if(Math.random()<0.5){b.x+=26;b.bin++;}else b.x-=26;}
      if(b.y>=430){bins[b.bin]++;total++;return false;}
      ctx.fillStyle="#e74c3c";ctx.beginPath();ctx.arc(b.x,b.y,7,0,7);ctx.fill();
      return true;});
    var max=Math.max.apply(null,bins.concat([1]));
    bins.forEach(function(c,i){var x=320+(i-rows/2)*52-22,h=c/max*70;
      ctx.fillStyle="#3498db";ctx.fillRect(x,510-h,44,h);
      ctx.fillStyle="#888";ctx.font="12px sans-serif";ctx.textAlign="center";
      ctx.fillText(String(c),x+22,505-h);});
    var theory=galtonBinomial(rows);
    info.textContent="Balls landed: "+total+
      " · Expected distribution (binomial): "+theory.map(function(p){
        return Math.round(p*100)+"%";}).join(" ")+
      " — the bell curve emerges from pure chance.";});};
SIMS.primeSpiral=function(root){var size=sliderRow(root,"Grid size (odd)",21,201,101,2);
  var cv=canvas(640,640);root.appendChild(cv);var info=note("");root.appendChild(info);
  function draw(){var n=Math.floor(val(size));if(n%2===0)n++;
    var primes={};sieve(n*n).forEach(function(p){primes[p]=true;});
    var ctx=cv.getContext("2d");ctx.fillStyle="#111";ctx.fillRect(0,0,640,640);
    var s=640/n,x=Math.floor(n/2),y=x,dx=1,dy=0,seg=1,count=0;
    for(var num=1;num<=n*n;num++){
      if(primes[num]){ctx.fillStyle="#2ecc71";ctx.fillRect(x*s,y*s,Math.max(1,s-0.5),Math.max(1,s-0.5));}
      x+=dx;y+=dy;count++;
      if(count===seg){count=0;var t=dx;dx=-dy;dy=t;
        if(dy===0)seg++;}}
    info.textContent="Ulam spiral: numbers spiral outward, primes highlighted. "+
      "Diagonal streaks appear because some quadratics produce many primes.";}
  size.addEventListener("input",draw);draw();};
SIMS.sieve=function(root){var limit=sliderRow(root,"Up to",30,200,100);
  var cv=canvas(700,460);root.appendChild(cv);var info=note("");root.appendChild(info);
  var state=null,timer=null;
  function start(){var n=Math.floor(val(limit));
    state={n:n,marked:new Array(n+1).fill(false),p:2,multiple:4};
    if(timer)clearInterval(timer);
    timer=every(120,function(){step();draw();},cv);draw();}
  function step(){var s=state;if(!s||s.p*s.p>s.n){if(timer)clearInterval(timer);
      info.textContent="Primes up to "+s.n+": "+sieve(s.n).join(", ");return;}
    if(s.marked[s.p]){s.p++;s.multiple=s.p*s.p;return;}
    if(s.multiple<=s.n){s.marked[s.multiple]=true;s.multiple+=s.p;}
    else{s.p++;s.multiple=s.p*s.p;}}
  function draw(){var s=state,ctx=cv.getContext("2d");ctx.clearRect(0,0,700,460);
    var cols=10,cell=64;
    for(var i=2;i<=s.n;i++){var idx=i-2,x=(idx%cols)*cell+8,y=Math.floor(idx/cols)*cell+8;
      ctx.fillStyle=s.marked[i]?"#333":(i===s.p?"#f39c12":"#2ecc71");
      ctx.fillRect(x,y,cell-8,cell-8);
      ctx.fillStyle="#fff";ctx.font="bold 18px sans-serif";ctx.textAlign="center";
      ctx.fillText(String(i),x+(cell-8)/2,y+(cell-8)/2+6);}}
  root.appendChild(btn("Run sieve",start,true));start();
  root.appendChild(note("Sieve of Eratosthenes: repeatedly cross out multiples of each prime; what remains is prime."));};
SIMS.projectile=function(root){var v=sliderRow(root,"Speed (m/s)",5,60,30);
  var ang=sliderRow(root,"Angle (°)",5,85,45);
  var grav=sliderRow(root,"Gravity (m/s²)",1,25,9.81,0.01);
  var cv=canvas(700,380);root.appendChild(cv);var info=note("");root.appendChild(info);
  var t0=performance.now();
  root.appendChild(btn("Launch",function(){t0=performance.now();},true));
  rafLoop(cv,function(now){var V=val(v),A=val(ang),g=val(grav);
    var res=projectile(V,A,g,0),t=((now-t0)/1000)%(res.time+1);
    var ctx=cv.getContext("2d");ctx.clearRect(0,0,700,380);
    ctx.strokeStyle="#888";ctx.beginPath();ctx.moveTo(0,350);ctx.lineTo(700,350);ctx.stroke();
    var sx=640/Math.max(10,res.range),sy=300/Math.max(5,res.maxHeight),sc=Math.min(sx,sy);
    ctx.strokeStyle="#3498db88";ctx.beginPath();
    for(var tt=0;tt<=res.time;tt+=res.time/60){
      var x=30+V*Math.cos(A*Math.PI/180)*tt*sc;
      var y=350-(V*Math.sin(A*Math.PI/180)*tt-0.5*g*tt*tt)*sc;
      if(tt===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}
    ctx.stroke();
    var bx=30+V*Math.cos(A*Math.PI/180)*t*sc;
    var by=350-Math.max(0,V*Math.sin(A*Math.PI/180)*t-0.5*g*t*t)*sc;
    ctx.fillStyle="#e74c3c";ctx.beginPath();ctx.arc(bx,by,9,0,7);ctx.fill();
    info.textContent="Range "+res.range.toFixed(1)+" m · Max height "+
      res.maxHeight.toFixed(1)+" m · Flight time "+res.time.toFixed(2)+
      " s (no air resistance)";});};
SIMS.gravity=function(root){var count=sliderRow(root,"Bodies",2,8,3);
  var cv=canvas(680,480);root.appendChild(cv);var bodies=[];
  function reset(){var n=Math.floor(val(count));bodies=[];
    bodies.push({x:340,y:240,vx:0,vy:0,m:900,c:"#f39c12",r:14});
    for(var i=1;i<n;i++){var a=Math.random()*Math.PI*2,d=90+Math.random()*130;
      var speed=Math.sqrt(900*0.6/d);
      bodies.push({x:340+Math.cos(a)*d,y:240+Math.sin(a)*d,
        vx:-Math.sin(a)*speed,vy:Math.cos(a)*speed,m:8,c:COLORS[i%COLORS.length],r:6});}}
  root.appendChild(TB.row(btn("Reset system",reset,true),
    note("N-body gravity (softened). Orbits are chaotic with 3+ bodies.")));
  reset();
  rafLoop(cv,function(){var ctx=cv.getContext("2d");
    ctx.fillStyle="rgba(10,12,20,0.25)";ctx.fillRect(0,0,680,480);
    for(var step=0;step<3;step++){
      bodies.forEach(function(b){var ax=0,ay=0;
        bodies.forEach(function(o){if(o===b)return;
          var dx=o.x-b.x,dy=o.y-b.y,d2=dx*dx+dy*dy+120,d=Math.sqrt(d2);
          var f=0.6*o.m/(d2*d);ax+=dx*f;ay+=dy*f;});
        b.vx+=ax;b.vy+=ay;});
      bodies.forEach(function(b){b.x+=b.vx*0.6;b.y+=b.vy*0.6;});}
    bodies.forEach(function(b){ctx.fillStyle=b.c;
      ctx.beginPath();ctx.arc(b.x,b.y,b.r,0,7);ctx.fill();});});};
SIMS.particleLife=function(root){var cv=canvas(680,480);root.appendChild(cv);
  var types=4,particles=[],matrix=[];
  function reset(){particles=[];matrix=[];
    for(var i=0;i<types;i++){matrix.push([]);
      for(var j=0;j<types;j++)matrix[i].push(Math.random()*2-1);}
    for(var k=0;k<320;k++)particles.push({x:Math.random()*680,y:Math.random()*480,
      vx:0,vy:0,t:Math.floor(Math.random()*types)});}
  root.appendChild(TB.row(btn("New random rules",reset,true),
    note("Each color attracts/repels others by random rules — lifelike clusters emerge.")));
  reset();
  rafLoop(cv,function(){var ctx=cv.getContext("2d");
    ctx.fillStyle="rgba(10,12,20,0.35)";ctx.fillRect(0,0,680,480);
    particles.forEach(function(p){var ax=0,ay=0;
      particles.forEach(function(q){if(q===p)return;
        var dx=q.x-p.x,dy=q.y-p.y;
        if(dx>340)dx-=680;if(dx<-340)dx+=680;
        if(dy>240)dy-=480;if(dy<-240)dy+=480;
        var d2=dx*dx+dy*dy;
        if(d2>6400||d2<1)return;
        var d=Math.sqrt(d2),f;
        if(d<14)f=(d/14-1)*0.6;
        else f=matrix[p.t][q.t]*(1-Math.abs(2*d/80-1))*0.08;
        ax+=dx/d*f;ay+=dy/d*f;});
      p.vx=(p.vx+ax)*0.92;p.vy=(p.vy+ay)*0.92;});
    particles.forEach(function(p){p.x=(p.x+p.vx+680)%680;p.y=(p.y+p.vy+480)%480;
      ctx.fillStyle=COLORS[p.t];ctx.beginPath();ctx.arc(p.x,p.y,3,0,7);ctx.fill();});});};
SIMS.harmonograph=function(root){var f1=sliderRow(root,"Frequency X",1,5,2,0.01);
  var f2=sliderRow(root,"Frequency Y",1,5,3,0.01);
  var phase=sliderRow(root,"Phase",0,6.28,1.57,0.01);
  var cv=canvas(600,600);root.appendChild(cv);
  function draw(){var ctx=cv.getContext("2d");ctx.fillStyle="#10131c";ctx.fillRect(0,0,600,600);
    ctx.strokeStyle="#55efc4";ctx.lineWidth=1.2;ctx.beginPath();
    for(var t=0;t<Math.PI*60;t+=0.01){var decay=Math.exp(-0.012*t);
      var x=300+250*decay*Math.sin(val(f1)*t+val(phase));
      var y=300+250*decay*Math.sin(val(f2)*t);
      if(t===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}
    ctx.stroke();}
  [f1,f2,phase].forEach(function(s){s.addEventListener("input",draw);});draw();
  root.appendChild(note("Two decaying pendulums drawing together. Integer frequency ratios make closed patterns."));};
SIMS.spirograph=function(root){var R=sliderRow(root,"Outer radius",60,140,110);
  var r=sliderRow(root,"Inner radius",10,90,35);
  var d=sliderRow(root,"Pen distance",5,80,55);
  var cv=canvas(600,600);root.appendChild(cv);
  function draw(){var ctx=cv.getContext("2d");ctx.fillStyle="#10131c";ctx.fillRect(0,0,600,600);
    var RR=val(R),rr=val(r),dd=val(d),k=(RR-rr)/rr;
    ctx.strokeStyle="#fd79a8";ctx.lineWidth=1.4;ctx.beginPath();
    for(var t=0;t<Math.PI*2*60;t+=0.01){
      var x=300+(RR-rr)*Math.cos(t)+dd*Math.cos(k*t);
      var y=300+(RR-rr)*Math.sin(t)-dd*Math.sin(k*t);
      if(t===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}
    ctx.stroke();}
  [R,r,d].forEach(function(s){s.addEventListener("input",draw);});draw();};
SIMS.mandelbrot=function(root){var cv=canvas(640,480);root.appendChild(cv);
  var view={cx:-0.6,cy:0,scale:3.2},info=note("");root.appendChild(info);
  function render(){var ctx=cv.getContext("2d"),img=ctx.createImageData(640,480);
    for(var py=0;py<480;py++)for(var px=0;px<640;px++){
      var cx=view.cx+(px/640-0.5)*view.scale;
      var cy=view.cy+(py/480-0.5)*view.scale*0.75;
      var it=mandelEscape(cx,cy,90),o=(py*640+px)*4;
      if(it>=90){img.data[o]=5;img.data[o+1]=5;img.data[o+2]=12;}
      else{var h=it/90;img.data[o]=Math.floor(255*Math.abs(Math.sin(h*9)));
        img.data[o+1]=Math.floor(255*h);img.data[o+2]=Math.floor(255*(1-h));}
      img.data[o+3]=255;}
    ctx.putImageData(img,0,0);
    info.textContent="Center ("+view.cx.toFixed(5)+", "+view.cy.toFixed(5)+
      ") · Width "+view.scale.toExponential(2)+" · Click to zoom in, right-click to zoom out.";}
  cv.addEventListener("click",function(e){var r=cv.getBoundingClientRect();
    view.cx+=( (e.clientX-r.left)/r.width-0.5)*view.scale;
    view.cy+=( (e.clientY-r.top)/r.height-0.5)*view.scale*0.75;
    view.scale*=0.4;render();});
  cv.addEventListener("contextmenu",function(e){e.preventDefault();
    view.scale*=2.5;render();});
  root.appendChild(btn("Reset view",function(){view={cx:-0.6,cy:0,scale:3.2};render();},true));
  render();};
SIMS.solar=function(root){var planets=[
  ["Mercury",0.39,0.24,"#b8a89a",3],["Venus",0.72,0.62,"#e8c87a",5],
  ["Earth",1,1,"#4a9eda",5],["Mars",1.52,1.88,"#d1603a",4],
  ["Jupiter",5.2,11.9,"#d8b48a",11],["Saturn",9.5,29.4,"#e3cf9e",9],
  ["Uranus",19.2,84,"#9adbe8",7],["Neptune",30.1,164.8,"#4a6eda",7]];
  var speed=sliderRow(root,"Speed (Earth years/sec)",0.05,3,0.4,0.05);
  var cv=canvas(680,560);root.appendChild(cv);
  var t=0,last=performance.now();
  rafLoop(cv,function(now){t+=(now-last)/1000*val(speed);last=now;
    var ctx=cv.getContext("2d");ctx.fillStyle="#070a14";ctx.fillRect(0,0,680,560);
    ctx.fillStyle="#ffd93b";ctx.beginPath();ctx.arc(340,280,13,0,7);ctx.fill();
    planets.forEach(function(p,i){var orbitR=34+i*30;
      ctx.strokeStyle="#ffffff22";ctx.beginPath();ctx.arc(340,280,orbitR,0,7);ctx.stroke();
      var a=2*Math.PI*t/p[2]+i*1.3;
      var x=340+Math.cos(a)*orbitR,y=280+Math.sin(a)*orbitR;
      ctx.fillStyle=p[3];ctx.beginPath();ctx.arc(x,y,p[4],0,7);ctx.fill();
      ctx.fillStyle="#ccc";ctx.font="11px sans-serif";ctx.textAlign="center";
      ctx.fillText(p[0],x,y-p[4]-4);});
    ctx.fillStyle="#aaa";ctx.font="12px sans-serif";ctx.textAlign="left";
    ctx.fillText("Elapsed: "+t.toFixed(1)+" Earth years (orbital periods to scale; distances/sizes schematic)",10,545);});
  root.appendChild(note("Schematic: orbital periods are proportional to reality, but planet sizes and distances are compressed so everything fits."));};
function zetaApprox(sigma,t){ /* Euler-Maclaurin summation */
  var N=120,re=0,im=0,k;
  for(k=1;k<N;k++){var mag=Math.pow(k,-sigma),ang=-t*Math.log(k);
    re+=mag*Math.cos(ang);im+=mag*Math.sin(ang);}
  function cpow(base,a,b){var m=Math.pow(base,a),an=b*Math.log(base);
    return[m*Math.cos(an),m*Math.sin(an)];}
  function cdiv(x,y){var d=y[0]*y[0]+y[1]*y[1];
    return[(x[0]*y[0]+x[1]*y[1])/d,(x[1]*y[0]-x[0]*y[1])/d];}
  var term=cdiv(cpow(N,1-sigma,-t),[sigma-1,t]);re+=term[0];im+=term[1];
  term=cpow(N,-sigma,-t);re+=0.5*term[0];im+=0.5*term[1];
  var bern=[1/6,-1/30,1/42,-1/30,5/66,-691/2730];
  for(k=1;k<=bern.length;k++){
    var rising=[1,0];
    for(var j=0;j<2*k-1;j++){var nr=rising[0]*(sigma+j)-rising[1]*t;
      var ni=rising[0]*t+rising[1]*(sigma+j);rising=[nr,ni];}
    var fact=1;for(var f=2;f<=2*k;f++)fact*=f;
    var pw=cpow(N,-sigma-2*k+1,-t),coef=bern[k-1]/fact;
    re+=coef*(rising[0]*pw[0]-rising[1]*pw[1]);
    im+=coef*(rising[0]*pw[1]+rising[1]*pw[0]);}
  return{re:re,im:im};}
SIMS.riemann=function(root){var cv=canvas(700,420);root.appendChild(cv);
  var sigma=sliderRow(root,"Real part σ (0.5 = critical line)",0.1,0.9,0.5,0.05);
  var info=note("");root.appendChild(info);
  var zeros=[14.1347,21.0220,25.0109,30.4249,32.9351,37.5862,40.9187,43.3271,48.0052,49.7738];
  function draw(){var ctx=cv.getContext("2d");ctx.clearRect(0,0,700,420);
    ctx.strokeStyle="#888";ctx.beginPath();ctx.moveTo(50,370);ctx.lineTo(680,370);ctx.stroke();
    ctx.fillStyle="#888";ctx.font="12px sans-serif";
    for(var t=0;t<=50;t+=10)ctx.fillText("t="+t,50+t/50*620-12,390);
    var s=val(sigma),maxV=0,vals=[];
    for(var i=0;i<=500;i++){var tt=i/500*50,z=zetaApprox(s,tt);
      var m=Math.hypot(z.re,z.im);vals.push(m);if(m>maxV)maxV=m;}
    ctx.strokeStyle="#9b59b6";ctx.lineWidth=2;ctx.beginPath();
    vals.forEach(function(m,i){var x=50+i/500*620,y=370-(m/maxV)*320;
      if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);});
    ctx.stroke();
    if(Math.abs(s-0.5)<0.03){ctx.fillStyle="#e74c3c";
      zeros.forEach(function(z){var x=50+z/50*620;
        ctx.beginPath();ctx.arc(x,370,4,0,7);ctx.fill();});}
    info.textContent="|ζ(σ + it)| for t = 0…50 (numerical approximation). "+
      (Math.abs(s-0.5)<0.03?"Red dots: first known non-trivial zeros on the critical line (t ≈ 14.13, 21.02, 25.01, …) — the curve touches zero there.":
      "Move σ to 0.5: only on the critical line does the curve touch zero (the Riemann Hypothesis says all non-trivial zeros lie there).");}
  sigma.addEventListener("input",draw);draw();};
ENGINES.simulator=function(root,tool){var kind=(tool.config||{}).kind;
  if(SIMS[kind])SIMS[kind](root,tool);
  else root.appendChild(note("Unknown simulator."));};

/* ---------- engines: faith & quiz ---------- */
ENGINES.quiz=function(root,tool){var mode=(tool.config||{}).mode||"trivia";
  var score=0,asked=0,out=E("div"),scoreOut=bigText("",20);
  function next(){out.textContent="";
    var q,options,answer;
    if(mode==="books"){var i=Math.floor(Math.random()*(BIBLE_BOOKS.length-1));
      q="Which book comes after "+BIBLE_BOOKS[i]+"?";
      answer=BIBLE_BOOKS[i+1];
      var pool=shuffle(BIBLE_BOOKS.filter(function(b){return b!==answer;})).slice(0,3);
      options=shuffle(pool.concat([answer]));}
    else{var item=pickOne(TRIVIA);q=item[0];options=item[1];answer=item[1][item[2]];}
    out.appendChild(bigText(q,22));
    options.forEach(function(opt){var b=btn(opt,function(){
      asked++;var ok=opt===answer;if(ok)score++;
      scoreOut.textContent=(ok?"✅ Correct! ":"❌ Answer: "+answer+" · ")+
        "Score "+score+"/"+asked;
      setTimeout(next,ok?700:1600);});
      b.style.display="block";b.style.margin="6px auto";b.style.minWidth="240px";
      out.appendChild(b);});}
  root.appendChild(out);root.appendChild(scoreOut);
  root.appendChild(btn("Skip question",next));
  next();
};
var TIMELINES={
bible:[["c. 2000 BC","Abraham (traditional dating)"],["c. 1446/1275 BC","Exodus from Egypt (dates debated)"],
 ["c. 1010–970 BC","Reign of King David"],["c. 970–931 BC","Reign of Solomon; Temple built"],
 ["931 BC","Kingdom splits: Israel (north) and Judah (south)"],
 ["722 BC","Assyria conquers northern kingdom Israel"],
 ["586 BC","Babylon destroys Jerusalem and the Temple"],
 ["538 BC","Cyrus permits return from exile"],["c. 5–4 BC","Birth of Jesus (approx.)"],
 ["c. AD 30–33","Crucifixion and resurrection (approx.)"],
 ["c. AD 95","Book of Revelation (traditional dating)"]],
kings:[["c. 1050 BC","Saul becomes first king"],["c. 1010 BC","David becomes king"],
 ["c. 970 BC","Solomon becomes king"],["931 BC","Split: Jeroboam I (Israel), Rehoboam (Judah)"],
 ["874–853 BC","Ahab rules Israel"],["853 BC","Battle of Qarqar"],
 ["722 BC","Fall of Samaria; Israel ends"],["715–687 BC","Hezekiah rules Judah"],
 ["640–609 BC","Josiah rules Judah; reforms"],["586 BC","Fall of Jerusalem; Judah ends"]]
};
ENGINES.timeline=function(root,tool){var data=TIMELINES[(tool.config||{}).kind]||TIMELINES.bible;
  root.appendChild(table(["Date (approx.)","Event"],data));
  root.appendChild(note("Approximate, widely used scholarly/traditional dates; early dates are debated."));
};
ENGINES.rosaryMysteries=function(root,tool){
  var days=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
  var today=new Date().getDay();
  root.appendChild(bigText("Today ("+days[today]+"): "+rosaryMystery(today)+" Mysteries",26));
  root.appendChild(table(["Day","Mysteries"],days.map(function(d,i){
    return[(i===today?"▶ ":"")+d,rosaryMystery(i)];})));
  root.appendChild(note("Traditional weekly schedule: Joyful Mon/Sat, Sorrowful Tue/Fri, Glorious Wed/Sun, Luminous Thu."));
};

/* ---------- engines: makers ---------- */
ENGINES.familyTree=function(root,tool){var mode=(tool.config||{}).mode||"maker";
  var fields={};
  [["you","You"],["father","Father"],["mother","Mother"],
   ["pgf","Paternal grandfather"],["pgm","Paternal grandmother"],
   ["mgf","Maternal grandfather"],["mgm","Maternal grandmother"]].forEach(function(f){
    var i=TB.input("text",mode==="blank"?"":f[1]);
    i.value=mode==="blank"?"":f[1];fields[f[0]]=i;
    root.appendChild(field(f[1],i));});
  var photoUrls={};
  if(mode==="photos"){["you","father","mother"].forEach(function(k){
    var file=E("input",{type:"file",accept:"image/*"});
    file.addEventListener("change",function(){var f=file.files[0];if(!f)return;
      var reader=new FileReader();
      reader.onload=function(){photoUrls[k]=reader.result;draw();};
      reader.readAsDataURL(f);});
    root.appendChild(field("Photo: "+k,file));});}
  var cv=canvas(900,520);root.appendChild(cv);
  function box(ctx,x,y,w,label,photo){ctx.fillStyle="#fff";ctx.strokeStyle="#888";
    ctx.beginPath();ctx.roundRect(x-w/2,y,w,64,10);ctx.fill();ctx.stroke();
    if(photo){var img=new Image();img.onload=function(){
        ctx.save();ctx.beginPath();ctx.arc(x,y+24,18,0,7);ctx.clip();
        ctx.drawImage(img,x-18,y+6,36,36);ctx.restore();};
      img.src=photo;}
    ctx.fillStyle="#222";ctx.font="bold 15px sans-serif";ctx.textAlign="center";
    ctx.fillText((label||"—").slice(0,22),x,y+(photo?58:38));}
  function line(ctx,x1,y1,x2,y2){ctx.strokeStyle="#888";ctx.beginPath();
    ctx.moveTo(x1,y1);ctx.lineTo(x1,(y1+y2)/2);ctx.lineTo(x2,(y1+y2)/2);
    ctx.lineTo(x2,y2);ctx.stroke();}
  function draw(){var ctx=cv.getContext("2d");ctx.clearRect(0,0,900,520);
    var v={};Object.keys(fields).forEach(function(k){v[k]=fields[k].value;});
    box(ctx,450,420,200,v.you,photoUrls.you);
    box(ctx,250,260,200,v.father,photoUrls.father);
    box(ctx,650,260,200,v.mother,photoUrls.mother);
    box(ctx,130,90,190,v.pgf);box(ctx,370,90,190,v.pgm);
    box(ctx,530,90,190,v.mgf);box(ctx,770,90,190,v.mgm);
    line(ctx,450,420,250,324);line(ctx,450,420,650,324);
    line(ctx,250,260,130,154);line(ctx,250,260,370,154);
    line(ctx,650,260,530,154);line(ctx,650,260,770,154);}
  TB.onInput(Object.keys(fields).map(function(k){return fields[k];}),draw);draw();
  root.appendChild(TB.row(btn("Download PNG",function(){
      cv.toBlob(function(b){TB.download("family-tree.png",b,"image/png");});},true),
    btn("Print",function(){window.print();})));
  if(mode==="blank")root.appendChild(note("Leave names empty and print for a fill-in family tree."));
  if(mode==="photos")root.appendChild(note("Photos stay in your browser; nothing is uploaded."));
};
ENGINES.genogram=function(root,tool){
  var ta=TB.textarea("One person per line: Name, M/F, generation (0=parents, 1=you/siblings, 2=children)",8);
  ta.value="Father, M, 0\nMother, F, 0\nYou, F, 1\nBrother, M, 1\nDaughter, F, 2";
  root.appendChild(field("Family members",ta));
  var cv=canvas(860,480);root.appendChild(cv);
  function draw(){var people=parseNames(ta.value).map(function(l){
      var p=l.split(",").map(function(s){return s.trim();});
      return{name:p[0],sex:(p[1]||"F").toUpperCase(),gen:parseInt(p[2],10)||0};});
    var ctx=cv.getContext("2d");ctx.clearRect(0,0,860,480);
    var gens={};people.forEach(function(p){(gens[p.gen]=gens[p.gen]||[]).push(p);});
    Object.keys(gens).forEach(function(g){var row=gens[g];
      row.forEach(function(p,i){var x=430+(i-(row.length-1)/2)*150,y=80+g*150;
        ctx.strokeStyle="#333";ctx.lineWidth=2;ctx.fillStyle="#fff";
        if(p.sex==="M"){ctx.beginPath();ctx.rect(x-26,y-26,52,52);ctx.fill();ctx.stroke();}
        else{ctx.beginPath();ctx.arc(x,y,28,0,7);ctx.fill();ctx.stroke();}
        ctx.fillStyle="#222";ctx.font="14px sans-serif";ctx.textAlign="center";
        ctx.fillText(p.name,x,y+48);p._x=x;p._y=y;});});
    ctx.strokeStyle="#888";ctx.lineWidth=1.5;
    var parents=people.filter(function(p){return p.gen===0;});
    if(parents.length>=2){ctx.beginPath();
      ctx.moveTo(parents[0]._x,parents[0]._y);
      ctx.lineTo(parents[1]._x,parents[1]._y);ctx.stroke();
      var midX=(parents[0]._x+parents[1]._x)/2;
      people.filter(function(p){return p.gen===1;}).forEach(function(p){
        ctx.beginPath();ctx.moveTo(midX,parents[0]._y);
        ctx.lineTo(midX,(parents[0]._y+p._y)/2);ctx.lineTo(p._x,(parents[0]._y+p._y)/2);
        ctx.lineTo(p._x,p._y-28);ctx.stroke();});}}
  root.appendChild(TB.row(btn("Draw genogram",draw,true),
    btn("Download PNG",function(){cv.toBlob(function(b){
      TB.download("genogram.png",b,"image/png");});})));
  draw();
  root.appendChild(note("Genogram basics: square = male, circle = female, horizontal line = partnership, vertical lines = children."));
};
ENGINES.schedule=function(root,tool){var mode=(tool.config||{}).mode||"class";
  if(mode==="timetable"){var days=["Mon","Tue","Wed","Thu","Fri"];
    var periods=numInput(6),out=E("div");
    root.appendChild(TB.row(field("Periods per day",periods),
      btn("Build timetable",function(){out.textContent="";
        var rows=[];for(var p=1;p<=Math.floor(val(periods));p++){
          var row=["Period "+p];
          days.forEach(function(){row.push("");});
          rows.push(row);}
        var t=table([""].concat(days),rows);
        t.querySelectorAll("td").forEach(function(td,i){
          if(i%6!==0){td.contentEditable="true";td.style.minWidth="90px";td.style.height="36px";}});
        out.appendChild(t);
        out.appendChild(note("Click any cell to type. Print when done."));},true),
      btn("Print",function(){window.print();})));
    root.appendChild(out);return;}
  var ta=TB.textarea("One block per line: Time | Activity",8);
  ta.value="08:00 | Math\n09:00 | English\n10:00 | Break\n10:20 | Science\n11:20 | History\n12:20 | Lunch";
  root.appendChild(field("Schedule",ta));var out2=E("div");root.appendChild(out2);
  function build(){out2.textContent="";
    var rows=ta.value.split("\n").map(function(l){
      return l.split("|").map(function(s){return s.trim();});})
      .filter(function(p){return p.length>=2;});
    out2.appendChild(table(["Time","Activity"],rows));}
  root.appendChild(TB.row(btn("Build schedule",build,true),
    btn("Print",function(){window.print();}),
    btn("Download .txt",function(){TB.download("schedule.txt",ta.value,"text/plain");})));
  build();
};
ENGINES.seating=function(root,tool){var ta=namesField(root,"Students (one per line)",
  "Alex\nSam\nJordan\nTaylor\nCasey\nRiley\nJamie\nMorgan\nQuinn\nAvery\nRobin\nSkyler");
  var cols=numInput(4),out=E("div");
  root.appendChild(TB.row(field("Columns",cols),
    btn("Random seating chart",function(){out.textContent="";
      var names=shuffle(parseNames(ta.value)),c=Math.max(1,Math.floor(val(cols))||4),rows=[];
      for(var i=0;i<names.length;i+=c)rows.push(names.slice(i,i+c));
      out.appendChild(bigText("🧑‍🏫 Front of classroom",18));
      out.appendChild(gridTable(rows,110));},true),
    btn("Print",function(){window.print();})));
  root.appendChild(out);
};
ENGINES.classroomScreen=function(root,tool){
  var msg=TB.input("text","Message for the class");msg.value="Silent reading time 📚";
  var bg=TB.select([["#1a2a4a","Navy"],["#14532d","Green"],["#4a1a2a","Plum"],
    ["#222222","Black"],["#f5f0e6","Cream"]].map(function(o){return{value:o[0],label:o[1]};}));
  var screen=E("div");screen.style.borderRadius="14px";screen.style.padding="60px 20px";
  screen.style.textAlign="center";screen.style.background="#1a2a4a";screen.style.color="#fff";
  var clock=bigText("",80),message=bigText("",34),dateLine=note("");
  dateLine.style.color="#fff";screen.appendChild(clock);
  screen.appendChild(message);screen.appendChild(dateLine);
  function tick(){var now=new Date();
    clock.textContent=now.toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"});
    message.textContent=msg.value;
    dateLine.textContent=now.toLocaleDateString([],{weekday:"long",month:"long",day:"numeric"});
    screen.style.background=bg.value;
    screen.style.color=bg.value==="#f5f0e6"?"#222":"#fff";
    dateLine.style.color=screen.style.color;}
  root.appendChild(TB.row(field("Message",msg),field("Background",bg),
    btn("Fullscreen",function(){if(screen.requestFullscreen)screen.requestFullscreen();},true)));
  root.appendChild(screen);tick();every(1000,tick,screen);
  TB.onInput([msg,bg],tick);
};
ENGINES.jersey=function(root,tool){var mode=(tool.config||{}).mode||"jersey";
  var name=TB.input("text","Name");name.value="PLAYER";
  var number=numInput(10);
  var color1=E("input",{type:"color",value:"#c0392b"});
  var color2=E("input",{type:"color",value:"#ffffff"});
  var style=TB.select([["solid","Solid"],["stripes","Stripes"],["sash","Sash"],["halves","Halves"]]
    .map(function(o){return{value:o[0],label:o[1]};}));
  var cv=canvas(560,560);root.appendChild(cv);
  function shirt(ctx,x,y,w,h,front){
    ctx.save();ctx.beginPath();
    ctx.moveTo(x+w*0.32,y);ctx.lineTo(x+w*0.12,y+h*0.06);ctx.lineTo(x,y+h*0.3);
    ctx.lineTo(x+w*0.2,y+h*0.38);ctx.lineTo(x+w*0.2,y+h);ctx.lineTo(x+w*0.8,y+h);
    ctx.lineTo(x+w*0.8,y+h*0.38);ctx.lineTo(x+w,y+h*0.3);ctx.lineTo(x+w*0.88,y+h*0.06);
    ctx.lineTo(x+w*0.68,y);ctx.quadraticCurveTo(x+w*0.5,y+h*0.12,x+w*0.32,y);
    ctx.closePath();ctx.clip();
    ctx.fillStyle=color1.value;ctx.fillRect(x,y,w,h);
    ctx.fillStyle=color2.value;
    if(style.value==="stripes")for(var i=0;i<6;i+=2)ctx.fillRect(x+i*w/6,y,w/6,h);
    if(style.value==="halves")ctx.fillRect(x+w/2,y,w/2,h);
    if(style.value==="sash"){ctx.save();ctx.translate(x+w/2,y+h/2);
      ctx.rotate(-0.6);ctx.fillRect(-w,-h*0.09,w*2,h*0.18);ctx.restore();}
    ctx.restore();
    ctx.strokeStyle="#0006";ctx.lineWidth=2;ctx.stroke();
    ctx.fillStyle=style.value==="solid"?color2.value:"#222";
    ctx.textAlign="center";
    if(!front){ctx.font="bold 34px Arial";
      ctx.fillText((name.value||"").toUpperCase().slice(0,14),x+w/2,y+h*0.32);
      ctx.font="900 130px Arial";
      ctx.fillText(String(Math.floor(val(number))),x+w/2,y+h*0.72);}
    else{ctx.font="900 64px Arial";
      ctx.fillText(String(Math.floor(val(number))),x+w/2,y+h*0.55);}}
  function draw(){var ctx=cv.getContext("2d");ctx.clearRect(0,0,560,560);
    if(mode==="card"){var grad=ctx.createLinearGradient(0,0,560,560);
      grad.addColorStop(0,color1.value);grad.addColorStop(1,"#111");
      ctx.fillStyle=grad;ctx.beginPath();ctx.roundRect(90,30,380,500,24);ctx.fill();
      ctx.fillStyle="#fff";ctx.textAlign="center";
      ctx.font="900 90px Arial";ctx.fillText(String(Math.floor(val(number))),280,170);
      ctx.font="bold 40px Arial";
      ctx.fillText((name.value||"PLAYER").toUpperCase().slice(0,14),280,260);
      ["PACE","SHOOT","PASS","DRIBBLE","DEFEND"].forEach(function(s,i){
        var v=70+((name.value.charCodeAt(i)||65)%28);
        ctx.font="18px Arial";ctx.textAlign="left";ctx.fillText(s,150,320+i*38);
        ctx.fillRect(260,306+i*38,v*1.6,14);
        ctx.fillText(String(v),270+v*1.6,320+i*38);});
      return;}
    if(mode==="font"){ctx.fillStyle=color1.value;ctx.fillRect(0,0,560,560);
      ctx.fillStyle=color2.value;ctx.textAlign="center";
      ctx.font="900 92px Arial Black,Arial";
      ctx.fillText((name.value||"PLAYER").toUpperCase().slice(0,10),280,250);
      ctx.font="900 190px Arial Black,Arial";
      ctx.fillText(String(Math.floor(val(number))),280,450);
      return;}
    shirt(ctx,30,60,240,340,true);
    shirt(ctx,290,60,240,340,false);
    if(mode==="kit"){ctx.fillStyle=color2.value;
      ctx.fillRect(90,420,60,90);ctx.fillRect(160,420,60,90);
      ctx.fillRect(350,420,60,90);ctx.fillRect(420,420,60,90);
      ctx.strokeStyle="#0006";ctx.strokeRect(90,420,130,90);
      ctx.strokeRect(350,420,130,90);
      ctx.fillStyle="#222";ctx.font="14px Arial";ctx.textAlign="center";
      ctx.fillText("shorts",155,535);ctx.fillText("shorts",415,535);}}
  root.appendChild(TB.row(field("Name",name),field("Number",number),
    field("Main color",color1),field("Accent color",color2),field("Style",style),
    btn("Download PNG",function(){cv.toBlob(function(b){
      TB.download("jersey.png",b,"image/png");});},true)));
  TB.onInput([name,number,color1,color2,style],draw);draw();
  if(mode==="font")root.appendChild(note("Bold athletic-style lettering rendered locally — not an official league font."));
};
ENGINES.canvasBoard=function(root,tool){var mode=(tool.config||{}).mode||"tactics";
  var cv=canvas(720,480);root.appendChild(cv);var info=note("");root.appendChild(info);
  if(mode==="shotchart"){var shots=[];
    var made=TB.checkbox("Next click = made shot",true);
    root.appendChild(TB.row(made,btn("Undo",function(){shots.pop();draw();}),
      btn("Clear",function(){shots=[];draw();},true)));
    function draw(){var ctx=cv.getContext("2d");
      ctx.fillStyle="#c98a4b";ctx.fillRect(0,0,720,480);
      ctx.strokeStyle="#fff";ctx.lineWidth=3;
      ctx.strokeRect(210,20,300,190);
      ctx.beginPath();ctx.arc(360,210,60,0,Math.PI);ctx.stroke();
      ctx.beginPath();ctx.arc(360,60,190,0.15*Math.PI,0.85*Math.PI);ctx.stroke();
      ctx.beginPath();ctx.arc(360,55,16,0,7);ctx.stroke();
      shots.forEach(function(s){ctx.fillStyle=s.made?"#2ecc71":"#e74c3c";
        ctx.beginPath();ctx.arc(s.x,s.y,8,0,7);ctx.fill();
        ctx.fillStyle="#fff";ctx.font="bold 11px Arial";ctx.textAlign="center";
        ctx.fillText(s.made?"✓":"✕",s.x,s.y+4);});
      var m=shots.filter(function(s){return s.made;}).length;
      info.textContent="Shots: "+shots.length+" · Made: "+m+
        (shots.length?" · FG% "+Math.round(m/shots.length*100)+"%":"")+
        " — click the court to chart a shot.";}
    cv.addEventListener("click",function(e){var r=cv.getBoundingClientRect();
      var cb=made.querySelector("input");
      shots.push({x:(e.clientX-r.left)/r.width*720,
        y:(e.clientY-r.top)/r.height*480,made:cb?cb.checked:true});draw();});
    draw();return;}
  /* tactics / lineup */
  var formation=TB.select(["4-4-2","4-3-3","3-5-2","4-2-3-1"].map(function(f){
    return{value:f,label:f};}));
  var dots=[];
  function build(){dots=[];var lines=formation.value.split("-").map(Number);
    dots.push({x:60,y:240,c:"#f39c12",label:"GK"});
    lines.forEach(function(count,li){var x=150+li*(480/Math.max(1,lines.length-0.4));
      for(var i=0;i<count;i++)dots.push({x:x,y:60+(i+0.5)*(360/count),
        c:"#2471a3",label:""});});
    if(mode==="tactics")for(var i=0;i<11;i++)
      dots.push({x:660-(i%4)*90,y:60+Math.floor(i/4)*160+40,c:"#c0392b",label:""});
    draw();}
  function draw(){var ctx=cv.getContext("2d");
    ctx.fillStyle="#2e7d32";ctx.fillRect(0,0,720,480);
    ctx.strokeStyle="#ffffffcc";ctx.lineWidth=2;
    ctx.strokeRect(20,20,680,440);
    ctx.beginPath();ctx.moveTo(360,20);ctx.lineTo(360,460);ctx.stroke();
    ctx.beginPath();ctx.arc(360,240,60,0,7);ctx.stroke();
    ctx.strokeRect(20,140,90,200);ctx.strokeRect(610,140,90,200);
    dots.forEach(function(d){ctx.fillStyle=d.c;
      ctx.beginPath();ctx.arc(d.x,d.y,15,0,7);ctx.fill();
      ctx.strokeStyle="#fff";ctx.stroke();
      if(d.label){ctx.fillStyle="#fff";ctx.font="bold 10px Arial";
        ctx.textAlign="center";ctx.fillText(d.label,d.x,d.y+3);}});}
  var drag=null;
  cv.addEventListener("pointerdown",function(e){var r=cv.getBoundingClientRect();
    var x=(e.clientX-r.left)/r.width*720,y=(e.clientY-r.top)/r.height*480;
    drag=dots.find(function(d){return Math.hypot(d.x-x,d.y-y)<20;})||null;});
  cv.addEventListener("pointermove",function(e){if(!drag)return;
    var r=cv.getBoundingClientRect();
    drag.x=(e.clientX-r.left)/r.width*720;
    drag.y=(e.clientY-r.top)/r.height*480;draw();});
  window.addEventListener("pointerup",function(){drag=null;});
  root.appendChild(TB.row(field("Formation",formation),
    btn("Reset positions",build,true),
    btn("Download PNG",function(){cv.toBlob(function(b){
      TB.download("board.png",b,"image/png");});})));
  formation.addEventListener("change",build);build();
  info.textContent="Drag players to arrange the "+(mode==="lineup"?"lineup":"tactics")+".";
};
ENGINES.statTracker=function(root,tool){var ta=namesField(root,"Players (one per line)",
  "Player 1\nPlayer 2\nPlayer 3\nPlayer 4\nPlayer 5");
  var out=E("div");var stats={};
  function build(){out.textContent="";var names=parseNames(ta.value);
    names.forEach(function(n){if(!stats[n])stats[n]={pts:0,reb:0,ast:0,stl:0,blk:0,pf:0};});
    var rows=names.map(function(n){var s=stats[n];
      return[n,s.pts,s.reb,s.ast,s.stl,s.blk,s.pf];});
    out.appendChild(table(["Player","PTS","REB","AST","STL","BLK","PF"],rows));
    names.forEach(function(n){var row=TB.row(E("span",{text:n}));
      [["+2 PTS","pts",2],["+3 PTS","pts",3],["+1 FT","pts",1],
       ["REB","reb",1],["AST","ast",1],["STL","stl",1],["BLK","blk",1],["PF","pf",1]
      ].forEach(function(b){row.appendChild(btn(b[0],function(){
        stats[n][b[1]]+=b[2];build();}));});
      out.appendChild(row);});
    out.appendChild(btn("Download stats (.txt)",function(){
      var text="Player,PTS,REB,AST,STL,BLK,PF\n"+names.map(function(n){
        var s=stats[n];return[n,s.pts,s.reb,s.ast,s.stl,s.blk,s.pf].join(",");}).join("\n");
      TB.download("stats.csv",text,"text/csv");}));}
  root.appendChild(btn("Build tracker",build,true));root.appendChild(out);build();
};
ENGINES.scoreSheet=function(root,tool){var c=tool.config||{};
  var teamA=TB.input("text","Team A"),teamB=TB.input("text","Team B");
  teamA.value="Home";teamB.value="Away";
  var periods=numInput(c.periods||4),out=E("div");
  function build(){out.textContent="";
    var rows=[];for(var i=1;i<=Math.floor(val(periods));i++)
      rows.push([(c.periodLabel||"Quarter")+" "+i,"",""]);
    rows.push(["TOTAL","",""]);
    var t=table(["",teamA.value||"Team A",teamB.value||"Team B"],rows);
    t.querySelectorAll("td").forEach(function(td,i){
      if(i%3!==0){td.contentEditable="true";td.style.minWidth="110px";td.style.height="38px";}});
    out.appendChild(t);
    out.appendChild(note("Click score cells to type, then print. Add player rows in the notes space below."));
    var notes=TB.textarea("Player scoring notes…",5);out.appendChild(notes);}
  root.appendChild(TB.row(field("Team A",teamA),field("Team B",teamB),
    field("Periods",periods),btn("Build sheet",build,true),
    btn("Print",function(){window.print();})));
  root.appendChild(out);build();
};
ENGINES.drawSimulator=function(root,tool){var ta=namesField(root,"Teams / entrants (one per line)",
  "Team A\nTeam B\nTeam C\nTeam D\nTeam E\nTeam F\nTeam G\nTeam H\nTeam I\nTeam J\nTeam K\nTeam L\nTeam M\nTeam N\nTeam O\nTeam P");
  var groups=numInput(4),out=E("div");
  root.appendChild(TB.row(field("Groups",groups),btn("Draw groups",function(){
    out.textContent="";var names=parseNames(ta.value);
    var g=makeGroups(names,Math.max(1,Math.floor(val(groups))||1));
    out.appendChild(table(["Group","Teams"],g.map(function(x,i){
      return["Group "+String.fromCharCode(65+i),x.join(", ")];})));
    out.appendChild(note("Random draw with editable, generic names — no real league or club data."));
  },true)));
  root.appendChild(out);
};
ENGINES.heightCompare=function(root,tool){
  var nameA=TB.input("text","Person A"),nameB=TB.input("text","Person B");
  nameA.value="Alex";nameB.value="Sam";
  var hA=numInput(175),hB=numInput(160);
  var cv=canvas(640,460);root.appendChild(cv);var info=note("");root.appendChild(info);
  function person(ctx,x,hCm,color,label){var scale=380/220,h=hCm*scale,y=430-h;
    ctx.fillStyle=color;
    ctx.beginPath();ctx.arc(x,y+h*0.07,h*0.07,0,7);ctx.fill();
    ctx.fillRect(x-h*0.045,y+h*0.15,h*0.09,h*0.42);
    ctx.fillRect(x-h*0.09,y+h*0.18,h*0.035,h*0.34);
    ctx.fillRect(x+h*0.055,y+h*0.18,h*0.035,h*0.34);
    ctx.fillRect(x-h*0.05,y+h*0.57,h*0.04,h*0.43);
    ctx.fillRect(x+h*0.01,y+h*0.57,h*0.04,h*0.43);
    ctx.fillStyle="#888";ctx.font="bold 15px Arial";ctx.textAlign="center";
    ctx.fillText(label,x,452);}
  function draw(){var ctx=cv.getContext("2d");ctx.clearRect(0,0,640,460);
    ctx.strokeStyle="#888";ctx.beginPath();ctx.moveTo(20,430);ctx.lineTo(620,430);ctx.stroke();
    for(var cm=50;cm<=220;cm+=50){var y=430-cm*380/220;
      ctx.strokeStyle="#8884";ctx.beginPath();ctx.moveTo(20,y);ctx.lineTo(620,y);ctx.stroke();
      ctx.fillStyle="#888";ctx.font="12px Arial";ctx.textAlign="left";
      ctx.fillText(cm+" cm",24,y-4);}
    person(ctx,220,val(hA),"#2471a3",(nameA.value||"A")+" — "+val(hA)+" cm");
    person(ctx,440,val(hB),"#c0392b",(nameB.value||"B")+" — "+val(hB)+" cm");
    var diff=Math.abs(val(hA)-val(hB));
    info.textContent="Difference: "+diff+" cm ("+(diff/2.54).toFixed(1)+" in). "+
      (val(hA)===val(hB)?"Same height.":(val(hA)>val(hB)?nameA.value:nameB.value)+" is taller.");}
  root.appendChild(TB.row(field("Name A",nameA),field("Height A (cm)",hA),
    field("Name B",nameB),field("Height B (cm)",hB)));
  TB.onInput([nameA,nameB,hA,hB],draw);draw();
};
ENGINES.lifeWeeks=function(root,tool){var birth=TB.input("date","");
  birth.value="2000-01-01";var expectancy=numInput(80);
  var cv=canvas(780,560);root.appendChild(cv);var info=note("");root.appendChild(info);
  function draw(){var b=new Date(birth.value);if(isNaN(b))return;
    var totalWeeks=Math.floor(val(expectancy))*52;
    var lived=Math.max(0,Math.floor((Date.now()-b.getTime())/(7*864e5)));
    var ctx=cv.getContext("2d");ctx.clearRect(0,0,780,560);
    var cols=52,cell=14;
    for(var i=0;i<totalWeeks;i++){var x=20+(i%cols)*cell,y=16+Math.floor(i/cols)*6.4;
      if(y>545)break;
      ctx.fillStyle=i<lived?"#e74c3c":"#8885";
      ctx.fillRect(x,y,3.5,3.5);}
    var years=(Date.now()-b.getTime())/(365.25*864e5);
    info.textContent="Age "+years.toFixed(1)+" years · "+lived.toLocaleString()+
      " weeks lived of ~"+totalWeeks.toLocaleString()+" ("+val(expectancy)+
      "-year life). Each row = 1 year, each dot = 1 week.";}
  root.appendChild(TB.row(field("Birth date",birth),
    field("Life expectancy (years)",expectancy)));
  TB.onInput([birth,expectancy],draw);draw();
};
ENGINES.calendarGen=function(root,tool){var now=new Date();
  var month=TB.select(["January","February","March","April","May","June","July",
    "August","September","October","November","December"].map(function(m,i){
    return{value:i,label:m};}));
  month.value=String(now.getMonth());
  var year=numInput(now.getFullYear());var out=E("div");
  function build(){out.textContent="";
    var y=Math.floor(val(year)),m=parseInt(month.value,10);
    var first=new Date(y,m,1),startDay=first.getDay();
    var days=new Date(y,m+1,0).getDate(),rows=[],row=new Array(7).fill("");
    for(var d=1;d<=days;d++){var idx=startDay+d-1;
      row[idx%7]=d;
      if(idx%7===6||d===days){rows.push(row);row=new Array(7).fill("");}}
    out.appendChild(bigText(month.options[m].label+" "+y,24));
    var t=gridTable([["Su","Mo","Tu","We","Th","Fr","Sa"]].concat(rows),64);
    out.appendChild(t);}
  root.appendChild(TB.row(field("Month",month),field("Year",year),
    btn("Build calendar",build,true),btn("Print",function(){window.print();})));
  root.appendChild(out);build();
};
ENGINES.nutrition=function(root,tool){
  var fields={};
  [["name","Food name","Granola Bar"],["serving","Serving size","1 bar (40g)"],
   ["cal","Calories",190],["fat","Total fat (g)",7],["satfat","Saturated fat (g)",1],
   ["sodium","Sodium (mg)",95],["carbs","Total carbs (g)",29],["fiber","Fiber (g)",3],
   ["sugar","Sugars (g)",11],["protein","Protein (g)",4]].forEach(function(f){
    var i=typeof f[2]==="number"?numInput(f[2]):TB.input("text",f[1]);
    if(typeof f[2]!=="number")i.value=f[2];
    fields[f[0]]=i;root.appendChild(field(f[1],i));});
  var cv=canvas(420,560);root.appendChild(cv);
  function draw(){var ctx=cv.getContext("2d");
    ctx.fillStyle="#fff";ctx.fillRect(0,0,420,560);
    ctx.strokeStyle="#000";ctx.lineWidth=3;ctx.strokeRect(20,20,380,520);
    ctx.fillStyle="#000";ctx.textAlign="left";
    ctx.font="900 40px Arial";ctx.fillText("Nutrition Facts",34,72);
    ctx.fillRect(34,84,352,14);
    ctx.font="18px Arial";
    ctx.fillText(fields.name.value||"Food",34,126);
    ctx.fillText("Serving size: "+fields.serving.value,34,152);
    ctx.fillRect(34,162,352,7);
    ctx.font="bold 30px Arial";ctx.fillText("Calories "+Math.floor(val(fields.cal)),34,206);
    ctx.fillRect(34,216,352,4);
    var rows=[["Total Fat "+val(fields.fat)+"g",Math.round(val(fields.fat)/78*100)+"%"],
      ["  Saturated Fat "+val(fields.satfat)+"g",Math.round(val(fields.satfat)/20*100)+"%"],
      ["Sodium "+val(fields.sodium)+"mg",Math.round(val(fields.sodium)/2300*100)+"%"],
      ["Total Carbohydrate "+val(fields.carbs)+"g",Math.round(val(fields.carbs)/275*100)+"%"],
      ["  Dietary Fiber "+val(fields.fiber)+"g",Math.round(val(fields.fiber)/28*100)+"%"],
      ["  Total Sugars "+val(fields.sugar)+"g",""],
      ["Protein "+val(fields.protein)+"g",""]];
    ctx.font="19px Arial";
    rows.forEach(function(r,i){var y=250+i*40;
      ctx.fillText(r[0],34,y);ctx.textAlign="right";ctx.fillText(r[1],386,y);
      ctx.textAlign="left";ctx.fillRect(34,y+10,352,1.5);});
    ctx.font="13px Arial";
    ctx.fillText("* % Daily Value based on a 2,000 calorie diet.",34,540);}
  TB.onInput(Object.keys(fields).map(function(k){return fields[k];}),draw);draw();
  root.appendChild(btn("Download PNG",function(){cv.toBlob(function(b){
    TB.download("nutrition-label.png",b,"image/png");});},true));
  root.appendChild(note("For mockups and homemade foods. Commercial labels must follow your country's regulations."));
};
ENGINES.santaLetter=function(root,tool){var mode=(tool.config||{}).mode||"from";
  var child=TB.input("text","Child's name");child.value="Alex";
  var gift=TB.input("text","Gift / wish");gift.value="a red bicycle";
  var good=TB.input("text","Something they did well");good.value="helping your friends at school";
  var out=TB.output();
  function gen(){var text=mode==="from"?
    "Dear "+child.value+",\n\nHo ho ho! I have been watching from the North Pole, "+
    "and I was so proud to see you "+good.value+".\n\nMy elves are busy in the workshop, "+
    "and I hear you are hoping for "+gift.value+". Keep being kind, listen to your grown-ups, "+
    "and remember to leave a cookie or two on Christmas Eve!\n\nMerry Christmas,\nSanta 🎅":
    "Dear Santa,\n\nMy name is "+child.value+". This year I have tried my best by "+
    good.value+".\n\nFor Christmas, I would love "+gift.value+".\n\n"+
    "Thank you, and please say hello to the reindeer!\n\nLove,\n"+child.value+" 🎄";
    out.set(text);}
  root.appendChild(TB.row(field("Child's name",child),
    field(mode==="from"?"Hoped-for gift":"Christmas wish",gift),
    field("Something done well",good),btn("Generate letter",gen,true)));
  root.appendChild(out.root);gen();
};
ENGINES.garden=function(root,tool){var mode=(tool.config||{}).mode||"raised";
  var plants={Tomato:45,Pepper:40,Lettuce:25,Carrot:8,Herbs:25,Cucumber:50,
    Strawberry:30,Beans:15,Pumpkin:90,Flowers:25};
  var plant=TB.select(Object.keys(plants).map(function(p){
    return{value:p,label:p+" (spacing "+plants[p]+" cm)"};}));
  var len=numInput(240),wid=numInput(120);
  var cv=canvas(680,380);root.appendChild(cv);var info=note("");root.appendChild(info);
  function draw(){var spacing=plants[plant.value];
    var cols=Math.max(1,Math.floor(val(len)/spacing));
    var rows=Math.max(1,Math.floor(val(wid)/spacing));
    var ctx=cv.getContext("2d");ctx.clearRect(0,0,680,380);
    ctx.fillStyle="#5d4037";ctx.fillRect(40,30,600,320);
    ctx.strokeStyle="#8d6e63";ctx.lineWidth=10;ctx.strokeRect(40,30,600,320);
    ctx.font="26px serif";ctx.textAlign="center";
    for(var r=0;r<rows;r++)for(var c=0;c<cols;c++){
      var x=40+(c+0.5)*(600/cols),y=30+(r+0.5)*(320/rows);
      ctx.fillText("🌱",x,y+9);}
    info.textContent=cols+" × "+rows+" = "+(cols*rows)+" "+plant.value+
      " plants at "+spacing+" cm spacing in a "+val(len)+"×"+val(wid)+" cm bed."+
      (mode==="raised"?" Raised beds drain and warm faster; fill with compost-rich soil.":"");}
  root.appendChild(TB.row(field("Plant",plant),field("Bed length (cm)",len),
    field("Bed width (cm)",wid)));
  TB.onInput([plant,len,wid],draw);draw();
};
ENGINES.catGame=function(root,tool){var cv=canvas(720,480);root.appendChild(cv);
  var score=0,info=bigText("Tap the bug! Score: 0",22);root.appendChild(info);
  var bug={x:360,y:240,vx:3,vy:2};
  cv.addEventListener("pointerdown",function(e){var r=cv.getBoundingClientRect();
    var x=(e.clientX-r.left)/r.width*720,y=(e.clientY-r.top)/r.height*480;
    if(Math.hypot(x-bug.x,y-bug.y)<55){score++;
      info.textContent="Tap the bug! Score: "+score;
      bug.x=60+Math.random()*600;bug.y=60+Math.random()*360;
      bug.vx=(Math.random()-0.5)*9;bug.vy=(Math.random()-0.5)*9;beep(1200,60);}});
  rafLoop(cv,function(){bug.x+=bug.vx;bug.y+=bug.vy;
    if(bug.x<40||bug.x>680)bug.vx*=-1;
    if(bug.y<40||bug.y>440)bug.vy*=-1;
    if(Math.random()<0.01){bug.vx=(Math.random()-0.5)*9;bug.vy=(Math.random()-0.5)*9;}
    var ctx=cv.getContext("2d");ctx.fillStyle="#fdf6e3";ctx.fillRect(0,0,720,480);
    ctx.font="54px serif";ctx.textAlign="center";
    ctx.fillText("🐞",bug.x,bug.y+18);});
  root.appendChild(TB.row(btn("Fullscreen",function(){
      if(cv.requestFullscreen)cv.requestFullscreen();},true),
    note("A moving target for cats to chase and paw. Supervise play and protect your screen.")));
};
ENGINES.diamondFinger=function(root,tool){var carat=TB.range(0.25,3,1,0.25);
  var finger=numInput(16);
  var cv=canvas(560,420);root.appendChild(cv);var info=note("");root.appendChild(info);
  function draw(){var ctx=cv.getContext("2d");ctx.clearRect(0,0,560,420);
    var pxPerMm=9,fingerW=val(finger)*pxPerMm;
    ctx.fillStyle="#f2c9a0";
    ctx.beginPath();ctx.roundRect(280-fingerW/2,60,fingerW,340,60);ctx.fill();
    ctx.strokeStyle="#d8a97e";ctx.stroke();
    var d=caratToMm(val(carat))*pxPerMm;
    ctx.fillStyle="#eaf6ff";ctx.strokeStyle="#9fc7e8";ctx.lineWidth=2;
    ctx.beginPath();ctx.arc(280,150,d/2,0,7);ctx.fill();ctx.stroke();
    ctx.beginPath();ctx.moveTo(280-d/2,150);ctx.lineTo(280+d/2,150);
    ctx.moveTo(280,150-d/2);ctx.lineTo(280,150+d/2);ctx.stroke();
    ctx.fillStyle="#c9a227";ctx.fillRect(280-fingerW/2,168,fingerW,10);
    info.textContent=val(carat)+" ct round ≈ "+r2(caratToMm(val(carat)))+
      " mm across, on a "+val(finger)+" mm wide finger (drawn to relative scale).";}
  root.appendChild(TB.row(field("Carat weight",carat),field("Finger width (mm)",finger)));
  TB.onInput([carat,finger],draw);draw();
};
ENGINES.ringSizer=function(root,tool){var mode=(tool.config||{}).mode||"screen";
  var cv=canvas(720,520);root.appendChild(cv);
  function draw(){var ctx=cv.getContext("2d");ctx.clearRect(0,0,720,520);
    ctx.fillStyle="#fff";ctx.fillRect(0,0,720,520);
    ctx.fillStyle="#000";ctx.font="bold 16px Arial";ctx.textAlign="left";
    ctx.fillText("Calibration: this bar must measure exactly 50 mm →",30,36);
    ctx.fillRect(30,48,50*3.7795,8);
    var sizes=[5,6,7,8,9,10,11,12];
    sizes.forEach(function(s,i){var dia=(11.63+0.812*s)*3.7795;
      var x=110+(i%4)*170,y=190+Math.floor(i/4)*190;
      ctx.strokeStyle="#000";ctx.lineWidth=2;
      ctx.beginPath();ctx.arc(x,y,dia/2,0,7);ctx.stroke();
      ctx.fillStyle="#000";ctx.font="bold 18px Arial";ctx.textAlign="center";
      ctx.fillText("US "+s,x,y+6);
      ctx.font="13px Arial";ctx.fillText(r2(11.63+0.812*s)+" mm",x,y+dia/2+22);});}
  draw();
  root.appendChild(TB.row(btn("Print sizer",function(){window.print();},true),
    note(mode==="printable"?"Print at 100% scale (no 'fit to page'), verify the 50 mm bar with a ruler, then place a ring over the circles to find its size.":
    "Place a ring on screen over the circles. Screen sizes vary — check the 50 mm calibration bar with a ruler and zoom until it matches.")));
};
ENGINES.gacha=function(root,tool){var ta=TB.textarea("Prize | weight (probability)",6);
  ta.value="Common | 70\nRare | 20\nEpic | 8\nLegendary | 2";
  var out=bigText("",30),hist=note(""),counts={};
  root.appendChild(field("Prizes and weights",ta));
  root.appendChild(TB.row(btn("Pull once",function(){pull(1);},true),
    btn("Pull ×10",function(){pull(10);})));
  root.appendChild(out);root.appendChild(hist);
  function pull(n){var items=ta.value.split("\n").map(function(l){
      var p=l.split("|");return{name:(p[0]||"").trim(),w:parseFloat(p[1])||0};})
      .filter(function(x){return x.name&&x.w>0;});
    if(!items.length)return;
    var total=items.reduce(function(s,x){return s+x.w;},0),results=[];
    for(var i=0;i<n;i++){var r=Math.random()*total,acc=0;
      for(var j=0;j<items.length;j++){acc+=items[j].w;
        if(r<=acc){results.push(items[j].name);
          counts[items[j].name]=(counts[items[j].name]||0)+1;break;}}}
    out.textContent=results.join(" · ");
    hist.textContent="Totals: "+Object.keys(counts).map(function(k){
      return k+" ×"+counts[k];}).join(", ")+
      " · Chances: "+items.map(function(x){
        return x.name+" "+r2(x.w/total*100)+"%";}).join(", ");}
};

/* ---------- engines: everyday calculators ---------- */
function selOf(options,value){
  var s=TB.select(options.map(function(o){return{value:o[0],label:o[1]};}));
  if(value!==undefined)s.value=value;
  return s;
}
function checkVal(wrap){var i=wrap.querySelector("input");return !!(i&&i.checked);}
function money(x){return (x<0?"-$":"$")+Math.abs(x).toFixed(2);}
function trimNum(x){
  if(x===null||x===undefined||!isFinite(x))return "—";
  var r=Math.round(x*1e6)/1e6;
  return String(r);
}
ENGINES.percentage=function(root){
  var a=numInput(15,0.1),b=numInput(80,0.1),out=E("div");
  root.appendChild(TB.row(field("First number (A)",a),field("Second number (B)",b)));
  root.appendChild(out);
  function run(){
    var A=val(a),B=val(b),r=percentageCalc(A,B);
    out.textContent="";
    out.appendChild(table(["Question","Answer"],[
      [trimNum(A)+"% of "+trimNum(B),trimNum(r.percentOf)],
      [trimNum(A)+" as a percentage of "+trimNum(B),
        r.asPercent===null?"— (B is zero)":trimNum(pr2(r.asPercent))+"%"],
      ["Percentage change from "+trimNum(A)+" to "+trimNum(B),
        r.change===null?"— (A is zero)":(r.change>0?"+":"")+trimNum(pr2(r.change))+"%"],
      [trimNum(A)+" increased by "+trimNum(B)+"%",trimNum(r.increased)],
      [trimNum(A)+" decreased by "+trimNum(B)+"%",trimNum(r.decreased)]
    ]));
  }
  TB.onInput([a,b],run);run();
};
ENGINES.dateDiff=function(root){
  var start=TB.input("date",""),end=TB.input("date","");
  var today=new Date();
  start.value=today.toISOString().slice(0,10);
  end.value=new Date(today.getTime()+30*864e5).toISOString().slice(0,10);
  var out=E("div");
  root.appendChild(TB.row(field("Start date",start),field("End date",end)));
  root.appendChild(out);
  function run(){
    out.textContent="";
    try{
      var r=dateDiffCalc(start.value,end.value);
      out.appendChild(bigText(r.absDays+(r.absDays===1?" day":" days"),36));
      out.appendChild(table(["Measure","Value"],[
        ["Calendar breakdown",r.years+" years, "+r.months+" months, "+r.calDays+" days"],
        ["In weeks",r.weeks+" weeks and "+r.weekRemainder+" days"],
        ["Weekdays (Mon–Fri, after start up to end)",r.weekdays],
        ["Weekend days in that span",r.weekendDays],
        ["Direction",r.days>=0?"End date is after the start date":"End date is before the start date"]
      ]));
      out.appendChild(note("Dates are counted at midnight UTC, so daylight-saving changes do not add or remove a day. Public holidays are not subtracted."));
    }catch(e){out.appendChild(note(e.message));}
  }
  TB.onInput([start,end],run);run();
};
ENGINES.randomNumber=function(root){
  var min=numInput(1),max=numInput(100),count=numInput(1);
  var unique=TB.checkbox("No repeats",false),sorted=TB.checkbox("Sort the results",false);
  var out=TB.output(),err=note("");
  root.appendChild(TB.row(field("Minimum",min),field("Maximum",max),field("How many",count)));
  root.appendChild(TB.row(unique,sorted));
  function gen(){
    err.textContent="";
    try{
      var nums=randomNumbers(val(min),val(max),val(count),checkVal(unique));
      if(checkVal(sorted))nums=nums.slice().sort(function(x,y){return x-y;});
      out.set(nums.join("\n"));
    }catch(e){err.textContent=e.message;out.set("");}
  }
  root.appendChild(TB.row(btn("Generate",gen,true)));
  root.appendChild(err);root.appendChild(out.root);
  root.appendChild(note("Drawn with your browser's cryptographic random source (crypto.getRandomValues), with rejection sampling so every value in the range is equally likely."));
  gen();
};
ENGINES.statistics=function(root){
  var ta=TB.textarea("Numbers separated by spaces, commas or lines",6);
  ta.value="4 8 15 16 23 42";
  var out=E("div");
  root.appendChild(field("Your numbers",ta));
  root.appendChild(out);
  function run(){
    out.textContent="";
    var nums=ta.value.split(/[\s,;]+/).filter(Boolean).map(Number);
    if(nums.some(function(x){return !isFinite(x);})){
      out.appendChild(note("One of those entries is not a number. Remove it and the results will come back."));
      return;
    }
    try{
      var r=statisticsCalc(nums);
      out.appendChild(table(["Statistic","Value"],[
        ["Count",r.count],["Sum",trimNum(r.sum)],["Mean (average)",trimNum(pr2(r.mean))],
        ["Median",trimNum(r.median)],
        ["Mode",r.modes.length?r.modes.join(", ")+" (×"+r.modeCount+")":"None — every value is unique"],
        ["Minimum / maximum",trimNum(r.min)+" / "+trimNum(r.max)],
        ["Range",trimNum(r.range)],
        ["First quartile (Q1)",trimNum(r.q1)],["Third quartile (Q3)",trimNum(r.q3)],
        ["Interquartile range",trimNum(r.iqr)],
        ["Standard deviation (population)",trimNum(pr2(r.sdPopulation))],
        ["Standard deviation (sample)",r.sdSample===null?"— (needs 2+ values)":trimNum(pr2(r.sdSample))],
        ["Variance (population)",trimNum(pr2(r.variancePopulation))],
        ["Variance (sample)",r.varianceSample===null?"—":trimNum(pr2(r.varianceSample))]
      ]));
      out.appendChild(note("Quartiles use linear interpolation (the common spreadsheet method). Use the sample figures when your numbers are a sample of a bigger group, population when they are the whole group."));
    }catch(e){out.appendChild(note(e.message));}
  }
  TB.onInput([ta],run);run();
};
ENGINES.numberWords=function(root){
  var input=TB.input("text","e.g. 1234 or 3.14");input.value="1234";
  var ordinal=TB.checkbox("Ordinal (first, second, third…)",false);
  var out=bigText("",30),err=note("");
  root.appendChild(field("Number",input));
  root.appendChild(ordinal);root.appendChild(out);root.appendChild(err);
  function run(){
    err.textContent="";
    try{out.textContent=numberToWords(input.value,checkVal(ordinal));}
    catch(e){out.textContent="";err.textContent=e.message;}
  }
  TB.onInput([input,ordinal],run);run();
  root.appendChild(note("English words, no 'and' after hundred (one hundred twenty-three). Decimals are read digit by digit after 'point'."));
};
ENGINES.temperature=function(root){
  var value=numInput(100,0.1);
  var unit=selOf([["c","Celsius (°C)"],["f","Fahrenheit (°F)"],["k","Kelvin (K)"],["r","Rankine (°R)"]],"c");
  var out=E("div");
  root.appendChild(TB.row(field("Temperature",value),field("Unit",unit)));
  root.appendChild(out);
  function run(){
    var c=tempToCelsius(val(value),unit.value);
    out.textContent="";
    out.appendChild(table(["Scale","Value"],[
      ["Celsius",trimNum(pr2(c))+" °C"],
      ["Fahrenheit",trimNum(pr2(tempFromCelsius(c,"f")))+" °F"],
      ["Kelvin",trimNum(pr2(tempFromCelsius(c,"k")))+" K"],
      ["Rankine",trimNum(pr2(tempFromCelsius(c,"r")))+" °R"]
    ]));
    if(c<-273.15)out.appendChild(note("That is below absolute zero (−273.15 °C), so it cannot occur in the real world — check the input."));
  }
  TB.onInput([value,unit],run);run();
};
ENGINES.unitConverter=function(root){
  var catKeys=Object.keys(UNIT_CATEGORIES);
  var cat=selOf(catKeys.map(function(k){return[k,UNIT_CATEGORIES[k].label];}),"length");
  var value=numInput(1,0.1);
  var from=TB.select([]),to=TB.select([]);
  var out=bigText("",30),swap=btn("Swap units",function(){
    var t=from.value;from.value=to.value;to.value=t;run();
  });
  function fillUnits(){
    var units=UNIT_CATEGORIES[cat.value].units,keys=Object.keys(units);
    [from,to].forEach(function(sel){
      sel.textContent="";
      keys.forEach(function(k){
        var o=E("option",{value:k,text:units[k][0]});sel.appendChild(o);
      });
    });
    from.value=keys[0];to.value=keys[Math.min(2,keys.length-1)];
  }
  function run(){
    try{
      var r=convertUnit(val(value),cat.value,from.value,to.value);
      var units=UNIT_CATEGORIES[cat.value].units;
      out.textContent=trimNum(val(value))+" "+units[from.value][0].split(" (")[0].toLowerCase()+
        " = "+trimNum(r)+" "+units[to.value][0].split(" (")[0].toLowerCase();
    }catch(e){out.textContent=e.message;}
  }
  root.appendChild(TB.row(field("Category",cat),field("Value",value)));
  root.appendChild(TB.row(field("From",from),field("To",to),swap));
  root.appendChild(out);
  root.appendChild(note("US customary units where they differ (gallons, cups, fluid ounces). Temperature has its own converter because it is not a simple multiplier."));
  cat.addEventListener("change",function(){fillUnits();run();});
  TB.onInput([value,from,to],run);
  fillUnits();from.value="km";to.value="mi";value.value=10;run();
};
ENGINES.ageCalc=function(root){
  var birth=TB.input("date",""),asOf=TB.input("date","");
  birth.value="2000-01-15";
  asOf.value=new Date().toISOString().slice(0,10);
  var out=E("div");
  root.appendChild(TB.row(field("Date of birth",birth),field("Age on",asOf)));
  root.appendChild(out);
  function run(){
    out.textContent="";
    try{
      var r=ageCalc(birth.value,asOf.value);
      out.appendChild(bigText(r.years+" years, "+r.months+" months, "+r.days+" days",32));
      out.appendChild(table(["Detail","Value"],[
        ["Total days lived",r.totalDays.toLocaleString("en-US")],
        ["Total months",r.totalMonths],
        ["Born on a",r.bornWeekday],
        ["Next birthday",r.nextBirthday+" (turning "+r.turning+")"],
        ["Days until that birthday",r.daysToBirthday]
      ]));
      out.appendChild(note("Leap-day birthdays: in a year without 29 February the next birthday is shown as 1 March."));
    }catch(e){out.appendChild(note(e.message));}
  }
  TB.onInput([birth,asOf],run);run();
};
ENGINES.bmi=function(root){
  var system=selOf([["metric","Metric (kg, cm)"],["imperial","Imperial (lb, ft/in)"]],"metric");
  var weight=numInput(70,0.1),height=numInput(175,0.1),feet=numInput(5),inches=numInput(9,0.1);
  var wField=field("Weight (kg)",weight),hField=field("Height (cm)",height);
  var ftField=field("Height (feet)",feet),inField=field("Height (inches)",inches);
  var out=E("div");
  root.appendChild(field("Units",system));
  root.appendChild(TB.row(wField,hField,ftField,inField));
  root.appendChild(out);
  function run(){
    var imperial=system.value==="imperial";
    wField.querySelector("span").textContent=imperial?"Weight (lb)":"Weight (kg)";
    hField.style.display=imperial?"none":"";
    ftField.style.display=imperial?"":"none";
    inField.style.display=imperial?"":"none";
    out.textContent="";
    try{
      var kg=imperial?val(weight)*0.45359237:val(weight);
      var m=imperial?(val(feet)*12+val(inches))*0.0254:val(height)/100;
      var r=bmiCalc(kg,m);
      out.appendChild(bigText("BMI "+pr2(r.bmi).toFixed(1)+" — "+r.category,32));
      var lo=imperial?r.healthyMinKg/0.45359237:r.healthyMinKg;
      var hi=imperial?r.healthyMaxKg/0.45359237:r.healthyMaxKg;
      out.appendChild(note("For this height, the usual 'healthy weight' BMI band (18.5–24.9) is about "+
        pr2(lo)+"–"+pr2(hi)+(imperial?" lb.":" kg.")));
      out.appendChild(note("BMI is a rough screening number. It cannot tell muscle from fat, so athletes and older adults are often misclassified. It is not a diagnosis."));
    }catch(e){out.appendChild(note(e.message));}
  }
  TB.onInput([system,weight,height,feet,inches],run);run();
};
ENGINES.tip=function(root){
  var bill=numInput(60,0.01),pct=numInput(18,0.5),people=numInput(3);
  var roundUp=TB.checkbox("Round each person's share up to a whole dollar",false);
  var out=E("div");
  root.appendChild(TB.row(field("Bill amount ($)",bill),field("Tip (%)",pct),
    field("People splitting",people)));
  root.appendChild(roundUp);root.appendChild(out);
  function run(){
    var r=tipCalc(val(bill),val(pct),val(people));
    var per=checkVal(roundUp)?Math.ceil(r.totalPerPerson):r.totalPerPerson;
    out.textContent="";
    out.appendChild(table(["","Amount"],[
      ["Tip",money(r.tip)],
      ["Total with tip",money(r.total)],
      ["Tip per person",money(r.tipPerPerson)],
      ["Each person pays",money(per)+(checkVal(roundUp)?" (rounded up)":"")]
    ]));
    if(checkVal(roundUp))out.appendChild(note("Rounding up collects "+money(per*r.people)+
      " in total, a little more than the "+money(r.total)+" bill plus tip."));
  }
  TB.onInput([bill,pct,people,roundUp],run);run();
};
ENGINES.loan=function(root){
  var amount=numInput(20000,100),rate=numInput(6.5,0.1),years=numInput(5,0.5);
  var out=E("div");
  root.appendChild(TB.row(field("Loan amount ($)",amount),
    field("Annual interest rate (%)",rate),field("Term (years)",years)));
  root.appendChild(out);
  function run(){
    out.textContent="";
    try{
      var months=Math.round(val(years)*12);
      var r=loanCalc(val(amount),val(rate),months);
      out.appendChild(bigText(money(r.payment)+" / month",36));
      out.appendChild(table(["Detail","Value"],[
        ["Payments",r.months+" monthly"],
        ["Total interest",money(r.interest)],
        ["Total repaid",money(r.total)],
        ["Interest as a share of the loan",
          trimNum(pr2(r.interest/val(amount)*100))+"%"]
      ]));
      out.appendChild(note("Fixed-rate, fully amortising loan with monthly payments. Fees, insurance, taxes and any deposit are not included, so a real offer will differ."));
    }catch(e){out.appendChild(note(e.message));}
  }
  TB.onInput([amount,rate,years],run);run();
};

/* ---------- mount ---------- */
function mount(root,tool){
  var engine=ENGINES[tool.engine];
  root.textContent="";
  if(!engine){root.appendChild(note("This tool is not available yet."));return;}
  try{engine(root,tool);}
  catch(e){root.textContent="";root.appendChild(note("Something went wrong loading this tool."));}
}
if(typeof window!=="undefined"){
  window.ToolFamilies=window.ToolFamilies||{};
  window.ToolFamilies.play={mount:mount};
}
if(typeof module!=="undefined"&&module.exports){
  module.exports={mulberry32:mulberry32,shuffle:shuffle,rollDice:rollDice,
    parseNames:parseNames,makeGroups:makeGroups,secretSanta:secretSanta,
    bracketRounds:bracketRounds,bingoCard:bingoCard,bingoWords:bingoWords,
    lotteryDraw:lotteryDraw,dartsCheckout:dartsCheckout,zodiac:zodiac,
    chineseZodiac:chineseZodiac,chineseCompatibility:chineseCompatibility,
    capacitorCode:capacitorCode,resistorColor:resistorColor,smdResistor:smdResistor,
    caratToMm:caratToMm,mmToCarat:mmToCarat,typingStats:typingStats,
    lifeStep:lifeStep,sieve:sieve,isPrime:isPrime,mandelEscape:mandelEscape,
    pendulumPeriod:pendulumPeriod,projectile:projectile,galtonBinomial:galtonBinomial,
    mazeGen:mazeGen,wordSearch:wordSearch,cutList:cutList,cousinName:cousinName,
    lunarAge:lunarAge,julianDay:julianDay,dtg:dtg,rosaryMystery:rosaryMystery,
    tennisPoint:tennisPoint,tennisLabel:tennisLabel,armyBodyFat:armyBodyFat,
    fmtTime:fmtTime,savings52:savings52,envelopeTotal:envelopeTotal,
    cryptoRandomInt:cryptoRandomInt,randomNumbers:randomNumbers,percentageCalc:percentageCalc,
    dateDiffCalc:dateDiffCalc,ageCalc:ageCalc,statisticsCalc:statisticsCalc,
    numberToWords:numberToWords,convertTemperature:convertTemperature,convertUnit:convertUnit,
    UNIT_CATEGORIES:UNIT_CATEGORIES,bmiCalc:bmiCalc,tipCalc:tipCalc,loanCalc:loanCalc,
    fmtStopwatch:fmtStopwatch,
    printCost:printCost,scrambleCube:scrambleCube,zetaApprox:zetaApprox,
    ENGINES:ENGINES};
}
})();

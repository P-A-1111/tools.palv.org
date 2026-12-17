"use strict";
const assert=require("assert");
const m=require("../static/families/media.js");
const mapping=require("../mappings/media.json");
const input=require("../mappings/input-media.json");
let n=0;function eq(a,b,msg){assert.deepStrictEqual(a,b,msg);n++;}
function ok(v,msg){assert.ok(v,msg);n++;}

/* average color / palette */
eq(m.averageColor(new Uint8ClampedArray([255,0,0,255, 0,0,255,255])).hex,"#800080","average red+blue");
eq(m.averageColor(new Uint8ClampedArray([10,20,30,0])).count,0,"transparent ignored");
const pal=m.extractPalette(new Uint8ClampedArray([255,0,0,255,250,10,10,255,0,0,255,255]),2);
eq(pal.length,2,"palette size");ok(pal[0].r>200&&pal[0].count===2,"dominant red first");

/* stylish names */
eq(m.stylizeName("Abc123","bold"),"𝗔𝗯𝗰𝟭𝟮𝟯","bold unicode");
eq(m.stylizeName("Hi!","circled"),"Ⓗⓘ!","circled keeps punctuation");
eq(m.alternatingCase("hello world"),"HeLlO wOrLd","alternating case");
const names=m.generateNames(10,m.mulberry(42),{});
eq(names.length,10,"generated count");eq(new Set(names).size,10,"unique names");
eq(m.generateNames(5,m.mulberry(7),{tag:"GG"}).every(x=>x.startsWith("[GG] ")),true,"clan tag");

/* minecraft math */
const c5=m.minecraftCircle(5);
eq(c5.rows,[".###.","#####","#####","#####",".###."],"circle diameter 5");
eq(c5.blocks,21,"circle blocks");
eq(m.minecraftCircle(1).blocks,1,"circle 1");
eq(m.chunkInfo(17,-1),{chunkX:1,chunkZ:-1,localX:1,localZ:15,minX:16,maxX:31,minZ:-16,maxZ:-1,regionX:0,regionZ:-1},"chunk info");
eq(m.chunkInfo(-17,0).chunkX,-2,"negative chunk floors");
eq(m.netherCoords(80,-16,true),{x:10,z:-2},"to nether");
eq(m.netherCoords(10,-2,false),{x:80,z:-16},"from nether");
eq(typeof m.slimeChunk(12345,3,-2),"boolean","slime boolean");
eq(m.slimeChunk(0,0,0),m.slimeChunk(0,0,0),"slime deterministic");
let slimeHits=0;for(let x=-20;x<20;x++)for(let z=-20;z<20;z++)if(m.slimeChunk(999,x,z))slimeHits++;
ok(slimeHits>90&&slimeHits<240,"slime density ~10%: "+slimeHits+"/1600");
const layers=m.sphereLayers(3);eq(layers.length,7,"sphere layers");eq(layers[3].diameter,6,"sphere equator");
eq(m.heartGrid(15).join("").includes("#"),true,"heart has blocks");

/* camelot */
eq(m.camelotCode("C major"),"8B","camelot C major");
eq(m.camelotCode("A minor"),"8A","camelot A minor");
eq(m.camelotCompatible("8B"),["8B","7B","9B","8A"],"compatible 8B");
eq(m.camelotCompatible("1A"),["1A","12A","2A","1B"],"compatible wraps");
eq(m.camelotCompatible("nope"),[],"bad code");

/* distribution */
const dist=m.lineDistribution([{name:"Ana",seconds:30},{name:"Ben",seconds:10}]);
eq(dist[0].name,"Ana","sorted desc");eq(dist[0].percent,75,"percent 75");eq(dist[1].percent,25,"percent 25");
eq(m.lineDistribution([{name:"X",seconds:0}])[0].percent,0,"zero total safe");

/* gaming calcs */
ok(Math.abs(m.cm360(800,1,0.022)-51.95)<0.05,"cm360 ~51.95: "+m.cm360(800,1,0.022));
eq(m.edpi(800,1.25),1000,"edpi");
ok(Math.abs(m.sensConvert(1,0.022,0.07)-0.3143)<0.001,"sens convert");

/* text generators */
eq(m.discordTimestamp(1700000000,"R"),"<t:1700000000:R>","discord timestamp");
ok(m.ansiText("hi",2,null,true).includes("\u001b[1;32mhi"),"ansi codes");
ok(m.ogTags({title:'A "B" <C>'}).includes("&quot;B&quot; &lt;C&gt;"),"og escaping");

/* music */
eq(m.noteName(69),"A4","note name");eq(m.noteFreq(69),440,"A4 freq");
ok(Math.abs(m.noteFreq(60)-261.63)<0.01,"middle C freq");

/* svg helpers */
ok(m.blobPath(100,100,80,6,m.mulberry(1)).startsWith("M"),"blob path");
ok(m.blobPath(100,100,80,6,m.mulberry(1)).endsWith("Z"),"blob closed");
ok(m.patternSVG("dots",40,"#f00","#fff").includes("<pattern"),"pattern svg");

/* image metadata parsing */
const png=new Uint8Array([0x89,0x50,0x4E,0x47,0x0D,0x0A,0x1A,0x0A,
 0,0,0,13,0x49,0x48,0x44,0x52, 0,0,0,100,0,0,0,50,8,2,0,0,0, 0,0,0,0,
 0,0,0,0,0x49,0x45,0x4E,0x44,0,0,0,0]);
const pm=m.parseImageMeta(png);
eq(pm.format,"PNG","png format");eq(pm.width,100,"png width");eq(pm.height,50,"png height");eq(pm.bitDepth,8,"png depth");
const jpg=new Uint8Array([0xFF,0xD8,0xFF,0xC0,0,17,8,0,64,0,128,3,1,0x22,0,2,0x11,1,3,0x11,1,0xFF,0xD9]);
const jm=m.parseImageMeta(jpg);
eq(jm.format,"JPEG","jpeg format");eq(jm.width,128,"jpeg width");eq(jm.height,64,"jpeg height");

/* MIDI parsing: one note C4 */
const midiBytes=new Uint8Array([
 0x4D,0x54,0x68,0x64,0,0,0,6,0,0,0,1,0x01,0xE0,
 0x4D,0x54,0x72,0x6B,0,0,0,13,
 0x00,0x90,60,100, 0x83,0x60,0x80,60,0, 0x00,0xFF,0x2F,0x00]);
const midi=m.parseMidi(midiBytes);
eq(midi.tracks,1,"midi tracks");eq(midi.division,480,"midi division");
eq(midi.notes.length,1,"midi one note");eq(midi.notes[0].note,60,"midi note 60");
eq(midi.notes[0].duration,480,"midi duration ticks");

/* misc pure */
eq(m.weightedPick([{name:"only",weight:1}],()=>0.5).name,"only","weighted pick");
eq(m.tapBpm([0,500,1000]),120,"tap bpm");
eq(m.formatTime(83450),"1:23.45","format time");


/* ---------- new tools: pure helpers ---------- */
/* rotate / resize / cap / split / watermark geometry */
eq(m.rotatedBounds(100,50,0),{width:100,height:50},"rotate 0");
eq(m.rotatedBounds(100,50,90),{width:50,height:100},"rotate 90 swaps");
eq(m.rotatedBounds(100,100,45),{width:141,height:141},"rotate 45 bounds");
eq(m.resizeFit(4032,3024,1200,1200,true),{width:1200,height:900},"resize fit keeps ratio");
eq(m.resizeFit(100,50,33,33,false),{width:33,height:33},"resize stretch exact");
eq(m.capPixels(1600,1200,40000000).capped,false,"small image uncapped");
const capped=m.capPixels(12000,9000,40000000);
ok(capped.capped&&capped.width*capped.height<=40000000,"huge image capped with flag");
const tiles=m.splitTiles(101,50,2,2);
eq(tiles.length,4,"split tile count");
eq(tiles[0],{row:0,col:0,x:0,y:0,width:51,height:25},"split first tile");
eq(tiles[3].x+tiles[3].width,101,"split tiles cover full width, no gap");
eq(tiles.reduce((a,t)=>a+t.width*t.height,0),101*50,"split tiles cover every pixel once");
eq(m.watermarkPos(1000,500,200,40,"br",30),{x:770,y:430},"watermark bottom right");
eq(m.watermarkPos(1000,500,200,40,"tl",30),{x:30,y:30},"watermark top left");
eq(m.watermarkPos(1000,500,200,40,"center",30),{x:400,y:230},"watermark center");

/* base64 -> image */
const pngB64=Buffer.from([0x89,0x50,0x4E,0x47,0x0D,0x0A,0x1A,0x0A,1,2,3]).toString("base64");
const dec=m.parseBase64Image("data:image/png;base64,"+pngB64);
eq(dec.mime,"image/png","data URI mime");eq(dec.ext,"png","data URI ext");
eq(dec.bytes[0],0x89,"decoded PNG magic");
eq(m.parseBase64Image(pngB64).mime,"image/png","raw base64 sniffed as PNG");
eq(m.parseBase64Image("  "+pngB64.slice(0,8)+"\n"+pngB64.slice(8)+" ").bytes.length,11,"whitespace tolerated");
eq(m.sniffImageMime(new Uint8Array([0xFF,0xD8,0xFF,0xE0])),"image/jpeg","sniff jpeg");
assert.throws(()=>m.parseBase64Image("not!!base64"),/base64/);n++;
assert.throws(()=>m.parseBase64Image(""),/Paste/);n++;
assert.throws(()=>m.parseBase64Image("data:image/png,hello"),/not base64/);n++;

/* favicon ICO container */
const fakePng=n=>new Uint8Array([0x89,0x50,0x4E,0x47,n,n,n]);
const ico=m.buildIco([{size:16,bytes:fakePng(1)},{size:32,bytes:fakePng(2)},{size:256,bytes:fakePng(3)}]);
const iv=new DataView(ico.buffer);
eq(iv.getUint16(0,true),0,"ico reserved");eq(iv.getUint16(2,true),1,"ico type icon");
eq(iv.getUint16(4,true),3,"ico count");
eq(ico[6],16,"ico first size byte");eq(ico[6+32],0,"ico 256 stored as 0");
eq(iv.getUint32(6+12,true),6+48,"ico first offset after header+entries");
eq(iv.getUint32(6+16+8,true),7,"ico entry byte size");
eq(ico.length,6+48+21,"ico total length");
eq(ico[6+48],0x89,"ico payload starts with PNG magic");

/* audio trim + WAV encode */
eq(m.trimRange(10,2,5),{start:2,end:5,duration:3,valid:true},"trim range");
eq(m.trimRange(10,-3,99),{start:0,end:10,duration:10,valid:true},"trim clamps to file");
eq(m.trimRange(10,8,4).valid,false,"trim end before start invalid");
eq(m.trimRange(10,3,null).end,10,"trim open end = duration");
const wav=m.encodeWav([new Float32Array([0,0.5,-0.5,1])],44100);
eq(String.fromCharCode(...wav.slice(0,4)),"RIFF","wav RIFF");
eq(String.fromCharCode(...wav.slice(8,12)),"WAVE","wav WAVE");
eq(wav.length,44+4*2,"wav mono length");
const wv=new DataView(wav.buffer);
eq(wv.getUint32(24,true),44100,"wav sample rate");eq(wv.getUint16(22,true),1,"wav channels");
eq(wv.getInt16(44+2,true),16383,"wav sample 0.5 -> int16");
const wav2=m.encodeWav([new Float32Array([0,0]),new Float32Array([0,0])],22050);
eq(wav2.length,44+2*2*2,"wav stereo length");

/* images -> PDF writer */
const fakeJpeg=new Uint8Array([0xFF,0xD8,0xFF,0xE0,1,2,3,0xFF,0xD9]);
const pdf=m.buildPdfFromJpegs(
 [{jpeg:fakeJpeg,width:800,height:600},{jpeg:fakeJpeg,width:400,height:900}],
 {page:"a4",margin:36,pageWidth:595,pageHeight:842});
const pdfText=Buffer.from(pdf).toString("latin1");
ok(pdfText.startsWith("%PDF-1.4"),"pdf header");
ok(pdfText.trimEnd().endsWith("%%EOF"),"pdf EOF");
eq((pdfText.match(/\/Type \/Page(?![a-zA-Z])/g)||[]).length,2,"pdf two pages");
eq((pdfText.match(/\/DCTDecode/g)||[]).length,2,"pdf embeds JPEGs via DCTDecode");
ok(pdfText.includes("/MediaBox [0 0 595 842]"),"pdf A4 mediabox");
ok(pdfText.includes("/Width 800 /Height 600"),"pdf image dimensions recorded");
/* every xref offset must point at its object header */
const xrefAt=+pdfText.match(/startxref\n(\d+)/)[1];
ok(pdfText.startsWith("xref",xrefAt),"startxref points at xref table");
const xrefLines=pdfText.slice(xrefAt).split("\n").slice(3,3+8);
xrefLines.forEach((line,i)=>{const off=+line.slice(0,10);
 ok(pdfText.startsWith((i+1)+" 0 obj",off),"xref offset for object "+(i+1));});
const pdfFit=m.buildPdfFromJpegs([{jpeg:fakeJpeg,width:320,height:240}],{page:"fit"});
ok(Buffer.from(pdfFit).toString("latin1").includes("/MediaBox [0 0 320 240]"),"pdf fit page = image size");
assert.throws(()=>m.buildPdfFromJpegs([],{}),/No images/);n++;

/* PDF metadata parser */
const samplePdf=Buffer.from(
 "%PDF-1.7\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n"+
 "2 0 obj\n<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>\nendobj\n"+
 "3 0 obj\n<< /Type /Page /Parent 2 0 R >>\nendobj\n"+
 "4 0 obj\n<< /Type /Page /Parent 2 0 R >>\nendobj\n"+
 "5 0 obj\n<< /Title (My \\(Great\\) Doc) /Author <FEFF004A006F0068006E> "+
 "/Creator (TestWriter) /CreationDate (D:20260101120000Z) /Trapped /False >>\nendobj\n"+
 "trailer\n<< /Size 6 /Root 1 0 R /Info 5 0 R >>\n%%EOF\n","latin1");
const meta=m.parsePdfMetadata(new Uint8Array(samplePdf));
eq(meta.version,"1.7","pdf version");eq(meta.pages,2,"pdf page count");
eq(meta.encrypted,false,"pdf not encrypted");eq(meta.objectStreams,false,"pdf no object streams");
eq(meta.infoFound,true,"pdf info found");
eq(meta.info.Title,"My (Great) Doc","pdf literal title with escaped parens");
eq(meta.info.Author,"John","pdf hex UTF-16BE author");
eq(meta.info.Creator,"TestWriter","pdf creator");
eq(meta.info.CreationDate,"D:20260101120000Z","pdf creation date raw");
eq(meta.info.Trapped,"False","pdf trapped");
const enc=m.parsePdfMetadata(new Uint8Array(Buffer.from(
 "%PDF-2.0\n9 0 obj\n<< /Type /ObjStm >>\nendobj\ntrailer\n<< /Encrypt 8 0 R >>\n","latin1")));
eq(enc.encrypted,true,"pdf encrypted detected");
eq(enc.objectStreams,true,"pdf object streams detected (limitation flag)");
eq(enc.infoFound,false,"pdf no info dictionary");

/* additions file integrity */
const additions=require("../data/additions-media.json");
eq(additions.length,13,"13 additions");
eq(new Set(additions.map(a=>a.slug)).size,13,"addition slugs unique");
additions.forEach(a=>{eq(a.family,"media","addition family "+a.slug);
 ok(m.ENGINES.includes(a.engine),"addition engine exists: "+a.slug+" -> "+a.engine);
 ok(a.name&&a.category&&a.config&&a.config.mode,"addition fields "+a.slug);});

/* mapping integrity */
const inputSlugs=new Set(input.map(x=>x.slug));
eq(input.length,140,"input is 140");
Object.entries(mapping).forEach(([slug,v])=>{
 ok(inputSlugs.has(slug),"mapped slug exists in input: "+slug);
 eq(v.family,"media","family for "+slug);
 ok(m.ENGINES.includes(v.engine),"engine exists for "+slug+": "+v.engine);});
ok(Object.keys(mapping).length>=120,"at least 120 implemented: "+Object.keys(mapping).length);

console.log("media.test.js: "+n+" assertions passed, "+Object.keys(mapping).length+"/140 tools mapped");

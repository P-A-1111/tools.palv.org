"use strict";
const assert=require("assert");
const m=require("../families/media.js");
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

/* mapping integrity */
const inputSlugs=new Set(input.map(x=>x.slug));
eq(input.length,140,"input is 140");
Object.entries(mapping).forEach(([slug,v])=>{
 ok(inputSlugs.has(slug),"mapped slug exists in input: "+slug);
 eq(v.family,"media","family for "+slug);
 ok(m.ENGINES.includes(v.engine),"engine exists for "+slug+": "+v.engine);});
ok(Object.keys(mapping).length>=120,"at least 120 implemented: "+Object.keys(mapping).length);

console.log("media.test.js: "+n+" assertions passed, "+Object.keys(mapping).length+"/140 tools mapped");

"use strict";
/* tools.palv.org — TEXT family. Client-side only, no requests, no libs.
   Engines: transform, analyzer, styles, generator, diff, regex, reader.
   Pure functions are exported for Node tests. */
(function () {

/* ---------------- helpers ---------------- */
const L = t => String(t).split(/\r\n|\r|\n/);
const J = a => a.join("\n");
const chars = t => [...String(t)];
const wordList = t => String(t).match(/[\p{L}\p{N}]+(?:['’][\p{L}]+)?/gu) || [];
const sentencesOf = t => (String(t).replace(/\s+/g, " ").match(/[^.!?]+[.!?]+["'”’)\]]*|[^.!?]+$/g) || [])
  .map(s => s.trim()).filter(Boolean);
const paragraphsOf = t => String(t).split(/\n\s*\n/).map(s => s.trim()).filter(Boolean);
const escRe = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/* Interpret \n \t \r \\ typed literally in option fields. */
const U = s => String(s == null ? "" : s)
  .replace(/\\n/g, "\n").replace(/\\t/g, "\t").replace(/\\r/g, "\r").replace(/\\\\/g, "\\");
const num = (v, d) => { const n = Number(v); return Number.isFinite(n) ? n : d; };
const clampInt = (v, d, lo, hi) => Math.max(lo, Math.min(hi, Math.round(num(v, d))));
function shuffle(a, rng) {
  const r = rng || Math.random, b = a.slice();
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}
function freq(items) {
  const m = new Map();
  for (const it of items) m.set(it, (m.get(it) || 0) + 1);
  return [...m.entries()].sort((x, y) => y[1] - x[1] || String(x[0]).localeCompare(String(y[0])));
}
function makeRe(pattern, flags) {
  let f = String(flags || "");
  if (!f.includes("g")) f += "g";
  return new RegExp(pattern, f);
}
const stripMarks = t => String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/* ---------------- fancy styles ---------------- */
const AZ = "ABCDEFGHIJKLMNOPQRSTUVWXYZ", az = "abcdefghijklmnopqrstuvwxyz", DG = "0123456789";
function mapStyle(upper, lower, digits) {
  const Uu = chars(upper || ""), Ll = chars(lower || ""), Nn = chars(digits || "");
  return t => chars(t).map(ch => {
    let i = AZ.indexOf(ch); if (i > -1 && Uu[i]) return Uu[i];
    i = az.indexOf(ch); if (i > -1 && Ll[i]) return Ll[i];
    i = DG.indexOf(ch); if (i > -1 && Nn[i]) return Nn[i];
    return ch;
  }).join("");
}
function rangeStyle(u, l, d, exceptions) {
  const build = (s, n) => s == null ? "" : Array.from({ length: n }, (_, i) => String.fromCodePoint(s + i)).join("");
  const base = mapStyle(build(u, 26), build(l, 26), d == null ? "" : build(d, 10));
  const ex = exceptions || {};
  return t => chars(base(t)).map(ch => ex[ch] || ch).join("");
}
const combining = mark => t => chars(t).map(ch => ch === " " || ch === "\n" ? ch : ch + mark).join("");
const wrapStyle = (pre, post) => t => pre + t + post;
const flipMap = mapStyle("∀ᙠƆᗡƎℲ⅁HIſʞ˥WNOԀΌᴚS⊥∩ΛMX⅄Z", "ɐqɔpǝɟƃɥᴉɾʞlɯuodbɹsʇnʌʍxʎz", "0ƖᄅƐㄣϛ9ㄥ86");
const STYLES = [
  ["bold", "Bold", rangeStyle(0x1D400, 0x1D41A, 0x1D7CE)],
  ["italic", "Italic", rangeStyle(0x1D434, 0x1D44E, null, { [String.fromCodePoint(0x1D455)]: "ℎ" })],
  ["bold-italic", "Bold Italic", rangeStyle(0x1D468, 0x1D482, null)],
  ["sans", "Sans", rangeStyle(0x1D5A0, 0x1D5BA, 0x1D7E2)],
  ["sans-bold", "Sans Bold", rangeStyle(0x1D5D4, 0x1D5EE, 0x1D7EC)],
  ["sans-italic", "Sans Italic", rangeStyle(0x1D608, 0x1D622, null)],
  ["sans-bold-italic", "Sans Bold Italic", rangeStyle(0x1D63C, 0x1D656, null)],
  ["monospace", "Monospace", rangeStyle(0x1D670, 0x1D68A, 0x1D7F6)],
  ["script", "Script / Cursive", mapStyle("𝒜ℬ𝒞𝒟ℰℱ𝒢ℋℐ𝒥𝒦ℒℳ𝒩𝒪𝒫𝒬ℛ𝒮𝒯𝒰𝒱𝒲𝒳𝒴𝒵", "𝒶𝒷𝒸𝒹ℯℱℊℋ𝒾𝒿𝓀𝓁𝓂𝓃ℴ𝓅𝓆𝓇𝓈𝓉𝓊𝓋𝓌𝓍𝓎𝓏")],
  ["bold-script", "Bold Script", rangeStyle(0x1D4D0, 0x1D4EA, null)],
  ["fraktur", "Fraktur / Old English", mapStyle("𝔄𝔅ℭ𝔇𝔈𝔉𝔊ℌℑ𝔍𝔎𝔏𝔐𝔑𝔒𝔓𝔔ℜ𝔖𝔗𝔘𝔙𝔚𝔛𝔜ℨ", "𝔞𝔟𝔠𝔡𝔢𝔣𝔤𝔥𝔦𝔧𝔨𝔩𝔪𝔫𝔬𝔭𝔮𝔯𝔰𝔱𝔲𝔳𝔴𝔵𝔶𝔷")],
  ["bold-fraktur", "Bold Fraktur", rangeStyle(0x1D56C, 0x1D586, null)],
  ["double-struck", "Double-Struck", mapStyle("𝔸𝔹ℂ𝔻𝔼𝔽𝔾ℍ𝕀𝕁𝕂𝕃𝕄ℕ𝕆ℙℚℝ𝕊𝕋𝕌𝕍𝕎𝕏𝕐ℤ", "𝕒𝕓𝕔𝕕𝕖𝕗𝕘𝕙𝕚𝕛𝕜𝕝𝕞𝕟𝕠𝕡𝕢𝕣𝕤𝕥𝕦𝕧𝕨𝕩𝕪𝕫", "𝟘𝟙𝟚𝟛𝟜𝟝𝟞𝟟𝟠𝟡")],
  ["fullwidth", "Fullwidth", t => chars(t).map(ch => {
    const c = ch.codePointAt(0);
    if (c === 0x20) return "　";
    return c >= 0x21 && c <= 0x7E ? String.fromCodePoint(c + 0xFEE0) : ch;
  }).join("")],
  ["circled", "Circled", mapStyle("ⒶⒷⒸⒹⒺⒻⒼⒽⒾⒿⓀⓁⓂⓃⓄⓅⓆⓇⓈⓉⓊⓋⓌⓍⓎⓏ", "ⓐⓑⓒⓓⓔⓕⓖⓗⓘⓙⓚⓛⓜⓝⓞⓟⓠⓡⓢⓣⓤⓥⓦⓧⓨⓩ", "⓪①②③④⑤⑥⑦⑧⑨")],
  ["negative-circled", "Negative Circled", mapStyle("🅐🅑🅒🅓🅔🅕🅖🅗🅘🅙🅚🅛🅜🅝🅞🅟🅠🅡🅢🅣🅤🅥🅦🅧🅨🅩", "🅐🅑🅒🅓🅔🅕🅖🅗🅘🅙🅚🅛🅜🅝🅞🅟🅠🅡🅢🅣🅤🅥🅦🅧🅨🅩")],
  ["squared", "Squared", mapStyle("🄰🄱🄲🄳🄴🄵🄶🄷🄸🄹🄺🄻🄼🄽🄾🄿🅀🅁🅂🅃🅄🅅🅆🅇🅈🅉", "🄰🄱🄲🄳🄴🄵🄶🄷🄸🄹🄺🄻🄼🄽🄾🄿🅀🅁🅂🅃🅄🅅🅆🅇🅈🅉")],
  ["negative-squared", "Negative Squared", mapStyle("🅰🅱🅲🅳🅴🅵🅶🅷🅸🅹🅺🅻🅼🅽🅾🅿🆀🆁🆂🆃🆄🆅🆆🆇🆈🆉", "🅰🅱🅲🅳🅴🅵🅶🅷🅸🅹🅺🅻🅼🅽🅾🅿🆀🆁🆂🆃🆄🆅🆆🆇🆈🆉")],
  ["parenthesized", "Parenthesized", mapStyle("⒜⒝⒞⒟⒠⒡⒢⒣⒤⒥⒦⒧⒨⒩⒪⒫⒬⒭⒮⒯⒰⒱⒲⒳⒴⒵", "⒜⒝⒞⒟⒠⒡⒢⒣⒤⒥⒦⒧⒨⒩⒪⒫⒬⒭⒮⒯⒰⒱⒲⒳⒴⒵")],
  ["small-caps", "Small Caps", mapStyle("ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘꞯʀꜱᴛᴜᴠᴡxʏᴢ", "ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘꞯʀꜱᴛᴜᴠᴡxʏᴢ")],
  ["superscript", "Superscript", mapStyle("ᴬᴮᶜᴰᴱᶠᴳᴴᴵᴶᴷᴸᴹᴺᴼᴾQᴿˢᵀᵁⱽᵂˣʸᶻ", "ᵃᵇᶜᵈᵉᶠᵍʰⁱʲᵏˡᵐⁿᵒᵖqʳˢᵗᵘᵛʷˣʸᶻ", "⁰¹²³⁴⁵⁶⁷⁸⁹")],
  ["subscript", "Subscript", mapStyle("ₐB꜀DₑFGₕᵢⱼₖₗₘₙₒₚQᵣₛₜᵤᵥWₓYZ", "ₐb꜀dₑfgₕᵢⱼₖₗₘₙₒₚqᵣₛₜᵤᵥwₓyz", "₀₁₂₃₄₅₆₇₈₉")],
  ["flip", "Upside Down (Flip)", t => chars(flipMap(t)).reverse().join("")],
  ["mirror", "Mirrored", t => chars(t).reverse().join("")],
  ["strikethrough", "Strikethrough", combining("̶")],
  ["underline", "Underline", combining("̲")],
  ["double-underline", "Double Underline", combining("̳")],
  ["slash-through", "Slash Through", combining("̸")],
  ["wide-spaced", "Wide Spaced", t => chars(t).join("  ")],
  ["sparkles", "Sparkles", wrapStyle("✧･ﾟ: *✧･ﾟ:* ", " *:･ﾟ✧*:･ﾟ✧")],
  ["stars", "Stars", wrapStyle("★ ", " ★")],
  ["hearts", "Hearts", wrapStyle("♡ ", " ♡")],
  ["corner-brackets", "Corner Brackets", wrapStyle("『", "』")],
  ["wave", "Wave", wrapStyle("〜 ", " 〜")],
  ["music", "Music", wrapStyle("♪ ", " ♪")],
  ["crosses", "Crosses", wrapStyle("† ", " †")],
  ["arrows", "Arrows", wrapStyle("» ", " «")],
  ["dots", "Dots", t => chars(t).join("·")],
];
const STYLE_MAP = {};
for (const [id, label, fn] of STYLES) STYLE_MAP[id] = { id, label, fn };
function applyStyle(id, text) {
  const s = STYLE_MAP[id];
  if (!s) throw new Error("Unknown style: " + id);
  return s.fn(String(text));
}

/* ---------------- transform registry ---------------- */
/* opt = [key, label, type, default, selectOptions?]  type: text|number|checkbox|select|textarea */
const TRANSFORMS = {};
function def(name, opts, run) { TRANSFORMS[name] = { opts: opts || [], run }; }
function withDefaults(entry, opts) {
  const o = {};
  for (const [k, , type, dflt] of entry.opts) {
    let v = opts && opts[k] !== undefined ? opts[k] : dflt;
    if (type === "number") v = num(v, num(dflt, 0));
    if (type === "checkbox") v = v === true || v === "true" || v === 1;
    o[k] = v;
  }
  if (opts && opts._rng) o._rng = opts._rng;
  return o;
}
function runTransform(name, text, opts) {
  const e = TRANSFORMS[name];
  if (!e) throw new Error("Unknown transform: " + name);
  const o = withDefaults(e, opts || {});
  return e.run(String(text == null ? "" : text), o, o._rng || Math.random);
}

/* ----- case ----- */
const MINOR = new Set("a an the and but or nor for so yet at by in into of off on onto per to up via with as is".split(" "));
function titleCase(t, minorLower) {
  let first = true;
  return t.toLowerCase().replace(/[\p{L}][\p{L}'’]*/gu, w => {
    const keep = minorLower && !first && MINOR.has(w);
    first = false;
    return keep ? w : w[0].toUpperCase() + w.slice(1);
  });
}
def("caseMode", [["mode", "Case", "select", "upper",
  [["upper", "UPPERCASE"], ["lower", "lowercase"], ["title", "Title Case"], ["proper", "Proper Case"],
   ["sentence", "Sentence case"], ["invert", "iNVERT cASE"], ["alternating", "aLtErNaTiNg"],
   ["camel", "camelCase"], ["pascal", "PascalCase"], ["snake", "snake_case"],
   ["kebab", "kebab-case"], ["constant", "CONSTANT_CASE"], ["dot", "dot.case"]]]],
  (t, o) => {
    const words = () => wordList(t).map(w => w.toLowerCase());
    switch (o.mode) {
      case "upper": return t.toUpperCase();
      case "lower": return t.toLowerCase();
      case "title": return titleCase(t, true);
      case "proper": return titleCase(t, false);
      case "sentence": return t.toLowerCase().replace(/(^\s*[\p{L}])|([.!?]\s+[\p{L}])/gu, m => m.toUpperCase());
      case "invert": return chars(t).map(c => c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase()).join("");
      case "alternating": { let i = 0; return chars(t).map(c => /\p{L}/u.test(c) ? (i++ % 2 ? c.toUpperCase() : c.toLowerCase()) : c).join(""); }
      case "camel": return words().map((w, i) => i ? w[0].toUpperCase() + w.slice(1) : w).join("");
      case "pascal": return words().map(w => w[0].toUpperCase() + w.slice(1)).join("");
      case "snake": return words().join("_");
      case "kebab": return words().join("-");
      case "constant": return words().join("_").toUpperCase();
      case "dot": return words().join(".");
      default: return t;
    }
  });
def("randomCase", [], (t, o, rng) => chars(t).map(c => /\p{L}/u.test(c) ? (rng() < 0.5 ? c.toLowerCase() : c.toUpperCase()) : c).join(""));

/* ----- reverse / sort / shuffle ----- */
def("reverseText", [], t => chars(t).reverse().join(""));
def("reverseWords", [], t => L(t).map(line => line.split(/(\s+)/).filter((_, i) => i % 2 === 0).reverse().join(" ")).join("\n"));
def("reverseSentences", [], t => sentencesOf(t).reverse().join(" "));
def("reverseParagraphs", [], t => paragraphsOf(t).reverse().join("\n\n"));
def("reverseLineLetters", [], t => L(t).map(line => chars(line).reverse().join("")).join("\n"));
def("reverseLineWords", [], t => L(t).map(line => line.trim().split(/\s+/).filter(Boolean).reverse().join(" ")).join("\n"));

const SORT_OPTS = [["by", "Sort by", "select", "alpha", [["alpha", "Alphabetical"], ["length", "Length"], ["numeric", "Numeric value"]]],
  ["dir", "Direction", "select", "asc", [["asc", "Ascending"], ["desc", "Descending"]]],
  ["caseSensitive", "Case sensitive", "checkbox", false]];
function sorter(o) {
  const dir = o.dir === "desc" ? -1 : 1;
  return (a, b) => {
    let r;
    if (o.by === "length") r = chars(a).length - chars(b).length || a.localeCompare(b);
    else if (o.by === "numeric") r = (parseFloat(a) || 0) - (parseFloat(b) || 0) || a.localeCompare(b);
    else r = o.caseSensitive ? (a < b ? -1 : a > b ? 1 : 0)
      : a.toLowerCase().localeCompare(b.toLowerCase());
    return r * dir;
  };
}
def("sortLines", SORT_OPTS, (t, o) => J(L(t).sort(sorter(o))));
def("sortParagraphs", SORT_OPTS, (t, o) => paragraphsOf(t).sort(sorter(o)).join("\n\n"));
def("sortSentences", SORT_OPTS, (t, o) => sentencesOf(t).sort(sorter(o)).join(" "));
def("sortWords", [...SORT_OPTS, ["sep", "Separator", "select", "space", [["space", "Space"], ["newline", "New line"], ["comma", "Comma"]]]],
  (t, o) => wordList(t).sort(sorter(o)).join(o.sep === "newline" ? "\n" : o.sep === "comma" ? ", " : " "));
def("sortLettersInWords", [["dir", "Direction", "select", "asc", [["asc", "Ascending"], ["desc", "Descending"]]]],
  (t, o) => t.replace(/[\p{L}]+/gu, w => chars(w).sort((a, b) =>
    (a.toLowerCase() < b.toLowerCase() ? -1 : 1) * (o.dir === "desc" ? -1 : 1)).join("")));
def("sortSymbols", [["unique", "Unique only", "checkbox", false]],
  (t, o) => { let s = chars(t).filter(c => !/[\p{L}\p{N}\s]/u.test(c)).sort(); if (o.unique) s = [...new Set(s)]; return s.join(""); });
def("shuffleLines", [], (t, o, rng) => J(shuffle(L(t), rng)));
def("shuffleParagraphs", [], (t, o, rng) => shuffle(paragraphsOf(t), rng).join("\n\n"));
def("shuffleSentences", [], (t, o, rng) => shuffle(sentencesOf(t), rng).join(" "));
def("shuffleWords", [], (t, o, rng) => shuffle(wordList(t), rng).join(" "));
def("scrambleWords", [["keepEnds", "Keep first/last letter", "checkbox", false]],
  (t, o, rng) => t.replace(/[\p{L}]{2,}/gu, w => {
    const c = chars(w);
    if (o.keepEnds && c.length > 3) return c[0] + shuffle(c.slice(1, -1), rng).join("") + c[c.length - 1];
    return shuffle(c, rng).join("");
  }));
def("swapLettersInWords", [["mode", "Swap", "select", "adjacent", [["adjacent", "Adjacent pairs"], ["ends", "First and last"]]]],
  (t, o) => t.replace(/[\p{L}]+/gu, w => {
    const c = chars(w);
    if (o.mode === "ends") { if (c.length > 1) [c[0], c[c.length - 1]] = [c[c.length - 1], c[0]]; return c.join(""); }
    for (let i = 0; i + 1 < c.length; i += 2) [c[i], c[i + 1]] = [c[i + 1], c[i]];
    return c.join("");
  }));
def("swapWordPairs", [["a", "First word (blank = swap pairs)", "text", ""], ["b", "Second word", "text", ""]],
  (t, o) => {
    if (o.a && o.b) {
      const re = new RegExp("\\b(" + escRe(o.a) + "|" + escRe(o.b) + ")\\b", "gi");
      return t.replace(re, m => m.toLowerCase() === o.a.toLowerCase() ? o.b : o.a);
    }
    return L(t).map(line => {
      const w = line.split(/(\s+)/), idx = w.map((x, i) => i % 2 === 0 && x ? i : -1).filter(i => i >= 0);
      for (let k = 0; k + 1 < idx.length; k += 2) [w[idx[k]], w[idx[k + 1]]] = [w[idx[k + 1]], w[idx[k]]];
      return w.join("");
    }).join("\n");
  });

/* ----- lines & lists ----- */
def("dedupeLines", [["caseInsensitive", "Ignore case", "checkbox", false], ["trim", "Ignore surrounding spaces", "checkbox", true]],
  (t, o) => { const seen = new Set(), out = [];
    for (const line of L(t)) { let k = o.trim ? line.trim() : line; if (o.caseInsensitive) k = k.toLowerCase();
      if (!seen.has(k)) { seen.add(k); out.push(line); } } return J(out); });
def("dedupeWords", [["caseInsensitive", "Ignore case", "checkbox", true],
  ["sep", "Separator", "select", "space", [["space", "Space"], ["newline", "New line"], ["comma", "Comma"]]]],
  (t, o) => { const seen = new Set(), out = [];
    for (const w of wordList(t)) { const k = o.caseInsensitive ? w.toLowerCase() : w;
      if (!seen.has(k)) { seen.add(k); out.push(w); } }
    return out.join(o.sep === "newline" ? "\n" : o.sep === "comma" ? ", " : " "); });
def("removeEmptyLines", [["whitespaceOnly", "Also remove whitespace-only lines", "checkbox", true]],
  (t, o) => J(L(t).filter(line => o.whitespaceOnly ? line.trim() !== "" : line !== "")));
def("trimText", [["mode", "Trim", "select", "both", [["both", "Both ends"], ["left", "Left only"], ["right", "Right only"], ["lines", "Every line"]]]],
  (t, o) => o.mode === "left" ? t.replace(/^\s+/, "") : o.mode === "right" ? t.replace(/\s+$/, "")
    : o.mode === "lines" ? J(L(t).map(s => s.trim())) : t.trim());
def("whitespaceCleaner", [["maxBlank", "Max blank lines in a row", "number", 1]],
  (t, o) => J(L(t).map(s => s.replace(/[ \t]+/g, " ").trim()))
    .replace(new RegExp("\n{" + (clampInt(o.maxBlank, 1, 0, 10) + 2) + ",}", "g"), "\n".repeat(clampInt(o.maxBlank, 1, 0, 10) + 1)).trim());
def("removeLineBreaks", [["joiner", "Replace breaks with", "text", " "]],
  (t, o) => L(t).map(s => s.trim()).filter(Boolean).join(U(o.joiner)));
def("replaceLineBreaks", [["with", "Replace breaks with (\\n \\t allowed)", "text", ", "]],
  (t, o) => L(t).join(U(o.with)));
def("normalizeLineBreaks", [["collapse", "Collapse 3+ breaks to one blank line", "checkbox", true]],
  (t, o) => { let s = t.replace(/\r\n|\r/g, "\n"); if (o.collapse) s = s.replace(/\n{3,}/g, "\n\n"); return s; });
def("addLineBreaks", [["mode", "Break", "select", "chars", [["chars", "Every N characters"], ["words", "Every N words"], ["sentence", "After each sentence"]]],
  ["n", "N", "number", 40]],
  (t, o) => { const n = clampInt(o.n, 40, 1, 100000);
    if (o.mode === "sentence") return J(sentencesOf(t));
    if (o.mode === "words") { const w = wordList(t), out = [];
      for (let i = 0; i < w.length; i += n) out.push(w.slice(i, i + n).join(" ")); return J(out); }
    const c = chars(t.replace(/\n/g, " ")), out = [];
    for (let i = 0; i < c.length; i += n) out.push(c.slice(i, i + n).join("")); return J(out); });
def("fancifyLineBreaks", [["symbol", "Separator line", "text", "✦ ✦ ✦"]],
  (t, o) => paragraphsOf(t).join("\n\n" + o.symbol + "\n\n"));
def("fixParagraphDistance", [], t => paragraphsOf(t).map(p => L(p).map(s => s.trim()).join("\n")).join("\n\n"));
def("enumerateLines", [["template", "Template ({n} = number)", "text", "{n}. "], ["start", "Start at", "number", 1],
  ["skipEmpty", "Skip empty lines", "checkbox", true]],
  (t, o) => { let n = clampInt(o.start, 1, -100000, 100000);
    return J(L(t).map(line => (o.skipEmpty && !line.trim()) ? line : String(o.template).replace(/\{n\}/g, n++) + line)); });
def("removeLineNumbers", [], t => J(L(t).map(s => s.replace(/^\s*\d+\s*[.)\]:-]\s*/, ""))));
def("indentText", [["amount", "Indent amount", "number", 4],
  ["char", "Indent with", "select", "space", [["space", "Spaces"], ["tab", "Tabs"]]]],
  (t, o) => { const pad = (o.char === "tab" ? "\t" : " ").repeat(clampInt(o.amount, 4, 0, 100));
    return J(L(t).map(s => s ? pad + s : s)); });
def("unindentText", [["amount", "Remove up to (spaces)", "number", 4]],
  (t, o) => J(L(t).map(s => s.replace(new RegExp("^(?:\t| {1," + clampInt(o.amount, 4, 1, 100) + "})"), ""))));

def("prefixLines", [["prefix", "Prefix", "text", "- "], ["skipEmpty", "Skip empty lines", "checkbox", true]],
  (t, o) => J(L(t).map(s => o.skipEmpty && !s.trim() ? s : U(o.prefix) + s)));
def("suffixLines", [["suffix", "Suffix", "text", ";"], ["skipEmpty", "Skip empty lines", "checkbox", true]],
  (t, o) => J(L(t).map(s => o.skipEmpty && !s.trim() ? s : s + U(o.suffix))));
def("prefixSuffixLines", [["prefix", "Prefix", "text", "\""], ["suffix", "Suffix", "text", "\""],
  ["skipEmpty", "Skip empty lines", "checkbox", true]],
  (t, o) => J(L(t).map(s => o.skipEmpty && !s.trim() ? s : U(o.prefix) + s + U(o.suffix))));
def("prefixWords", [["prefix", "Prefix", "text", "#"]],
  (t, o) => t.replace(/[\p{L}\p{N}]+/gu, w => U(o.prefix) + w));
def("suffixWords", [["suffix", "Suffix", "text", "!"]],
  (t, o) => t.replace(/[\p{L}\p{N}]+/gu, w => w + U(o.suffix)));
def("removePrefixLines", [["prefix", "Prefix to remove", "text", "- "]],
  (t, o) => J(L(t).map(s => s.startsWith(U(o.prefix)) ? s.slice(U(o.prefix).length) : s)));
def("removeSuffixLines", [["suffix", "Suffix to remove", "text", ";"]],
  (t, o) => J(L(t).map(s => U(o.suffix) && s.endsWith(U(o.suffix)) ? s.slice(0, -U(o.suffix).length) : s)));
def("removePrefixWords", [["prefix", "Prefix to remove", "text", "#"]],
  (t, o) => o.prefix ? t.split(U(o.prefix)).join("") : t);
def("removeSuffixWords", [["suffix", "Suffix to remove", "text", "!"]],
  (t, o) => o.suffix ? t.split(U(o.suffix)).join("") : t);
def("removePrefixText", [["prefix", "Prefix to remove (once, at start)", "text", ""]],
  (t, o) => o.prefix && t.startsWith(U(o.prefix)) ? t.slice(U(o.prefix).length) : t);
def("quoteLines", [["quote", "Quote", "select", "double", [["double", "\"double\""], ["single", "'single'"], ["backtick", "`backtick`"], ["angle", "«angle»"]]]],
  (t, o) => { const q = { double: ['"', '"'], single: ["'", "'"], backtick: ["`", "`"], angle: ["«", "»"] }[o.quote] || ['"', '"'];
    return J(L(t).map(s => s.trim() ? q[0] + s + q[1] : s)); });
def("unquoteLines", [], t => J(L(t).map(s => s.replace(/^\s*(["'`«])(.*)(["'`»])\s*$/, "$2"))));
def("quoteText", [["quote", "Quote", "select", "double", [["double", "\"double\""], ["single", "'single'"], ["backtick", "`backtick`"]]]],
  (t, o) => { const q = o.quote === "single" ? "'" : o.quote === "backtick" ? "`" : '"'; return q + t + q; });
def("quoteWords", [["quote", "Quote", "select", "double", [["double", "\"double\""], ["single", "'single'"], ["backtick", "`backtick`"]]]],
  (t, o) => { const q = o.quote === "single" ? "'" : o.quote === "backtick" ? "`" : '"';
    return t.replace(/[\p{L}\p{N}]+/gu, w => q + w + q); });
def("wrapWords", [["before", "Before each word", "text", "["], ["after", "After each word", "text", "]"]],
  (t, o) => t.replace(/[\p{L}\p{N}]+/gu, w => U(o.before) + w + U(o.after)));
def("symbolsAroundLetters", [["before", "Before each letter", "text", "·"], ["after", "After each letter", "text", "·"]],
  (t, o) => chars(t).map(c => /\p{L}/u.test(c) ? U(o.before) + c + U(o.after) : c).join(""));
def("insertBetweenLetters", [["symbol", "Symbol between letters", "text", "-"]],
  (t, o) => L(t).map(line => line.split(" ").map(w => chars(w).join(U(o.symbol))).join(" ")).join("\n"));

def("joinLines", [["sep", "Separator (\\n \\t allowed)", "text", ", "], ["skipEmpty", "Skip empty lines", "checkbox", true]],
  (t, o) => L(t).filter(s => !o.skipEmpty || s.trim()).join(U(o.sep)));
def("splitText", [["sep", "Split on (\\n \\t allowed)", "text", ","]],
  (t, o) => U(o.sep) ? J(t.split(U(o.sep)).map(s => s.trim())) : t);
def("commaToColumn", [], t => J(t.split(",").map(s => s.trim()).filter(s => s !== "")));
def("spacesToNewlines", [], t => J(t.trim().split(/\s+/).filter(Boolean)));
def("newlinesToSpaces", [], t => L(t).map(s => s.trim()).filter(Boolean).join(" "));
def("spacesToTabs", [["width", "Spaces per tab", "number", 4]],
  (t, o) => t.replace(new RegExp(" {" + clampInt(o.width, 4, 1, 32) + "}", "g"), "\t"));
def("tabsToSpaces", [["width", "Spaces per tab", "number", 4]],
  (t, o) => t.replace(/\t/g, " ".repeat(clampInt(o.width, 4, 1, 32))));
def("commasToSpaces", [], t => t.replace(/,/g, " "));
def("spacesToCommas", [], t => t.trim().split(/\s+/).join(", "));
def("replaceCommas", [["with", "Replace commas with", "text", ";"]], (t, o) => t.split(",").join(U(o.with)));
def("replaceSpaces", [["with", "Replace spaces with", "text", "_"]], (t, o) => t.split(" ").join(U(o.with)));

const DELIM_OPT = ["delimiter", "Delimiter", "select", "auto",
  [["auto", "Auto (tab/comma/semicolon)"], ["tab", "Tab"], ["comma", "Comma"], ["semicolon", "Semicolon"], ["pipe", "Pipe |"], ["space", "Spaces"]]];
function splitCols(line, mode) {
  if (mode === "tab") return line.split("\t");
  if (mode === "comma") return line.split(",");
  if (mode === "semicolon") return line.split(";");
  if (mode === "pipe") return line.split("|");
  if (mode === "space") return line.trim().split(/\s+/);
  if (line.includes("\t")) return line.split("\t");
  if (line.includes(",")) return line.split(",");
  if (line.includes(";")) return line.split(";");
  if (line.includes("|")) return line.split("|");
  return line.trim().split(/\s+/);
}
const delimChar = mode => ({ tab: "\t", comma: ",", semicolon: ";", pipe: "|", space: " " }[mode] || "\t");
def("extractColumn", [DELIM_OPT, ["index", "Column number (1-based)", "number", 1]],
  (t, o) => J(L(t).map(line => (splitCols(line, o.delimiter)[clampInt(o.index, 1, 1, 999) - 1] || "").trim())));
def("swapColumns", [DELIM_OPT, ["a", "First column", "number", 1], ["b", "Second column", "number", 2]],
  (t, o) => J(L(t).map(line => { const c = splitCols(line, o.delimiter);
    const i = clampInt(o.a, 1, 1, 999) - 1, j = clampInt(o.b, 2, 1, 999) - 1;
    if (c[i] !== undefined && c[j] !== undefined) [c[i], c[j]] = [c[j], c[i]];
    return c.join(delimChar(o.delimiter)); })));
def("textToColumns", [["columns", "Columns", "number", 3], ["gap", "Gap spaces", "number", 2]],
  (t, o) => { const items = L(t).map(s => s.trim()).filter(Boolean);
    const cols = clampInt(o.columns, 3, 1, 20), rows = Math.ceil(items.length / cols);
    const widths = Array.from({ length: cols }, (_, c) =>
      Math.max(0, ...items.filter((_, i) => Math.floor(i / rows) === c).map(s => chars(s).length)));
    const out = [];
    for (let r = 0; r < rows; r++) { const cells = [];
      for (let c = 0; c < cols; c++) { const v = items[c * rows + r] || "";
        cells.push(c === cols - 1 ? v : v.padEnd(widths[c] + clampInt(o.gap, 2, 1, 20))); }
      out.push(cells.join("").trimEnd()); }
    return J(out); });
def("columnsToText", [], t => { const rows = L(t).filter(s => s.trim()).map(s => s.trim().split(/\s{2,}|\t/));
  const cols = Math.max(0, ...rows.map(r => r.length)), out = [];
  for (let c = 0; c < cols; c++) for (const r of rows) if (r[c]) out.push(r[c].trim());
  return J(out); });

const FILTER_OPTS = [["mode", "Keep lines that", "select", "contains",
  [["contains", "Contain"], ["notContains", "Do not contain"], ["startsWith", "Start with"],
   ["endsWith", "End with"], ["regex", "Match regex"], ["notRegex", "Do not match regex"],
   ["longerThan", "Are longer than N chars"], ["shorterThan", "Are shorter than N chars"]]],
  ["query", "Text / regex / N", "text", ""], ["caseSensitive", "Case sensitive", "checkbox", false]];
function lineMatch(line, o) {
  const cs = o.caseSensitive, hay = cs ? line : line.toLowerCase(), q = cs ? String(o.query) : String(o.query).toLowerCase();
  switch (o.mode) {
    case "contains": return hay.includes(q);
    case "notContains": return !hay.includes(q);
    case "startsWith": return hay.trimStart().startsWith(q);
    case "endsWith": return hay.trimEnd().endsWith(q);
    case "regex": return makeRe(o.query, cs ? "" : "i").test(line);
    case "notRegex": return !makeRe(o.query, cs ? "" : "i").test(line);
    case "longerThan": return chars(line).length > num(o.query, 0);
    case "shorterThan": return chars(line).length < num(o.query, 0);
    default: return true;
  }
}
def("filterLines", FILTER_OPTS, (t, o) => J(L(t).filter(line => lineMatch(line, o))));
def("removeLinesMatching", FILTER_OPTS.map(a => a[0] === "mode" ? [a[0], "Remove lines that", a[2], a[3], a[4]] : a),
  (t, o) => J(L(t).filter(line => !lineMatch(line, o))));
def("filterParagraphs", FILTER_OPTS.map(a => a[0] === "mode" ? [a[0], "Keep paragraphs that", a[2], a[3], a[4]] : a),
  (t, o) => paragraphsOf(t).filter(p => lineMatch(p, o)).join("\n\n"));
def("filterSentences", FILTER_OPTS.map(a => a[0] === "mode" ? [a[0], "Keep sentences that", a[2], a[3], a[4]] : a),
  (t, o) => sentencesOf(t).filter(s => lineMatch(s, o)).join(" "));
def("filterWords", [["mode", "Keep words that", "select", "contains",
  [["contains", "Contain"], ["notContains", "Do not contain"], ["longerThan", "Are longer than N letters"], ["shorterThan", "Are shorter than N letters"]]],
  ["query", "Text / N", "text", ""]],
  (t, o) => wordList(t).filter(w => o.mode === "contains" ? w.toLowerCase().includes(String(o.query).toLowerCase())
    : o.mode === "notContains" ? !w.toLowerCase().includes(String(o.query).toLowerCase())
    : o.mode === "longerThan" ? chars(w).length > num(o.query, 0)
    : chars(w).length < num(o.query, 0)).join(" "));

/* ----- clean / remove / replace ----- */
def("removePunctuation", [], t => t.replace(/[\p{P}]/gu, ""));
def("removeWhitespace", [], t => t.replace(/\s+/g, ""));
def("removeLetters", [], t => t.replace(/[\p{L}]/gu, ""));
def("removeVowels", [["y", "Treat Y as vowel", "checkbox", false]],
  (t, o) => t.replace(o.y ? /[aeiouyAEIOUYàáâãäèéêëìíîïòóôõöùúûü]/g : /[aeiouAEIOUàáâãäèéêëìíîïòóôõöùúûü]/g, ""));
def("removeConsonants", [], t => t.replace(/[bcdfghjklmnpqrstvwxyzBCDFGHJKLMNPQRSTVWXYZ]/g, ""));
def("removeEmojis", [], t => J(L(t.replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, ""))
  .map(s => s.replace(/[ \t]{2,}/g, " ").trim())));
def("removeQuotes", [], t => t.replace(/["'`«»“”‘’]/g, ""));
def("removeQuotesFromWords", [], t => t.replace(/(["'`“”‘’])([\p{L}\p{N}]+)\1/gu, "$2"));
def("replaceSmartQuotes", [], t => t.replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/…/g, "...").replace(/—/g, "--").replace(/–/g, "-"));
def("removeSymbolsAroundWords", [], t => t.replace(/(^|\s)[^\p{L}\p{N}\s]+([\p{L}\p{N}]+)[^\p{L}\p{N}\s]+(?=\s|$)/gu, "$1$2"));
def("removeUnwantedChars", [["chars", "Characters to remove", "text", "!@#$%"],
  ["mode", "Mode", "select", "remove", [["remove", "Remove these"], ["keep", "Keep only these (+ letters/digits/space)"]]]],
  (t, o) => { if (!o.chars) return t;
    return o.mode === "keep"
      ? chars(t).filter(c => /[\p{L}\p{N}\s]/u.test(c) || String(o.chars).includes(c)).join("")
      : chars(t).filter(c => !String(o.chars).includes(c)).join(""); });
def("removeDiacritics", [], t => stripMarks(t));
def("removeUnicode", [], t => chars(t).filter(c => c.codePointAt(0) < 128).join(""));
def("removeFancy", [], t => stripMarks(t.normalize("NFKD")).replace(/[\u0300-\u036f\u20d0-\u20ff\ufe20-\ufe2f]/g, ""));
def("replaceVowels", [["with", "Replace vowels with", "text", "*"]],
  (t, o) => t.replace(/[aeiouAEIOU]/g, U(o.with)));
def("replaceConsonants", [["with", "Replace consonants with", "text", "*"]],
  (t, o) => t.replace(/[bcdfghjklmnpqrstvwxyzBCDFGHJKLMNPQRSTVWXYZ]/g, U(o.with)));
def("replaceLetters", [["find", "Find letter(s)", "text", "a"], ["with", "Replace with", "text", "@"],
  ["caseSensitive", "Case sensitive", "checkbox", false]],
  (t, o) => o.find ? t.replace(new RegExp(escRe(o.find), o.caseSensitive ? "g" : "gi"), U(o.with)) : t);
def("replaceWord", [["find", "Find word", "text", ""], ["with", "Replace with", "text", ""],
  ["caseSensitive", "Case sensitive", "checkbox", false]],
  (t, o) => o.find ? t.replace(new RegExp("\\b" + escRe(o.find) + "\\b", o.caseSensitive ? "g" : "gi"), U(o.with)) : t);
def("findReplace", [["find", "Find", "text", ""], ["with", "Replace with ($1 works with regex)", "text", ""],
  ["regex", "Regular expression", "checkbox", false], ["caseSensitive", "Case sensitive", "checkbox", false]],
  (t, o) => { if (!o.find) return t;
    const re = o.regex ? makeRe(o.find, o.caseSensitive ? "" : "i")
      : new RegExp(escRe(o.find), o.caseSensitive ? "g" : "gi");
    return t.replace(re, U(o.with)); });
def("removeWordsList", [["words", "Words to remove (comma separated)", "text", "the, a, an"]],
  (t, o) => { const list = String(o.words).split(",").map(s => s.trim()).filter(Boolean);
    if (!list.length) return t;
    return t.replace(new RegExp("\\b(" + list.map(escRe).join("|") + ")\\b", "gi"), "")
      .replace(/[ \t]{2,}/g, " ").replace(/ ([,.!?;:])/g, "$1").trim(); });
def("removeSentences", [["mode", "Remove", "select", "containing",
  [["containing", "Sentences containing text"], ["everyNth", "Every Nth sentence"], ["first", "First N sentences"], ["last", "Last N sentences"]]],
  ["query", "Text / N", "text", ""]],
  (t, o) => { const s = sentencesOf(t), n = Math.max(1, Math.round(num(o.query, 2)));
    if (o.mode === "containing") return s.filter(x => !x.toLowerCase().includes(String(o.query).toLowerCase())).join(" ");
    if (o.mode === "everyNth") return s.filter((_, i) => (i + 1) % n !== 0).join(" ");
    if (o.mode === "first") return s.slice(n).join(" ");
    return s.slice(0, Math.max(0, s.length - n)).join(" "); });
def("eraseWords", [["n", "Remove every Nth word", "number", 3]],
  (t, o) => { const n = clampInt(o.n, 3, 1, 100000); let i = 0;
    return t.replace(/[\p{L}\p{N}]+/gu, w => (++i % n === 0) ? "" : w).replace(/[ \t]{2,}/g, " ").trim(); });
def("eraseLetters", [["mode", "Erase", "select", "position",
  [["position", "Letter at position N in each word"], ["everyNth", "Every Nth letter overall"]]],
  ["n", "N", "number", 2]],
  (t, o) => { const n = clampInt(o.n, 2, 1, 100000);
    if (o.mode === "everyNth") { let i = 0;
      return chars(t).filter(c => /\p{L}/u.test(c) ? (++i % n !== 0) : true).join(""); }
    return t.replace(/[\p{L}]+/gu, w => { const c = chars(w); if (c.length >= n) c.splice(n - 1, 1); return c.join(""); }); });
def("censorWords", [["words", "Words to censor (comma separated)", "text", "bad, ugly"],
  ["mask", "Mask character", "text", "*"], ["keepFirst", "Keep first letter", "checkbox", false]],
  (t, o) => { const list = String(o.words).split(",").map(s => s.trim()).filter(Boolean);
    if (!list.length) return t;
    return t.replace(new RegExp("\\b(" + list.map(escRe).join("|") + ")\\b", "gi"),
      m => o.keepFirst ? m[0] + (o.mask || "*").repeat(Math.max(0, m.length - 1)) : (o.mask || "*").repeat(m.length)); });
def("anonymize", [["mode", "Mode", "select", "x", [["x", "Mask with X (keep length)"], ["stars", "Mask with *"], ["blocks", "Mask with █"], ["words", "Replace words with 'word'"]]],
  ["keepFirst", "Keep first letter of each word", "checkbox", false]],
  (t, o) => t.replace(/[\p{L}\p{N}]+/gu, w => {
    if (o.mode === "words") return "word";
    const m = o.mode === "stars" ? "*" : o.mode === "blocks" ? "█" : "X";
    return o.keepFirst && w.length > 1 ? w[0] + m.repeat(w.length - 1) : m.repeat(w.length); }));

def("duplicateLetters", [["times", "Repeat each letter (total)", "number", 2]],
  (t, o) => chars(t).map(c => /\p{L}/u.test(c) ? c.repeat(clampInt(o.times, 2, 1, 20)) : c).join(""));
def("duplicateVowels", [["times", "Repeat each vowel (total)", "number", 2]],
  (t, o) => t.replace(/[aeiouAEIOU]/g, c => c.repeat(clampInt(o.times, 2, 1, 20))));
def("duplicateConsonants", [["times", "Repeat each consonant (total)", "number", 2]],
  (t, o) => t.replace(/[bcdfghjklmnpqrstvwxyzBCDFGHJKLMNPQRSTVWXYZ]/g, c => c.repeat(clampInt(o.times, 2, 1, 20))));
def("duplicateWords", [["times", "Repeat each word (total)", "number", 2]],
  (t, o) => t.replace(/[\p{L}\p{N}]+/gu, w => Array(clampInt(o.times, 2, 1, 20)).fill(w).join(" ")));
def("duplicateSentences", [["times", "Repeat each sentence (total)", "number", 2]],
  (t, o) => sentencesOf(t).flatMap(s => Array(clampInt(o.times, 2, 1, 20)).fill(s)).join(" "));

/* ----- number words ----- */
const ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
function intToWords(n) {
  if (n === 0) return "zero";
  const parts = [];
  const scales = [[1e9, "billion"], [1e6, "million"], [1e3, "thousand"]];
  for (const [v, name] of scales) if (n >= v) { parts.push(intToWords(Math.floor(n / v)), name); n %= v; }
  if (n >= 100) { parts.push(ONES[Math.floor(n / 100)], "hundred"); n %= 100; }
  if (n >= 20) { parts.push(TENS[Math.floor(n / 10)] + (n % 10 ? "-" + ONES[n % 10] : "")); }
  else if (n > 0) parts.push(ONES[n]);
  return parts.join(" ");
}
def("digitsToWords", [], t => t.replace(/\d[\d,]*(?:\.\d+)?/g, m => {
  const clean = m.replace(/,/g, "");
  if (clean.includes(".")) { const [a, b] = clean.split(".");
    return intToWords(parseInt(a, 10) || 0) + " point " + chars(b).map(d => ONES[+d]).join(" "); }
  const n = parseInt(clean, 10);
  return n < 1e12 ? intToWords(n) : m;
}));
def("wordsToDigits", [], t => {
  const val = {}; ONES.forEach((w, i) => val[w] = i); TENS.forEach((w, i) => { if (w) val[w] = i * 10; });
  return t.replace(/\b(?:(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|billion|and)[-\s]+)+(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|billion)\b|\b(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)\b/gi,
    m => { let total = 0, current = 0, seen = false;
      for (const w of m.toLowerCase().split(/[-\s]+/)) {
        if (w === "and") continue;
        if (val[w] !== undefined) { current += val[w]; seen = true; }
        else if (w === "hundred") current = (current || 1) * 100;
        else if (w === "thousand") { total += (current || 1) * 1e3; current = 0; }
        else if (w === "million") { total += (current || 1) * 1e6; current = 0; }
        else if (w === "billion") { total += (current || 1) * 1e9; current = 0; }
      }
      return seen || total ? String(total + current) : m; });
});
def("digitsToLetters", [], t => t.replace(/\b\d{1,2}\b/g, m => {
  const n = parseInt(m, 10); return n >= 1 && n <= 26 ? az[n - 1] : m; }));
def("lettersToDigits", [["sep", "Separator between numbers", "text", " "]],
  (t, o) => L(t).map(line => line.split(" ").map(w =>
    chars(w).filter(c => /[a-zA-Z]/.test(c)).map(c => az.indexOf(c.toLowerCase()) + 1).join(U(o.sep))).join(" ".repeat(2))).join("\n"));
def("shiftLetters", [["shift", "Shift by (Caesar)", "number", 1]],
  (t, o) => { const s = ((Math.round(num(o.shift, 1)) % 26) + 26) % 26;
    return chars(t).map(c => { const i = az.indexOf(c); if (i > -1) return az[(i + s) % 26];
      const j = AZ.indexOf(c); if (j > -1) return AZ[(j + s) % 26]; return c; }).join(""); });
def("rotateText", [["n", "Rotate characters by", "number", 1],
  ["dir", "Direction", "select", "left", [["left", "Left"], ["right", "Right"]]]],
  (t, o) => { const c = chars(t); if (!c.length) return t;
    let n = ((Math.round(num(o.n, 1)) % c.length) + c.length) % c.length;
    if (o.dir === "right") n = c.length - n;
    return c.slice(n).concat(c.slice(0, n)).join(""); });
def("addCommaToNumbers", [], t => t.replace(/\d+(?:\.\d+)?/g, m => {
  const [a, b] = m.split(".");
  return a.replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (b ? "." + b : ""); }));
def("normalizeNumbers", [["decimals", "Decimal places (-1 = keep)", "number", -1]],
  (t, o) => t.replace(/\d[\d\s.,]*\d|\d/g, m => {
    let s = m.replace(/\s/g, "");
    if (/,\d{1,2}$/.test(s) && !/\.\d+$/.test(s)) s = s.replace(/\./g, "").replace(",", ".");
    else s = s.replace(/,/g, "");
    const n = parseFloat(s);
    if (!Number.isFinite(n)) return m;
    return o.decimals >= 0 ? n.toFixed(clampInt(o.decimals, 2, 0, 10)) : String(n); }));

/* ----- encode / decode ----- */
const utf8Bytes = t => [...new TextEncoder().encode(t)];
const fromUtf8 = bytes => new TextDecoder().decode(new Uint8Array(bytes));
def("base64Encode", [], t => { const b = utf8Bytes(t); let s = "";
  for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.slice(i, i + 8192));
  return btoa(s); });
def("base64Decode", [], t => { const clean = t.replace(/\s+/g, "");
  if (!clean) return "";
  const bin = atob(clean); return fromUtf8([...bin].map(c => c.charCodeAt(0))); });
def("hexEncode", [["sep", "Separator", "text", " "]], (t, o) =>
  utf8Bytes(t).map(b => b.toString(16).padStart(2, "0")).join(U(o.sep)));
def("hexDecode", [], t => { const clean = t.replace(/0x/gi, "").replace(/[^0-9a-fA-F]/g, "");
  if (clean.length % 2) throw new Error("Hex input must have an even number of digits.");
  const bytes = []; for (let i = 0; i < clean.length; i += 2) bytes.push(parseInt(clean.slice(i, i + 2), 16));
  return fromUtf8(bytes); });
def("binaryEncode", [["sep", "Separator", "text", " "]], (t, o) =>
  utf8Bytes(t).map(b => b.toString(2).padStart(8, "0")).join(U(o.sep)));
def("binaryDecode", [], t => { const groups = t.trim().split(/\s+/).filter(Boolean);
  const bytes = groups.length > 1 || (groups[0] && groups[0].length <= 8)
    ? groups.map(g => { if (!/^[01]+$/.test(g)) throw new Error("Invalid binary group: " + g); return parseInt(g, 2); })
    : (t.replace(/\s/g, "").match(/.{8}/g) || []).map(g => parseInt(g, 2));
  return fromUtf8(bytes); });
def("octalEncode", [["sep", "Separator", "text", " "]], (t, o) =>
  utf8Bytes(t).map(b => b.toString(8).padStart(3, "0")).join(U(o.sep)));
def("octalDecode", [], t => fromUtf8(t.trim().split(/\s+/).filter(Boolean).map(g => {
  if (!/^[0-7]+$/.test(g)) throw new Error("Invalid octal group: " + g); return parseInt(g, 8); })));
def("decimalEncode", [["sep", "Separator", "text", " "]], (t, o) =>
  chars(t).map(c => c.codePointAt(0)).join(U(o.sep)));
def("decimalDecode", [], t => t.trim().split(/[\s,]+/).filter(Boolean).map(g => {
  const n = parseInt(g, 10); if (!Number.isFinite(n)) throw new Error("Invalid decimal code: " + g);
  return String.fromCodePoint(n); }).join(""));
const MORSE = { a: ".-", b: "-...", c: "-.-.", d: "-..", e: ".", f: "..-.", g: "--.", h: "....", i: "..",
  j: ".---", k: "-.-", l: ".-..", m: "--", n: "-.", o: "---", p: ".--.", q: "--.-", r: ".-.", s: "...",
  t: "-", u: "..-", v: "...-", w: ".--", x: "-..-", y: "-.--", z: "--..",
  0: "-----", 1: ".----", 2: "..---", 3: "...--", 4: "....-", 5: ".....", 6: "-....", 7: "--...", 8: "---..", 9: "----.",
  ".": ".-.-.-", ",": "--..--", "?": "..--..", "'": ".----.", "!": "-.-.--", "/": "-..-.", "(": "-.--.", ")": "-.--.-",
  "&": ".-...", ":": "---...", ";": "-.-.-.", "=": "-...-", "+": ".-.-.", "-": "-....-", "_": "..--.-",
  '"': ".-..-.", "$": "...-..-", "@": ".--.-." };
def("morseEncode", [], t => L(t).map(line => line.toLowerCase().split(/\s+/).filter(Boolean)
  .map(w => chars(w).map(c => MORSE[c] || "").filter(Boolean).join(" ")).join(" / ")).join("\n"));
def("morseDecode", [], t => { const rev = {}; for (const k in MORSE) rev[MORSE[k]] = k;
  return t.trim().split(/\s*\/\s*|\n/).map(w => w.trim().split(/\s+/).filter(Boolean)
    .map(g => rev[g] || "�").join("")).join(" "); });
def("rot13", [], t => runTransform("shiftLetters", t, { shift: 13 }));
def("rot47", [], t => chars(t).map(c => { const n = c.codePointAt(0);
  return n >= 33 && n <= 126 ? String.fromCodePoint(33 + ((n - 33 + 47) % 94)) : c; }).join(""));
def("urlEncode", [["mode", "Mode", "select", "component", [["component", "Component (encodeURIComponent)"], ["full", "Full URL (encodeURI)"]]]],
  (t, o) => o.mode === "full" ? encodeURI(t) : encodeURIComponent(t));
def("urlDecode", [["plus", "Treat + as space", "checkbox", false]],
  (t, o) => decodeURIComponent(o.plus ? t.replace(/\+/g, " ") : t));
def("htmlEncode", [], t => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;").replace(/'/g, "&#39;"));
const NAMED_ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", copy: "©", reg: "®",
  trade: "™", hellip: "…", mdash: "—", ndash: "–", laquo: "«", raquo: "»", eacute: "é", agrave: "à",
  ccedil: "ç", atilde: "ã", otilde: "õ", aacute: "á", iacute: "í", oacute: "ó", uacute: "ú", acirc: "â", ecirc: "ê", ocirc: "ô" };
function decodeEntities(t) {
  return String(t).replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (m, body) => {
    if (body[0] === "#") { const n = body[1] === "x" || body[1] === "X"
      ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m; }
    return NAMED_ENTITIES[body.toLowerCase()] !== undefined ? NAMED_ENTITIES[body.toLowerCase()] : m;
  });
}
def("htmlDecode", [], t => decodeEntities(t));
def("htmlEncodeDecode", [["mode", "Mode", "select", "encode", [["encode", "Encode"], ["decode", "Decode"]]]],
  (t, o) => o.mode === "decode" ? decodeEntities(t) : runTransform("htmlEncode", t));
def("jsonEscape", [], t => JSON.stringify(t).slice(1, -1));
def("jsonUnescape", [], t => JSON.parse('"' + t.replace(/\n/g, "\\n").replace(/\r/g, "\\r") + '"'));
def("jsonEscapeUnescape", [["mode", "Mode", "select", "escape", [["escape", "Escape"], ["unescape", "Unescape"]]]],
  (t, o) => runTransform(o.mode === "unescape" ? "jsonUnescape" : "jsonEscape", t));
def("jsonStringify", [], t => JSON.stringify(t));
def("jsonUnstringify", [], t => { const v = JSON.parse(t.trim());
  return typeof v === "string" ? v : JSON.stringify(v); });
def("slashEscape", [["quotes", "Also escape quotes", "checkbox", true]],
  (t, o) => t.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/\r/g, "\\r").replace(/\t/g, "\\t")
    .replace(o.quotes ? /(["'])/g : /(?!)/g, "\\$1"));
def("slashUnescape", [], t => t.replace(/\\(n|r|t|\\|"|'|\/)/g, (m, c) =>
  ({ n: "\n", r: "\r", t: "\t", "\\": "\\", '"': '"', "'": "'", "/": "/" }[c])));

/* ----- extract / parse ----- */
def("extractEmails", [["unique", "Unique only", "checkbox", true]],
  (t, o) => { let m = t.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) || [];
    if (o.unique) m = [...new Set(m.map(s => s.toLowerCase()))]; return J(m); });
def("extractUrls", [["unique", "Unique only", "checkbox", true]],
  (t, o) => { let m = t.match(/https?:\/\/[^\s<>"')\]]+|www\.[^\s<>"')\]]+/gi) || [];
    m = m.map(s => s.replace(/[.,;:]+$/, ""));
    if (o.unique) m = [...new Set(m)]; return J(m); });
def("extractFragment", [["mode", "Extract", "select", "range",
  [["range", "Character range"], ["between", "Between two markers"], ["firstN", "First N characters"], ["lastN", "Last N characters"]]],
  ["start", "Start index / marker", "text", "0"], ["end", "End index / marker", "text", "20"]],
  (t, o) => { const c = chars(t);
    if (o.mode === "firstN") return c.slice(0, clampInt(o.start, 20, 0, 1e9)).join("");
    if (o.mode === "lastN") return c.slice(-clampInt(o.start, 20, 0, 1e9)).join("");
    if (o.mode === "between") { const i = t.indexOf(o.start); if (i < 0) return "";
      const j = o.end ? t.indexOf(o.end, i + o.start.length) : -1;
      return j < 0 ? t.slice(i + o.start.length) : t.slice(i + o.start.length, j); }
    return c.slice(clampInt(o.start, 0, 0, 1e9), clampInt(o.end, 20, 0, 1e9)).join(""); });
function collectStrings(v, out) {
  if (typeof v === "string") out.push(v);
  else if (Array.isArray(v)) v.forEach(x => collectStrings(x, out));
  else if (v && typeof v === "object") Object.values(v).forEach(x => collectStrings(x, out));
  return out;
}
def("extractFromJson", [], t => J(collectStrings(JSON.parse(t), [])));
def("jsonToText", [], t => { const v = JSON.parse(t), out = [];
  (function walk(x, path) {
    if (x && typeof x === "object") { if (Array.isArray(x)) x.forEach((y, i) => walk(y, path + "[" + i + "]"));
      else Object.entries(x).forEach(([k, y]) => walk(y, path ? path + "." + k : k)); }
    else out.push((path || "value") + ": " + String(x));
  })(v, ""); return J(out); });
function stripTags(t, keepBreaks) {
  let s = String(t).replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ");
  if (keepBreaks) s = s.replace(/<\/(p|div|li|tr|h[1-6]|blockquote)>/gi, "\n").replace(/<br\s*\/?>/gi, "\n");
  s = s.replace(/<[^>]+>/g, " ");
  return decodeEntities(s).split("\n").map(x => x.replace(/[ \t]+/g, " ").trim()).filter(Boolean).join("\n");
}
def("htmlToText", [], t => stripTags(t, true));
def("xmlToText", [], t => stripTags(t.replace(/<\?[\s\S]*?\?>/g, " ")
  .replace(/<!--[\s\S]*?-->/g, " ").replace(/<\/[^>]+>/g, "\n"), true));
def("extractFromBbcode", [], t => t.replace(/\[\/?[a-zA-Z][^\]]*\]/g, ""));
def("slugify", [["sep", "Separator", "text", "-"], ["lower", "Lowercase", "checkbox", true]],
  (t, o) => { let s = stripMarks(t).replace(/[^a-zA-Z0-9]+/g, U(o.sep) || "-");
    s = s.replace(new RegExp("^" + escRe(U(o.sep) || "-") + "+|" + escRe(U(o.sep) || "-") + "+$", "g"), "");
    return o.lower ? s.toLowerCase() : s; });

/* ----- layout ----- */
function wrapLine(line, width) {
const words = line.split(/\s+/).filter(Boolean), out = []; let cur = "";
for (const w of words) {
if (!cur) cur = w;
else if (chars(cur).length + 1 + chars(w).length <= width) cur += " " + w;
else { out.push(cur); cur = w;}
while (chars(cur).length > width) { out.push(chars(cur).slice(0, width).join("")); cur = chars(cur).slice(width).join("");}
}
if (cur) out.push(cur);
return out.length? out: [""];
}
def("wordWrap", [["width", "Line width", "number", 60]],
(t, o) => J(L(t).flatMap(line => wrapLine(line, clampInt(o.width, 60, 5, 1000)))));
def("unwrapLines", [], t => paragraphsOf(t).map(p => L(p).map(s => s.trim()).join(" ")).join("\n\n"));
def("alignText", [["mode", "Align", "select", "left", [["left", "Left"], ["right", "Right"], ["center", "Center"], ["justify", "Justify"]]],
["width", "Width", "number", 60]],
(t, o) => { const w = clampInt(o.width, 60, 5, 1000);
if (o.mode === "justify") return J(L(t).flatMap(line => {
const wrapped = wrapLine(line, w);
return wrapped.map((ln, i) => { if (i === wrapped.length - 1) return ln;
const words = ln.split(" "); if (words.length < 2) return ln;
let extra = w - chars(ln).length, gaps = words.length - 1, out = words[0];
for (let g = 0; g < gaps; g++) { const add = 1 + Math.floor(extra / gaps) + (g < extra % gaps? 1: 0);
out += " ".repeat(add) + words[g + 1];}
return out;});}));
return J(L(t).map(line => { const len = chars(line).length; if (len >= w) return line;
if (o.mode === "right") return " ".repeat(w - len) + line;
if (o.mode === "center") { const left = Math.floor((w - len) / 2);
return " ".repeat(left) + line + " ".repeat(w - len - left);}
return line;}));});
def("padText", [["width", "Pad to width", "number", 20], ["char", "Pad character", "text", " "],
["side", "Side", "select", "right", [["right", "Right (pad end)"], ["left", "Left (pad start)"], ["both", "Both"]]]],
(t, o) => J(L(t).map(line => { const ch = (U(o.char) || " ")[0], len = chars(line).length, w = clampInt(o.width, 20, 0, 1000);
if (len >= w) return line;
if (o.side === "left") return ch.repeat(w - len) + line;
if (o.side === "both") { const l = Math.floor((w - len) / 2); return ch.repeat(l) + line + ch.repeat(w - len - l);}
return line + ch.repeat(w - len);})));
def("truncateText", [["length", "Max length", "number", 50], ["ellipsis", "Ellipsis", "text", "…"],
["wordBoundary", "Cut at word boundary", "checkbox", true]],
(t, o) => { const max = clampInt(o.length, 50, 0, 1e9), c = chars(t);
if (c.length <= max) return t;
const keep = Math.max(0, max - chars(o.ellipsis).length);
let cut = c.slice(0, keep).join("");
if (o.wordBoundary && cut.includes(" ") && c[keep] && c[keep] !== " ") cut = cut.slice(0, cut.lastIndexOf(" "));
return cut.trimEnd() + o.ellipsis;});
def("sliceText", [["start", "Start index", "number", 0], ["end", "End index (-1 = end)", "number", -1]],
(t, o) => { const c = chars(t); return c.slice(Math.round(o.start), o.end < 0? undefined: Math.round(o.end)).join("");});
def("repeatText", [["times", "Repeat", "number", 3], ["sep", "Separator (\\n allowed)", "text", " "]],
(t, o) => Array(clampInt(o.times, 3, 0, 10000)).fill(t).join(U(o.sep)));
def("increaseSpacing", [["spaces", "Spaces between letters", "number", 1]],
(t, o) => L(t).map(line => line.split(" ").map(w => chars(w).join(" ".repeat(clampInt(o.spaces, 1, 0, 20)))).join(" ".repeat(3))).join("\n"));
def("normalizeSpacing", [], t => J(L(t).map(s => s.replace(/[ \t]+/g, " ").trim()))
.replace(/ ([,.!?;:%)\]])/g, "$1").replace(/([(\[]) /g, "$1"));
def("randomSpacing", [["max", "Max extra spaces", "number", 3]],
(t, o, rng) => t.replace(/ /g, () => " ".repeat(1 + Math.floor(rng() * clampInt(o.max, 3, 0, 20)))));
def("addUnderline", [["mode", "Style", "select", "combining", [["combining", "Combining underline"], ["line", "Line below text"]]]],
(t, o) => o.mode === "line"
? J(L(t).flatMap(line => [line, "-".repeat(Math.max(1, chars(line).length))]))
: applyStyle("underline", t));
def("styleTransform", [["style", "Style", "select", "bold", STYLES.map(([id, label]) => [id, label])]],
(t, o) => applyStyle(o.style, t));
def("boxAround", [["char", "Border character", "text", "─"], ["padding", "Padding", "number", 1]],
(t, o) => { const lines = L(t), pad = clampInt(o.padding, 1, 0, 10);
const w = Math.max(0,...lines.map(s => chars(s).length)) + pad * 2;
const top = "┌" + "─".repeat(w) + "┐", bottom = "└" + "─".repeat(w) + "┘";
return J([top,...lines.map(s => "│" + " ".repeat(pad) + s +
" ".repeat(w - pad - chars(s).length) + "│"), bottom]);});
def("zigzagText", [["width", "Zigzag width", "number", 10]],
(t, o) => { const w = clampInt(o.width, 10, 1, 200); let pos = 0, dir = 1;
return J(wordList(t).map(word => { const line = " ".repeat(pos) + word;
pos += dir * 2; if (pos >= w) { pos = w; dir = -1;} if (pos <= 0) { pos = 0; dir = 1;}
return line;}));});
def("marqueeFrames", [["width", "Frame width", "number", 30], ["frames", "Frames (0 = full cycle)", "number", 0]],
(t, o) => { const w = clampInt(o.width, 30, 5, 500);
const tape = " ".repeat(w) + t.replace(/\n/g, " ") + " ".repeat(w), c = chars(tape);
const total = o.frames > 0? clampInt(o.frames, 0, 1, 1000): c.length - w + 1, out = [];
for (let i = 0; i < total && i + w <= c.length; i++) out.push(c.slice(i, i + w).join(""));
return J(out);});
def("bionicReading", [["ratio", "Bold ratio (%)", "number", 40]],
(t, o) => t.replace(/[\p{L}]+/gu, w => { const c = chars(w);
const n = Math.max(1, Math.ceil(c.length * clampInt(o.ratio, 40, 5, 100) / 100));
return applyStyle("bold", c.slice(0, n).join("")) + c.slice(n).join("");}));
def("createPalindrome", [["overlap", "Overlap middle character", "checkbox", false]],
(t, o) => { const c = chars(t); return t + (o.overlap? c.slice(0, -1): c).reverse().join("");});

/* ----- zalgo / glitch ----- */
const ZALGO_MARKS = chars("̰̱̲̳̹̺̻̼͇͈͉͍͎͓͔͕͖͙͚̣̤̥̦̩̪̫̬̭̮̯̰̱̲̳̹̺̻̼͇͈͉͍͎͓͔͕͖͙͚̍̎̄̅̿̑̆̐͒͗͑̇̈̊͂̓̈́͊͋͌̃̂̌͐̀́̋̏̒̓̔̉ͣͤͥͦͧͨͩͪͫͬͭͮͯ̕ͅͅ");
function zalgo(t, intensity, rng) {
const n = clampInt(intensity, 3, 0, 30);
return chars(t).map(c => {
if (c === " " || c === "\n") return c;
let out = c;
for (let i = 0; i < n; i++) out += ZALGO_MARKS[Math.floor(rng() * ZALGO_MARKS.length)];
return out;
}).join("");
}
def("zalgo", [["intensity", "Marks per character", "number", 4]],
(t, o, rng) => zalgo(t, o.intensity, rng));
def("glitchText", [["intensity", "Marks per character", "number", 8]],
(t, o, rng) => zalgo(chars(t).map(c => /\p{L}/u.test(c) && rng() < 0.3
? (c === c.toUpperCase()? c.toLowerCase(): c.toUpperCase()): c).join(""), o.intensity, rng));
def("unzalgo", [], t => t.replace(/[\u0300-\u036f\u0483-\u0489\u1ab0-\u1aff\u1dc0-\u1dff\u20d0-\u20ff\ufe20-\ufe2f]/g, ""));

/* ----- list set operations / ANSI / ciphers ----- */
function parseList(text, opts) {
  const o = opts || {};
  const seen = new Map();
  for (const raw of L(text == null ? "" : text)) {
    const line = o.trim === false ? raw : raw.trim();
    if (line === "") continue;
    const key = o.caseInsensitive ? line.toLowerCase() : line;
    if (!seen.has(key)) seen.set(key, line);
  }
  return seen;
}
function listOp(aText, bText, op, opts) {
  const o = opts || {};
  const A = parseList(aText, o), B = parseList(bText, o);
  const out = [];
  if (op === "intersection") {
    for (const [k, v] of A) if (B.has(k)) out.push(v);
  } else if (op === "union") {
    for (const v of A.values()) out.push(v);
    for (const [k, v] of B) if (!A.has(k)) out.push(v);
  } else if (op === "difference") {
    const first = o.direction === "bMinusA" ? B : A;
    const second = o.direction === "bMinusA" ? A : B;
    for (const [k, v] of first) if (!second.has(k)) out.push(v);
  } else throw new Error("Unknown list operation: " + op);
  return out;
}
const LIST_OPTS = [["other", "Second list (one item per line)", "textarea", ""],
  ["caseInsensitive", "Ignore case", "checkbox", false],
  ["trim", "Trim spaces around items", "checkbox", true]];
def("listIntersection", LIST_OPTS, (t, o) => J(listOp(t, o.other, "intersection", o)));
def("listUnion", LIST_OPTS, (t, o) => J(listOp(t, o.other, "union", o)));
def("listDifference", [...LIST_OPTS,
  ["direction", "Keep items in", "select", "aMinusB",
    [["aMinusB", "First list only"], ["bMinusA", "Second list only"]]]],
  (t, o) => J(listOp(t, o.other, "difference", o)));

function removeAnsiCodes(text) {
  let s = String(text);
  /* Logs often arrive with the escape written out literally. */
  s = s.replace(/\\(?:x1b|u001b|033|e)\[/gi, "\u001b[")
       .replace(/\\(?:x1b|u001b|033|e)\]/gi, "\u001b]");
  return s
    .replace(/\u001b\][^\u0007\u001b]*(?:\u0007|\u001b\\)/g, "")   /* OSC: titles, hyperlinks */
    .replace(/\u001b[PX^_][\s\S]*?\u001b\\/g, "")                  /* DCS / SOS / PM / APC */
    .replace(/\u001b\[[0-?]*[ -/]*[@-~]/g, "")                     /* CSI: colours, cursor */
    .replace(/\u001b[@-Z\\-_]/g, "")                               /* two-character sequences */
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "");
}
def("removeAnsiCodes", [], t => removeAnsiCodes(t));

function caesarShift(text, shift) {
  const s = ((Math.round(num(shift, 0)) % 26) + 26) % 26;
  return chars(text).map(c => {
    const i = az.indexOf(c); if (i > -1) return az[(i + s) % 26];
    const j = AZ.indexOf(c); if (j > -1) return AZ[(j + s) % 26];
    return c;
  }).join("");
}
function caesarCipher(text, shift, mode) {
  if (mode === "all") {
    const lines = [];
    for (let n = 1; n < 26; n++) lines.push("Shift " + n + ": " + caesarShift(text, -n));
    return J(lines);
  }
  return caesarShift(text, mode === "decode" ? -num(shift, 0) : num(shift, 0));
}
def("caesarCipher", [["mode", "Mode", "select", "encode",
    [["encode", "Encode"], ["decode", "Decode"], ["all", "Try all shifts (decode)"]]],
  ["shift", "Shift (1-25)", "number", 3]],
  (t, o) => caesarCipher(t, o.shift, o.mode));

function vigenereCipher(text, key, mode) {
  const k = chars(String(key || "").toLowerCase()).filter(c => az.includes(c));
  if (!k.length) throw new Error("Enter a key with at least one letter A-Z.");
  const dir = mode === "decode" ? -1 : 1;
  let ki = 0;
  return chars(text).map(c => {
    const lower = az.indexOf(c), upper = AZ.indexOf(c);
    if (lower < 0 && upper < 0) return c;
    const shift = az.indexOf(k[ki++ % k.length]) * dir;
    return lower > -1 ? az[((lower + shift) % 26 + 26) % 26]
                      : AZ[((upper + shift) % 26 + 26) % 26];
  }).join("");
}
def("vigenereCipher", [["mode", "Mode", "select", "encode",
    [["encode", "Encode"], ["decode", "Decode"]]],
  ["key", "Key (letters only)", "text", "lemon"]],
  (t, o) => vigenereCipher(t, o.key, o.mode));

function xorBytes(bytes, keyBytes) {
  return bytes.map((b, i) => b ^ keyBytes[i % keyBytes.length]);
}
function xorCipher(text, key, mode, format) {
  const keyBytes = utf8Bytes(String(key || ""));
  if (!keyBytes.length) throw new Error("Enter a key first.");
  if (mode === "decode") {
    let bytes;
    if (format === "base64") {
      const clean = String(text).replace(/\s+/g, "");
      if (!clean) return "";
      bytes = [...atob(clean)].map(c => c.charCodeAt(0));
    } else {
      const clean = String(text).replace(/0x/gi, "").replace(/[^0-9a-fA-F]/g, "");
      if (clean.length % 2) throw new Error("Hex input must have an even number of digits.");
      bytes = [];
      for (let i = 0; i < clean.length; i += 2) bytes.push(parseInt(clean.slice(i, i + 2), 16));
    }
    return fromUtf8(xorBytes(bytes, keyBytes));
  }
  const out = xorBytes(utf8Bytes(text), keyBytes);
  if (format === "base64") {
    let s = "";
    for (let i = 0; i < out.length; i += 8192) s += String.fromCharCode(...out.slice(i, i + 8192));
    return btoa(s);
  }
  return out.map(b => b.toString(16).padStart(2, "0")).join("");
}
def("xorCipher", [["mode", "Mode", "select", "encode",
    [["encode", "Encode"], ["decode", "Decode"]]],
  ["key", "Key", "text", "key"],
  ["format", "Encoded form", "select", "hex", [["hex", "Hex"], ["base64", "Base64"]]]],
  (t, o) => xorCipher(t, o.key, o.mode, o.format));

/* ----- highlight / find ----- */
def("highlightWords", [["words", "Words to highlight (comma separated)", "text", ""],
["open", "Marker before", "text", "\u3010"], ["close", "Marker after", "text", "\u3011"]],
(t, o) => { const list = String(o.words).split(",").map(s => s.trim()).filter(Boolean);
if (!list.length) return t;
return t.replace(new RegExp("\\b(" + list.map(escRe).join("|") + ")\\b", "gi"), m => o.open + m + o.close);});
def("highlightLetters", [["letters", "Letters to highlight", "text", "aeiou"],
["open", "Marker before", "text", "\u3010"], ["close", "Marker after", "text", "\u3011"]],
(t, o) => { const set = new Set(chars(String(o.letters).toLowerCase()));
return chars(t).map(c => set.has(c.toLowerCase())? o.open + c + o.close: c).join("");});
def("highlightSentences", [["containing", "Sentences containing", "text", ""],
["open", "Marker before", "text", "\u3010"], ["close", "Marker after", "text", "\u3011"]],
(t, o) => sentencesOf(t).map(s =>!o.containing ||
s.toLowerCase().includes(String(o.containing).toLowerCase())? o.open + s + o.close: s).join(" "));
def("highlightPattern", [["pattern", "Regex pattern", "text", "\\b\\w{6,}\\b"],
["flags", "Flags", "text", "gi"], ["open", "Marker before", "text", "\u3010"], ["close", "Marker after", "text", "\u3011"]],
(t, o) => t.replace(makeRe(o.pattern, o.flags), m => o.open + m + o.close));
def("uniqueWords", [["caseInsensitive", "Ignore case", "checkbox", true]],
(t, o) => { const counts = new Map();
for (const w of wordList(t)) { const k = o.caseInsensitive? w.toLowerCase(): w;
counts.set(k, (counts.get(k) || 0) + 1);}
return J([...counts.entries()].filter(([, n]) => n === 1).map(([w]) => w));});
def("uniqueLetters", [["caseInsensitive", "Ignore case", "checkbox", true]],
(t, o) => { const counts = new Map();
for (const c of chars(t).filter(x => /\p{L}/u.test(x))) { const k = o.caseInsensitive? c.toLowerCase(): c;
counts.set(k, (counts.get(k) || 0) + 1);}
return [...counts.entries()].filter(([, n]) => n === 1).map(([c]) => c).join(" ");});
def("duplicateWordsReport", [], t => {
const rows = freq(wordList(t).map(w => w.toLowerCase())).filter(([, n]) => n > 1);
return rows.length? J(rows.map(([w, n]) => w + ": " + n)): "No duplicate words found.";});
def("duplicateLettersReport", [], t => {
const rows = freq(chars(t.toLowerCase()).filter(c => /\p{L}/u.test(c))).filter(([, n]) => n > 1);
return rows.length? J(rows.map(([c, n]) => c + ": " + n)): "No duplicate letters found.";});
def("topWords", [["n", "Show top", "number", 10]],
(t, o) => J(freq(wordList(t).map(w => w.toLowerCase())).slice(0, clampInt(o.n, 10, 1, 1000))
.map(([w, n]) => w + ": " + n)));
def("topLetters", [["n", "Show top", "number", 10]],
(t, o) => J(freq(chars(t.toLowerCase()).filter(c => /\p{L}/u.test(c))).slice(0, clampInt(o.n, 10, 1, 1000))
.map(([c, n]) => c + ": " + n)));
def("ngrams", [["n", "N (gram size)", "number", 2],
["unit", "Unit", "select", "words", [["words", "Words"], ["chars", "Characters"]]],
["counts", "Show counts", "checkbox", true]],
(t, o) => { const n = clampInt(o.n, 2, 1, 20);
const items = o.unit === "chars"? chars(t.replace(/\s+/g, " ")): wordList(t).map(w => w.toLowerCase());
const grams = [];
for (let i = 0; i + n <= items.length; i++) grams.push(items.slice(i, i + n).join(o.unit === "chars"? "": " "));
const rows = freq(grams);
return J(rows.map(([g, c]) => o.counts? g + ": " + c: g));});
def("skipGrams", [["n", "N (gram size)", "number", 2], ["skip", "Skip (max gap)", "number", 1]],
(t, o) => { const n = clampInt(o.n, 2, 2, 5), skip = clampInt(o.skip, 1, 0, 10);
const w = wordList(t).map(x => x.toLowerCase()), grams = [];
(function rec(start, picked) {
if (picked.length === n) { grams.push(picked.join(" ")); return;}
for (let i = start; i < w.length; i++) {
if (picked.length && i - (start - 1) - 1 > skip && start > 0) break;
rec(i + 1, [...picked, w[i]]);
if (!picked.length) continue;
if (i - start >= skip) break;
}
})(0, []);
return J(freq(grams).map(([g, c]) => g + ": " + c));});

/* ----- random additions / errors ----- */
const RANDOM_WORDS = ("time people way day man world life hand part child eye woman place work week case point " +
"government company system program question night play power number party information school fact money example " +
"business issue side kind head house service friend father power hour game line end member law car city community").split(" ");
def("addRandomLetters", [["count", "Letters added per word", "number", 1],
["where", "Position", "select", "end", [["end", "End of word"], ["start", "Start of word"], ["random", "Random"]]]],
(t, o, rng) => t.replace(/[\p{L}]+/gu, w => {
const add = Array.from({ length: clampInt(o.count, 1, 0, 20)},
() => az[Math.floor(rng() * 26)]).join("");
if (o.where === "start") return add + w;
if (o.where === "random") { const i = Math.floor(rng() * (w.length + 1)); return w.slice(0, i) + add + w.slice(i);}
return w + add;}));
def("addRandomWords", [["every", "Insert a random word every N words", "number", 5]],
(t, o, rng) => { const n = clampInt(o.every, 5, 1, 1000); let i = 0;
return t.replace(/[\p{L}\p{N}]+/gu, w => (++i % n === 0)
? w + " " + RANDOM_WORDS[Math.floor(rng() * RANDOM_WORDS.length)]: w);});
def("removeRandomLetters", [["percent", "Remove about (%)", "number", 20]],
(t, o, rng) => { const p = clampInt(o.percent, 20, 0, 100) / 100;
return chars(t).filter(c =>!/\p{L}/u.test(c) || rng() >= p).join("");});
def("removeRandomSymbols", [["percent", "Remove about (%)", "number", 50]],
(t, o, rng) => { const p = clampInt(o.percent, 50, 0, 100) / 100;
return chars(t).filter(c => /[\p{L}\p{N}\s]/u.test(c) || rng() >= p).join("");});
def("randomLineBreaks", [["chance", "Break chance after a word (%)", "number", 15]],
(t, o, rng) => { const p = clampInt(o.chance, 15, 0, 100) / 100;
return t.replace(/\s+/g, m => rng() < p? "\n": m);});
def("introduceErrors", [["rate", "Error rate (%)", "number", 10]],
(t, o, rng) => { const p = clampInt(o.rate, 10, 0, 100) / 100;
return t.replace(/[\p{L}]{3,}/gu, w => { if (rng() >= p) return w;
const c = chars(w), kind = Math.floor(rng() * 4), i = Math.floor(rng() * c.length);
if (kind === 0 && c.length > 2) c.splice(i, 1);
else if (kind === 1) c.splice(i, 0, c[i]);
else if (kind === 2 && i + 1 < c.length) [c[i], c[i + 1]] = [c[i + 1], c[i]];
else c[i] = az[Math.floor(rng() * 26)];
return c.join("");});});
def("printfText", [["args", "Arguments (one per line)", "textarea", "world\n42"]],
(t, o) => { const args = L(String(o.args)); let i = 0;
return t.replace(/%([-+ 0#]*)(\d+)?(?:\.(\d+))?([sdifxXoeEgGc%])/g, (m, flags, width, prec, type) => {
if (type === "%") return "%";
const raw = args[i++]!== undefined? args[i - 1]: "";
let out;
if (type === "s") out = prec!== undefined? String(raw).slice(0, +prec): String(raw);
else if (type === "c") out = String(raw)[0] || "";
else { const n = parseFloat(raw) || 0;
if (type === "d" || type === "i") out = String(Math.trunc(n));
else if (type === "f") out = n.toFixed(prec!== undefined? +prec: 6);
else if (type === "x") out = Math.trunc(n).toString(16);
else if (type === "X") out = Math.trunc(n).toString(16).toUpperCase();
else if (type === "o") out = Math.trunc(n).toString(8);
else if (type === "e" || type === "E") out = n.toExponential(prec!== undefined? +prec: 6);
else out = String(n);
if (flags.includes("+") &&!out.startsWith("-")) out = "+" + out;
}
const w = width? +width: 0;
if (out.length < w) out = flags.includes("-")? out.padEnd(w)
: flags.includes("0") && type!== "s"? out.padStart(w, "0"): out.padStart(w);
return out;});});

/* ---------------- analyzer engine ---------------- */
const ANALYZERS = {};
function defA(name, opts, run) { ANALYZERS[name] = { opts: opts || [], run};}
function runAnalyzer(name, text, opts) {
const e = ANALYZERS[name];
if (!e) throw new Error("Unknown analyzer: " + name);
return e.run(String(text == null? "": text), withDefaults(e, opts || {}));
}
function syllables(word) {
const w = word.toLowerCase().replace(/[^a-z]/g, "");
if (!w) return 0;
if (w.length <= 3) return 1;
const groups = w.replace(/e$/, "").match(/[aeiouy]+/g);
return Math.max(1, groups? groups.length: 1);
}
function basicStats(t) {
const words = wordList(t), sents = sentencesOf(t), lines = t === ""? []: L(t);
const paras = paragraphsOf(t);
return { words, sents, lines, paras,
chars: chars(t).length,
charsNoSpace: chars(t.replace(/\s/g, "")).length,
unique: new Set(words.map(w => w.toLowerCase())).size,
avgWord: words.length? words.reduce((a, w) => a + chars(w).length, 0) / words.length: 0,
avgSent: sents.length? words.length / sents.length: 0};
}
const fmt = n => Math.round(n * 100) / 100;
defA("stats", [], t => { const s = basicStats(t);
const pairs = [["Characters", s.chars], ["Characters (no spaces)", s.charsNoSpace],
["Words", s.words.length], ["Unique words", s.unique], ["Sentences", s.sents.length],
["Paragraphs", s.paras.length], ["Lines", s.lines.length],
["Avg word length", fmt(s.avgWord)], ["Avg sentence length (words)", fmt(s.avgSent)],
["Reading time", fmt(s.words.length / 200) + " min"], ["Speaking time", fmt(s.words.length / 130) + " min"]];
return { pairs, report: pairs.map(([k, v]) => k + ": " + v).join("\n")};});
defA("wordCount", [], t => { const s = basicStats(t);
const pairs = [["Words", s.words.length], ["Unique words", s.unique],
["Characters", s.chars], ["Sentences", s.sents.length]];
return { pairs, report: pairs.map(([k, v]) => k + ": " + v).join("\n")};});
defA("lineCount", [], t => { const lines = t === ""? []: L(t);
const pairs = [["Lines", lines.length], ["Empty lines", lines.filter(x =>!x.trim()).length],
["Non-empty lines", lines.filter(x => x.trim()).length],
["Longest line (chars)", Math.max(0,...lines.map(x => chars(x).length))]];
return { pairs, report: pairs.map(([k, v]) => k + ": " + v).join("\n")};});
defA("charCount", [], t => { const s = basicStats(t);
const pairs = [["Characters", s.chars], ["Characters (no spaces)", s.charsNoSpace],
["Letters", (t.match(/[\p{L}]/gu) || []).length], ["Digits", (t.match(/\d/g) || []).length],
["Words", s.words.length], ["Lines", s.lines.length]];
return { pairs, report: pairs.map(([k, v]) => k + ": " + v).join("\n")};});
defA("entropy", [], t => { const c = chars(t), counts = new Map();
for (const ch of c) counts.set(ch, (counts.get(ch) || 0) + 1);
let h = 0; for (const n of counts.values()) { const p = n / c.length; h -= p * Math.log2(p);}
const pairs = [["Shannon entropy (bits/char)", fmt(h)], ["Distinct characters", counts.size],
["Characters", c.length], ["Estimated total bits", fmt(h * c.length)]];
return { pairs, report: pairs.map(([k, v]) => k + ": " + v).join("\n") +
"\nHigher entropy = less predictable text. Random text approaches log2(alphabet size)."};});
defA("complexity", [], t => { const s = basicStats(t);
const syl = s.words.reduce((a, w) => a + syllables(w), 0);
const asl = s.sents.length? s.words.length / s.sents.length: 0;
const asw = s.words.length? syl / s.words.length: 0;
const flesch = s.words.length? 206.835 - 1.015 * asl - 84.6 * asw: 0;
const grade = s.words.length? 0.39 * asl + 11.8 * asw - 15.59: 0;
const longWords = s.words.filter(w => syllables(w) >= 3).length;
const pairs = [["Flesch reading ease", fmt(flesch)], ["Flesch-Kincaid grade", fmt(Math.max(0, grade))],
["Avg sentence length", fmt(asl)], ["Syllables per word", fmt(asw)],
["Words", s.words.length], ["Sentences", s.sents.length],
["Long words (3+ syllables)", longWords],
["Lexical diversity", s.words.length? fmt(s.unique / s.words.length): 0]];
const level = flesch >= 80? "Very easy": flesch >= 60? "Standard": flesch >= 40? "Fairly difficult": "Difficult";
return { pairs, report: pairs.map(([k, v]) => k + ": " + v).join("\n") + "\nReading level: " + level};});
defA("letterSum", [], t => { let sum = 0; const rows = [];
for (const w of wordList(t)) { let ws = 0;
for (const c of chars(w.toLowerCase())) { const i = az.indexOf(stripMarks(c)); if (i > -1) ws += i + 1;}
sum += ws; rows.push(w + " = " + ws);}
return { pairs: [["Letter sum (a=1 … z=26)", sum], ["Words", rows.length]],
report: "Total: " + sum + (rows.length? "\n" + rows.join("\n"): "")};});
defA("palindrome", [["ignoreCase", "Ignore case", "checkbox", true],
["ignoreNonAlnum", "Ignore spaces/punctuation", "checkbox", true]],
(t, o) => { let s = t; if (o.ignoreNonAlnum) s = s.replace(/[^\p{L}\p{N}]/gu, "");
if (o.ignoreCase) s = s.toLowerCase(); s = stripMarks(s);
const c = chars(s), ok = c.join("") === c.slice().reverse().join("") && c.length > 0;
return { pairs: [["Palindrome", ok? "Yes": "No"], ["Checked text", s || "(empty)"]],
report: ok? "Yes — this text reads the same backwards.": "No — this text is not a palindrome."};});
defA("wordFrequency", [["top", "Show top", "number", 25]],
(t, o) => { const rows = freq(wordList(t).map(w => w.toLowerCase()));
const total = rows.reduce((a, [, n]) => a + n, 0);
const shown = rows.slice(0, clampInt(o.top, 25, 1, 1000));
return { pairs: [["Total words", total], ["Unique words", rows.length],
["Most frequent", rows.length? rows[0][0] + " (" + rows[0][1] + ")": "—"]],
report: shown.map(([w, n]) => w + ": " + n + " (" + fmt(total? n / total * 100: 0) + "%)").join("\n")};});
defA("structure", [], t => { const s = basicStats(t);
const lineLens = s.lines.map(x => chars(x).length);
const pairs = [["Paragraphs", s.paras.length], ["Sentences", s.sents.length],
["Words", s.words.length], ["Lines", s.lines.length],
["Avg words / paragraph", s.paras.length? fmt(s.words.length / s.paras.length): 0],
["Avg words / sentence", fmt(s.avgSent)], ["Avg chars / line",
lineLens.length? fmt(lineLens.reduce((a, b) => a + b, 0) / lineLens.length): 0]];
const report = s.paras.map((p, i) => "Paragraph " + (i + 1) + ": " +
sentencesOf(p).length + " sentence(s), " + wordList(p).length + " word(s)").join("\n");
return { pairs, report: report || "No text."};});

/* ---------------- generator engine ---------------- */
const GENERATORS = {};
function defG(name, opts, run) { GENERATORS[name] = { opts: opts || [], run};}
function runGenerator(name, opts) {
const e = GENERATORS[name];
if (!e) throw new Error("Unknown generator: " + name);
const o = withDefaults(e, opts || {});
return e.run(o, o._rng || Math.random);
}
const LOREM = ("lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore " +
"et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo " +
"consequat duis aute irure in reprehenderit voluptate velit esse cillum fugiat nulla pariatur excepteur sint " +
"occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum perspiciatis unde omnis " +
"iste natus error voluptatem accusantium doloremque laudantium totam rem aperiam eaque ipsa quae ab illo inventore " +
"veritatis quasi architecto beatae vitae dicta explicabo nemo enim ipsam voluptatem quia voluptas aspernatur odit").split(" ");
function makeSentence(bank, rng, min, max) {
const n = min + Math.floor(rng() * (max - min + 1)), w = [];
for (let i = 0; i < n; i++) w.push(bank[Math.floor(rng() * bank.length)]);
const s = w.join(" ");
return s[0].toUpperCase() + s.slice(1) + ".";
}
function makeParagraph(bank, rng) {
const n = 3 + Math.floor(rng() * 4);
return Array.from({ length: n}, () => makeSentence(bank, rng, 6, 16)).join(" ");
}
defG("lorem", [["unit", "Generate", "select", "paragraphs",
[["paragraphs", "Paragraphs"], ["sentences", "Sentences"], ["words", "Words"]]],
["count", "Count", "number", 3], ["startLorem", "Start with “Lorem ipsum…”", "checkbox", true]],
(o, rng) => { const n = clampInt(o.count, 3, 1, 10000);
if (o.unit === "words") { const w = [];
if (o.startLorem) w.push("Lorem", "ipsum", "dolor", "sit", "amet");
while (w.length < n) w.push(LOREM[Math.floor(rng() * LOREM.length)]);
return w.slice(0, n).join(" ");}
if (o.unit === "sentences") { const s = Array.from({ length: n}, () => makeSentence(LOREM, rng, 6, 16));
if (o.startLorem && s.length) s[0] = "Lorem ipsum dolor sit amet, consectetur adipiscing elit.";
return s.join(" ");}
const p = Array.from({ length: n}, () => makeParagraph(LOREM, rng));
if (o.startLorem && p.length) p[0] = "Lorem ipsum dolor sit amet, consectetur adipiscing elit. " + p[0];
return p.join("\n\n");});
const FAKE_FIRST = "James Mary John Patricia Robert Jennifer Michael Linda William Elizabeth David Barbara Richard Susan Joseph Jessica Thomas Sarah Charles Karen Daniel Nancy Matthew Lisa Donald Betty Mark Margaret Steven Sandra Paul Ashley Andrew Kimberly Joshua Emily Kenneth Michelle Kevin Dorothy Brian Amanda George Melissa Timothy Deborah Ronald Stephanie Anthony Rebecca Ryan Sharon Jacob Laura Gary Cynthia Nicholas Kathleen Eric Amy Jonathan Angela Stephen Shirley Larry Anna Justin Brenda Scott Pamela Frank Emma Benjamin Nicole Samuel Helen Gregory Samantha Alexander Katherine Patrick Christine Jack Debra Dennis Rachel Jerry Carolyn Tyler Maria Aaron Olivia Jose Heather Nathan Diane Adam Julie Kyle Joyce Noah Virginia Ethan Kelly Juan Christina".split(" ");
const FAKE_LAST = "Smith Johnson Williams Brown Jones Garcia Miller Davis Rodriguez Martinez Hernandez Lopez Gonzalez Wilson Anderson Thomas Taylor Moore Jackson Martin Lee Perez Thompson White Harris Sanchez Clark Ramirez Lewis Robinson Walker Young Allen King Wright Scott Torres Nguyen Hill Flores Green Adams Nelson Baker Hall Rivera Campbell Mitchell Carter Roberts".split(" ");
const FAKE_BANK = ("the quick brown fox jumps over a lazy dog while bright stars shine above quiet rivers and " +
"gentle winds move through green fields near old stone bridges where travelers rest and stories begin under " +
"silver moons beside warm fires with good friends sharing bread music laughter and plans for tomorrow").split(" ");
defG("fakeText", [["mode", "Generate", "select", "paragraphs",
[["paragraphs", "Fake paragraphs"], ["sentences", "Fake sentences"], ["profile", "Fake profile"]]],
["count", "Count", "number", 3]],
(o, rng) => { const n = clampInt(o.count, 3, 1, 1000);
if (o.mode === "profile") return Array.from({ length: n}, () => {
const first = FAKE_FIRST[Math.floor(rng() * FAKE_FIRST.length)];
const last = FAKE_LAST[Math.floor(rng() * FAKE_LAST.length)];
const num = 100 + Math.floor(rng() * 900);
return "Name: " + first + " " + last + "\nEmail: " + first.toLowerCase() + "." +
last.toLowerCase() + num + "@example.com\nUsername: " + first.toLowerCase() + num +
"\nPhone: +1-555-" + String(100 + Math.floor(rng() * 900)) + "-" + String(1000 + Math.floor(rng() * 9000));
}).join("\n\n");
if (o.mode === "sentences") return Array.from({ length: n}, () => makeSentence(FAKE_BANK, rng, 7, 18)).join(" ");
return Array.from({ length: n}, () => makeParagraph(FAKE_BANK, rng)).join("\n\n");});
defG("certainLength", [["length", "Exact length (characters)", "number", 200],
["source", "Fill with", "select", "lorem", [["lorem", "Lorem ipsum"], ["alphabet", "Alphabet"], ["pattern", "Custom pattern"]]],
["pattern", "Custom pattern", "text", "abc "]],
(o, rng) => { const n = clampInt(o.length, 200, 0, 1000000);
let base = o.source === "alphabet"? az + AZ + DG + " "
: o.source === "pattern"? (o.pattern || "x")
: LOREM.join(" ") + " ";
let out = "";
while (chars(out).length < n) out += base;
return chars(out).slice(0, n).join("");});

/* ---------------- diff / regex / reader (pure) ---------------- */
function diffLines(a, b) {
const A = a === ""? []: L(a), B = b === ""? []: L(b);
if (A.length * B.length > 4000000) { /* set-based fallback for huge inputs */
const setB = new Map(), setA = new Map();
B.forEach(x => setB.set(x, (setB.get(x) || 0) + 1));
A.forEach(x => setA.set(x, (setA.get(x) || 0) + 1));
const out = [], rows = []; let added = 0, removed = 0, common = 0;
A.forEach((x, ai) => { if ((setB.get(x) || 0) > 0) { setB.set(x, setB.get(x) - 1); common++;
out.push(" " + x); rows.push({ type: " ", text: x, aLine: ai + 1, bLine: null }); }
else { removed++; out.push("- " + x); rows.push({ type: "-", text: x, aLine: ai + 1, bLine: null }); }});
B.forEach((x, bi) => { if ((setA.get(x) || 0) > 0) setA.set(x, setA.get(x) - 1);
else { added++; out.push("+ " + x); rows.push({ type: "+", text: x, aLine: null, bLine: bi + 1 }); }});
return { output: J(out), added, removed, common, rows };
}
const m = A.length, n = B.length;
const dp = Array.from({ length: m + 1}, () => new Uint32Array(n + 1));
for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--)
dp[i][j] = A[i] === B[j]? dp[i + 1][j + 1] + 1: Math.max(dp[i + 1][j], dp[i][j + 1]);
const out = [], rows = []; let i = 0, j = 0, added = 0, removed = 0, common = 0;
while (i < m && j < n) {
if (A[i] === B[j]) { out.push(" " + A[i]); rows.push({ type: " ", text: A[i], aLine: i + 1, bLine: j + 1 }); common++; i++; j++;}
else if (dp[i + 1][j] >= dp[i][j + 1]) { out.push("- " + A[i]); rows.push({ type: "-", text: A[i], aLine: i + 1, bLine: null }); removed++; i++;}
else { out.push("+ " + B[j]); rows.push({ type: "+", text: B[j], aLine: null, bLine: j + 1 }); added++; j++;}
}
while (i < m) { out.push("- " + A[i]); rows.push({ type: "-", text: A[i], aLine: i + 1, bLine: null }); removed++; i++;}
while (j < n) { out.push("+ " + B[j]); rows.push({ type: "+", text: B[j], aLine: null, bLine: j + 1 }); added++; j++;}
return { output: J(out), added, removed, common, rows };
}
function csvDiff(a, b) {
const rowsA = L(a).filter(x => x.trim()), rowsB = L(b).filter(x => x.trim());
const count = rows => { const m = new Map(); rows.forEach(r => m.set(r, (m.get(r) || 0) + 1)); return m;};
const ca = count(rowsA), cb = count(rowsB), onlyA = [], onlyB = []; let common = 0;
for (const [r, n] of ca) { const d = n - (cb.get(r) || 0);
if (d > 0) for (let k = 0; k < d; k++) onlyA.push(r); common += Math.min(n, cb.get(r) || 0);}
for (const [r, n] of cb) { const d = n - (ca.get(r) || 0);
if (d > 0) for (let k = 0; k < d; k++) onlyB.push(r);}
const output = ["Rows only in A (" + onlyA.length + "):",...onlyA, "",
"Rows only in B (" + onlyB.length + "):",...onlyB].join("\n");
const rows = [...onlyA.map(text => ({ type: "-", text, aLine: null, bLine: null })),
...onlyB.map(text => ({ type: "+", text, aLine: null, bLine: null }))];
return { output, added: onlyB.length, removed: onlyA.length, common, rows };
}
function regexRun(pattern, flags, text, mode) {
const re = makeRe(pattern, flags);
const src = String(text);
const found = [...src.matchAll(re)];
const list = found.map(m => m[0]);
const details = found.map(m => ({ match: m[0], index: m.index,
groups: m.slice(1).map(g => g === undefined ? null : g),
named: m.groups ? Object.assign({}, m.groups) : {} }));
let output;
if (mode === "extract") output = J(list);
else if (mode === "highlight") output = src.replace(re, m => "\u3010" + m + "\u3011");
else {
output = (found.length ? "Match found: yes" : "Match found: no") +
"\nMatches: " + found.length;
details.forEach((d, i) => {
output += "\n" + (i + 1) + ". " + JSON.stringify(d.match) + " at index " + d.index;
d.groups.forEach((g, gi) => { output += "\n   $" + (gi + 1) + ": " +
(g === null ? "(no match)" : JSON.stringify(g)); });
for (const name of Object.keys(d.named))
output += "\n   <" + name + ">: " + JSON.stringify(d.named[name]);
});
}
return { count: found.length, matches: list, details, output };
}
const readerWords = t => String(t).split(/\s+/).filter(Boolean);
const calcWpm = (words, seconds) => seconds > 0? Math.round(words / (seconds / 60)): 0;

/* ---------------- browser UI ---------------- */
const DEFAULT_EXAMPLE = "The quick brown fox jumps over the lazy dog.\nPack my box with five dozen liquor jugs.";
function controlValue(ctrl, type) {
  if (!ctrl) return "";
  if (type === "checkbox") {
    if (typeof ctrl.checked === "boolean") return ctrl.checked;
    const inner = ctrl.querySelector && ctrl.querySelector('input[type="checkbox"]');
    return inner ? inner.checked : false;
  }
  if (ctrl.value !== undefined) return ctrl.value;
  const inner = ctrl.querySelector && ctrl.querySelector("input,select,textarea");
  return inner ? inner.value : "";
}
function setControlValue(ctrl, type, value) {
  if (!ctrl || value === undefined) return;
  if (type === "checkbox") {
    if (typeof ctrl.checked === "boolean") { ctrl.checked = !!value; return; }
    const inner = ctrl.querySelector && ctrl.querySelector('input[type="checkbox"]');
    if (inner) inner.checked = !!value;
    return;
  }
  if (ctrl.value !== undefined) { ctrl.value = value; return; }
  const inner = ctrl.querySelector && ctrl.querySelector("input,select,textarea");
  if (inner) inner.value = value;
}
function buildControls(TB, opts, preset) {
  const fields = [], controls = [], bound = [];
  for (const [key, label, type, dflt, options] of opts || []) {
    let ctrl;
    const initial = preset && preset[key] !== undefined ? preset[key] : dflt;
    if (type === "select") ctrl = TB.select((options || []).map(o =>
      Array.isArray(o) ? { value: o[0], label: o[1] } : { value: o, label: o }));
    else if (type === "number") ctrl = TB.number(initial, 1);
    else if (type === "checkbox") ctrl = TB.checkbox(label, !!initial);
    else if (type === "textarea") ctrl = TB.textarea("", 3);
    else ctrl = TB.input("text", "");
    if (type !== "checkbox") setControlValue(ctrl, type, initial);
    controls.push(ctrl);
    bound.push([key, type, ctrl]);
    fields.push(type === "checkbox" ? ctrl : TB.field(label, ctrl));
  }
  return { fields, controls, read() {
    const o = {};
    for (const [key, type, ctrl] of bound) o[key] = controlValue(ctrl, type);
    return o;
  } };
}
function clearEl(el) { while (el && el.firstChild) el.removeChild(el.firstChild); }

const DIFF_BG = { "+": "rgba(46,160,67,.16)", "-": "rgba(248,81,73,.16)", " ": "transparent" };
const DIFF_BG_STRONG = { "+": "rgba(46,160,67,.45)", "-": "rgba(248,81,73,.45)" };
function diffSegments(text, other) {
  const a = chars(text), b = chars(other);
  let pre = 0;
  while (pre < a.length && pre < b.length && a[pre] === b[pre]) pre++;
  let suf = 0;
  while (suf < a.length - pre && suf < b.length - pre &&
         a[a.length - 1 - suf] === b[b.length - 1 - suf]) suf++;
  return [a.slice(0, pre).join(""), a.slice(pre, a.length - suf).join(""),
          suf ? a.slice(a.length - suf).join("") : ""];
}
function renderDiff(TB, wrap, rows) {
  clearEl(wrap);
  const box = TB.el("div", { class: "tb-diff",
    style: "font-family:ui-monospace,Menlo,Consolas,monospace;font-size:.9em;" +
      "border:1px solid rgba(128,128,128,.4);border-radius:8px;overflow:auto;" +
      "max-height:60vh;margin:8px 0" }, []);
  const shown = rows.slice(0, 2000);
  shown.forEach((row, i) => {
    const pair = row.type === "-" && shown[i + 1] && shown[i + 1].type === "+" ? shown[i + 1].text
      : row.type === "+" && shown[i - 1] && shown[i - 1].type === "-" ? shown[i - 1].text : null;
    const nums = (row.aLine == null ? "" : row.aLine) + " " + (row.bLine == null ? "" : row.bLine);
    const kids = [TB.el("span", { text: row.type + " ",
      style: "opacity:.75;user-select:none" }, []),
      TB.el("span", { text: nums.padStart(7) + "  ",
        style: "opacity:.55;user-select:none;font-size:.85em" }, [])];
    if (pair !== null && row.text !== pair) {
      const [pre, mid, suf] = diffSegments(row.text, pair);
      if (pre) kids.push(TB.el("span", { text: pre }, []));
      if (mid) kids.push(TB.el("span", { text: mid,
        style: "background:" + DIFF_BG_STRONG[row.type] + ";border-radius:3px" }, []));
      if (suf) kids.push(TB.el("span", { text: suf }, []));
      if (!pre && !mid && !suf) kids.push(TB.el("span", { text: " " }, []));
    } else {
      kids.push(TB.el("span", { text: row.text || " " }, []));
    }
    box.appendChild(TB.el("div", {
      style: "background:" + DIFF_BG[row.type] + ";padding:1px 8px;white-space:pre-wrap;" +
        "word-break:break-word" }, kids));
  });
  if (!rows.length) box.appendChild(TB.el("div",
    { text: "No lines to compare.", style: "padding:8px;opacity:.7" }, []));
  wrap.appendChild(box);
  if (rows.length > shown.length)
    wrap.appendChild(TB.note("Showing the first " + shown.length + " of " +
      rows.length + " diff lines; the full text result is below."));
}
const GROUP_COLORS = ["rgba(255,193,7,.55)", "rgba(33,150,243,.4)", "rgba(156,39,176,.35)",
  "rgba(0,150,136,.4)", "rgba(255,87,34,.4)", "rgba(63,81,181,.4)"];
function renderRegex(TB, wrap, text, details) {
  clearEl(wrap);
  const box = TB.el("div", { class: "tb-regex-preview",
    style: "white-space:pre-wrap;word-break:break-word;border:1px solid rgba(128,128,128,.4);" +
      "border-radius:8px;padding:10px;margin:8px 0;line-height:1.6" }, []);
  let pos = 0;
  details.slice(0, 500).forEach((d, i) => {
    if (d.index > pos) box.appendChild(TB.el("span", { text: text.slice(pos, d.index) }, []));
    box.appendChild(TB.el("mark", { text: d.match || "∅",
      title: "Match " + (i + 1) + " at index " + d.index,
      style: "background:" + GROUP_COLORS[i % 2 ? 1 : 0] + ";color:inherit;" +
        "border-radius:3px;padding:0 1px" }, []));
    pos = d.index + d.match.length;
  });
  if (pos < text.length) box.appendChild(TB.el("span", { text: text.slice(pos) }, []));
  if (!text) box.appendChild(TB.el("span", { text: "Type some text to test against.",
    style: "opacity:.7" }, []));
  wrap.appendChild(box);
  details.slice(0, 100).forEach((d, i) => {
    if (!d.groups.length && !Object.keys(d.named).length) return;
    const kids = [TB.el("span", { text: "#" + (i + 1) + " " }, [])];
    d.groups.forEach((g, gi) => kids.push(TB.el("span", {
      text: "$" + (gi + 1) + ": " + (g === null ? "(no match)" : g),
      style: "background:" + GROUP_COLORS[(gi + 2) % GROUP_COLORS.length] +
        ";border-radius:4px;padding:1px 6px;margin-right:6px" }, [])));
    for (const name of Object.keys(d.named)) kids.push(TB.el("span", {
      text: "<" + name + ">: " + d.named[name],
      style: "background:" + GROUP_COLORS[3] + ";border-radius:4px;padding:1px 6px;margin-right:6px" }, []));
    wrap.appendChild(TB.el("div", { style: "margin:4px 0;word-break:break-word" }, kids));
  });
  if (details.length > 500)
    wrap.appendChild(TB.note("Highlighting the first 500 of " + details.length + " matches."));
}

function mount(root, tool) {
  const TB = window.TB;
  const cfg = (tool && tool.config) || {};
  const engine = (tool && tool.engine) || "transform";
  const add = el => { if (el) root.appendChild(el); return el; };
  const example = cfg.example || DEFAULT_EXAMPLE;

  if (engine === "styles") {
    const input = add(TB.field("Your text", TB.textarea("Type something…", 3)));
    const ta = input.querySelector ? input.querySelector("textarea") || input : input;
    setControlValue(ta, "text", cfg.example || "fancy text");
    add(TB.note("Tap a style to copy it."));
    const out = TB.output(); add(out.root);
    const list = add(TB.el("div", { class: "tb-style-list" }, []));
    const ordered = cfg.style && STYLE_MAP[cfg.style]
      ? [STYLE_MAP[cfg.style], ...STYLES.map(s => STYLE_MAP[s[0]]).filter(s => s.id !== cfg.style)]
      : STYLES.map(s => STYLE_MAP[s[0]]);
    const previews = ordered.map(style => {
      const preview = TB.el("span", { class: "tb-style-preview", text: "" }, []);
      const btn = TB.el("button", { type: "button", class: "tb-style",
        style: "display:block;width:100%;text-align:left;margin:0 0 8px",
        on: { click: () => TB.copy(preview.textContent, btn) } },
        [preview, TB.el("span", { class: "tb-style-name", text: " — " + style.label }, [])]);
      list.appendChild(btn);
      return { style, preview };
    });
    const update = () => {
      const text = controlValue(ta, "text") || "fancy text";
      for (const p of previews) p.preview.textContent = p.style.fn(text);
      out.set(previews.length ? previews[0].preview.textContent : "");
    };
    TB.onInput([ta], update);
    return;
  }

  if (engine === "generator") {
    const entry = GENERATORS[cfg.fn];
    if (!entry) { add(TB.note("Unknown generator.")); return; }
    const built = buildControls(TB, entry.opts, cfg.preset);
    built.fields.forEach(add);
    const out = TB.output(); add(out.root);
    const update = () => { try { out.set(runGenerator(cfg.fn, built.read())); }
      catch (e) { out.set("Error: " + e.message); } };
    add(TB.button("Generate", update, true));
    TB.onInput(built.controls, update);
    return;
  }

  if (engine === "diff") {
    const aWrap = add(TB.field(cfg.mode === "csv" ? "CSV A" : "Original text", TB.textarea("", 8)));
    const bWrap = add(TB.field(cfg.mode === "csv" ? "CSV B" : "Changed text", TB.textarea("", 8)));
    const ta = aWrap.querySelector("textarea") || aWrap, tb = bWrap.querySelector("textarea") || bWrap;
    setControlValue(ta, "text", cfg.exampleA || "apple\nbanana\ncherry");
    setControlValue(tb, "text", cfg.exampleB || "apple\nblueberry\ncherry\ndate");
    const statsWrap = add(TB.el("div", {}, []));
    const preview = add(TB.el("div", {}, []));
    const out = TB.output(); add(out.root);
    const update = () => {
      const r = cfg.mode === "csv"
        ? csvDiff(controlValue(ta, "text"), controlValue(tb, "text"))
        : diffLines(controlValue(ta, "text"), controlValue(tb, "text"));
      clearEl(statsWrap);
      statsWrap.appendChild(TB.stats([["Added", r.added], ["Removed", r.removed], ["Common", r.common]]));
      renderDiff(TB, preview, r.rows || []);
      out.set(r.output);
    };
    TB.onInput([ta, tb], update);
    return;
  }

  if (engine === "regex") {
    const patWrap = add(TB.field("Pattern", TB.input("text", "\\b\\w+@\\w+\\.\\w+\\b")));
    const flagWrap = add(TB.field("Flags", TB.input("text", "gi")));
    const textWrap = add(TB.field("Text", TB.textarea("", 8)));
    const pat = patWrap.querySelector("input") || patWrap;
    const flags = flagWrap.querySelector("input") || flagWrap;
    const ta = textWrap.querySelector("textarea") || textWrap;
    setControlValue(pat, "text", cfg.pattern || "\\b\\w{5,}\\b");
    setControlValue(flags, "text", cfg.flags || "gi");
    setControlValue(ta, "text", example);
    const statsWrap = add(TB.el("div", {}, []));
    const preview = add(TB.el("div", {}, []));
    const out = TB.output(); add(out.root);
    const update = () => {
      try {
        const text = controlValue(ta, "text");
        const r = regexRun(controlValue(pat, "text"), controlValue(flags, "text"),
          text, cfg.mode || "test");
        clearEl(statsWrap);
        statsWrap.appendChild(TB.stats([["Matches", r.count]]));
        renderRegex(TB, preview, text, r.details || []);
        out.set(r.output);
      } catch (e) { clearEl(preview); out.set("Error: " + e.message); }
    };
    TB.onInput([pat, flags, ta], update);
    return;
  }

  if (engine === "reader") {
    const textWrap = add(TB.field(cfg.mode === "test" ? "Passage to read" : "Text to read",
      TB.textarea("", 6)));
    const ta = textWrap.querySelector("textarea") || textWrap;
    setControlValue(ta, "text", cfg.example ||
      "Reading quickly is a skill that improves with practice. Keep your eyes moving forward, " +
      "avoid going back over words you already read, and let groups of words come to you at once.");
    const statsWrap = add(TB.el("div", {}, []));
    if (cfg.mode === "test") {
      add(TB.note("Press Start, read the passage, then press Finish to see your speed."));
      let started = 0;
      const startBtn = TB.button("Start", () => { started = Date.now();
        clearEl(statsWrap); statsWrap.appendChild(TB.stats([["Status", "Reading…"]])); }, true);
      const finishBtn = TB.button("Finish", () => {
        if (!started) return;
        const seconds = (Date.now() - started) / 1000;
        const words = readerWords(controlValue(ta, "text")).length;
        clearEl(statsWrap);
        statsWrap.appendChild(TB.stats([["Words", words], ["Time (s)", fmt(seconds)],
          ["Speed (words/min)", calcWpm(words, seconds)]]));
        started = 0;
      });
      add(TB.row(startBtn, finishBtn));
      return;
    }
    const wpmWrap = add(TB.field("Words per minute", TB.number(300, 10)));
    const wpm = wpmWrap.querySelector("input") || wpmWrap;
    const display = add(TB.el("div", { class: "tb-reader-word",
      style: "font-size:2rem;text-align:center;padding:1rem 0;min-height:3rem", text: "—" }, []));
    let words = [], idx = 0, timer = null;
    const stop = () => { if (timer) { clearInterval(timer); timer = null; } };
    const show = () => { display.textContent = words[idx] || "Done";
      clearEl(statsWrap);
      statsWrap.appendChild(TB.stats([["Word", Math.min(idx + 1, words.length) + " / " + words.length]])); };
    const play = TB.button("Play / Pause", () => {
      if (timer) { stop(); return; }
      words = readerWords(controlValue(ta, "text"));
      if (idx >= words.length) idx = 0;
      const delay = Math.max(30, 60000 / Math.max(30, num(controlValue(wpm, "number"), 300)));
      show();
      timer = setInterval(() => { idx++;
        if (idx >= words.length) { stop(); display.textContent = "Done"; return; } show(); }, delay);
    }, true);
    const restart = TB.button("Restart", () => { stop(); idx = 0;
      words = readerWords(controlValue(ta, "text")); show(); });
    add(TB.row(play, restart));
    return;
  }

  if (engine === "analyzer") {
    const entry = ANALYZERS[cfg.fn];
    if (!entry) { add(TB.note("Unknown analyzer.")); return; }
    const textWrap = add(TB.field("Your text", TB.textarea("", 8)));
    const ta = textWrap.querySelector("textarea") || textWrap;
    setControlValue(ta, "text", example);
    const built = buildControls(TB, entry.opts, cfg.preset);
    built.fields.forEach(add);
    const statsWrap = add(TB.el("div", {}, []));
    const out = TB.output(); add(out.root);
    const update = () => {
      try {
        const r = runAnalyzer(cfg.fn, controlValue(ta, "text"), built.read());
        clearEl(statsWrap);
        statsWrap.appendChild(TB.stats(r.pairs));
        out.set(r.report);
      } catch (e) { out.set("Error: " + e.message); }
    };
    TB.onInput([ta, ...built.controls], update);
    return;
  }

  /* default: transform */
  const entry = TRANSFORMS[cfg.fn];
  if (!entry) { add(TB.note("Unknown tool.")); return; }
  const textWrap = add(TB.field("Your text", TB.textarea("", 8)));
  const ta = textWrap.querySelector("textarea") || textWrap;
  setControlValue(ta, "text", example);
  const built = buildControls(TB, entry.opts, cfg.preset);
  built.fields.forEach(add);
  const out = TB.output(); add(out.root);
  const update = () => {
    try { out.set(runTransform(cfg.fn, controlValue(ta, "text"), built.read())); }
    catch (e) { out.set("Error: " + e.message); }
  };
  if (cfg.random) add(TB.button("Regenerate", update, true));
  TB.onInput([ta, ...built.controls], update);
}

const api = { TRANSFORMS, runTransform, ANALYZERS, runAnalyzer, GENERATORS, runGenerator,
  STYLES, applyStyle, diffLines, csvDiff, regexRun, readerWords, calcWpm, mount,
  listOp, removeAnsiCodes, caesarCipher, vigenereCipher, xorCipher };
if (typeof window !== "undefined") {
  window.ToolFamilies = window.ToolFamilies || {};
  window.ToolFamilies.text = { mount };
}
if (typeof module !== "undefined" && module.exports) module.exports = api;
})();

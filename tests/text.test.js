"use strict";
/* Node tests for the TEXT family: node app/tests/text.test.js */
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const m = require(path.join(__dirname, "..", "static", "families", "text.js"));

let passed = 0;
function eq(actual, expected, label) {
assert.deepStrictEqual(actual, expected, label + "\n actual: " + JSON.stringify(actual) +
"\n expected: " + JSON.stringify(expected));
passed++;
}
function ok(cond, label) { assert.ok(cond, label); passed++;}
function seeded(seed) {
let a = seed >>> 0;
return function () {
a |= 0; a = (a + 0x6D2B79F5) | 0;
let t = Math.imul(a ^ (a >>> 15), 1 | a);
t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
}
const T = (fn, text, opts) => m.runTransform(fn, text, opts);

/* ---- case ---- */
eq(T("caseMode", "hello world", { mode: "upper"}), "HELLO WORLD", "upper");
eq(T("caseMode", "HELLO WORLD", { mode: "lower"}), "hello world", "lower");
eq(T("caseMode", "the lord of the rings", { mode: "title"}), "The Lord of the Rings", "title minor words");
eq(T("caseMode", "the lord of the rings", { mode: "proper"}), "The Lord Of The Rings", "proper");
eq(T("caseMode", "hello WORLD. bye NOW", { mode: "sentence"}), "Hello world. Bye now", "sentence");
eq(T("caseMode", "Hello World", { mode: "invert"}), "hELLO wORLD", "invert");
eq(T("caseMode", "abcd", { mode: "alternating"}), "aBcD", "alternating");
eq(T("caseMode", "hello brave world", { mode: "camel"}), "helloBraveWorld", "camel");
eq(T("caseMode", "hello brave world", { mode: "pascal"}), "HelloBraveWorld", "pascal");
eq(T("caseMode", "hello brave world", { mode: "snake"}), "hello_brave_world", "snake");
eq(T("caseMode", "hello brave world", { mode: "kebab"}), "hello-brave-world", "kebab");
eq(T("caseMode", "hello brave world", { mode: "constant"}), "HELLO_BRAVE_WORLD", "constant");

/* ---- reverse / sort / shuffle ---- */
eq(T("reverseText", "abc"), "cba", "reverseText");
eq(T("reverseWords", "one two three"), "three two one", "reverseWords");
eq(T("reverseSentences", "First one. Second one."), "Second one. First one.", "reverseSentences");
eq(T("reverseParagraphs", "A para.\n\nB para."), "B para.\n\nA para.", "reverseParagraphs");
eq(T("reverseLineLetters", "abc\ndef"), "cba\nfed", "reverseLineLetters");
eq(T("reverseLineWords", "one two\nthree four"), "two one\nfour three", "reverseLineWords");
eq(T("sortLines", "banana\napple\ncherry"), "apple\nbanana\ncherry", "sortLines");
eq(T("sortLines", "banana\napple\ncherry", { dir: "desc"}), "cherry\nbanana\napple", "sortLines desc");
eq(T("sortLines", "10\n2\n30", { by: "numeric"}), "2\n10\n30", "sortLines numeric");
eq(T("sortLines", "ccc\na\nbb", { by: "length"}), "a\nbb\nccc", "sortLines length");
eq(T("sortWords", "banana apple cherry"), "apple banana cherry", "sortWords");
eq(T("sortLettersInWords", "banana cab"), "aaabnn abc", "sortLettersInWords");
eq(T("sortSymbols", "!@#"), "!#@", "sortSymbols");
eq(T("sortSentences", "Zebras run. Apples fall."), "Apples fall. Zebras run.", "sortSentences");
eq(T("sortParagraphs", "Banana text.\n\nApple text."), "Apple text.\n\nBanana text.", "sortParagraphs");
const shuffled = T("shuffleLines", "a\nb\nc\nd\ne", { _rng: seeded(7)}).split("\n").sort().join(",");
eq(shuffled, "a,b,c,d,e", "shuffleLines keeps all lines");
eq(T("shuffleWords", "a b c d", { _rng: seeded(3)}).split(" ").sort().join(" "), "a b c d", "shuffleWords keeps words");
eq(T("scrambleWords", "hello world", { _rng: seeded(5)}).split(" ").map(w => [...w].sort().join("")).join(" "),
"ehllo dlorw", "scrambleWords keeps letters");
eq(T("swapLettersInWords", "abcd ef"), "badc fe", "swapLetters adjacent");
eq(T("swapLettersInWords", "abcd", { mode: "ends"}), "dbca", "swapLetters ends");
eq(T("swapWordPairs", "one two three four"), "two one four three", "swapWordPairs");
eq(T("swapWordPairs", "cats and dogs", { a: "cats", b: "dogs"}), "dogs and cats", "swapWordPairs named");

/* ---- lines & lists ---- */
eq(T("dedupeLines", "a\nb\na\nc\nb"), "a\nb\nc", "dedupeLines");
eq(T("dedupeLines", "Apple\napple", { caseInsensitive: true}), "Apple", "dedupeLines ci");
eq(T("dedupeWords", "the cat and the dog"), "the cat and dog", "dedupeWords");
eq(T("removeEmptyLines", "a\n\nb\n \nc"), "a\nb\nc", "removeEmptyLines");
eq(T("trimText", " hi ", { mode: "both"}), "hi", "trim both");
eq(T("trimText", " a \n b ", { mode: "lines"}), "a\nb", "trim lines");
eq(T("whitespaceCleaner", "a b \n\n\n\n c d ", { maxBlank: 1}), "a b\n\nc d", "whitespaceCleaner");
eq(T("removeLineBreaks", "a\nb\nc", { joiner: " "}), "a b c", "removeLineBreaks");
eq(T("replaceLineBreaks", "a\nb", { with: ", "}), "a, b", "replaceLineBreaks");
eq(T("normalizeLineBreaks", "a\r\nb\n\n\n\nc"), "a\nb\n\nc", "normalizeLineBreaks");
eq(T("addLineBreaks", "abcdefghij", { mode: "chars", n: 3}), "abc\ndef\nghi\nj", "addLineBreaks chars");
eq(T("addLineBreaks", "One. Two. Three.", { mode: "sentence"}), "One.\nTwo.\nThree.", "addLineBreaks sentence");
eq(T("fancifyLineBreaks", "A.\n\nB.", { symbol: "***"}), "A.\n\n***\n\nB.", "fancifyLineBreaks");
eq(T("fixParagraphDistance", "A.\nB.\n\n\n\nC."), "A.\nB.\n\nC.", "fixParagraphDistance");
eq(T("enumerateLines", "a\nb", { template: "{n}. ", start: 1}), "1. a\n2. b", "enumerateLines");
eq(T("removeLineNumbers", "1. a\n2) b\n3: c"), "a\nb\nc", "removeLineNumbers");
eq(T("indentText", "a\nb", { amount: 2 }), "\u0020\u0020a\n\u0020\u0020b", "indentText");
eq(T("unindentText", " a\n b", { amount: 4}), "a\nb", "unindentText");
eq(T("prefixLines", "a\nb", { prefix: "- "}), "- a\n- b", "prefixLines");
eq(T("suffixLines", "a\nb", { suffix: ";"}), "a;\nb;", "suffixLines");
eq(T("prefixSuffixLines", "a", { prefix: "[", suffix: "]"}), "[a]", "prefixSuffixLines");
eq(T("prefixWords", "hello world", { prefix: "#"}), "#hello #world", "prefixWords");
eq(T("suffixWords", "hello world", { suffix: "!"}), "hello! world!", "suffixWords");
eq(T("removePrefixLines", "- a\n- b", { prefix: "- "}), "a\nb", "removePrefixLines");
eq(T("removeSuffixLines", "a;\nb;", { suffix: ";"}), "a\nb", "removeSuffixLines");
eq(T("removePrefixWords", "#a #b", { prefix: "#"}), "a b", "removePrefixWords");
eq(T("removeSuffixWords", "a! b!", { suffix: "!"}), "a b", "removeSuffixWords");
eq(T("removePrefixText", "Hello, world", { prefix: "Hello, "}), "world", "removePrefixText");
eq(T("quoteLines", "a\nb"), "\"a\"\n\"b\"", "quoteLines");
eq(T("unquoteLines", "\"a\"\n'b'"), "a\nb", "unquoteLines");
eq(T("quoteText", "hi"), "\"hi\"", "quoteText");
eq(T("quoteWords", "hi there"), "\"hi\" \"there\"", "quoteWords");
eq(T("wrapWords", "hi there", { before: "[", after: "]"}), "[hi] [there]", "wrapWords");
eq(T("symbolsAroundLetters", "ab", { before: "·", after: "·"}), "·a··b·", "symbolsAroundLetters");
eq(T("insertBetweenLetters", "hi yo", { symbol: "-"}), "h-i y-o", "insertBetweenLetters");
eq(T("joinLines", "a\nb\nc", { sep: ", "}), "a, b, c", "joinLines");
eq(T("splitText", "a,b,c", { sep: ","}), "a\nb\nc", "splitText");
eq(T("commaToColumn", "a, b, c"), "a\nb\nc", "commaToColumn");
eq(T("spacesToNewlines", "a b c"), "a\nb\nc", "spacesToNewlines");
eq(T("newlinesToSpaces", "a\nb"), "a b", "newlinesToSpaces");
eq(T("spacesToTabs", "\u0020\u0020\u0020\u0020a", { width: 4 }), "\ta", "spacesToTabs");
eq(T("tabsToSpaces", "\ta", { width: 2 }), "\u0020\u0020a", "tabsToSpaces");
eq(T("commasToSpaces", "a,b,c"), "a b c", "commasToSpaces");
eq(T("spacesToCommas", "a b c"), "a, b, c", "spacesToCommas");
eq(T("replaceCommas", "a,b", { with: ";"}), "a;b", "replaceCommas");
eq(T("replaceSpaces", "a b", { with: "_"}), "a_b", "replaceSpaces");
eq(T("extractColumn", "name,age\nAna,30\nBob,25", { index: 2}), "age\n30\n25", "extractColumn");
eq(T("swapColumns", "a,b,c\nd,e,f", { delimiter: "comma", a: 1, b: 3}), "c,b,a\nf,e,d", "swapColumns");
eq(T("textToColumns", "a\nbb\nccc\ndddd", { columns: 2, gap: 2 }), "a\u0020\u0020\u0020ccc\nbb\u0020\u0020dddd", "textToColumns");
eq(T("columnsToText", "a\u0020\u0020c\nb\u0020\u0020d"), "a\nb\nc\nd", "columnsToText");
eq(T("filterLines", "apple\nbanana\navocado", { mode: "startsWith", query: "a"}), "apple\navocado", "filterLines");
eq(T("removeLinesMatching", "apple\nbanana", { mode: "contains", query: "apple"}), "banana", "removeLinesMatching");
eq(T("filterParagraphs", "About cats.\n\nAbout dogs.", { mode: "contains", query: "dogs"}), "About dogs.", "filterParagraphs");
eq(T("filterSentences", "Cats sleep. Dogs bark.", { mode: "contains", query: "dogs"}), "Dogs bark.", "filterSentences");
eq(T("filterWords", "a big elephant runs", { mode: "longerThan", query: "3"}), "elephant runs", "filterWords");

/* ---- clean / replace ---- */
eq(T("removePunctuation", "Hello, world!"), "Hello world", "removePunctuation");
eq(T("removeWhitespace", "a b\tc\nd"), "abcd", "removeWhitespace");
eq(T("removeLetters", "abc123"), "123", "removeLetters");
eq(T("removeVowels", "hello world"), "hll wrld", "removeVowels");
eq(T("removeConsonants", "hello"), "eo", "removeConsonants");
eq(T("removeEmojis", "hi 😀 there 🎉"), "hi there", "removeEmojis");
eq(T("removeQuotes", "\"hi\" 'there'"), "hi there", "removeQuotes");
eq(T("removeQuotesFromWords", "'hi' \"there\" ok"), "hi there ok", "removeQuotesFromWords");
eq(T("replaceSmartQuotes", "“hi” — it’s…"), "\"hi\" -- it's...", "replaceSmartQuotes");
eq(T("removeSymbolsAroundWords", "***hi***\u0020!!!yo!!!"), "hi yo", "removeSymbolsAroundWords");
eq(T("removeUnwantedChars", "h!e@l#l$o", { chars: "!@#$"}), "hello", "removeUnwantedChars");
eq(T("removeDiacritics", "café açaí"), "cafe acai", "removeDiacritics");
eq(T("removeUnicode", "hi café ☀"), "hi caf ", "removeUnicode");
eq(T("removeFancy", "𝐇𝐞𝐥𝐥𝐨"), "Hello", "removeFancy");
eq(T("replaceVowels", "hello", { with: "*"}), "h*ll*", "replaceVowels");
eq(T("replaceConsonants", "hello", { with: "*"}), "*e**o", "replaceConsonants");
eq(T("replaceLetters", "banana", { find: "a", with: "@"}), "b@n@n@", "replaceLetters");
eq(T("replaceWord", "the fox and the foxes", { find: "fox", with: "wolf"}), "the wolf and the foxes", "replaceWord");
eq(T("findReplace", "aaa", { find: "a", with: "b"}), "bbb", "findReplace plain");
eq(T("findReplace", "abc123def", { find: "(\\d+)", with: "[$1]", regex: true}), "abc[123]def", "findReplace regex");
eq(T("removeWordsList", "the cat and a dog", { words: "the, a"}), "cat and dog", "removeWordsList");
eq(T("removeSentences", "Cats sleep. Dogs bark. Birds sing.", { mode: "containing", query: "dogs"}),
"Cats sleep. Birds sing.", "removeSentences containing");
eq(T("eraseWords", "one two three four five six", { n: 3}), "one two four five", "eraseWords");
eq(T("eraseLetters", "hello world", { mode: "position", n: 2}), "hllo wrld", "eraseLetters position");
eq(T("censorWords", "the bad dog", { words: "bad"}), "the *** dog", "censorWords");
eq(T("anonymize", "John Smith", { mode: "x"}), "XXXX XXXXX", "anonymize");
eq(T("duplicateLetters", "ab", { times: 2}), "aabb", "duplicateLetters");
eq(T("duplicateVowels", "hello", { times: 2}), "heelloo", "duplicateVowels");
eq(T("duplicateConsonants", "hello", { times: 2}), "hhellllo", "duplicateConsonants");
eq(T("duplicateWords", "hi there", { times: 2}), "hi hi there there", "duplicateWords");
eq(T("duplicateSentences", "Hi there.", { times: 2}), "Hi there. Hi there.", "duplicateSentences");

/* ---- numbers ---- */
eq(T("digitsToWords", "42"), "forty-two", "digitsToWords 42");
eq(T("digitsToWords", "I have 3 apples"), "I have three apples", "digitsToWords inline");
eq(T("digitsToWords", "1205"), "one thousand two hundred five", "digitsToWords 1205");
eq(T("wordsToDigits", "forty-two apples"), "42 apples", "wordsToDigits");
eq(T("wordsToDigits", "one hundred five dogs"), "105 dogs", "wordsToDigits hundred");
eq(T("digitsToLetters", "8 5 12 12 15"), "h e l l o", "digitsToLetters");
eq(T("lettersToDigits", "cab"), "3 1 2", "lettersToDigits");
eq(T("shiftLetters", "hello", { shift: 1}), "ifmmp", "shift +1");
eq(T("shiftLetters", "hello", { shift: -1}), "gdkkn", "shift -1");
eq(T("rotateText", "abcdef", { n: 2, dir: "left"}), "cdefab", "rotate left");
eq(T("addCommaToNumbers", "1234567"), "1,234,567", "addCommaToNumbers");
eq(T("normalizeNumbers", "1.234,56", {}), "1234.56", "normalizeNumbers eu");
eq(T("normalizeNumbers", "1,234.56", {}), "1234.56", "normalizeNumbers us");

/* ---- encode / decode ---- */
eq(T("base64Encode", "Hello, world!"), "SGVsbG8sIHdvcmxkIQ==", "base64 encode");
eq(T("base64Decode", "SGVsbG8sIHdvcmxkIQ=="), "Hello, world!", "base64 decode");
eq(T("base64Decode", T("base64Encode", "café ☀")), "café ☀", "base64 utf8 roundtrip");
eq(T("hexEncode", "Hi"), "48 69", "hex encode");
eq(T("hexDecode", "48 69"), "Hi", "hex decode");
eq(T("binaryEncode", "A"), "01000001", "binary encode");
eq(T("binaryDecode", "01001000 01101001"), "Hi", "binary decode");
eq(T("octalEncode", "A"), "101", "octal encode");
eq(T("octalDecode", "110 151"), "Hi", "octal decode");
eq(T("decimalEncode", "Hi"), "72 105", "decimal encode");
eq(T("decimalDecode", "72 105"), "Hi", "decimal decode");
eq(T("morseEncode", "SOS"), "...\u0020---\u0020...", "morse encode");
eq(T("morseDecode", "...\u0020---\u0020..."), "sos", "morse decode");
eq(T("morseDecode", T("morseEncode", "hello world")), "hello world", "morse roundtrip");
eq(T("rot13", "Hello"), "Uryyb", "rot13");
eq(T("rot13", "Uryyb"), "Hello", "rot13 back");
eq(T("rot47", T("rot47", "Hello, world! 123")), "Hello, world! 123", "rot47 roundtrip");
eq(T("urlEncode", "a b&c"), "a%20b%26c", "url encode");
eq(T("urlDecode", "a%20b%26c"), "a b&c", "url decode");
eq(T("htmlEncode", "<a & b>"), "&lt;a &amp; b&gt;", "html encode");
eq(T("htmlDecode", "&lt;a &amp; b&gt; &#233;"), "<a & b> é", "html decode");
eq(T("jsonEscape", "a\"b\nc"), "a\\\"b\\nc", "json escape");
eq(T("jsonUnescape", "a\\\"b\\nc"), "a\"b\nc", "json unescape");
eq(T("jsonStringify", "hi"), "\"hi\"", "json stringify");
eq(T("jsonUnstringify", "\"hi\\nthere\""), "hi\nthere", "json unstringify");
eq(T("slashEscape", "a\nb"), "a\\nb", "slash escape");
eq(T("slashUnescape", "a\\nb\\tc"), "a\nb\tc", "slash unescape");

/* ---- extract / parse ---- */
eq(T("extractEmails", "a@x.com b@y.org a@x.com"), "a@x.com\nb@y.org", "extractEmails");
eq(T("extractUrls", "see https://example.com/a, and www.test.org"), "https://example.com/a\nwww.test.org", "extractUrls");
eq(T("extractFragment", "hello world", { mode: "range", start: "0", end: "5"}), "hello", "extractFragment range");
eq(T("extractFragment", "a [secret] b", { mode: "between", start: "[", end: "]"}), "secret", "extractFragment between");
eq(T("extractFromJson", "{\"a\":\"x\",\"b\":[\"y\",1]}"), "x\ny", "extractFromJson");
eq(T("jsonToText", "{\"a\":1,\"b\":{\"c\":\"x\"}}"), "a: 1\nb.c: x", "jsonToText");
eq(T("htmlToText", "<h1>Hi</h1><p>Tom &amp; Jerry</p>"), "Hi\nTom & Jerry", "htmlToText");
eq(T("xmlToText", "<note><to>Ana</to><body>Hello</body></note>"), "Ana\nHello", "xmlToText");
eq(T("extractFromBbcode", "[b]hi[/b] [i]there[/i]"), "hi there", "extractFromBbcode");
eq(T("slugify", "My Café Title: Hello, World!"), "my-cafe-title-hello-world", "slugify");

/* ---- layout ---- */
eq(T("wordWrap", "one two three four", { width: 7}), "one two\nthree\nfour", "wordWrap");
eq(T("unwrapLines", "wrapped\nlines here\n\nnext para"), "wrapped lines here\n\nnext para", "unwrapLines");
eq(T("alignText", "hi", { mode: "right", width: 5 }), "\u0020\u0020\u0020hi", "align right");
eq(T("alignText", "hi", { mode: "center", width: 6 }), "\u0020\u0020hi\u0020\u0020", "align center");
eq(T("alignText", "a bb ccc dddd", { mode: "justify", width: 10 }), "a\u0020\u0020bb\u0020\u0020ccc\ndddd", "justify");
eq(T("padText", "42", { side: "left", char: "0", width: 5}), "00042", "pad left");
eq(T("padText", "hi", { side: "right", char: ".", width: 5}), "hi...", "pad right");
eq(T("truncateText", "hello brave world", { length: 12}), "hello brave…", "truncate");
eq(T("sliceText", "hello world", { start: 6, end: -1}), "world", "slice");
eq(T("repeatText", "ha", { times: 3, sep: " "}), "ha ha ha", "repeat");
eq(T("increaseSpacing", "hi yo", { spaces: 1 }), "h i\u0020\u0020\u0020y o", "increaseSpacing");
eq(T("normalizeSpacing", "hi there."), "hi there.", "normalizeSpacing");
eq(T("addUnderline", "hi", { mode: "line"}), "hi\n--", "underline line");
eq(T("boxAround", "hi", { padding: 1}), "┌────┐\n│ hi │\n└────┘", "boxAround");
eq(T("zigzagText", "a b c", { width: 10 }), "a\n\u0020\u0020b\n\u0020\u0020\u0020\u0020c", "zigzag");
eq(T("marqueeFrames", "hi", { width: 5, frames: 3 }), "\u0020\u0020\u0020\u0020\u0020\n\u0020\u0020\u0020\u0020h\n\u0020\u0020\u0020hi", "marquee frames");
eq(T("createPalindrome", "abc"), "abccba", "createPalindrome");
eq(T("createPalindrome", "abc", { overlap: true}), "abcba", "createPalindrome overlap");
ok(T("bionicReading", "reading", { ratio: 40}).endsWith("ding"), "bionic keeps tail");

/* ---- zalgo / highlight / find ---- */
const z = T("zalgo", "hi", { intensity: 3, _rng: seeded(1)});
eq(T("unzalgo", z), "hi", "zalgo roundtrip via unzalgo");
eq(T("unzalgo", "h̶i̶"), "hi", "unzalgo");
eq(T("highlightWords", "the fox runs", { words: "fox" }), "the \u3010fox\u3011 runs", "highlightWords");
eq(T("highlightLetters", "banana", { letters: "a" }), "b\u3010a\u3011n\u3010a\u3011n\u3010a\u3011", "highlightLetters");
eq(T("highlightPattern", "abc123def", { pattern: "\\d+" }), "abc\u3010123\u3011def", "highlightPattern");
eq(T("uniqueWords", "the cat and the dog"), "cat\nand\ndog", "uniqueWords");
eq(T("uniqueLetters", "aabbc"), "c", "uniqueLetters");
eq(T("duplicateWordsReport", "the cat and the dog"), "the: 2", "duplicateWordsReport");
eq(T("duplicateLettersReport", "aab"), "a: 2", "duplicateLettersReport");
eq(T("topWords", "b a b a b c", { n: 2}), "b: 3\na: 2", "topWords");
eq(T("topLetters", "aabbbc", { n: 2}), "b: 3\na: 2", "topLetters");
eq(T("ngrams", "a b a b", { n: 2}), "a b: 2\nb a: 1", "bigrams");
eq(T("ngrams", "a b a", { n: 1}), "a: 2\nb: 1", "unigrams");
ok(T("skipGrams", "a b c", { n: 2, skip: 1}).includes("a c: 1"), "skipGrams includes a c");

/* ---- random additions (seeded, property checks) ---- */
eq(T("addRandomLetters", "hi yo", { count: 1, where: "end", _rng: seeded(2)}).split(" ").map(w => w.length).join(","),
"3,3", "addRandomLetters length");
ok(T("addRandomWords", "one two three four five", { every: 5, _rng: seeded(2)}).split(" ").length === 6,
"addRandomWords inserts one");
ok(T("removeRandomLetters", "abcdefghij", { percent: 100, _rng: seeded(2)}) === "", "removeRandomLetters 100%");
eq(T("removeRandomSymbols", "a!b@c#", { percent: 100, _rng: seeded(2)}), "abc", "removeRandomSymbols 100%");
ok(T("introduceErrors", "hello world", { rate: 0, _rng: seeded(2)}) === "hello world", "introduceErrors 0%");
eq(T("printfText", "Hello, %s! %05d %.2f %%", { args: "world\n42\n3.14159"}),
"Hello, world! 00042 3.14 %", "printfText");
eq(T("styleTransform", "Hi", { style: "bold"}), "𝐇𝐢", "styleTransform bold");

/* ---- styles engine ---- */
eq(m.applyStyle("bold", "Hi 1"), "𝐇𝐢 𝟏", "style bold");
eq(m.applyStyle("italic", "h"), "ℎ", "style italic h exception");
eq(m.applyStyle("small-caps", "abc"), "ᴀʙᴄ", "style small caps");
eq(m.applyStyle("flip", "hello"), "ollǝɥ", "style flip");
eq(m.applyStyle("mirror", "abc"), "cba", "style mirror");
eq(m.applyStyle("fullwidth", "Hi"), "Ｈｉ", "style fullwidth");
eq(m.applyStyle("circled", "A1"), "Ⓐ①", "style circled");
ok(m.STYLES.length >= 30, "at least 30 styles");
for (const [id] of m.STYLES) ok(typeof m.applyStyle(id, "Test 123") === "string", "style runs: " + id);

/* ---- analyzer engine ---- */
const stats = m.runAnalyzer("stats", "Hello world. Hi there!");
eq(Object.fromEntries(stats.pairs).Words, 4, "stats words");
eq(Object.fromEntries(stats.pairs).Sentences, 2, "stats sentences");
eq(Object.fromEntries(m.runAnalyzer("wordCount", "one two three").pairs).Words, 3, "wordCount");
eq(Object.fromEntries(m.runAnalyzer("lineCount", "a\n\nb").pairs).Lines, 3, "lineCount");
eq(Object.fromEntries(m.runAnalyzer("charCount", "a b1").pairs).Characters, 4, "charCount");
ok(Object.fromEntries(m.runAnalyzer("entropy", "aaaa").pairs)["Shannon entropy (bits/char)"] === 0, "entropy uniform = 0");
ok(Object.fromEntries(m.runAnalyzer("entropy", "abcd").pairs)["Shannon entropy (bits/char)"] === 2, "entropy 4 symbols = 2");
ok(m.runAnalyzer("complexity", "The cat sat. The dog ran.").pairs.length >= 5, "complexity pairs");
eq(Object.fromEntries(m.runAnalyzer("letterSum", "abc").pairs)["Letter sum (a=1 … z=26)"], 6, "letterSum");
eq(Object.fromEntries(m.runAnalyzer("palindrome", "A man, a plan, a canal: Panama").pairs).Palindrome, "Yes", "palindrome yes");
eq(Object.fromEntries(m.runAnalyzer("palindrome", "hello").pairs).Palindrome, "No", "palindrome no");
ok(m.runAnalyzer("wordFrequency", "b a b").report.startsWith("b: 2"), "wordFrequency top");
ok(m.runAnalyzer("structure", "One para.\n\nTwo para.").report.includes("Paragraph 2"), "structure report");

/* ---- generator engine ---- */
eq(m.runGenerator("lorem", { unit: "words", count: 5, startLorem: true, _rng: seeded(1)}),
"Lorem ipsum dolor sit amet", "lorem words exact");
eq(m.runGenerator("lorem", { unit: "sentences", count: 3, startLorem: false, _rng: seeded(1)})
.split(".").filter(s => s.trim()).length, 3, "lorem sentences count");
eq(m.runGenerator("lorem", { unit: "paragraphs", count: 2, _rng: seeded(1)}).split("\n\n").length, 2,
"lorem paragraphs count");
eq([...m.runGenerator("certainLength", { length: 50, source: "lorem"})].length, 50, "certainLength exact");
eq(m.runGenerator("certainLength", { length: 7, source: "pattern", pattern: "ab"}), "abababa", "certainLength pattern");
ok(m.runGenerator("fakeText", { mode: "profile", count: 1, _rng: seeded(4)}).includes("@example.com"),
"fake profile email");
eq(m.runGenerator("fakeText", { mode: "sentences", count: 2, _rng: seeded(4)})
.split(".").filter(s => s.trim()).length, 2, "fake sentences count");

/* ---- diff / regex / reader ---- */
const d = m.diffLines("a\nb\nc", "a\nx\nc\nd");
eq([d.added, d.removed, d.common], [2, 1, 2], "diff counts");
ok(d.output.includes("- b") && d.output.includes("+ x"), "diff output marks");
const cd = m.csvDiff("a,1\nb,2", "a,1\nc,3");
eq([cd.added, cd.removed, cd.common], [1, 1, 1], "csvDiff counts");
eq(m.regexRun("\\d+", "g", "a1 b22 c333", "extract").matches, ["1", "22", "333"], "regex extract");
eq(m.regexRun("fox", "gi", "Fox and fox", "test").count, 2, "regex test count");
eq(m.regexRun("\\d+", "g", "a1b", "highlight").output, "a\u30101\u3011b", "regex highlight");
assert.throws(() => m.regexRun("(", "g", "x", "test")); passed++;
eq(m.readerWords(" one two\nthree "), ["one", "two", "three"], "readerWords");
eq(m.calcWpm(300, 60), 300, "calcWpm");


/* ---- list set operations / ANSI / ciphers ---- */
eq(T("listIntersection", "apple\nbanana\ncherry", { other: "banana\ndate\napple" }),
  "apple\nbanana", "listIntersection order follows first list");
eq(T("listIntersection", "Apple\nbanana", { other: "apple\nBANANA", caseInsensitive: true }),
  "Apple\nbanana", "listIntersection ignore case keeps first spelling");
eq(T("listUnion", "a\nb\nb", { other: "b\nc\na" }), "a\nb\nc", "listUnion dedupes");
eq(T("listUnion", " a \n\nb", { other: "c" }), "a\nb\nc", "listUnion trims and drops blanks");
eq(T("listDifference", "a\nb\nc", { other: "b" }), "a\nc", "listDifference A minus B");
eq(T("listDifference", "a\nb\nc", { other: "b\nd", direction: "bMinusA" }), "d",
  "listDifference B minus A");
eq(m.listOp("", "x", "intersection"), [], "listOp empty intersection");
eq(m.removeAnsiCodes("\u001b[31mred\u001b[0m plain"), "red plain", "ANSI colours stripped");
eq(m.removeAnsiCodes("\u001b]8;;https://example.com\u0007link\u001b]8;;\u0007"),
  "link", "ANSI hyperlink OSC stripped");
eq(m.removeAnsiCodes("\\x1b[1mbold\\x1b[0m"), "bold", "literal \\x1b sequences stripped");
eq(m.removeAnsiCodes("no codes here"), "no codes here", "ANSI strip leaves plain text");
eq(m.caesarCipher("Hello, World!", 3, "encode"), "Khoor, Zruog!", "caesar encode");
eq(m.caesarCipher("Khoor, Zruog!", 3, "decode"), "Hello, World!", "caesar decode");
eq(m.caesarCipher("abc", 29, "encode"), "def", "caesar shift wraps past 26");
ok(m.caesarCipher("Khoor", 0, "all").includes("Shift 3: Hello"), "caesar try-all finds shift 3");
eq(m.caesarCipher("Khoor", 0, "all").split("\n").length, 25, "caesar try-all lists 25 shifts");
eq(m.vigenereCipher("attackatdawn", "lemon", "encode"), "lxfopvefrnhr", "vigenere classic vector");
eq(m.vigenereCipher("lxfopvefrnhr", "lemon", "decode"), "attackatdawn", "vigenere decode");
eq(m.vigenereCipher("Attack at dawn!", "lemon", "encode"), "Lxfopv ef rnhr!",
  "vigenere keeps case, key skips non-letters");
assert.throws(() => m.vigenereCipher("abc", "123", "encode")); passed++;
eq(m.xorCipher("hello", "key", "encode", "hex"), "030015070a", "xor hex encode");
eq(m.xorCipher("030015070a", "key", "decode", "hex"), "hello", "xor hex decode");
eq(m.xorCipher(m.xorCipher("héllo ✓", "s3cret", "encode", "base64"),
  "s3cret", "decode", "base64"), "héllo ✓", "xor base64 round-trip with UTF-8");
assert.throws(() => m.xorCipher("abc", "", "encode", "hex")); passed++;
assert.throws(() => m.xorCipher("abc", "k", "decode", "hex")); passed++;

/* ---- regex groups / diff rows ---- */
const rx = m.regexRun("(\\w+)@(\\w+\\.\\w+)", "g", "mail ana@example.com or bob@test.org", "test");
eq(rx.count, 2, "regex groups count");
eq(rx.details[0].groups, ["ana", "example.com"], "regex capture groups");
eq(rx.details[1].index, 24, "regex match index");
ok(rx.output.includes("$1: \"ana\""), "regex output lists groups");
eq(m.regexRun("(?<user>\\w+)@(?<host>\\w+)", "g", "ana@example", "test").details[0].named,
  { user: "ana", host: "example" }, "regex named groups");
eq(m.regexRun("(a)|(b)", "g", "b", "test").details[0].groups, [null, "b"],
  "regex unmatched group is null");
const dr = m.diffLines("a\nb\nc", "a\nx\nc");
eq(dr.rows.map(r => r.type), [" ", "-", "+", " "], "diff rows types");
eq([dr.rows[1].aLine, dr.rows[2].bLine], [2, 2], "diff rows line numbers");
eq(m.diffLines("", "").rows, [], "diff empty rows");

/* ---- mapping integrity: every mapped slug is real and runs ---- */
const input = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "mappings", "input-text.json"), "utf8"));
const mapping = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "mappings", "text.json"), "utf8"));
const inputSlugs = new Set(input.map(x => x.slug));
ok(Object.keys(mapping).length >= 200, "mapping covers most of the 249 slugs");
for (const [slug, entry] of Object.entries(mapping)) {
ok(inputSlugs.has(slug), "mapped slug exists in input: " + slug);
eq(entry.family, "text", "family is text: " + slug);
const cfg = entry.config || {};
if (entry.engine === "transform") {
ok(!!m.TRANSFORMS[cfg.fn], "transform exists for " + slug);
const out = m.runTransform(cfg.fn, cfg.example || "The quick brown fox.\nSecond line here.",
Object.assign({}, cfg.preset, { _rng: seeded(9)}));
eq(typeof out, "string", "transform returns string: " + slug);
} else if (entry.engine === "analyzer") {
ok(!!m.ANALYZERS[cfg.fn], "analyzer exists for " + slug);
ok(Array.isArray(m.runAnalyzer(cfg.fn, cfg.example || "Hello world.", cfg.preset).pairs),
"analyzer returns pairs: " + slug);
} else if (entry.engine === "generator") {
ok(!!m.GENERATORS[cfg.fn], "generator exists for " + slug);
eq(typeof m.runGenerator(cfg.fn, Object.assign({}, cfg.preset, { _rng: seeded(9)})), "string",
"generator returns string: " + slug);
} else if (entry.engine === "styles") {
if (cfg.style) ok(m.STYLES.some(s => s[0] === cfg.style), "style exists for " + slug);
} else if (entry.engine === "diff") {
ok(["lines", "csv"].includes(cfg.mode), "diff mode for " + slug);
} else if (entry.engine === "regex") {
ok(m.regexRun(cfg.pattern, cfg.flags, cfg.example, cfg.mode).count >= 0, "regex runs for " + slug);
} else if (entry.engine === "reader") {
ok(["speed", "test"].includes(cfg.mode), "reader mode for " + slug);
} else {
assert.fail("unknown engine " + entry.engine + " for " + slug);
}
}

/* ---- hygiene: no network, no unsafe HTML injection in family file ---- */
const src = fs.readFileSync(path.join(__dirname, "..", "static", "families", "text.js"), "utf8");
ok(!/\bfetch\s*\(|XMLHttpRequest|sendBeacon/.test(src), "no network calls");
ok(!/\.innerHTML\s*=/.test(src), "no innerHTML assignment");
ok(src.length < 120 * 1024, "family file under 120 KB (" + src.length + " bytes)");

console.log("text.test.js: all " + passed + " assertions passed (" +
Object.keys(mapping).length + " slugs mapped, " + Object.keys(m.TRANSFORMS).length + " transforms)");

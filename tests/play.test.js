"use strict";
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const P = require(path.join(__dirname, "..", "families", "play.js"));

let passed = 0;
function t(name, fn) { fn(); passed++; console.log("ok - " + name); }

/* dice / randomizers */
t("dice stay in range", () => {
  const rng = P.mulberry32(42);
  for (const sides of [4, 6, 8, 10, 12, 20, 100]) {
    const rolls = P.rollDice(sides, 500, rng);
    assert.strictEqual(rolls.length, 500);
    rolls.forEach(r => assert.ok(r >= 1 && r <= sides, r + " out of d" + sides));
  }
});
t("shuffle is a permutation", () => {
  const a = [1, 2, 3, 4, 5, 6, 7, 8];
  assert.deepStrictEqual(P.shuffle(a, P.mulberry32(7)).slice().sort(), a);
});
t("groups split everyone, balanced", () => {
  const names = Array.from({length: 10}, (_, i) => "P" + i);
  const g = P.makeGroups(names, 3, P.mulberry32(1));
  assert.strictEqual(g.flat().length, 10);
  const sizes = g.map(x => x.length).sort();
  assert.ok(sizes[2] - sizes[0] <= 1);
});
t("secret santa is a derangement", () => {
  const names = ["A", "B", "C", "D", "E"];
  const pairs = P.secretSanta(names, P.mulberry32(3));
  pairs.forEach(p => assert.notStrictEqual(p.giver, p.receiver));
  assert.deepStrictEqual(pairs.map(p => p.receiver).sort(), names);
});
t("lottery draw unique and in range", () => {
  const d = P.lotteryDraw(5, 50, 2, 12, P.mulberry32(9));
  assert.strictEqual(new Set(d.main).size, 5);
  d.main.forEach(n => assert.ok(n >= 1 && n <= 50));
  d.bonus.forEach(n => assert.ok(n >= 1 && n <= 12));
});

/* bracket / bingo */
t("bracket seeding and rounds", () => {
  const r = P.bracketRounds(["A", "B", "C", "D", "E", "F", "G", "H"]);
  assert.deepStrictEqual(r.map(x => x.length), [4, 2, 1]);
  assert.deepStrictEqual(r[0][0], ["A", "H"]); // 1 vs 8
  assert.deepStrictEqual(r[0][1], ["D", "E"]); // 4 vs 5
  const r5 = P.bracketRounds(["A", "B", "C", "D", "E"]);
  assert.deepStrictEqual(r5.map(x => x.length), [4, 2, 1]);
  const flat = r5[0].flat().filter(Boolean).sort();
  assert.deepStrictEqual(flat, ["A", "B", "C", "D", "E"]); // byes for top seeds
});
t("bingo card columns in range, FREE center", () => {
  const card = P.bingoCard(P.mulberry32(5));
  assert.strictEqual(card[2][2], "FREE");
  const ranges = [[1, 15], [16, 30], [31, 45], [46, 60], [61, 75]];
  for (let x = 0; x < 5; x++) {
    const col = card.map(row => row[x]).filter(v => v !== "FREE");
    assert.strictEqual(new Set(col).size, col.length);
    col.forEach(v => assert.ok(v >= ranges[x][0] && v <= ranges[x][1]));
  }
});

/* darts */
t("darts checkout known finishes", () => {
  assert.deepStrictEqual(P.dartsCheckout(170), ["T20", "T20", "Bull"]);
  assert.deepStrictEqual(P.dartsCheckout(40), ["D20"]);
  assert.deepStrictEqual(P.dartsCheckout(32), ["D16"]);
  assert.deepStrictEqual(P.dartsCheckout(50), ["Bull"]);
  assert.strictEqual(P.dartsCheckout(159), null);
  assert.strictEqual(P.dartsCheckout(169), null);
  assert.strictEqual(P.dartsCheckout(1), null);
  // every returned checkout sums correctly and ends on a double/bull
  const val = s => s === "Bull" ? 50 : s === "25" ? 25 :
    s[0] === "T" ? 3 * +s.slice(1) : s[0] === "D" ? 2 * +s.slice(1) : +s;
  for (let score = 2; score <= 170; score++) {
    const c = P.dartsCheckout(score);
    if (!c) continue;
    assert.strictEqual(c.reduce((s, x) => s + val(x), 0), score, "sum " + score);
    assert.ok(c[c.length - 1][0] === "D" || c[c.length - 1] === "Bull");
    assert.ok(c.length <= 3);
  }
});

/* zodiac / codes / conversions */
t("zodiac by date", () => {
  assert.strictEqual(P.zodiac(1, 1), "Capricorn");
  assert.strictEqual(P.zodiac(3, 25), "Aries");
  assert.strictEqual(P.zodiac(8, 1), "Leo");
  assert.strictEqual(P.zodiac(12, 25), "Capricorn");
});
t("chinese zodiac", () => {
  assert.deepStrictEqual(P.chineseZodiac(2024), {animal: "Dragon", element: "Wood"});
  assert.strictEqual(P.chineseZodiac(2027).animal, "Goat");
  assert.strictEqual(P.chineseCompatibility("Rat", "Dragon").score, 92);
  assert.strictEqual(P.chineseCompatibility("Rat", "Horse").score, 35);
});
t("capacitor code", () => {
  assert.deepStrictEqual(P.capacitorCode("104"), {pf: 100000, nf: 100, uf: 0.1});
  assert.strictEqual(P.capacitorCode("472").pf, 4700);
  assert.strictEqual(P.capacitorCode("abc"), null);
});
t("resistor color code", () => {
  assert.deepStrictEqual(P.resistorColor(["brown", "black", "red", "gold"]),
    {ohms: 1000, tolerance: 5});
  assert.strictEqual(P.resistorColor(["yellow", "violet", "orange", "gold"]).ohms, 47000);
  assert.strictEqual(P.resistorColor(["brown", "black", "black", "brown", "brown"]).ohms, 1000);
});
t("smd resistor code", () => {
  assert.strictEqual(P.smdResistor("103"), 10000);
  assert.strictEqual(P.smdResistor("4701"), 4700);
  assert.strictEqual(P.smdResistor("4R7"), 4.7);
  assert.strictEqual(P.smdResistor("R10"), 0.10);
  assert.strictEqual(P.smdResistor("xyz"), null);
});
t("carat/mm round trip", () => {
  assert.ok(Math.abs(P.caratToMm(1) - 6.5) < 1e-9);
  assert.ok(Math.abs(P.mmToCarat(P.caratToMm(2.5)) - 2.5) < 1e-9);
});
t("cousin names", () => {
  assert.strictEqual(P.cousinName(2, 2), "First cousins");
  assert.strictEqual(P.cousinName(3, 3), "Second cousins");
  assert.strictEqual(P.cousinName(2, 3), "First cousins 1× removed");
  assert.strictEqual(P.cousinName(1, 1), "Siblings");
  assert.strictEqual(P.cousinName(1, 2), "Aunt/uncle — niece/nephew");
});
t("savings challenges", () => {
  assert.strictEqual(P.savings52(52, 1), 1378);
  assert.strictEqual(P.envelopeTotal(100, 1), 5050);
});
t("3d print cost", () => {
  const c = P.printCost(100, 20, 10, 100, 0.20, 0);
  assert.ok(Math.abs(c.material - 2) < 1e-9);
  assert.ok(Math.abs(c.electricity - 0.2) < 1e-9);
  assert.ok(Math.abs(c.total - 2.2) < 1e-9);
});
t("army body fat plausible", () => {
  const bf = P.armyBodyFat("male", 70, 15, 34);
  assert.ok(bf > 10 && bf < 25, bf);
});
t("lunar age / julian / dtg / rosary", () => {
  const known = P.lunarAge(new Date(Date.UTC(2000, 0, 6, 18, 14)));
  assert.ok(known.age < 0.1);
  assert.ok(Math.abs(P.julianDay(new Date(Date.UTC(2000, 0, 1, 12))) - 2451545.0) < 1e-6);
  assert.strictEqual(P.dtg(new Date(Date.UTC(2026, 11, 16, 13, 5))), "161305Z DEC 26");
  assert.strictEqual(P.rosaryMystery(1), "Joyful");   // Monday
  assert.strictEqual(P.rosaryMystery(4), "Luminous"); // Thursday
});

/* typing */
t("typing WPM and accuracy", () => {
  const target = "the quick brown fox"; // 19 chars
  const perfect = P.typingStats(target, target, 30);
  assert.strictEqual(perfect.accuracy, 100);
  assert.strictEqual(perfect.wpm, Math.round((19 / 5) / 0.5));
  const half = P.typingStats("aaaaa", "aaxxx", 60);
  assert.strictEqual(half.correct, 2);
  assert.strictEqual(half.accuracy, 40);
});

/* tennis scoring */
t("tennis point/game/set", () => {
  let s = {g: [0, 0], p: [0, 0], sets: [0, 0]};
  for (let i = 0; i < 4; i++) s = P.tennisPoint(s, 0);
  assert.deepStrictEqual(s.g, [1, 0]);
  assert.strictEqual(P.tennisLabel([3, 3]), "Deuce");
  assert.strictEqual(P.tennisLabel([4, 3]), "Advantage A");
  s = {g: [5, 4], p: [3, 0], sets: [0, 0]};
  s = P.tennisPoint(s, 0);
  assert.deepStrictEqual(s.sets, [1, 0]);
});

/* simulators: one step / known values */
t("game of life blinker oscillates", () => {
  const g = [[0,0,0,0,0],[0,0,1,0,0],[0,0,1,0,0],[0,0,1,0,0],[0,0,0,0,0]];
  const next = P.lifeStep(g);
  assert.strictEqual(next[2][1], 1);
  assert.strictEqual(next[2][2], 1);
  assert.strictEqual(next[2][3], 1);
  assert.strictEqual(next[1][2], 0);
  assert.deepStrictEqual(P.lifeStep(next), g);
});
t("sieve and primality", () => {
  assert.deepStrictEqual(P.sieve(20), [2, 3, 5, 7, 11, 13, 17, 19]);
  assert.strictEqual(P.sieve(100).length, 25);
  assert.ok(P.isPrime(97) && !P.isPrime(91));
});
t("mandelbrot escape", () => {
  assert.strictEqual(P.mandelEscape(0, 0, 100), 100);   // inside
  assert.strictEqual(P.mandelEscape(-1, 0, 100), 100);  // period-2 bulb
  assert.ok(P.mandelEscape(2, 2, 100) < 5);             // escapes fast
});
t("pendulum period and projectile", () => {
  assert.ok(Math.abs(P.pendulumPeriod(1, 9.81) - 2.006) < 0.01);
  const r = P.projectile(20, 45, 9.81, 0);
  assert.ok(Math.abs(r.range - 400 / 9.81) < 0.1);
  assert.ok(Math.abs(r.time - 2 * 20 * Math.SQRT1_2 / 9.81) < 0.01);
});
t("galton binomial sums to 1, symmetric", () => {
  const d = P.galtonBinomial(10);
  assert.ok(Math.abs(d.reduce((a, b) => a + b, 0) - 1) < 1e-12);
  assert.ok(Math.abs(d[0] - 1 / 1024) < 1e-12);
  assert.ok(d[5] > d[0]);
});
t("maze is fully connected (all cells visited, symmetric walls)", () => {
  const cells = P.mazeGen(12, 9, P.mulberry32(11));
  cells.flat().forEach(c => assert.ok(c.v));
  for (let y = 0; y < 9; y++) for (let x = 0; x < 11; x++)
    assert.strictEqual(cells[y][x].w[1], cells[y][x + 1].w[3]);
});
t("word search places words", () => {
  const res = P.wordSearch(["CAT", "DOG", "BIRD"], 12, P.mulberry32(2));
  assert.deepStrictEqual(res.placed.sort(), ["BIRD", "CAT", "DOG"]);
  assert.strictEqual(res.grid.length, 12);
});
t("cut list packs pieces", () => {
  const bins = P.cutList(96, [48, 48, 48, 24, 24], 0);
  assert.strictEqual(bins.length, 2);
  bins.forEach(b => assert.ok(b.reduce((s, x) => s + x, 0) <= 96));
});
t("zeta approximation hits known values and zeros", () => {
  assert.ok(Math.abs(P.zetaApprox(2, 0).re - Math.PI * Math.PI / 6) < 1e-4);
  assert.ok(Math.abs(P.zetaApprox(0.5, 0).re - (-1.46035)) < 1e-4);
  const z = P.zetaApprox(0.5, 14.1347251417); // first non-trivial zero
  assert.ok(Math.hypot(z.re, z.im) < 1e-3, JSON.stringify(z));
  const off = P.zetaApprox(0.7, 14.1347251417); // off the critical line: not zero
  assert.ok(Math.hypot(off.re, off.im) > 0.05);
});
t("cube scramble format", () => {
  const s = P.scrambleCube(P.mulberry32(4));
  assert.strictEqual(s.split(" ").length, 20);
  s.split(" ").forEach(m => assert.ok(/^[UDLRFB]['2]?$/.test(m), m));
});
t("fmtTime", () => {
  assert.strictEqual(P.fmtTime(65), "01:05");
  assert.strictEqual(P.fmtTime(3661), "01:01:01");
});

/* mapping integrity */
t("mapping only references implemented engines and input slugs", () => {
  const mapping = JSON.parse(fs.readFileSync(
    path.join(__dirname, "..", "mappings", "play.json"), "utf8"));
  const input = JSON.parse(fs.readFileSync(
    path.join(__dirname, "..", "mappings", "input-play.json"), "utf8"));
  const inputSlugs = new Set(input.map(x => x.slug));
  const slugs = Object.keys(mapping);
  assert.ok(slugs.length > 200, slugs.length + " mapped");
  slugs.forEach(slug => {
    assert.ok(inputSlugs.has(slug), slug + " not in input");
    assert.strictEqual(mapping[slug].family, "play");
    assert.strictEqual(typeof P.ENGINES[mapping[slug].engine], "function",
      slug + " engine " + mapping[slug].engine + " missing");
  });
  console.log("   mapped " + slugs.length + " of " + input.length);
});

console.log("\n" + passed + " tests passed");

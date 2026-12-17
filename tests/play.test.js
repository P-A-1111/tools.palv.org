"use strict";
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const P = require(path.join(__dirname, "..", "static", "families", "play.js"));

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


/* everyday calculators */
t("percentage calculator", () => {
  const r = P.percentageCalc(15, 80);
  assert.strictEqual(r.percentOf, 12);
  assert.strictEqual(r.asPercent, 18.75);
  assert.ok(Math.abs(P.percentageCalc(80, 100).change - 25) < 1e-9);
  assert.ok(Math.abs(P.percentageCalc(50, 10).increased - 55) < 1e-9);
  assert.ok(Math.abs(P.percentageCalc(50, 10).decreased - 45) < 1e-9);
  assert.strictEqual(P.percentageCalc(5, 0).asPercent, null);
});
t("date difference", () => {
  const r = P.dateDiffCalc("2024-02-28", "2025-03-01");
  assert.strictEqual(r.days, 367); // 2024 is a leap year
  assert.deepStrictEqual([r.years, r.months, r.calDays], [1, 0, 1]);
  assert.strictEqual(P.dateDiffCalc("2025-03-01", "2024-02-28").days, -367);
  const week = P.dateDiffCalc("2026-12-14", "2026-12-21"); // Mon to Mon
  assert.strictEqual(week.days, 7);
  assert.strictEqual(week.weekdays, 5);
  assert.throws(() => P.dateDiffCalc("2026-02-30", "2026-03-01"));
});
t("random numbers: range, uniqueness, validation", () => {
  const rng = P.mulberry32(11);
  const draw = (min, max) => min + Math.floor(rng() * (max - min + 1));
  const unique = P.randomNumbers(1, 10, 10, true, draw);
  assert.deepStrictEqual(unique.slice().sort((a, b) => a - b),
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  P.randomNumbers(5, 6, 200, false, draw).forEach(n => assert.ok(n === 5 || n === 6));
  assert.throws(() => P.randomNumbers(1, 3, 4, true, draw));
  assert.throws(() => P.randomNumbers(10, 1, 1, false, draw));
  // crypto path: in range and unique without an injected rng
  const cryptoDraw = P.randomNumbers(1, 1000000, 50, true);
  assert.strictEqual(new Set(cryptoDraw).size, 50);
  cryptoDraw.forEach(n => assert.ok(n >= 1 && n <= 1000000));
});
t("statistics calculator", () => {
  const r = P.statisticsCalc([4, 8, 15, 16, 23, 42]);
  assert.strictEqual(r.count, 6);
  assert.strictEqual(r.sum, 108);
  assert.strictEqual(r.mean, 18);
  assert.strictEqual(r.median, 15.5);
  assert.deepStrictEqual(r.modes, []);
  assert.strictEqual(r.range, 38);
  assert.strictEqual(r.q1, 9.75);
  assert.strictEqual(r.q3, 21.25);
  assert.ok(Math.abs(r.varianceSample - 182) < 1e-9);
  const m = P.statisticsCalc([2, 2, 3, 3, 4]);
  assert.deepStrictEqual(m.modes, [2, 3]);
  assert.strictEqual(P.statisticsCalc([7]).sdSample, null);
  assert.throws(() => P.statisticsCalc([]));
});
t("number to words", () => {
  assert.strictEqual(P.numberToWords(0), "zero");
  assert.strictEqual(P.numberToWords(1234), "one thousand two hundred thirty-four");
  assert.strictEqual(P.numberToWords("1000000"), "one million");
  assert.strictEqual(P.numberToWords(-12.5), "minus twelve point five");
  assert.strictEqual(P.numberToWords(21, true), "twenty-first");
  assert.strictEqual(P.numberToWords(100, true), "one hundredth");
  assert.throws(() => P.numberToWords("abc"));
  assert.throws(() => P.numberToWords(1e15));
});
t("temperature converter", () => {
  assert.strictEqual(P.convertTemperature(100, "c", "f"), 212);
  assert.strictEqual(P.convertTemperature(32, "f", "c"), 0);
  assert.strictEqual(P.convertTemperature(0, "c", "k"), 273.15);
  assert.ok(Math.abs(P.convertTemperature(-40, "c", "f") + 40) < 1e-9);
  assert.ok(Math.abs(P.convertTemperature(491.67, "r", "c")) < 1e-9);
});
t("unit converter", () => {
  assert.ok(Math.abs(P.convertUnit(10, "length", "km", "mi") - 6.213711922) < 1e-9);
  assert.ok(Math.abs(P.convertUnit(1, "mass", "lb", "kg") - 0.45359237) < 1e-12);
  assert.ok(Math.abs(P.convertUnit(1, "volume", "gal", "l") - 3.785411784) < 1e-12);
  assert.ok(Math.abs(P.convertUnit(100, "speed", "kmh", "mph") - 62.13711922) < 1e-8);
  assert.ok(Math.abs(P.convertUnit(1, "area", "acre", "m2") - 4046.8564224) < 1e-9);
  assert.throws(() => P.convertUnit(1, "length", "km", "kg"));
});
t("age calculator", () => {
  const r = P.ageCalc("2000-01-15", "2026-12-16");
  assert.deepStrictEqual([r.years, r.months, r.days], [26, 11, 1]);
  assert.strictEqual(r.nextBirthday, "2027-01-15");
  assert.strictEqual(r.daysToBirthday, 30);
  assert.strictEqual(r.turning, 27);
  assert.strictEqual(P.ageCalc("2026-12-16", "2026-12-16").totalDays, 0);
  assert.throws(() => P.ageCalc("2027-01-01", "2026-01-01"));
});
t("bmi, tip and loan calculators", () => {
  const bmi = P.bmiCalc(70, 1.75);
  assert.ok(Math.abs(bmi.bmi - 22.857142857) < 1e-9);
  assert.strictEqual(bmi.category, "Healthy weight");
  assert.strictEqual(P.bmiCalc(50, 1.75).category, "Underweight");
  assert.throws(() => P.bmiCalc(70, 0));
  const tip = P.tipCalc(60, 18, 3);
  assert.ok(Math.abs(tip.tip - 10.8) < 1e-9);
  assert.ok(Math.abs(tip.totalPerPerson - 23.6) < 1e-9);
  const loan = P.loanCalc(20000, 6.5, 60);
  assert.ok(Math.abs(loan.payment - 391.32) < 0.01, loan.payment);
  assert.ok(Math.abs(loan.interest - 3479.38) < 0.01);
  assert.strictEqual(P.loanCalc(1200, 0, 12).payment, 100);
  assert.throws(() => P.loanCalc(0, 5, 12));
});
t("stopwatch format and engine registered", () => {
  assert.strictEqual(P.fmtStopwatch(65.432), "01:05.43");
  assert.strictEqual(P.fmtStopwatch(3661.5), "1:01:01.50");
  assert.strictEqual(typeof P.ENGINES.timer, "function");
  ["percentage", "dateDiff", "randomNumber", "statistics", "numberWords",
   "temperature", "unitConverter", "ageCalc", "bmi", "tip", "loan"]
    .forEach(e => assert.strictEqual(typeof P.ENGINES[e], "function", e));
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

import { test } from "node:test";
import assert from "node:assert/strict";
import { addDrawing, fade, lineUp, meanLetter, resample } from "../src/mean.ts";

const line = (x0, y0, x1, y1) => [[x0, y0], [x1, y1]];
const ring = (cx, cy, r, start = 0, n = 60) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = start + (i / n) * 2 * Math.PI;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });
const near = (a, b, within = 1) => a.every((p, i) => Math.hypot(p[0] - b[i][0], p[1] - b[i][1]) <= within);

test("a drawing made in another order and direction lines up with the crowd's", () => {
  const t = [line(150, 100, 150, 258), line(120, 150, 200, 150)];
  const drawn = [line(200, 150, 120, 150), line(150, 258, 150, 100)].map((l) => resample(l));
  const lined = lineUp(drawn, t.map((l) => resample(l)));
  assert.ok(near(lined[0], resample(t[0])));
  assert.ok(near(lined[1], resample(t[1])));
});

test("an o started anywhere averages to an o, not a smaller one", () => {
  const groups = {};
  for (const start of [0, 1.5, 3, 4.5]) addDrawing(groups, [ring(173, 202, 56, start)]);
  const [o] = meanLetter(groups);
  for (const [x, y] of o) assert.ok(Math.abs(Math.hypot(x - 173, y - 202) - 56) < 3);
});

test("the average is the mean of the drawings, point by point", () => {
  const groups = {};
  addDrawing(groups, [line(140, 146, 140, 258)]);
  addDrawing(groups, [line(160, 146, 160, 258)]);
  const [mean] = meanLetter(groups);
  assert.ok(mean.every(([x]) => Math.abs(x - 150) < 0.2));
});

test("the letter shows the number of lines most people drew, and a short line is a dot", () => {
  const groups = {};
  addDrawing(groups, [line(170, 104, 172, 106), line(170, 160, 170, 258)]);
  addDrawing(groups, [line(171, 105, 172, 105), line(172, 160, 172, 258)]);
  addDrawing(groups, [line(170, 120, 170, 258)]);
  const lines = meanLetter(groups);
  assert.equal(lines.length, 2);
  assert.equal(lines.filter((l) => l.length === 1).length, 1);
});

test("a hand that starts with a little lead-in still pairs with the crowd's points", () => {
  // Cut by share of length, the lead-in would shift every point along and round the corner off (6.7 units); paired, it stays.
  const corner = [[100, 100], [100, 250], [250, 250]];
  const leadIn = [[60, 100], ...corner];
  const groups = {};
  addDrawing(groups, [corner]);
  addDrawing(groups, [leadIn]);
  const [mean] = meanLetter(groups);
  assert.ok(Math.min(...mean.map(([x, y]) => Math.hypot(x - 100, y - 250))) < 2);
});

test("an odd first drawing is lined up with the good one, not the other way round", () => {
  const seed = [[[150, 100], [150, 258]], [[120, 150], [200, 150]]];
  const groups = {};
  addDrawing(groups, [[[200, 150], [120, 150]], [[150, 258], [150, 100]]], seed);
  addDrawing(groups, seed);
  const [stem, bar] = meanLetter(groups);
  assert.ok(Math.abs(stem[0][0] - 150) < 1 && Math.abs(bar[0][1] - 150) < 1);
});

test("a drawing the site would refuse is refused here too", async () => {
  const { validateStrokes, LIMITS } = await import("../src/drawing.ts");
  const ok = [[[100, 100, 0], [100, 200, 50]]];
  assert.ok(Array.isArray(validateStrokes(ok, "l")));
  assert.equal(validateStrokes(Array.from({ length: LIMITS.strokes + 1 }, () => ok[0]), "l"), "Too many lines.");
  assert.equal(validateStrokes([[[1e12, 100, 0], [100, 200, 50]]], "l"), "Point outside the box.");
  assert.equal(validateStrokes([[[Infinity, 100, 0]]], "."), "Bad point.");
});

test("the 285 glyphs keep their order and capitals still fit like digits and need ink", async () => {
  const { GLYPHS, validateStrokes } = await import("../src/drawing.ts");
  const { fit } = await import("../src/shape.ts");
  assert.equal(GLYPHS.length, 285);
  assert.equal(new Set(GLYPHS).size, GLYPHS.length);
  assert.equal(GLYPHS.slice(0, 50).join(""), "abcdefghijklmnopqrstuvwxyz0123456789.,'!?-&():;\"@#");
  assert.equal(GLYPHS.slice(50, 76).join(""), "ABCDEFGHIJKLMNOPQRSTUVWXYZ");
  assert.equal(GLYPHS.slice(76).join(""), "éèàçñüß¿¡€$£%+=/♡∞☺☆♫☮☃𝄞äöåøæáíóú☂♞☠âêîôûëïùœãõìòÆØÅÄÖÜÉ✂♛✈☄*<>[\\]^_`{|}~ÑÇŒþÞðÐابپتثجچحخدذرزژسشصضطظعغفقکگلمنوهی۰۱۲۳۴۵۶۷۸۹،؛؟ﺎﺐﭗﺖﺚﺞﭻﺢﺦﺪﺬﺮﺰﮋﺲﺶﺺﺾﻂﻆﻊﻎﻒﻖﮏﮓﻞﻢﻦﻮﻪﯽﺑﭘﺗﺛﺟﭼﺣﺧﺳﺷﺻﺿﻃﻇﻋﻏﻓﻗﮐﮔﻟﻣﻧﻫﯾﺒﭙﺘﺜﺠﭽﺤﺨﺴﺸﺼﻀﻄﻈﻌﻐﻔﻘﮑﮕﻠﻤﻨﻬﯿﻻﻼ");
  assert.equal(GLYPHS[99], "\u{1D11E}");
  assert.doesNotMatch(GLYPHS.join(""), /[\uFE0E\uFE0F]/);
  const ys = fit("H", [line(150, 150, 150, 200), line(190, 150, 190, 200), line(150, 175, 190, 175)]).flat().map(([, y]) => y);
  assert.deepEqual([Math.min(...ys), Math.max(...ys)], [108, 258]);
  assert.equal(validateStrokes([[[173, 250, 0]]], "A"), "Too little ink.");
});

test("the new glyphs fit their own heights and need ink like letters", async () => {
  const { validateStrokes } = await import("../src/drawing.ts");
  const { fit } = await import("../src/shape.ts");
  for (const [glyph, top, bottom] of [["𝄞", 86, 304], ["=", 180, 220], ["ç", 146, 300], ["ö", 96, 258], ["ø", 136, 268], ["Å", 78, 258], ["Ç", 108, 300], ["[", 92, 286], ["þ", 96, 304], ["ð", 96, 258], ["Ð", 108, 258]]) {
    const [stroke] = fit(glyph, [line(173, 150, 173, 214)]);
    assert.deepEqual(stroke.map(([, y]) => y), [top, bottom]);
  }
  assert.equal(validateStrokes([[[173, 200, 0]]], "+"), "Too little ink.");
});

test("the Persian glyphs are Persian, not Arabic, their joined forms are presentation forms, and they fit their own heights", async () => {
  const { GLYPHS, validateStrokes } = await import("../src/drawing.ts");
  const { fit } = await import("../src/shape.ts");
  // Persian keheh and yeh, and the Persian digits: not the Arabic kaf, yeh or digits.
  assert.doesNotMatch(GLYPHS.join(""), /[\u0643\u064A\u0660-\u0669]/);
  assert.ok(GLYPHS.slice(201).every((g) => /^[\uFB50-\uFDFF\uFE70-\uFEFF]$/.test(g)));
  for (const [glyph, top, bottom] of [["ا", 96, 258], ["ل", 96, 304], ["ب", 176, 300], ["ی", 146, 304], ["خ", 112, 304], ["د", 146, 258], ["۸", 108, 258], ["ﺞ", 146, 304], ["ﺑ", 176, 300], ["ﻠ", 96, 258], ["ﺳ", 146, 258], ["ﻼ", 96, 258]]) {
    const [stroke] = fit(glyph, [line(173, 150, 173, 214)]);
    assert.deepEqual(stroke.map(([, y]) => y), [top, bottom]);
  }
  assert.deepEqual(fit("۰", [[[100, 100]]]), [[[173, 202]]]);
  assert.notEqual(typeof validateStrokes([[[173, 200, 0]]], "۰"), "string");
  assert.equal(validateStrokes([[[173, 200, 0]]], "ب"), "Too little ink.");
});

test("a Y built as a V and a stem keeps apart from one built as an arm and a long line", () => {
  const armAndLine = [[[120, 108], [173, 186]], [[226, 108], [173, 186], [173, 258]]];
  const vAndStem = [[[120, 108], [173, 186], [226, 108]], [[173, 186], [173, 258]]];
  const groups = {};
  for (let i = 0; i < 3; i++) addDrawing(groups, armAndLine);
  for (let i = 0; i < 2; i++) addDrawing(groups, vAndStem);
  assert.deepEqual(Object.values(groups).map((g) => g.n).sort(), [2, 3]);
  // The shown Y keeps both arms: its lines reach both top corners.
  const tops = meanLetter(groups).flat().filter(([, y]) => y < 120).map(([x]) => x);
  assert.ok(tops.some((x) => x < 130) && tops.some((x) => x > 216));
});

test("the same letter drawn bigger joins the same sum", () => {
  const groups = {};
  addDrawing(groups, [[[150, 146], [150, 258]], [[130, 170], [170, 170]]]);
  addDrawing(groups, [[[140, 100], [140, 258]], [[100, 150], [180, 150]]]);
  assert.deepEqual(Object.keys(groups), ["2"]);
});

test("a two-storey a drawn in one line keeps apart from the one-storey a's, and the letter shows the crowd's", () => {
  // One line each: a ring then the stem, against a hook over the top, the stem, and the lower bowl.
  const oneStorey = (dx) => [[...ring(160 + dx, 202, 50, -Math.PI / 4).reverse(), [210 + dx, 146], [210 + dx, 258]]];
  const twoStorey = [[[130, 160], [170, 140], [210, 170], [210, 258], [210, 205], [150, 210], [135, 240], [160, 258], [210, 240]]];
  const groups = {};
  for (const dx of [0, 4, -4]) addDrawing(groups, oneStorey(dx));
  for (let i = 0; i < 2; i++) addDrawing(groups, twoStorey);
  assert.deepEqual(Object.values(groups).map((g) => g.n).sort(), [2, 3]);
  const [a] = meanLetter(groups);
  assert.ok(a.some(([x, y]) => Math.abs(Math.hypot(x - 160, y - 202) - 50) < 4 && x < 120)); // the ring's left side, which no two-storey a has
});

// Four real d's, two of them begun at the top of the stem.
const DS = [
  [[[191,177],[174,172],[159,168],[148,169],[136,172],[127,177],[121,186],[116,195],[113,207],[113,218],[114,227],[117,234],[122,241],[127,248],[135,251],[143,253],[149,250],[156,241],[161,227],[165,207],[168,184],[172,161],[172,142],[172,125],[172,112],[170,101],[169,96],[170,105],[172,120],[173,139],[177,161],[182,182],[187,202],[194,219],[202,233],[211,245],[220,254],[229,258],[233,258]]],
  [[[193,96],[193,103],[194,110],[195,116],[196,126],[198,137],[199,146],[200,156],[201,164],[204,173],[206,181],[207,189],[208,195],[209,201],[209,207],[210,214],[209,220],[209,226],[208,231],[207,236],[205,233],[203,227],[199,218],[195,207],[190,196],[186,188],[180,180],[173,176],[166,173],[161,173],[156,175],[150,180],[145,185],[142,191],[139,197],[137,203],[137,210],[136,218],[136,225],[138,234],[141,241],[143,246],[146,252],[151,256],[157,257],[162,258],[167,258],[172,256],[178,251],[183,245],[186,242],[188,237],[190,230],[190,223],[193,217],[197,211],[201,208],[206,204],[210,199]]],
  [[[178,217],[177,212],[173,207],[169,203],[164,198],[158,196],[153,197],[148,199],[142,202],[137,206],[133,211],[129,217],[126,222],[125,227],[125,233],[126,240],[129,243],[132,246],[135,248],[142,251],[147,252],[155,251],[160,249],[163,247],[169,240],[175,225],[177,210],[178,195],[178,181],[179,167],[180,154],[181,139],[181,124],[180,114],[180,105],[180,98],[180,96],[178,108],[176,124],[177,141],[177,157],[177,173],[178,187],[180,199],[181,210],[182,218],[183,225],[184,233],[185,240],[186,246],[188,252],[189,256],[193,258],[199,257],[209,251],[221,246]]],
  [[[207,221],[194,210],[182,201],[169,193],[153,192],[138,210],[135,232],[136,251],[149,258],[164,258],[182,251],[197,241],[207,227],[211,202],[211,175],[202,147],[189,123],[181,105],[180,96]]],
];

test("d's begun with the bowl and d's begun with the stem don't fold into one", () => {
  const groups = {};
  for (const d of DS) {
    fade(groups);
    addDrawing(groups, d);
  }
  const points = meanLetter(groups).flatMap((l) => resample(l));
  // How far the average is from a drawing: every point of one to the closest of the other, both ways.
  const from = (a, b) => a.reduce((sum, [x, y]) => sum + Math.min(...b.map(([u, v]) => Math.hypot(x - u, y - v))), 0) / a.length;
  const off = DS.map((d) => d.flatMap((l) => resample(l))).map((d) => Math.max(from(points, d), from(d, points)));
  assert.ok(Math.min(...off) < 9, `the d is ${Math.min(...off).toFixed(1)} from the closest hand`);
});

test("two sums that start apart become one once their averages come close", () => {
  const stem = (x) => [line(x, 146, x, 258)];
  const groups = {};
  for (const x of [100, 130]) addDrawing(groups, stem(x)); // 30 apart: two sums
  assert.equal(Object.keys(groups).length, 2);
  for (const x of [115, 120]) addDrawing(groups, stem(x)); // their averages close in: 107.5 and 125
  assert.deepEqual(Object.values(groups).map((g) => g.n), [4]);
  const [mean] = meanLetter(groups);
  assert.ok(mean.every(([x]) => Math.abs(x - 116.25) < 0.5));
});

test("a Y's two ways stay apart even once their averages blur toward each other", () => {
  const armAndLine = [[[120, 108], [173, 186]], [[226, 108], [173, 186], [173, 258]]];
  const vAndStem = [[[120, 108], [173, 186], [226, 108]], [[173, 186], [173, 258]]];
  const arm = armAndLine.map((l) => resample(l));
  const v = lineUp(vAndStem.map((l) => resample(l)), arm);
  // Ten of each, the V's average blurred 30% toward the arm's: close in place (12 units), still sharing the ink another way.
  const blurred = arm.map((l, i) => l.map(([x, y], j) => [x * 0.3 + v[i][j][0] * 0.7, y * 0.3 + v[i][j][1] * 0.7]));
  const times = (lines, n) => lines.map((l) => l.map(([x, y]) => [x * n, y * n]));
  const groups = { 2: { n: 10, sum: times(arm, 10) }, "2.1": { n: 10, sum: times(blurred, 10) } };
  addDrawing(groups, armAndLine);
  assert.deepEqual(Object.values(groups).map((g) => g.n).sort((a, b) => a - b), [10, 11]);
});

test("with fade, the 1,000th drawing moves its letter as far as the 10th: a fifth of the way", () => {
  const groups = {};
  for (let i = 0; i < 1000; i++) {
    fade(groups);
    addDrawing(groups, [line(140, 146, 140, 258)]);
  }
  fade(groups);
  addDrawing(groups, [line(160, 146, 160, 258)]);
  const [mean] = meanLetter(groups);
  // 140 + 0.2 × 20 (a line 50 away would be drawn another way, and start its own sum)
  assert.ok(mean.every(([x]) => Math.abs(x - 144) < 0.5), `x ${mean[0][0]}`);
});

test("with fade, a way of drawing nobody uses any more goes", () => {
  const groups = {};
  fade(groups);
  addDrawing(groups, [line(170, 104, 172, 106), line(170, 160, 170, 258)]);
  for (let i = 0; i < 30; i++) {
    fade(groups);
    addDrawing(groups, [line(170, 120, 170, 258)]);
  }
  assert.deepEqual(Object.keys(groups), ["1"]);
});

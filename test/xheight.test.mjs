import { test } from "node:test";
import assert from "node:assert/strict";
import { toXHeight } from "../src/xheight.ts";

const line = (...points) => points.slice(1).flatMap(([x, y], i) => Array.from({ length: 20 }, (_, k) => [points[i][0] + ((x - points[i][0]) * k) / 20, points[i][1] + ((y - points[i][1]) * k) / 20])).concat([points.at(-1)]);
const arc = (cx, cy, rx, ry, from, to) => Array.from({ length: 41 }, (_, i) => {
  const a = ((from + ((to - from) * i) / 40) * Math.PI) / 180;
  return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
});
const ends = (lines) => {
  const ys = lines.flat().map(([, y]) => y);
  return [Math.min(...ys), Math.max(...ys)].map(Math.round);
};
const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1, `${what}: ${a}, not ${b}`);

// A b as people draw it, in one line: down a long stem, back up a little, and round a bowl half the letter tall.
const b = [[...line([140, 96], [140, 258], [140, 220]), ...arc(140, 217.5, 60, 40.5, -90, 90)]];
// A g in one line: a small bowl from its top right, up to the start, then a long tail and its hook.
const g = [[...arc(173, 176, 36, 30, -30, -330), ...line([209, 150], [209, 290]), ...arc(185, 290, 24, 14, 0, 180)]];

test("x-height: a b's bowl and a g's come out as tall as an o, the stem and the tail in the room left", () => {
  const [bowl] = toXHeight("b", b);
  near(Math.min(...bowl.slice(41).map(([, y]) => y)), 146, "the top of the b's bowl");
  assert.deepEqual(ends([bowl]), [96, 258]);
  const [round] = toXHeight("g", g);
  near(Math.max(...round.slice(0, 41).map(([, y]) => y)), 258, "the bottom of the g's bowl");
  assert.deepEqual(ends([round]), [146, 316]);
});

test("x-height: a k reaches the x-height line with its arm, also when its leg is a line of its own", () => {
  const k = [line([140, 96], [140, 258]), line([200, 170], [140, 215]), line([155, 205], [205, 258])];
  near(ends([toXHeight("k", k)[1]])[0], 146, "the k's arm");
});

test("x-height: the hook at the foot of a d is not its bowl", () => {
  // In one line: the bowl from its top right, up the stem, back down, and a hook that turns up.
  const d = [[...arc(170, 218, 40, 40, -60, -360), ...line([210, 218], [210, 96], [210, 258], [226, 258], [232, 222])]];
  const [set] = toXHeight("d", d);
  near(Math.min(...set.slice(0, 41).map(([, y]) => y)), 146, "the top of the d's bowl");
});

test("x-height: a stem stays straight, and an i's and a j's reach the x-height line under their dot", () => {
  const stem = toXHeight("b", b)[0].slice(0, 20).map(([x]) => x);
  near(Math.max(...stem), Math.min(...stem), "the b's stem");
  const [i, dot] = toXHeight("i", [line([173, 180], [173, 258]), [[173, 104]]]);
  assert.deepEqual([ends([i]), ends([dot])], [[146, 258], [104, 104]]);
  const [j, over] = toXHeight("j", [line([173, 175], [173, 290], [140, 304]), [[173, 104]]]);
  assert.deepEqual([ends([j]), ends([over])], [[146, 316], [104, 104]]);
});

test("x-height: a letter whose round part can't be told stays as it was", () => {
  const straight = [line([173, 96], [173, 258])];
  for (const glyph of "bdhkij") assert.equal(toXHeight(glyph, straight), straight, glyph);
  assert.deepEqual(toXHeight("g", []), []);
  const wobble = [line([173, 96], [176, 150], [170, 162], [173, 258], [173, 246])];
  assert.equal(toXHeight("h", wobble), wobble);
});

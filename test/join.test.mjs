import { test } from "node:test";
import assert from "node:assert/strict";
import { layJoins } from "../src/join.ts";

const line = (...points) => points.slice(1).flatMap(([x, y], i) => Array.from({ length: 20 }, (_, k) => [points[i][0] + ((x - points[i][0]) * k) / 20, points[i][1] + ((y - points[i][1]) * k) / 20])).concat([points.at(-1)]);
const near = (a, b, what) => assert.ok(Math.abs(a - b) < 0.001, `${what}: ${a}, not ${b}`);
const dot = [[160, 296]];

test("join: a start ب's join reaches the baseline on its left, and the rest stays as drawn", () => {
  const drawn = line([200, 200], [196, 250], [120, 272]);
  const [out, d] = layJoins("\uFE91", [drawn, dot]);
  near(out.at(-1)[1], 258, "the join");
  assert.ok(out[38][1] < drawn[38][1] - 5, "the join is laid along its last part");
  assert.deepEqual(out.slice(0, 20), drawn.slice(0, 20));
  assert.deepEqual(out.map(([x]) => x), drawn.map(([x]) => x));
  assert.deepEqual(d, dot);
});

test("join: a middle ب joins on both sides, whichever way its line was drawn", () => {
  const drawn = line([240, 244], [100, 272]);
  for (const l of [drawn, [...drawn].reverse()]) {
    const [out] = layJoins("\uFE92", [l, dot]);
    near(out[0][1], 258, "one end");
    near(out.at(-1)[1], 258, "the other end");
  }
});

test("join: an end ب joins on its right only", () => {
  const drawn = line([240, 248], [200, 262], [120, 280], [90, 210]);
  const [out] = layJoins("\uFE90", [drawn]);
  near(out[0][1], 258, "the join");
  assert.deepEqual(out.at(-1), drawn.at(-1));
});

test("join: a line end far from the baseline or in from the edge is not a join", () => {
  // An end ک whose top stroke reaches further right than its base.
  const base = line([200, 250], [100, 258]);
  const top = line([150, 120], [260, 100]);
  assert.deepEqual(layJoins("\uFB8F", [base, top]), [base, top]);
  const ends = [line([200, 200], [150, 240], [200, 270])];
  assert.deepEqual(layJoins("\uFE90", [line([260, 180], [100, 200]), ...ends]).slice(1), ends);
});

test("join: a letter alone, any other glyph and no lines stay as they were", () => {
  const drawn = [line([240, 244], [100, 272])];
  for (const glyph of ["\u0628", "\uFEFB", "u", "d"]) assert.equal(layJoins(glyph, drawn), drawn, glyph);
  assert.deepEqual(layJoins("\uFE92", []), []);
  assert.deepEqual(layJoins("\uFE92", [dot]), [dot]);
});

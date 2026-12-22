import { test } from "node:test";
import assert from "node:assert/strict";
import { standFoot } from "../src/foot.ts";

const line = (...points) => points.slice(1).flatMap(([x, y], i) => Array.from({ length: 20 }, (_, k) => [points[i][0] + ((x - points[i][0]) * k) / 20, points[i][1] + ((y - points[i][1]) * k) / 20])).concat([points.at(-1)]);
const near = (a, b, what) => assert.ok(Math.abs(a - b) < 0.001, `${what}: ${a}, not ${b}`);

// A u in one line: down, round, up to the top of its last leg, and down that leg, which stops in the air.
const bowl = [[121, 146], [125, 225], [157, 258], [195, 225], [212, 156]];
const short = line(...bowl, [224, 220]);

test("foot: the last leg of a u reaches the baseline, and the rest stays as drawn", () => {
  const [u] = standFoot("u", [short]);
  near(u.at(-1)[1], 258, "the foot");
  assert.deepEqual(u.slice(0, 81), short.slice(0, 81));
  assert.deepEqual(u.map(([x]) => x), short.map(([x]) => x));
});

test("foot: a leg is found whichever way the line was drawn, and under an accent", () => {
  const dots = [[[150, 100]], [[190, 100]]];
  const back = [...short].reverse();
  const out = standFoot("ü", [...dots, back]);
  assert.deepEqual(out.slice(0, 2), dots);
  assert.deepEqual([...out[2]].reverse(), standFoot("u", [short])[0]);
});

test("foot: a d's tail stays low, and one that is low already is left as it is", () => {
  const d = (tail) => [line([205, 160], [150, 146], [114, 210], [140, 258], [195, 200], [211, 96], [215, 250], [235, tail])];
  const [high] = standFoot("d", d(200));
  near(Math.max(...high.slice(100).map(([, y]) => y)), 258, "the foot");
  near(high.at(-1)[1], 238, "the end of the tail");
  near(standFoot("d", d(240))[0].at(-1)[1], 248, "a low tail");
});

test("foot: a u with no leg, an accent and any other glyph stay as they were", () => {
  const bare = [line(...bowl)];
  assert.equal(standFoot("u", bare), bare);
  const small = [line([121, 175], [125, 235], [157, 258], [195, 235], [205, 190], [207, 196])];
  assert.equal(standFoot("û", small), small);
  assert.equal(standFoot("a", []).length, 0);
  for (const glyph of "hnqgtU") assert.equal(standFoot(glyph, [short])[0], short, glyph);
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { closeRings } from "../src/ring.ts";

const arc = (from, to) => Array.from({ length: 61 }, (_, i) => {
  const a = ((from + ((to - from) * i) / 60) * Math.PI) / 180;
  return [173 + 50 * Math.cos(a), 202 + 56 * Math.sin(a)];
});
const gap = (line) => Math.hypot(line[0][0] - line.at(-1)[0], line[0][1] - line.at(-1)[1]);

test("ring: an o left open closes, each end going half of the way, and the far side stays as drawn", () => {
  const open = arc(-70, 250);
  assert.ok(gap(open) > 30);
  const [closed] = closeRings("o", [open]);
  assert.ok(gap(closed) < 0.001);
  assert.ok(Math.abs(closed[0][0] - 173) < 0.001);
  assert.deepEqual(closed.slice(20, 41), open.slice(20, 41));
  // The line follows its ends: no step jumps.
  const steps = closed.slice(1).map((p, i) => Math.hypot(p[0] - closed[i][0], p[1] - closed[i][1]));
  assert.ok(Math.max(...steps) < 2 * Math.min(...steps));
});

test("ring: an o whose ends pass each other closes too", () => {
  assert.ok(gap(closeRings("o", [arc(-110, 290)])[0]) < 0.001);
});

test("ring: what is not a ring stays as it was", () => {
  const open = [arc(-70, 250)];
  for (const glyph of "cdgpu") assert.equal(closeRings(glyph, open), open, glyph);
  const wide = arc(-30, 210);
  const dot = [[173, 104]];
  const dots = [[150, 104], [160, 110], [151, 105]];
  assert.deepEqual(closeRings("ö", [wide, dot, dots]), [wide, dot, dots]);
  assert.deepEqual(closeRings("o", []), []);
});

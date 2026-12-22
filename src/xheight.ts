/**
 * Community Sans: the round part of a tall letter, as tall as an o.
 *
 * `fit` (shape.ts) sets a drawing on the lines whole, from its highest point to
 * its lowest. People draw a longer stem on a b and a longer tail on a g than
 * type does, so the round part came out smaller than an o, and i and j short.
 * `toXHeight` finds where the round part ends (its seam), makes it as tall as
 * an o, and fits the stem or the tail in the room left.
 *
 * It works on a letter's average when it is read, never on what is stored: the
 * sums stay as people drew them.
 *
 * Pure functions with no imports. Drawing-box units, y down (see drawing.ts).
 */

type Point = number[];
type Line = Point[];

const CENTRE = 173;
const X_LINE = 146;
const BASELINE = 258;
const ASCENDER = 96;
const DOT = 104;
/** A line turns back once it has gone this far the other way: less is the hand's wobble. */
const TURN = 25;
/** The round part ends somewhere between these shares of the letter's height. Found elsewhere, it is something else. */
const RANGE = [0.2, 0.85];
/** The most the round part grows: a very small one is left part of the way. */
const MOST = 2.6;
/** How much of its growth in height the round part takes in width: people draw it wider than an o. */
const WIDEN = 0.6;
/** Where `fit` ends tails, and where they end here: a little lower, so that a g's hook has room to turn. */
const FIT_TAIL = 304;
const TAIL = 316;
/** Past the seam, the width goes back to the hand's own over this many units. */
const BLEND = 24;

const length = (line: Line) => line.reduce((d, p, i) => (i ? d + Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]) : 0), 0);

/** The heights where a line turns back down, its ends included. */
function peaks(heights: number[]): number[] {
  const out: number[] = [];
  let rising = true;
  let far = heights[0];
  for (const h of heights) {
    if (rising ? h > far : h < far) far = h;
    else if (Math.abs(h - far) > TURN) {
      if (rising) out.push(far);
      rising = !rising;
      far = h;
    }
  }
  return rising ? [...out, far] : out;
}

/**
 * How each letter is read: the line it is measured from, which way is up from
 * there, and the lines its round part and its far end go to. A g hangs from
 * the x-height line, so its up is down. An i and a j have a stem in place of a
 * round part, which grows taller and no wider; a j's stem includes its tail.
 */
type Side = { from: number; way: 1 | -1; start: number; part: number; end: number; round: boolean };
function sideOf(glyph: string): Side | null {
  if ("bdhk".includes(glyph)) return { from: BASELINE, way: -1, start: BASELINE, part: X_LINE, end: ASCENDER, round: true };
  if ("gpqy".includes(glyph)) return { from: X_LINE, way: 1, start: X_LINE, part: BASELINE, end: TAIL, round: true };
  if (glyph === "i") return { from: BASELINE, way: -1, start: BASELINE, part: X_LINE, end: DOT, round: false };
  if (glyph === "j") return { from: FIT_TAIL, way: -1, start: TAIL, part: X_LINE, end: DOT, round: false };
  return null;
}

/** The letter with its round part as tall as an o. Any other glyph, or one whose round part can't be told, as it was. */
export function toXHeight(glyph: string, lines: Line[]): Line[] {
  const side = sideOf(glyph);
  const points = lines.flat();
  if (!side || !points.length) return lines;
  const { from, way, start, part, end, round } = side;
  const up = ([, y]: Point) => (y - from) * way;
  const tall = Math.max(...points.map(up));
  const seams = round
    ? lines.flatMap((line) => peaks(line.map(up))).filter((h) => h > tall * RANGE[0] && h < tall * RANGE[1])
    : lines.length > 1
      ? [Math.max(...lines.reduce((a, b) => (length(b) > length(a) ? b : a)).map(up))]
      : [];
  if (!seams.length) return lines;
  // A k's leg may be its own line, starting under the arm: the arm's end is the one that counts.
  // A d's stem may end in a hook that turns up: the bowl is the higher of the two.
  const seam = "dk".includes(glyph) ? Math.max(...seams) : Math.min(...seams);
  if (seam <= 0 || seam >= tall) return lines;

  const taller = Math.min(MOST, Math.abs(part - start) / seam);
  const wider = round ? taller ** WIDEN : 1;
  const grown = seam * taller;
  const rest = (Math.abs(end - start) - grown) / (tall - seam);

  // Where the stem or tail leaves the round part: past there, it keeps the width the hand gave it.
  const leaves = lines.flatMap((line) =>
    line.slice(1).flatMap((p, i) => {
      const [a, b] = [up(line[i]), up(p)];
      return a > seam === b > seam ? [] : [line[i][0] + ((p[0] - line[i][0]) * (seam - a)) / (b - a)];
    }),
  );
  const stem = leaves.length ? leaves.reduce((a, b) => a + b, 0) / leaves.length : CENTRE;
  const set = lines.map((line) =>
    line.map((p) => {
      const h = up(p);
      const past = Math.min(1, Math.max(0, (h - seam) / BLEND));
      const wide = wider + (1 - wider) * past;
      return [stem + (p[0] - stem) * wide, start + way * (h <= seam ? h * taller : grown + (h - seam) * rest)];
    }),
  );
  const xs = set.flat().map(([x]) => x);
  const shift = CENTRE - (Math.min(...xs) + Math.max(...xs)) / 2;
  return set.map((line) => line.map(([x, y]) => [x + shift, y]));
}

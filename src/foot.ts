/**
 * Community Sans: a u and a d that stand on their last leg.
 *
 * Some people end the last leg of a u straight down on the baseline, some turn
 * it up into a tail, some leave it out: averaged, it stopped in the air, or its
 * tail climbed halfway up the letter. `standFoot` stretches the leg from its
 * top until it stands on the baseline, and keeps the tail after it low.
 *
 * Like xheight.ts, it works on a letter's average when the site reads it, never
 * on what is stored: the sums stay as people drew them.
 *
 * Pure functions with no imports. Drawing-box units, y down.
 */

type Line = number[][];

/** Glyphs that end on a leg at the right. Not an h or an n: theirs already reaches the baseline. */
const LEGS = new Set("aàáâãäåduùúûü");
const X_LINE = 146;
const BASELINE = 258;
/** A line goes up or down once it has gone this far: less is the hand's wobble. */
const TURN = 14;
/** The highest a tail climbs above the baseline: about a sixth of an o. */
const TAIL = 20;
/** A line that climbs more than this share of its height after its lowest point has no tail there: it is the right side of a u with no leg. */
const SIDE = 0.5;
/** A line that stays above this is an accent. */
const ACCENT = X_LINE + 34;

/** Where the leg that a line ends on starts (its top) and stands (its foot). Null if it doesn't end on one. */
function legOf(line: Line): { top: number; foot: number } | null {
  let foot = line.length - 1;
  let i = foot;
  // Back from the end: down the tail, if there is one, to the foot...
  for (; i >= 0 && line[foot][1] - line[i][1] < TURN; i--) if (line[i][1] > line[foot][1]) foot = i;
  const tall = line[foot][1] - Math.min(...line.map(([, y]) => y));
  if (i < 0 || line[foot][1] - line[line.length - 1][1] > tall * SIDE) return null;
  // ...then up the leg to its top.
  let top = i;
  for (; i >= 0 && line[i][1] - line[top][1] < TURN; i--) if (line[i][1] < line[top][1]) top = i;
  return { top, foot };
}

/** The letter with its last leg on the baseline and its tail low. Any other glyph, or one with no such leg, as it was. */
export function standFoot(glyph: string, lines: Line[]): Line[] {
  if (!LEGS.has(glyph)) return lines;
  // The leg may be at either end of a line, whichever way people drew it: the one furthest right counts.
  const legs = lines.flatMap((drawn, at) =>
    Math.max(...drawn.map(([, y]) => y)) < ACCENT
      ? []
      : [false, true].flatMap((back) => {
          const line = back ? [...drawn].reverse() : drawn;
          const leg = legOf(line);
          return leg ? [{ at, back, line, ...leg }] : [];
        }),
  );
  if (!legs.length) return lines;
  const { at, back, line, top, foot } = legs.reduce((a, b) => (b.line[b.foot][0] > a.line[a.foot][0] ? b : a));
  const [head, floor] = [line[top][1], line[foot][1]];
  const longer = (BASELINE - head) / (floor - head);
  const climb = floor - Math.min(...line.slice(foot).map(([, y]) => y));
  const lower = Math.min(1, TAIL / Math.max(1, climb));
  const set = line.map(([x, y], i) => [x, i <= top ? y : i <= foot ? head + (y - head) * longer : BASELINE - (floor - y) * lower]);
  return lines.map((l, i) => (i === at ? (back ? set.reverse() : set) : l));
}

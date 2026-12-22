/**
 * Community Sans: an o that closes.
 *
 * Most people end an o where they began it. Some leave a gap, and some draw it
 * joined up, with a tail in and a tail out: averaged with the others, the tails
 * pull its two ends apart, and it read as a u. `closeRings` brings
 * the ends back together, each half of the way, and the line near them follows.
 *
 * Like xheight.ts, it works on a letter's average when the site reads it, never
 * on what is stored: the sums stay as people drew them.
 *
 * Pure functions with no imports. Drawing-box units.
 */

type Line = number[][];

/** Glyphs with a line that ends where it began. Not a d or a p: their round part ends on the stem. */
const RINGS = new Set("oöóôõòøOÖØQ08%∞☺☮");
/** Ends further apart than this share of the line's length are not a ring's: a stem, a mouth, a c. */
const NEAR = 0.25;
/** A shorter line is a dot, or an accent. */
const SHORT = 100;
/** How far from each end the line follows, as a share of its length. */
const REACH = 0.25;

/** The letter with its rings closed. Any other glyph as it was. */
export function closeRings(glyph: string, lines: Line[]): Line[] {
  return RINGS.has(glyph) ? lines.map(closeRing) : lines;
}

function closeRing(line: Line): Line {
  let length = 0;
  const at = line.map(([x, y], i) => (length += i ? Math.hypot(x - line[i - 1][0], y - line[i - 1][1]) : 0));
  if (length < SHORT) return line;
  const [first, last] = [line[0], line[line.length - 1]];
  const [dx, dy] = [last[0] - first[0], last[1] - first[1]];
  if (Math.hypot(dx, dy) > length * NEAR) return line;
  // 1 at an end of the line, 0 from `REACH` on, with no corner at either.
  const pull = (along: number) => (along < length * REACH ? (1 + Math.cos((Math.PI * along) / (length * REACH))) / 2 : 0);
  return line.map(([x, y], i) => {
    const half = (pull(at[i]) - pull(length - at[i])) / 2;
    return [x + dx * half, y + dy * half];
  });
}

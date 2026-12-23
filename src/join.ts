/**
 * Community Sans: Persian letters that join their neighbours on the baseline.
 *
 * `fit` sets a drawing on the lines by its ink, so the line that joins a
 * Persian letter to the next one ends wherever its dots and tails put it, and
 * two neighbours don't meet. `layJoins` lays the last part of each join line
 * on the baseline: the end on the right of a letter at the end of a word, on
 * the left of one at the start, on both sides of one in the middle.
 *
 * Like foot.ts, it works on a letter's average when the site reads it, never
 * on what is stored: the sums stay as people drew them.
 *
 * Pure functions with no imports. Drawing-box units, y down.
 */

type Line = number[][];

const BASELINE = 258;
/** How much of a join line is laid on the baseline, less and less further in. */
const LAY = 48;
/** A line end further than this from the baseline is not a join. */
const REACH = 40;
/** A join ends at the edge of the letter: a line end further in than this is not one. */
const EDGE = 24;

/** The forms that join on their right: at the end of a word or in the middle, and لا at the end. */
const RIGHT = new Set("ﺎﺐﭗﺖﺚﺞﭻﺢﺦﺪﺬﺮﺰﮋﺲﺶﺺﺾﻂﻆﻊﻎﻒﻖﮏﮓﻞﻢﻦﻮﻪﯽﺒﭙﺘﺜﺠﭽﺤﺨﺴﺸﺼﻀﻄﻈﻌﻐﻔﻘﮑﮕﻠﻤﻨﻬﯿﻼ");
/** The forms that join on their left: at the start of a word or in the middle. */
const LEFT = new Set("ﺑﭘﺗﺛﺟﭼﺣﺧﺳﺷﺻﺿﻃﻇﻋﻏﻓﻗﮐﮔﻟﻣﻧﻫﯾﺒﭙﺘﺜﺠﭽﺤﺨﺴﺸﺼﻀﻄﻈﻌﻐﻔﻘﮑﮕﻠﻤﻨﻬﯿ");

/** The line laid on the baseline at one end, `last` or first, and as drawn from LAY on. */
function lay(line: Line, last: boolean): Line {
  const from = last ? [...line].reverse() : line;
  let walked = 0;
  const laid = from.map(([x, y], i) => {
    if (i) walked += Math.hypot(x - from[i - 1][0], y - from[i - 1][1]);
    const t = Math.max(0, 1 - walked / LAY);
    return [x, y + (BASELINE - y) * t * t * (3 - 2 * t)];
  });
  return last ? laid.reverse() : laid;
}

/** The letter with its join on one side (1 right, -1 left) on the baseline. As it was if no line ends there. */
function joinSide(lines: Line[], side: 1 | -1): Line[] {
  const ink = lines.filter((line) => line.length > 1);
  if (!ink.length) return lines;
  const edge = Math.max(...ink.flat().map(([x]) => x * side));
  let end: { at: number; last: boolean; out: number } | null = null;
  for (const [at, line] of lines.entries()) {
    if (line.length < 2) continue;
    for (const last of [false, true]) {
      const [x, y] = line[last ? line.length - 1 : 0];
      if (Math.abs(y - BASELINE) <= REACH && (!end || x * side > end.out)) end = { at, last, out: x * side };
    }
  }
  if (!end || edge - end.out > EDGE) return lines;
  const { at, last } = end;
  return lines.map((line, i) => (i === at ? lay(line, last) : line));
}

/** The letter with its joins on the baseline. Any other glyph as it was. */
export function layJoins(glyph: string, lines: Line[]): Line[] {
  if (RIGHT.has(glyph)) lines = joinSide(lines, 1);
  if (LEFT.has(glyph)) lines = joinSide(lines, -1);
  return lines;
}

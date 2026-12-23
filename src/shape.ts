/**
 * Community Sans: setting a drawing like type, before it joins the average.
 *
 * People draw at any size, anywhere in the box, with a shaky finger. `fit`
 * scales a drawing evenly and sets it on the lines, like every other letter.
 * `clean` redraws each line as a few smooth curves that stay within `CLEAN`
 * units of the hand, with its corners kept. Neither looks at what the letter
 * should be: a looped g stays a looped g.
 *
 * Pure functions with no imports: the page uses `fit` too. Points are in
 * drawing-box units (346 × 400, y down, x-height line at 146, baseline at 258).
 */

/**
 * How far a cleaned line may leave the hand, in box units: 0 keeps the lines as
 * drawn, 5 takes the shakes out, 11 starts to lose the hand. Changing it draws
 * the whole font again from the original drawings.
 */
export const CLEAN = 5;

type Point = number[];
type Line = Point[];

const CENTRE = 173;
const X_LINE = 146;
const BASELINE = 258;
const DIGIT_TOP = 108;
const MAX_WIDTH = 300;
const SCALE = { least: 0.5, most: 4 };

/** Where the ink of a glyph starts and ends, top to bottom. */
const HEIGHTS: Record<string, readonly [number, number]> = {};
const heights = (glyphs: string, top: number, bottom: number) => {
  for (const glyph of glyphs) HEIGHTS[glyph] = [top, bottom];
};
heights("acemnorsuvwxz", X_LINE, BASELINE);
heights("bdfhkl", 96, BASELINE);
heights("t", 112, BASELINE);
heights("i", 104, BASELINE);
heights("j", 104, 304);
heights("gpqy", X_LINE, 304);
heights("0123456789!?&#", DIGIT_TOP, BASELINE);
heights("ABCDEFGHIJKLMNOPRSTUVWXYZ", DIGIT_TOP, BASELINE);
// A Q's tail often runs below the baseline: standing on it, the bowl would float.
heights("Q", DIGIT_TOP, 272);
heights("()", 92, 286);
heights("@", DIGIT_TOP, 280);
heights(":", 160, BASELINE);
heights(";", 160, 282);
heights("éèàñüßäöåáíóúâêîôûëïùãõìò", 96, BASELINE);
heights("æœ", X_LINE, BASELINE);
heights("ð", 96, BASELINE);
heights("þ", 96, 304);
// An ø's slash runs a little past the o, above and below.
heights("ø", 136, 268);
heights("Æ", DIGIT_TOP, BASELINE);
heights("Ø", 98, 268);
heights("ÅÄÖÜÉÑ", 78, BASELINE);
heights("Ç", DIGIT_TOP, 300);
heights("ŒÞÐ", DIGIT_TOP, BASELINE);
heights("ç", X_LINE, 300);
heights("¿¡", X_LINE, 296);
heights("€$£%/\\♡☺☆♫☮☃☂♞☠✂♛✈☄", DIGIT_TOP, BASELINE);
heights("+<>", 154, 246);
heights("[]{}|", 92, 286);
heights("*", DIGIT_TOP, 180);
heights("^", DIGIT_TOP, 150);
heights("~", 190, 222);
heights("=", 180, 220);
heights("∞", 158, 242);
heights("𝄞", 86, 304);
// Persian letters, alone and at the end of a word. A start or middle form stays on the baseline, but for dots below.
heights("اطظکگﺎﻂﻆﮏﮓ", 96, BASELINE);
heights("لﻞ", 96, 304);
heights("تثفذﺖﺚﻒﺬ", 112, BASELINE);
heights("بپﺐﭗ", 176, 300);
heights("رﺮ", 180, 300);
heights("مﻢ", 190, 304);
heights("زنﺰﻦ", X_LINE, 300);
heights("ژﮋ", 112, 300);
heights("جچحسصعویﺞﭻﺢﺲﺺﻊﻮﯽ", X_LINE, 304);
heights("خشضغقﺦﺶﺾﻎﻖ", 112, 304);
heights("ﻃﻄﻇﻈﮐﮑﮔﮕﻟﻠﻻﻼ", 96, BASELINE);
heights("ﺗﺘﺛﺜﻓﻔﻗﻘﺧﺨﺷﺸﺿﻀﻏﻐ", 112, BASELINE);
heights("ﺑﺒﭘﭙﯾﯿ", 176, 300);
heights("ﺟﺠﭼﭽ", X_LINE, 300);
heights("۱۲۳۴۶۷۸۹؟", DIGIT_TOP, BASELINE);
heights("۵", X_LINE, BASELINE);
heights("؛", 160, BASELINE);

/** Marks too small to take a height: they are moved, never scaled. */
const PLACES: Record<string, readonly ["top" | "middle" | "bottom", number]> = {
  ".": ["bottom", BASELINE],
  ",": ["top", 244],
  "'": ["top", DIGIT_TOP],
  '"': ["top", DIGIT_TOP],
  "-": ["middle", 206],
  "`": ["top", DIGIT_TOP],
  _: ["middle", 282],
  "۰": ["middle", 202],
  "،": ["bottom", BASELINE],
};

/** Glyphs with a line that may close on itself: a small gap there is closed. An e or a c is never closed. */
const RINGS = new Set("abdgopq0689BDOPQRà%∞☺☮☃äöåøáó☂♞☠âôãõòØÅÖ✂♛✈☄þÞðÐه۵صضطظمفقوﻪﺺﺾﻂﻆﻢﻒﻖﻮﻫﻬﺻﺼﺿﻀﻃﻄﻇﻈﻣﻤﻓﻔﻗﻘﻌﻻﻼ");

const bounds = (lines: Line[]) => {
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const line of lines) {
    for (const [x, y] of line) {
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  return { left, top, right, bottom };
};

/** The drawing set on the lines at its glyph's height, its proportions kept, centred in the box. */
export function fit(glyph: string, lines: Line[]): Line[] {
  const { left, top, right, bottom } = bounds(lines);
  if (!Number.isFinite(left)) return lines;
  const middle = (left + right) / 2;
  const place = PLACES[glyph];
  if (place) {
    const [edge, y] = place;
    const from = edge === "top" ? top : edge === "bottom" ? bottom : (top + bottom) / 2;
    return lines.map((line) => line.map((p) => [p[0] - middle + CENTRE, p[1] - from + y]));
  }
  const [to, foot] = HEIGHTS[glyph] ?? [X_LINE, BASELINE];
  const wanted = (foot - to) / Math.max(1, bottom - top);
  const widest = MAX_WIDTH / Math.max(1, right - left);
  const scale = Math.min(SCALE.most, Math.max(SCALE.least, wanted), widest);
  return lines.map((line) => line.map((p) => [(p[0] - middle) * scale + CENTRE, (p[1] - bottom) * scale + foot]));
}

const sub = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1]];
const add = (a: Point, b: Point): Point => [a[0] + b[0], a[1] + b[1]];
const times = (a: Point, k: number): Point => [a[0] * k, a[1] * k];
const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1];
const size = (a: Point) => Math.hypot(a[0], a[1]);
const unit = (a: Point) => times(a, 1 / (size(a) || 1));

const DOT_SIZE = 14; // a line smaller than this is a dot
const STEP = 3; // a line is read at points this far apart...
const MAX_POINTS = 500; // ...or further, so that a long scribble stays quick
const LOOK = 4; // a corner is judged this many points to each side
const CORNER = Math.cos((62 * Math.PI) / 180); // the line turning more than this is a corner
const MIN_PIECE = 6; // points between two corners

/** The line at even steps. */
function even(line: Line, step: number): Line {
  const out = [line[0].slice(0, 2)];
  let walked = 0;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1];
    const along = sub(line[i], a);
    const length = size(along);
    if (!length) continue;
    let t = step - walked;
    for (; t <= length; t += step) out.push(add(a, times(along, t / length)));
    walked = length - (t - step);
  }
  const last = line[line.length - 1];
  if (walked > step / 3) out.push(last.slice(0, 2));
  return out;
}

type Curve = readonly [Point, Point, Point, Point];

const onCurve = ([a, b, c, d]: Curve, t: number): Point => {
  const v = 1 - t;
  const [wa, wb, wc, wd] = [v * v * v, 3 * v * v * t, 3 * v * t * t, t * t * t];
  return [a[0] * wa + b[0] * wb + c[0] * wc + d[0] * wd, a[1] * wa + b[1] * wb + c[1] * wc + d[1] * wd];
};

/** The curve closest to the points, leaving each end in the given direction (least squares). */
function closestCurve(points: Line, at: number[], leave: Point, arrive: Point): Curve {
  const a = points[0];
  const d = points[points.length - 1];
  let [aa, ac, cc, ra, rc] = [0, 0, 0, 0, 0];
  points.forEach((p, i) => {
    const t = at[i];
    const v = 1 - t;
    const [wb, wc] = [3 * v * v * t, 3 * v * t * t];
    const rest = sub(p, add(times(a, v * v * v + wb), times(d, t * t * t + wc)));
    const [A, C] = [times(leave, wb), times(arrive, wc)];
    aa += dot(A, A);
    ac += dot(A, C);
    cc += dot(C, C);
    ra += dot(A, rest);
    rc += dot(C, rest);
  });
  const det = aa * cc - ac * ac;
  const length = size(sub(d, a));
  let reachA = det ? (ra * cc - rc * ac) / det : 0;
  let reachD = det ? (aa * rc - ac * ra) / det : 0;
  const far = length + points.length * STEP;
  const fits = (reach: number) => reach > length * 0.01 && reach < far;
  if (!fits(reachA) || !fits(reachD)) reachA = reachD = length / 3;
  return [a, add(a, times(leave, reachA)), add(d, times(arrive, reachD)), d];
}

/** The fewest smooth curves within `tolerance` of the points (after Schneider, Graphics Gems, 1990). */
function curves(points: Line, tolerance: number, leave?: Point, arrive?: Point): Curve[] {
  const last = points.length - 1;
  if (last < 2) {
    const third = times(sub(points[last], points[0]), 1 / 3);
    return [[points[0], add(points[0], third), sub(points[last], third), points[last]]];
  }
  const ahead = Math.min(5, last);
  leave ??= unit(sub(points[ahead], points[0]));
  arrive ??= unit(sub(points[last - ahead], points[last]));

  const along = [0];
  for (let i = 1; i <= last; i++) along.push(along[i - 1] + size(sub(points[i], points[i - 1])));
  let at = along.map((d) => d / (along[last] || 1));
  let split = last >> 1;
  for (let round = 0; round < 8; round++) {
    const curve = closestCurve(points, at, leave, arrive);
    let worst = 0;
    points.forEach((p, i) => {
      const off = size(sub(onCurve(curve, at[i]), p));
      if (off > worst) [worst, split] = [off, i];
    });
    if (worst <= tolerance) return [curve];
    at = at.map((t, i) => {
      let best = t;
      let least = Infinity;
      for (let k = -6; k <= 6; k++) {
        const near = Math.min(1, Math.max(0, t + k * 0.01));
        const off = size(sub(onCurve(curve, near), points[i]));
        if (off < least) [best, least] = [near, off];
      }
      return best;
    });
  }
  split = Math.min(last - 1, Math.max(1, split));
  const side = Math.min(5, split, last - split);
  const through = unit(sub(points[split - side], points[split + side]));
  return [
    ...curves(points.slice(0, split + 1), tolerance, leave, through),
    ...curves(points.slice(split), tolerance, times(through, -1), arrive),
  ];
}

/** A nearly closed line, closed: its ends meet halfway, and it now starts opposite the join, so the join is smoothed like the rest. */
function closeRing(points: Line): Line {
  const trim = Math.min(3, points.length >> 4);
  const open = points.slice(trim, points.length - trim);
  const gap = sub(open[0], open[open.length - 1]);
  const steps = Math.floor(size(gap) / STEP);
  const bridge = Array.from({ length: Math.max(0, steps - 1) }, (_, i) =>
    add(open[open.length - 1], times(gap, (i + 1) / steps)),
  );
  const half = open.length >> 1;
  return [...open.slice(half), ...bridge, ...open.slice(0, half + 1)];
}

/** Where the line turns sharply, by index, its two ends included. `skip`: the indexes that can't be one. */
function corners(points: Line, skip?: readonly [number, number]): number[] {
  const last = points.length - 1;
  const bend = points.map((p, i) => {
    if (i < LOOK || i > last - LOOK || (skip && i >= skip[0] && i <= skip[1])) return 1;
    return dot(unit(sub(p, points[i - LOOK])), unit(sub(points[i + LOOK], p)));
  });
  const cuts = [0];
  bend.forEach((b, i) => {
    if (b >= CORNER || i - cuts[cuts.length - 1] < MIN_PIECE || last - i < MIN_PIECE) return;
    if (b === Math.min(...bend.slice(Math.max(0, i - 5), i + 6))) cuts.push(i);
  });
  return [...cuts, last];
}

/** One line redrawn smoothly, corners kept. A dot is a one-point line. */
function cleanLine(line: Line, step: number, tolerance: number, mayClose: boolean): Line {
  const { left, top, right, bottom } = bounds([line]);
  if (Math.max(right - left, bottom - top) < DOT_SIZE) return [[(left + right) / 2, (top + bottom) / 2]];
  let points = even(line, step);
  const total = points.length * step;
  const ring =
    mayClose && total > 130 && points.length > 24 &&
    size(sub(points[0], points[points.length - 1])) < Math.min(34, total * 0.12);
  let join: readonly [number, number] | undefined;
  if (ring) {
    points = closeRing(points);
    const middle = points.length >> 1;
    join = [middle - 10, middle + 10];
  }
  const cuts = corners(points, join);
  const out: Line = [];
  for (let i = 1; i < cuts.length; i++) {
    const piece = points.slice(cuts[i - 1], cuts[i] + 1);
    const [a, b] = [piece[0], piece[piece.length - 1]];
    const chord = sub(b, a);
    const length = size(chord);
    const off = Math.max(...piece.map((p) => Math.abs(chord[0] * (p[1] - a[1]) - chord[1] * (p[0] - a[0])) / (length || 1)));
    if (length > 8 && off < Math.max(tolerance, length * tolerance * 0.012)) {
      out.push(a, b);
      continue;
    }
    // A ring leaves its start the way it comes back to it.
    const round = ring && cuts.length === 2 ? unit(sub(piece[4], piece[piece.length - 5])) : undefined;
    for (const curve of curves(piece, tolerance, round, round && times(round, -1))) {
      for (let t = 0; t <= 12; t++) out.push(onCurve(curve, t / 12));
    }
  }
  return out;
}

/** The drawing's lines without the hand's shakes. */
export function clean(glyph: string, lines: Line[], tolerance = CLEAN): Line[] {
  if (!tolerance) return lines.map((line) => line.map((p) => [p[0], p[1]]));
  const total = lines.reduce((sum, line) => line.reduce((d, p, i) => (i ? d + size(sub(p, line[i - 1])) : d), sum), 0);
  const step = Math.max(STEP, total / MAX_POINTS);
  return lines.filter((line) => line.length).map((line) => cleanLine(line, step, tolerance, RINGS.has(glyph)));
}

/** A drawing as the font reads it: on the lines, cleaned, and on the lines again, since cleaning moves its edges a little. */
export const settle = (glyph: string, lines: Line[], tolerance = CLEAN): Line[] =>
  fit(glyph, clean(glyph, fit(glyph, lines), tolerance));

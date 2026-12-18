/**
 * Community Sans: the average letter, point by point.
 *
 * Every drawing's lines are cut into `POINTS` points each, lined up with the
 * crowd's (same order, same direction, and for a closed line the same start),
 * each point paired with the crowd's matching point even where the hands spent
 * their ink differently (a small inner a in a big @), and added to a running
 * sum. The first drawing of a letter is lined up with a good one (the site keeps one per letter),
 * so that an odd first hand can't set the order for everyone after. The average is the sum divided by the count:
 * everyone counts the same, and nothing smooths it afterwards, so it keeps the
 * crowd's wobble. Drawings made with a different number of lines can't be
 * lined up with each other, so each number of lines keeps its own sum, and the
 * letter shows the one most people drew.
 *
 * Pure functions with no imports.
 * Points are in drawing-box units.
 */

/** Points per line in the sum. */
export const POINTS = 96;

const BAND = 18; // how many points ahead or behind a point may pair with the crowd's
const DOT = 12; // an average line shorter than this is a dot
const CLOSED = 0.15; // a line whose ends are this close, as a share of its length, is closed (an o)

type Line = number[][];

/** The sum of the drawings made with one number of lines. */
export type Group = { n: number; sum: Line[] };
/** Per number of lines. */
export type Groups = Record<string, Group>;

const length = (line: Line) =>
  line.reduce((d, p, i) => (i ? d + Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]) : d), 0);

/** The line as `count` points at even steps along it. A dot is `count` times the same point. */
export function resample(line: Line, count = POINTS): Line {
  const total = length(line);
  if (line.length < 2 || total < 1) return Array.from({ length: count }, () => [line[0][0], line[0][1]]);
  const out: Line = [];
  let i = 1;
  let walked = 0;
  for (let k = 0; k < count; k++) {
    const want = (total * k) / (count - 1);
    let seg = Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
    while (i < line.length - 1 && walked + seg < want) {
      walked += seg;
      i++;
      seg = Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
    }
    const t = seg ? Math.min(1, Math.max(0, (want - walked) / seg)) : 0;
    const [a, b] = [line[i - 1], line[i]];
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return out;
}

const gap = (a: Line, b: Line) => a.reduce((s, p, i) => s + Math.hypot(p[0] - b[i][0], p[1] - b[i][1]), 0);
const isClosed = (line: Line) => {
  const total = length(line);
  return total > DOT * 3 && Math.hypot(line[0][0] - line[line.length - 1][0], line[0][1] - line[line.length - 1][1]) < total * CLOSED;
};

/** The ways one line can be read: both directions, and for a closed line, every start. */
function readings(line: Line, closed: boolean): Line[] {
  const back = [...line].reverse();
  if (!closed) return [line, back];
  const out: Line[] = [];
  const ring = line.slice(0, -1);
  for (const r of [ring, [...ring].reverse()]) {
    for (let s = 0; s < r.length; s += 2) {
      const turned = [...r.slice(s), ...r.slice(0, s)];
      out.push([...turned, turned[0]]);
    }
  }
  return out;
}

function orders(k: number): number[][] {
  if (k === 0) return [[]];
  const out: number[][] = [];
  for (const rest of orders(k - 1)) for (let i = 0; i <= rest.length; i++) out.push([...rest.slice(0, i), k - 1, ...rest.slice(i)]);
  return out;
}

/** The drawing's lines in the order, direction and start closest to `to`. */
export function lineUp(lines: Line[], to: Line[]): Line[] {
  const k = lines.length;
  // best[i][j]: drawing line j read the way closest to average line i.
  const best = to.map((target) => {
    const closed = isClosed(target);
    return lines.map((line) => {
      let pick = line;
      let least = Infinity;
      for (const reading of readings(line, closed && isClosed(line))) {
        const g = gap(reading, target);
        if (g < least) [pick, least] = [reading, g];
      }
      return { line: pick, cost: least };
    });
  });
  if (k <= 6) {
    let order: number[] = [];
    let least = Infinity;
    for (const o of orders(k)) {
      const cost = o.reduce((sum, j, i) => sum + best[i][j].cost, 0);
      if (cost < least) [order, least] = [o, cost];
    }
    return order.map((j, i) => warp(best[i][j].line, to[i]));
  }
  // Many lines (a # drawn in short strokes): each takes the closest one left.
  const left = new Set(lines.map((_, j) => j));
  return to.map((_, i) => {
    let pick = -1;
    for (const j of left) if (pick < 0 || best[i][j].cost < best[i][pick].cost) pick = j;
    left.delete(pick);
    return warp(best[i][pick].line, to[i]);
  });
}

/**
 * The line again at `to`'s points, each the mean of the points of `line` that
 * pair with it (dynamic time warping within `BAND`): where one hand drew a part
 * small and another big, the parts still pair, not the points at the same
 * share of the length.
 */
export function warp(line: Line, to: Line): Line {
  const n = to.length;
  const cost = new Float64Array(n * n).fill(Infinity);
  const from = new Int8Array(n * n);
  const d = (i: number, j: number) => Math.hypot(line[i][0] - to[j][0], line[i][1] - to[j][1]);
  for (let i = 0; i < n; i++) {
    for (let j = Math.max(0, i - BAND); j <= Math.min(n - 1, i + BAND); j++) {
      if (!i && !j) {
        cost[0] = d(0, 0);
        continue;
      }
      const moves = [i && j ? cost[(i - 1) * n + j - 1] : Infinity, i ? cost[(i - 1) * n + j] : Infinity, j ? cost[i * n + j - 1] : Infinity];
      const k = moves[0] <= moves[1] && moves[0] <= moves[2] ? 0 : moves[1] <= moves[2] ? 1 : 2;
      cost[i * n + j] = moves[k] + d(i, j);
      from[i * n + j] = k;
    }
  }
  const sum = to.map(() => [0, 0, 0]);
  for (let i = n - 1, j = n - 1; ; ) {
    sum[j][0] += line[i][0];
    sum[j][1] += line[i][1];
    sum[j][2]++;
    if (!i && !j) break;
    const k = from[i * n + j];
    if (k === 0) [i, j] = [i - 1, j - 1];
    else if (k === 1) i--;
    else j--;
  }
  return sum.map(([x, y, c]) => [x / c, y / c]);
}

const tenth = (n: number) => Math.round(n * 10) / 10;

/**
 * Adds one drawing, already set on the lines, to the sum of drawings with as
 * many lines. Changes `groups`. `seed`: a good drawing of the letter, that the
 * first drawing with as many lines is lined up with.
 */
export function addDrawing(groups: Groups, lines: Line[], seed?: Line[]): void {
  const drawn = lines.filter((line) => line.length).map((line) => resample(line));
  if (!drawn.length) return;
  const key = String(drawn.length);
  const group = groups[key];
  if (!group) {
    const first = seed?.length === drawn.length ? lineUp(drawn, seed.map((line) => resample(line))) : drawn;
    groups[key] = { n: 1, sum: first.map((line) => line.map(([x, y]) => [tenth(x), tenth(y)])) };
    return;
  }
  const mean = group.sum.map((line) => line.map(([x, y]) => [x / group.n, y / group.n]));
  const lined = lineUp(drawn, mean);
  group.sum = group.sum.map((line, i) => line.map(([x, y], j) => [tenth(x + lined[i][j][0]), tenth(y + lined[i][j][1])]));
  group.n++;
}

/** The average of the most drawn number of lines (fewer lines on a tie). A short line is a dot. */
export function meanLetter(groups: Groups): Line[] {
  let pick: string | null = null;
  for (const key of Object.keys(groups)) {
    if (!pick || groups[key].n > groups[pick].n || (groups[key].n === groups[pick].n && Number(key) < Number(pick))) pick = key;
  }
  if (!pick) return [];
  const { n, sum } = groups[pick];
  return sum.map((line) => {
    const mean = line.map(([x, y]) => [x / n, y / n]);
    if (length(mean) < DOT) {
      const [x, y] = mean.reduce(([a, b], p) => [a + p[0] / mean.length, b + p[1] / mean.length], [0, 0]);
      return [[x, y]];
    }
    return simplify(mean, 0.3);
  });
}

/** The same line with the points it doesn't need left out (Ramer-Douglas-Peucker): a tenth of a unit is not a shape. */
function simplify(points: Line, tolerance: number): Line {
  if (points.length < 3) return points;
  const [ax, ay] = points[0];
  const [bx, by] = points[points.length - 1];
  const len = Math.hypot(bx - ax, by - ay);
  let worst = 0;
  let index = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const [px, py] = points[i];
    const d = len ? Math.abs((bx - ax) * (ay - py) - (ax - px) * (by - ay)) / len : Math.hypot(px - ax, py - ay);
    if (d > worst) [worst, index] = [d, i];
  }
  if (worst <= tolerance) return [points[0], points[points.length - 1]];
  return [...simplify(points.slice(0, index + 1), tolerance).slice(0, -1), ...simplify(points.slice(index), tolerance)];
}

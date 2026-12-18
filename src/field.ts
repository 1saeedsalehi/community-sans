/**
 * Community Sans: judging drawings with a distance grid.
 *
 * The site uses this file to decide whether a drawing joins the average (see
 * `isOutlier`). `averageLetter` is how the average was made until 18 December
 * 2026, kept here to compare: the letter shown is now point by point (mean.ts).
 *
 * Each drawing becomes a grid that says, for every cell, how far the ink is
 * (capped). A letter keeps the sum of its drawings' grids and a count, so one
 * drawing in is one grid added, and a bad batch out is its grids subtracted.
 * `averageLetter` took one real drawing, the closest to the others, and pulled
 * its lines into the valley of the mean grid: the drawing gives the dots,
 * stems and joins, the grid gives where everyone's ink runs.
 *
 * Pure functions only. Units:
 * points are in drawing-box units (346 × 400, y down); grid values are in
 * x-heights (the box's x-height is 112 units).
 */

const BOX_W = 346;
const BOX_H = 400;
const X_HEIGHT = 112;

/** Box units per grid cell. */
export const CELL = 3;
export const GW = Math.ceil(BOX_W / CELL);
export const GH = Math.ceil(BOX_H / CELL);
const CELLS_PER_XH = X_HEIGHT / CELL;

/** Distances are capped at 0.4 x-height: far ink says nothing about the shape. */
export const CAP = 0.4;

/**
 * A drawing is stored but not added when it is far from the average, or has far
 * more ink than the letter needs. Before `after` drawings the average is one
 * or two hands, so a drawing is judged against a fixed good one (kept on the site),
 * and only what no honest letter reaches is kept out: measured on
 * 611 letters of 12 fonts and real people, none is refused, and a scribble is.
 * After them, `distance` refuses 2% of those letters, nearly all ornate script.
 */
export const OUTLIER = { after: 20, distance: 0.13, early: 0.22, ink: { times: 2, plus: 2 } } as const;

// Pulling a drawing onto the valley, in box units.
const STEP = 4; // a line becomes points this far apart...
const MAX_POINTS = 400; // ...or further, so that a long scribble has about this many (a letter has 250 at most)
const DOT_SIZE = 12; // a line smaller than this is a dot
const SHIFT = 24; // the whole letter moves at most this far...
const ROOM = 16; // ...then each point this far, less near other ink (see `roomNear`)
const TOUCH = 15; // ink closer than the font's pen (15.2) touches
const APART = 20; // ink that doesn't touch keeps at least this between
const NEXT = 52; // ink closer than this along the same line is the line going on
const REACH = 10; // how far to each side a point looks for lower ground
const ROUNDS = 24;
const ALONE = CAP * 0.75; // a line with the crowd's ink this far away is one person's stray mark
const FAR_COST = 0.0004; // per square unit: among equal ground, the nearest wins
const SPREAD = 9; // a point moves with this many neighbours on each side

export type Grid = Float32Array;
export type Polyline = number[][];

/** The distance grid of one drawing. Strokes are lists of [x, y, …] in box units. */
export function drawingField(strokes: number[][][]): Grid {
  const ink = new Uint8Array(GW * GH);
  const mark = (x: number, y: number) => {
    const cx = Math.floor(x / CELL);
    const cy = Math.floor(y / CELL);
    if (cx >= 0 && cx < GW && cy >= 0 && cy < GH) ink[cy * GW + cx] = 1;
  };
  for (const s of strokes) {
    if (s.length === 1) mark(s[0][0], s[0][1]);
    for (let i = 1; i < s.length; i++) {
      const [x0, y0] = s[i - 1];
      const [x1, y1] = s[i];
      const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (CELL / 2)));
      for (let j = 0; j <= steps; j++) mark(x0 + ((x1 - x0) * j) / steps, y0 + ((y1 - y0) * j) / steps);
    }
  }
  const d2 = squaredDistance(ink);
  const out = new Float32Array(GW * GH);
  for (let i = 0; i < out.length; i++) out[i] = Math.min(Math.sqrt(d2[i]) / CELLS_PER_XH, CAP);
  return out;
}

/** A new empty sum. */
export const emptyGrid = (): Grid => new Float32Array(GW * GH);

/** Adds (sign 1) or subtracts (sign -1) one drawing's grid, in place. */
export function addField(sum: Grid, field: Grid, sign: 1 | -1 = 1): Grid {
  for (let i = 0; i < sum.length; i++) sum[i] += sign * field[i];
  return sum;
}

/** How far a drawing is from the current average, in x-heights, over the cells near either one's ink. */
export function fieldDistance(sum: Grid, count: number, field: Grid): number {
  if (!count) return 0;
  let total = 0;
  let n = 0;
  for (let i = 0; i < sum.length; i++) {
    const m = sum[i] / count;
    if (m < CAP / 2 || field[i] < CAP / 2) {
      total += Math.abs(field[i] - m);
      n++;
    }
  }
  return n ? total / n : CAP;
}

/** How long a drawing's lines are in all, in x-heights. */
export function inkOf(lines: number[][][]): number {
  let total = 0;
  for (const line of lines) {
    for (let i = 1; i < line.length; i++) total += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
  }
  return total / X_HEIGHT;
}

/** A drawing's lines and their distance grid. */
export type Drawn = { lines: number[][][]; field: Grid };

export const drawn = (lines: number[][][]): Drawn => ({ lines, field: drawingField(lines) });

/** True when a drawing stays out of the average (see `OUTLIER`). `reference` is a good drawing of the same glyph. */
export function isOutlier(sum: Grid, count: number, drawing: Drawn, reference: Drawn): boolean {
  if (inkOf(drawing.lines) > inkOf(reference.lines) * OUTLIER.ink.times + OUTLIER.ink.plus) return true;
  return count >= OUTLIER.after
    ? fieldDistance(sum, count, drawing.field) > OUTLIER.distance
    : fieldDistance(reference.field, 1, drawing.field) > OUTLIER.early;
}

export function encodeGrid(grid: Grid): string {
  return Buffer.from(grid.buffer, grid.byteOffset, grid.byteLength).toString("base64");
}

export function decodeGrid(text: string): Grid {
  const bytes = Buffer.from(text, "base64");
  if (bytes.byteLength !== GW * GH * 4) throw new Error("Grid has the wrong size");
  return new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
}

/** A drawing's lines as points at even steps, without times. A dot is a one-point line. */
export function evenLines(strokes: number[][][]): Polyline[] {
  const total = strokes.reduce((sum, s) => s.reduce((d, p, i) => (i ? d + Math.hypot(p[0] - s[i - 1][0], p[1] - s[i - 1][1]) : d), sum), 0);
  const step = Math.max(STEP, total / MAX_POINTS);
  return strokes.map((s) => {
    const xs = s.map((p) => p[0]);
    const ys = s.map((p) => p[1]);
    if (Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) < DOT_SIZE) {
      return [[round1(mean(xs)), round1(mean(ys))]];
    }
    const out = [[s[0][0], s[0][1]]];
    let walked = 0;
    for (let i = 1; i < s.length; i++) {
      const [ax, ay] = s[i - 1];
      const [bx, by] = s[i];
      const d = Math.hypot(bx - ax, by - ay);
      if (!d) continue;
      let t = step - walked;
      for (; t <= d; t += step) out.push([round1(ax + ((bx - ax) * t) / d), round1(ay + ((by - ay) * t) / d)]);
      walked = d - (t - step);
    }
    if (walked > 1) out.push([s[s.length - 1][0], s[s.length - 1][1]]);
    return out;
  });
}

/**
 * The average letter: `lines`, the drawing closest to the others (see
 * `evenLines`), pulled onto the valley of the mean grid. In box units; a dot
 * is a one-point line.
 */
export function averageLetter(sum: Grid, count: number, lines: Polyline[]): Polyline[] {
  if (count <= 0) return [];
  const cell = (x: number, y: number) => (x < 0 || y < 0 || x >= GW || y >= GH ? CAP : sum[y * GW + x] / count);
  /** The mean grid at a point, between cells. */
  const at = (px: number, py: number) => {
    const x = px / CELL - 0.5;
    const y = py / CELL - 0.5;
    const i = Math.floor(x);
    const j = Math.floor(y);
    const u = x - i;
    const v = y - j;
    return (cell(i, j) * (1 - u) + cell(i + 1, j) * u) * (1 - v) + (cell(i, j + 1) * (1 - u) + cell(i + 1, j + 1) * u) * v;
  };

  // The whole letter first: its own position on the box is one person's.
  const all = lines.flat();
  const [dx, dy] = descend([0, 0], SHIFT, 4, (x, y) => all.reduce((total, p) => total + at(p[0] + x, p[1] + y), 0));
  const shifted = lines.map((line) => line.map(([x, y]) => [x + dx, y + dy]));
  const shared = shifted.filter((line) => mean(line.map(([x, y]) => at(x, y))) < ALONE);
  const placed = shared.length ? shared : shifted;

  return placed.map((line) => {
    const rooms = roomAlong(line, placed);
    const within = (move: number[], i: number) => {
      const k = Math.min(1, rooms[i] / (Math.hypot(move[0], move[1]) || 1));
      return [move[0] * k, move[1] * k];
    };
    if (line.length === 1) {
      const [x, y] = line[0];
      const [mx, my] = descend([0, 0], rooms[0], 2, (a, b) => at(x + a, y + b));
      return [[round1(x + mx), round1(y + my)]];
    }

    // Each point looks to both sides for lower ground, and moves with its neighbours.
    const last = line.length - 1;
    let moved = line.map(() => [0, 0]);
    for (let round = 0; round < ROUNDS; round++) {
      const now = line.map((p, i) => [p[0] + moved[i][0], p[1] + moved[i][1]]);
      const reach = round < ROUNDS / 2 ? REACH : REACH / 2;
      const wanted = now.map((p, i) => {
        const a = now[Math.max(0, i - 2)];
        const b = now[Math.min(last, i + 2)];
        const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const nx = -(b[1] - a[1]) / length;
        const ny = (b[0] - a[0]) / length;
        let best = 0;
        let lowest = at(p[0], p[1]);
        for (let o = -reach; o <= reach; o++) {
          const v = at(p[0] + nx * o, p[1] + ny * o) + FAR_COST * o * o;
          if (v < lowest - 1e-5) {
            lowest = v;
            best = o;
          }
        }
        return [nx * best, ny * best];
      });
      const step = alongLine(wanted);
      moved = moved.map(([mx, my], i) => within([mx + step[i][0] * 0.6, my + step[i][1] * 0.6], i));
    }
    const even = alongLine(moved).map(within);
    const points = line.map((p, i) => [p[0] + even[i][0], p[1] + even[i][1]]);
    return simplify(smooth(points), 0.4).map(([x, y]) => [round1(x), round1(y)]);
  });
}

const round1 = (n: number) => Math.round(n * 10) / 10;
const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;

/** How far a point may move with other ink this far away: a join can move a little, and a gap never closes. */
const roomNear = (d: number) => (d < TOUCH ? (TOUCH - d) / 3 : Math.max(0, (d - APART) / 2));

/** How far each point of a line may move, given the other lines and the rest of its own. */
function roomAlong(line: Polyline, lines: Polyline[]): number[] {
  const along = [0];
  for (let i = 1; i < line.length; i++) {
    along.push(along[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  }
  const rooms = line.map((p, i) => {
    let near = Infinity;
    for (const other of lines) {
      other.forEach((q, j) => {
        if (other !== line || Math.abs(along[i] - along[j]) > NEXT) near = Math.min(near, Math.hypot(p[0] - q[0], p[1] - q[1]));
      });
    }
    return Math.min(ROOM, roomNear(near));
  });
  // Room grows gradually along the line, so a held point makes no kink.
  for (let i = 1; i < rooms.length; i++) rooms[i] = Math.min(rooms[i], rooms[i - 1] + (along[i] - along[i - 1]) / 2);
  for (let i = rooms.length - 2; i >= 0; i--) rooms[i] = Math.min(rooms[i], rooms[i + 1] + (along[i + 1] - along[i]) / 2);
  return rooms;
}

/** Walks from a point to lower ground, at most `far` away, in steps halved down to half a unit. */
function descend(from: number[], far: number, step: number, cost: (x: number, y: number) => number): number[] {
  let best = from;
  let lowest = cost(from[0], from[1]);
  while (step >= 0.5) {
    let found = false;
    for (const [ax, ay] of CROSS) {
      const x = best[0] + ax * step;
      const y = best[1] + ay * step;
      if (Math.hypot(x - from[0], y - from[1]) > far) continue;
      const v = cost(x, y);
      if (v < lowest - 1e-6) {
        best = [x, y];
        lowest = v;
        found = true;
      }
    }
    if (!found) step /= 2;
  }
  return best;
}

/** Each move blended with its neighbours' along the line, the nearest counting most. */
function alongLine(moves: number[][]): number[][] {
  return moves.map((_, i) => {
    let x = 0;
    let y = 0;
    let weight = 0;
    for (let j = Math.max(0, i - SPREAD); j <= Math.min(moves.length - 1, i + SPREAD); j++) {
      const w = Math.exp(-((j - i) ** 2) / 32);
      x += moves[j][0] * w;
      y += moves[j][1] * w;
      weight += w;
    }
    return [x / weight, y / weight];
  });
}

/** Squared distance, in cells, from every cell to the nearest ink cell (Felzenszwalb and Huttenlocher). */
function squaredDistance(ink: Uint8Array): Float64Array {
  const INF = 1e20;
  const grid = new Float64Array(GW * GH);
  for (let i = 0; i < grid.length; i++) grid[i] = ink[i] ? 0 : INF;
  const n = Math.max(GW, GH);
  const f = new Float64Array(n);
  const d = new Float64Array(n);
  const v = new Int32Array(n);
  const z = new Float64Array(n + 1);
  const pass = (len: number) => {
    let k = 0;
    v[0] = 0;
    z[0] = -INF;
    z[1] = INF;
    for (let q = 1; q < len; q++) {
      let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      while (s <= z[k]) {
        k--;
        s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      }
      k++;
      v[k] = q;
      z[k] = s;
      z[k + 1] = INF;
    }
    k = 0;
    for (let q = 0; q < len; q++) {
      while (z[k + 1] < q) k++;
      d[q] = (q - v[k]) * (q - v[k]) + f[v[k]];
    }
  };
  for (let x = 0; x < GW; x++) {
    for (let y = 0; y < GH; y++) f[y] = grid[y * GW + x];
    pass(GH);
    for (let y = 0; y < GH; y++) grid[y * GW + x] = d[y];
  }
  for (let y = 0; y < GH; y++) {
    for (let x = 0; x < GW; x++) f[x] = grid[y * GW + x];
    pass(GW);
    for (let x = 0; x < GW; x++) grid[y * GW + x] = d[x];
  }
  return grid;
}

const CROSS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** Takes the hand's small shake out of a line; its ends stay. */
function smooth(points: number[][]): number[][] {
  return points.map((p, i) => {
    if (i === 0 || i === points.length - 1) return p;
    const [a, b] = [points[i - 1], points[i + 1]];
    return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4];
  });
}

/** Ramer-Douglas-Peucker. */
function simplify(points: number[][], tolerance: number): number[][] {
  if (points.length < 3) return points;
  const [ax, ay] = points[0];
  const [bx, by] = points[points.length - 1];
  const len = Math.hypot(bx - ax, by - ay);
  let worst = 0;
  let index = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const [px, py] = points[i];
    const d = len === 0
      ? Math.hypot(px - ax, py - ay)
      : Math.abs((bx - ax) * (ay - py) - (ax - px) * (by - ay)) / len;
    if (d > worst) {
      worst = d;
      index = i;
    }
  }
  if (worst <= tolerance) return [points[0], points[points.length - 1]];
  return [...simplify(points.slice(0, index + 1), tolerance).slice(0, -1), ...simplify(points.slice(index), tolerance)];
}

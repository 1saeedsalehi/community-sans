// Writes images/crowd.svg: every letter redrawing itself, one person's drawing
// after another, like the wall on the site. `node try/animate.mjs`, after
// `npm run try` has fetched try/drawings.json.
//
// Plain SVG and CSS, so it plays where a README shows it as an image. Each
// letter starts at its own point in the cycle, so the grid never changes all at
// once. With reduced motion, each letter shows one drawing and stays still.
import { readFileSync, writeFileSync } from "node:fs";
import { fit } from "../src/shape.ts";
import { GLYPHS, validateStrokes } from "../src/drawing.ts";

const letters = JSON.parse(readFileSync(new URL("drawings.json", import.meta.url), "utf8"));

const STEP = 3; // seconds each drawing stays
const WRITE = 0.7; // seconds to write one drawing, split over its lines by length
const LEAVE = 0.16; // seconds the last drawing takes to fade
const COLS = 10;
const CELL = { x: 23, y: 66, width: 300, height: 290 }; // the part of the box a letter uses
const PAD = 40;

const r = (n) => Math.round(n);
const s = (n) => +n.toFixed(2);
const length = (line) => line.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - line[i][0], p[1] - line[i][1]), 0);

/** Drops points that sit within `tolerance` of the line through their neighbours: the file stays small, the hand stays. */
function simplify(line, tolerance = 0.8) {
  if (line.length < 3) return line;
  const [a, b] = [line[0], line[line.length - 1]];
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const span = Math.hypot(dx, dy);
  let far = 0;
  let at = 0;
  for (let i = 1; i < line.length - 1; i++) {
    const p = line[i];
    const d = span ? Math.abs(dy * p[0] - dx * p[1] + b[0] * a[1] - b[1] * a[0]) / span : Math.hypot(p[0] - a[0], p[1] - a[1]);
    if (d > far) [far, at] = [d, i];
  }
  if (far <= tolerance) return [a, b];
  return [...simplify(line.slice(0, at + 1), tolerance).slice(0, -1), ...simplify(line.slice(at), tolerance)];
}

/** The path of one line, in whole units; a one-point line is a dot. */
const path = (line) =>
  line.length === 1 ? `M${r(line[0][0])} ${r(line[0][1])}h.01` : `M${line.map((p) => `${r(p[0])} ${r(p[1])}`).join("L")}`;

const keyframes = new Map();
const keyframe = (name, body) => keyframes.set(name, `@keyframes ${name}{${body}}`);
// A dot appears at its turn and goes after its drawing has faded.
keyframe("dot", "0%,50%{opacity:1}50.01%,100%{opacity:0}");

let seed = 7;
const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

// Digits first, as in images/crowd.png, so the two read side by side.
const drawn = GLYPHS.filter((g) => letters[g]);
const ORDER = [...drawn.filter((g) => /\d/.test(g)), ...drawn.filter((g) => !/\d/.test(g))];

const cells = ORDER.map((glyph, index) => {
  const drawings = letters[glyph].drawings
    .map((drawing) => validateStrokes(drawing.map((line) => line.map(([x, y]) => [x, y, 0])), glyph))
    .filter((strokes) => typeof strokes !== "string")
    .map((strokes) => fit(glyph, strokes.map((line) => line.map(([x, y]) => [x, y]))).map((line) => simplify(line)));
  const n = drawings.length;
  const cycle = n * STEP;
  const phase = random() * cycle;
  const shown = `show${n}`;
  keyframe(shown, `0%,${s((STEP / cycle) * 100)}%{opacity:1}${s(((STEP + LEAVE) / cycle) * 100)}%,100%{opacity:0}`);

  const groups = drawings.map((lines, i) => {
    const start = (phase + i * STEP) % cycle;
    const lengths = lines.map(length);
    const total = lengths.reduce((a, b) => a + b, 0) || 1;
    let before = 0;
    const paths = lines.map((line, k) => {
      const delay = (start + (before / total) * WRITE) % cycle;
      before += lengths[k];
      const at = `animation-delay:${s(delay - cycle)}s`;
      if (line.length === 1 || lengths[k] < 1) return `<path class="dot" style="${at};animation-duration:${cycle}s" d="${path(line)}"/>`;
      const takes = Math.max(0.12, (lengths[k] / total) * WRITE);
      const name = `w${n}-${Math.round(takes * 50) * 20}`;
      keyframe(name, `0%{stroke-dashoffset:1.1}${s(((Math.round(takes * 50) / 50) / cycle) * 100)}%,50%{stroke-dashoffset:0}50.01%,100%{stroke-dashoffset:1.1}`);
      return `<path pathLength="1" style="animation:${name} ${cycle}s ${s(delay - cycle)}s infinite ease-in-out" d="${path(line)}"/>`;
    });
    const look = i === 0 ? ' class="first"' : "";
    return `<g${look} style="animation:${shown} ${cycle}s ${s(start - cycle)}s infinite">${paths.join("")}</g>`;
  });

  const x = PAD + (index % COLS) * CELL.width - CELL.x;
  const y = PAD + Math.floor(index / COLS) * CELL.height - CELL.y;
  return `<g transform="translate(${x} ${y})">${groups.join("")}</g>`;
});

const width = PAD * 2 + COLS * CELL.width;
const height = PAD * 2 + Math.ceil(ORDER.length / COLS) * CELL.height;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
<style>
g g{opacity:0}g g.first{opacity:1}
path{fill:none;stroke:#0a0a0a;stroke-width:10;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:1 2}
path.dot{stroke-dasharray:none;animation-name:dot;animation-iteration-count:infinite}
${[...keyframes.values()].join("\n")}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
</style>
<rect width="100%" height="100%" fill="#f4f3ef"/>
${cells.join("\n")}
</svg>
`;
writeFileSync(new URL("../images/crowd.svg", import.meta.url), svg);
console.log(`Wrote images/crowd.svg (${Math.round(svg.length / 1024)} KB)`);

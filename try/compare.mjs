// Try an averaging idea on real drawings: `node try/compare.mjs`, then open try/out.html.
//
// It fetches the 24 latest drawings of each letter from the live
// site once (kept in try/drawings.json; delete it to fetch again), averages
// them with this checkout's src/mean.ts, and shows your letters next to the
// live ones. Change src/mean.ts, run it again, compare.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { addDrawing, fade, meanLetter } from "../src/mean.ts";
import { fit } from "../src/shape.ts";
import { closeRings } from "../src/ring.ts";
import { standFoot } from "../src/foot.ts";
import { layJoins } from "../src/join.ts";
import { toXHeight } from "../src/xheight.ts";
import { toCurve } from "../src/paths.ts";
import { GLYPHS, validateStrokes } from "../src/drawing.ts";
const cache = new URL("drawings.json", import.meta.url);

// A cache from before a glyph was added lacks it: fetch everything again.
let letters = existsSync(cache) ? JSON.parse(readFileSync(cache, "utf8")) : null;
if (!letters || GLYPHS.some((glyph) => !(glyph in letters))) {
  letters = {};
  for (const glyph of GLYPHS) {
    const res = await fetch(`https://communitysans.com/api/font/letter?l=${encodeURIComponent(glyph)}`);
    // The site may not ask for a glyph yet: it has no drawings to show.
    if (res.status === 400) {
      letters[glyph] = null;
      continue;
    }
    if (!res.ok) throw new Error(`${glyph}: ${res.status}`);
    const { paths, count, samples } = await res.json();
    letters[glyph] = { live: paths, count, drawings: samples };
  }
  writeFileSync(cache, JSON.stringify(letters));
}

/** Your average of one letter: change src/mean.ts (or this function) and run again. */
function average(glyph, drawings) {
  const groups = {};
  for (const drawing of drawings) {
    // The page's samples carry no times: give every point 0 ms, then check them as the site does.
    const strokes = validateStrokes(drawing.map((s) => s.map(([x, y]) => [x, y, 0])), glyph);
    if (typeof strokes === "string") continue;
    fade(groups);
    addDrawing(groups, fit(glyph, strokes.map((s) => s.map(([x, y]) => [x, y]))));
  }
  return layJoins(glyph, standFoot(glyph, closeRings(glyph, toXHeight(glyph, fit(glyph, meanLetter(groups))))));
}

const tile = (lines) =>
  `<svg viewBox="0 70 346 260"><path d="${toCurve(lines)}"/></svg>`;
const rows = GLYPHS.filter((g) => letters[g]).map((g) => `<div><b>${g.replace("&", "&amp;").replace('"', "&quot;")}</b>${tile(letters[g].live)}${tile(average(g, letters[g].drawings))}</div>`);
writeFileSync(
  new URL("out.html", import.meta.url),
  `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Community Sans, live vs yours</title><style>
body{margin:24px;font:14px/20px system-ui,sans-serif;background:#f4f3ef;color:#0a0a0a}
main{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:8px}
main div{display:grid;grid-template-columns:16px 1fr 1fr;align-items:center;gap:4px;background:#fff;border-radius:8px;padding:6px}
svg{width:100%}path{fill:none;stroke:#0a0a0a;stroke-width:10;stroke-linecap:round;stroke-linejoin:round}
</style><p>Each tile: the live letter, then yours, from the 24 latest drawings, each pulling its letter as on the site.</p><main>${rows.join("")}</main>`,
);
console.log("Wrote try/out.html");

/**
 * Community Sans: the letters, the drawing box, and what a drawing may hold.
 *
 * The site refuses a drawing that fails `validateStrokes` before it is stored,
 * so the averaging (shape.ts, field.ts, mean.ts) only ever sees drawings
 * inside these limits. Check your own drawings with it before you average them.
 */

/**
 * The 285 glyphs people draw. The site's tokens name a glyph by its place,
 * so the first 76 keep their order and the 209 newer ones follow the capitals.
 * A Persian letter that joins has a glyph for each form: at the end of a word,
 * at the start, in the middle. Then لا, which is always one glyph.
 */
export const GLYPHS = [
  ..."abcdefghijklmnopqrstuvwxyz",
  ..."0123456789",
  ...".,'!?-&():;\"@#",
  ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  ..."éèàçñüß¿¡€$£%+=/",
  ..."♡∞☺☆♫☮☃𝄞",
  ..."äöåøæáíóú☂♞☠",
  ..."âêîôûëïùœãõìòÆØÅÄÖÜÉ✂♛✈☄",
  ..."*<>[\\]^_`{|}~ÑÇŒ",
  ..."þÞðÐ",
  ..."ابپتثجچحخدذرزژسشصضطظعغفقکگلمنوهی",
  ..."۰۱۲۳۴۵۶۷۸۹",
  ..."،؛؟",
  ..."ﺎﺐﭗﺖﺚﺞﭻﺢﺦﺪﺬﺮﺰﮋﺲﺶﺺﺾﻂﻆﻊﻎﻒﻖﮏﮓﻞﻢﻦﻮﻪﯽ",
  ..."ﺑﭘﺗﺛﺟﭼﺣﺧﺳﺷﺻﺿﻃﻇﻋﻏﻓﻗﮐﮔﻟﻣﻧﻫﯾ",
  ..."ﺒﭙﺘﺜﺠﭽﺤﺨﺴﺸﺼﻀﻄﻈﻌﻐﻔﻘﮑﮕﻠﻤﻨﻬﯿ",
  ..."ﻻﻼ",
];

/** The drawing box: 346 × 400 units, y down. The edge ticks mark the x-height line and the baseline. */
export const BOX = { width: 346, height: 400, xHeight: 146, baseline: 258 } as const;

export const LIMITS = {
  strokes: 40,
  points: 2000,
  /** How far outside the box a point may sit (a finger runs off the edge). */
  margin: 24,
  /** Least total line length for a letter or digit, in box units. */
  ink: 20,
} as const;

/** One stroke: the points of one finger or pen line, as [x, y, ms since the first point]. */
export type Stroke = [number, number, number][];

const MARKS = new Set(".,'!?-&():;\"@#،؛؟۰");

/** The strokes, rounded to 0.1 unit and 1 ms, or the reason they are refused. */
export function validateStrokes(input: unknown, letter: string): Stroke[] | string {
  if (!Array.isArray(input) || input.length === 0) return "No lines.";
  if (input.length > LIMITS.strokes) return "Too many lines.";
  let points = 0;
  let length = 0;
  const strokes: Stroke[] = [];
  for (const raw of input) {
    if (!Array.isArray(raw) || raw.length === 0) return "Empty line.";
    points += raw.length;
    if (points > LIMITS.points) return "Too many points.";
    const stroke: Stroke = [];
    for (const p of raw) {
      if (!Array.isArray(p) || p.length !== 3 || !p.every((n) => typeof n === "number" && Number.isFinite(n))) {
        return "Bad point.";
      }
      const [x, y, t] = p as number[];
      if (
        x < -LIMITS.margin || x > BOX.width + LIMITS.margin ||
        y < -LIMITS.margin || y > BOX.height + LIMITS.margin
      ) {
        return "Point outside the box.";
      }
      if (t < 0 || t > 600_000) return "Bad time.";
      const prev = stroke[stroke.length - 1];
      if (prev) length += Math.hypot(x - prev[0], y - prev[1]);
      stroke.push([Math.round(x * 10) / 10, Math.round(y * 10) / 10, Math.round(t)]);
    }
    strokes.push(stroke);
  }
  // A dot is a tap, so marks need no length. Letters and digits do.
  if (!MARKS.has(letter) && length < LIMITS.ink) return "Too little ink.";
  return strokes;
}

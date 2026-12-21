# Community Sans

A free typeface, drawn by everyone who joins.

![A snapshot of the first 76 characters of Community Sans](images/letters.png)

Draw a letter on your phone at [communitysans.com](https://communitysans.com). Each letter of the font is an average of people's drawings of it. Every new drawing pulls its letter a fifth of the way toward itself, so the font keeps moving, and the latest drawings count most.

You can draw 100 glyphs. The first 76 are lowercase letters, digits, marks and capitals. The 24 newer ones include accented letters, symbols like € and %, and a few fun ones like ♡ and 𝄞.

The font comes out on 1 January 2027 under the SIL Open Font License, as a release of this repo. Watch the repo (Custom, Releases) to get it that day.

## How a letter is made

1. You draw one glyph in a box, with a finger or a pen. `validateStrokes` in [src/drawing.ts](src/drawing.ts) refuses what no drawing holds (more than 12 lines or 2,000 points, a point outside the box). The drawing is stored as you made it and never changed.
2. For the original 76 glyphs, a small image model on the site checks that you drew the glyph you were asked for. It was trained on the drawings people sent and gives each glyph a score. A drawing that scores under 5% for its own letter stays out of the average. The model is not in this repo. For the 24 newer characters, the site skips the model. It uses the distance grid in step 4 to compare your drawing with reference shapes and the crowd's drawings instead.
3. `fit` in [src/shape.ts](src/shape.ts) scales it evenly and sets it on the lines, like every other letter.
4. [src/field.ts](src/field.ts) turns it into a distance grid and compares it with the crowd's. A drawing far from everyone else (a scribble, the wrong letter) stays out of the average.
5. [src/mean.ts](src/mean.ts) makes the letter, point by point. Each drawing's lines are cut into 96 points, lined up with the crowd's (same order, same direction, same start on an o), each point paired with the crowd's matching point, and averaged. Before a drawing joins, the ones already in count a little less (`PULL`, 20%). So your drawing moves its letter a fifth of the way toward it, whether it's the 10th drawing or the 100,000th. The letter is mostly the last few people's hands. Nothing smooths the result, so it keeps the crowd's wobble.

People draw some letters with a different number of lines: a t in one line or two. Others use the same number of lines but different parts: a Y as a V and a stem, or as one arm and a long line. Some use the same lines and draw them another way: a two-storey a among one-storey ones, a d begun at the top of its stem instead of round its bowl. A drawing that stays far from the crowd's once lined up counts as drawn another way. Those can't be lined up with each other, so the letter follows the way most people drew it lately. If about four people in a row draw it another way, that way takes over.

A drawing kept out by the model or by the distance grid is stored, but it never joins the average, so its way can't take over. Some ways are kept out on purpose. A z drawn like a 3 shares its top with an ordinary z, so the two mostly end up averaged together, and once enough people draw it, the letter is neither.

![The first 76 characters, one person's drawing after another](images/crowd.svg)

A snapshot of the first 76 characters, each with its 24 latest drawings at the time.

![The same snapshot of the first 76 characters, with the drawings stacked](images/crowd.png)

The same drawings, stacked.

## Try your own averaging

You need Node 23.6 or later, and nothing to install.

```sh
npm run try    # writes try/out.html: the live letters next to yours
npm test
```

`try` fetches the 24 latest drawings of each letter from the site (the same ones the page shows), averages them in order with this checkout's `src/mean.ts`, with the same pull as the site, and writes a page with the live letter and yours side by side. Unchanged, the two match. Change `src/mean.ts`, run it again, compare. If you average your own drawings, check them with `validateStrokes` first, as the site does: the averaging trusts what it is given.

## Ideas welcome

Ideas on the averaging or on the website are welcome in [Discussions](../../discussions). For the averaging, a pull request with a before and after from `npm run try` is the easiest to judge. Not everything will go in: the bar is that the letters read better and still look like the crowd drew them.

The website itself lives in another repo. The files in `src/` are the ones it runs to make the font.

## License

Code: [MIT](LICENSE). The font: SIL Open Font License 1.1, from 1 January 2027.

Made by [Clément Rog](https://clementrog.com).

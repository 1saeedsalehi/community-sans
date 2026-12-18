export const round = (n: number) => Math.round(n * 10) / 10;

/** SVG path of polylines; a one-point line is a dot. */
export function toPath(lines: number[][][]): string {
  return lines
    .filter((line) => line.length)
    .map((line) =>
      line.length === 1
        ? `M${line[0][0]} ${line[0][1]}h0.01`
        : `M${line.map((p) => `${round(p[0])} ${round(p[1])}`).join("L")}`,
    )
    .join("");
}

/** SVG path through the midpoints of polylines, with the points as controls: the average reads as curves. */
export function toCurve(lines: number[][][]): string {
  return lines
    .map((line) => {
      if (line.length < 3) return toPath([line]);
      const mid = (a: number[], b: number[]) => `${round((a[0] + b[0]) / 2)} ${round((a[1] + b[1]) / 2)}`;
      let d = `M${round(line[0][0])} ${round(line[0][1])}L${mid(line[0], line[1])}`;
      for (let i = 1; i < line.length - 1; i++) d += `Q${round(line[i][0])} ${round(line[i][1])} ${mid(line[i], line[i + 1])}`;
      const last = line[line.length - 1];
      return `${d}L${round(last[0])} ${round(last[1])}`;
    })
    .join("");
}

/**
 * How far every point is from the nearest letter of a headline, so that particles can
 * part around the letters and not around a box. The words are drawn small, once per
 * layout, where the page has them at rest: whatever is animating them does not matter.
 */
export function lettersOf(words: HTMLElement[], frame: DOMRect): ((x: number, y: number) => number) | undefined {
  const cell = 6, cols = Math.ceil(frame.width / cell), rows = Math.ceil(frame.height / cell);
  const canvas = document.createElement("canvas");
  canvas.width = cols; canvas.height = rows;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return undefined;
  ctx.scale(1 / cell, 1 / cell);
  for (const word of words) {
    const css = getComputedStyle(word), box = word.getBoundingClientRect();
    ctx.font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
    if ("letterSpacing" in ctx) ctx.letterSpacing = css.letterSpacing;
    const text = word.textContent ?? "", m = ctx.measureText(text), line = parseFloat(css.lineHeight);
    const top = box.top - frame.top + parseFloat(css.paddingTop) + (line - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2;
    ctx.fillText(text, box.left - frame.left + parseFloat(css.paddingLeft), top + m.fontBoundingBoxAscent);
  }
  const ink = ctx.getImageData(0, 0, cols, rows).data, d = new Float32Array(cols * rows);
  for (let i = 0; i < d.length; i++) d[i] = ink[i * 4 + 3] > 60 ? 0 : 1e4;
  // Two sweeps with straight and diagonal steps: close enough to a true distance.
  const near = (i: number, x: number, dx: number, j: number, step: number) => { if (x + dx >= 0 && x + dx < cols && j >= 0 && j < d.length) d[i] = Math.min(d[i], d[j] + step); };
  for (let i = 0; i < d.length; i++) { const x = i % cols; near(i, x, -1, i - 1, 1); near(i, x, 0, i - cols, 1); near(i, x, -1, i - cols - 1, 1.414); near(i, x, 1, i - cols + 1, 1.414); }
  for (let i = d.length - 1; i >= 0; i--) { const x = i % cols; near(i, x, 1, i + 1, 1); near(i, x, 0, i + cols, 1); near(i, x, 1, i + cols + 1, 1.414); near(i, x, -1, i + cols - 1, 1.414); }
  return (x, y) => {
    const i = Math.round(x / cell + cols / 2), j = Math.round(rows / 2 - y / cell);
    return i < 0 || j < 0 || i >= cols || j >= rows ? 1e4 : d[j * cols + i] * cell;
  };
}

import { CanvasTexture, LinearMipmapLinearFilter, NoColorSpace } from "three";

/**
 * Draws the heading into a texture, letter by letter at the positions the browser
 * gave them, so real type can stand in the liquid. The heading
 * itself stays in the page for everyone who reads it another way.
 */
export function drawName(heading: HTMLElement, dpr: number): { texture: CanvasTexture; pad: number } | null {
  const box = heading.getBoundingClientRect();
  if (!box.width) return null;
  const pad = Math.ceil(box.height * 0.14);
  const scale = Math.min(dpr, 4096 / (box.width + pad * 2));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round((box.width + pad * 2) * scale);
  canvas.height = Math.round((box.height + pad * 2) * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const css = getComputedStyle(heading);
  ctx.scale(scale, scale);
  ctx.font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
  ctx.fillStyle = "#fff";
  ctx.textBaseline = "alphabetic";
  const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.textContent ?? "";
    for (let i = 0; i < text.length; i++) {
      if (!text[i].trim()) continue;
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const r = range.getBoundingClientRect();
      // A range is as tall as the font's own ascent plus descent, which gives the baseline.
      ctx.fillText(text[i], r.left - box.left + pad, r.top - box.top + pad + ctx.measureText(text[i]).fontBoundingBoxAscent);
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = NoColorSpace;
  // The smaller copies are the soft light the letters shed on the liquid.
  texture.minFilter = LinearMipmapLinearFilter;
  return { texture, pad };
}

import { describe, expect, it } from "vitest";
import { settleOn, tell, wordsAt, type Sections } from "@/surface/story";

const VH = 900;
/** The real order and rough heights of the homepage, in px. */
const page = (scroll: number): Sections => {
  const at = (top: number, height: number) => ({ top: top - scroll, bottom: top - scroll + height });
  return { hero: at(0, 900), work: at(1730, 4140), finale: at(9600, 1665) };
};
const END = 9600 + 1665 - VH;

describe("the liquid's story", () => {
  it("opens bright, holds the pictures in the gallery, and gathers its light at the end", () => {
    expect(tell(page(0), VH)).toMatchObject({ exposure: 1, open: 0, gather: 0 });
    expect(tell(page(3000), VH)).toMatchObject({ exposure: 1, open: 1, gather: 0 });
    expect(tell(page(9600), VH)).toMatchObject({ exposure: 1, open: 0, gather: 1 });
  });
  it("is quieter behind text than in any scene", () => {
    const reading = tell(page(7600), VH).exposure;
    expect(reading).toBeLessThan(0.6);
    expect(reading).toBeGreaterThan(0.2);
  });
  it("never jumps between two neighbouring scroll positions", () => {
    let last = tell(page(0), VH);
    for (let y = 5; y <= END; y += 5) {
      const c = tell(page(y), VH);
      for (const k of ["exposure", "open", "swell", "gather"] as const) expect(Math.abs(c[k] - last[k]), `${k} at ${y}`).toBeLessThan(0.02);
      last = c;
    }
  });
  it("rests once a case study's header has gone, leaving a trace of light", () => {
    expect(tell({ page: { top: 0, bottom: 1400 } }, VH).visible).toBe(true);
    const gone = tell({ page: { top: -1300, bottom: 100 } }, VH);
    expect(gone.visible).toBe(false);
    expect(gone.exposure).toBeCloseTo(0.2);
  });
});

describe("the gallery", () => {
  it("rests on every project and never stands completely still or turns back", () => {
    for (let i = 0; i < 6; i++) expect(settleOn(i, 6)).toBeCloseTo(i);
    let last = -1;
    for (let r = 0; r <= 5; r += 0.01) { const v = settleOn(r, 6); expect(v).toBeGreaterThan(last); last = v; }
  });
  it("shows one project's words at a time", () => {
    for (let p = 0; p <= 5; p += 0.01) expect([0, 1, 2, 3, 4, 5].filter((i) => wordsAt(p, i) > 0).length).toBeLessThanOrEqual(1);
  });
});

import type { Page } from "@playwright/test";

/** The longest step the animation takes in one frame, in milliseconds (the limit on `dt` in the surface engine). */
const LONGEST_STEP = 50;

/**
 * Waits `ms`, and for as many frames as the animation needs to live through `ms`.
 * With a graphics card the frames are long done when the time is up. Where the processor
 * draws the liquid, as on GitHub's machines, time alone says nothing about how far it got.
 */
export const wait = (page: Page, ms: number) => page.evaluate(([time, frames]) => new Promise<void>((done) => {
  const from = performance.now();
  let seen = 0;
  const tick = () => { if (++seen > frames && performance.now() - from >= time) done(); else requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
}), [ms, Math.ceil(ms / LONGEST_STEP)]);

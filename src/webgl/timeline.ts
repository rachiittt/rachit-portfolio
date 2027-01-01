import { clamp, smooth } from "./math";

/** Where a formation's trigger sits in the viewport this frame. */
export interface TriggerRect { top: number; height: number }

/** 0 while the trigger is still low on screen, 1 once it reaches the top fifth. */
export const enterAmount = (r: TriggerRect, vh: number) => clamp((vh * 0.88 - r.top) / (vh * 0.72));

/**
 * Which two formations are on screen and how far between them we are.
 * A pure function of layout: the same scroll position always gives the same
 * answer, whichever direction it was reached from.
 */
export function resolveBlend(triggers: TriggerRect[], vh: number): { from: number; to: number; t: number } {
  let to = 0;
  for (let i = 1; i < triggers.length; i++) if (enterAmount(triggers[i], vh) > 0) to = i;
  if (to === 0) return { from: 0, to: 0, t: 1 };
  return { from: to - 1, to, t: enterAmount(triggers[to], vh) };
}

/** How many of the particles have come up out of the liquid. They sink back into it on the way up. */
export const presence = (top: number, vh: number) => smooth((vh * 0.92 - top) / (vh * 0.95));

import { clamp, smooth } from "@/webgl/math";

/**
 * What the liquid is doing, worked out from where the sections are on screen.
 * Pure functions of layout: the same scroll position always gives the same answer,
 * so scrolling up is scrolling down in reverse.
 */
export interface Box { top: number; bottom: number }
export interface Sections { hero?: Box; work?: Box; finale?: Box; /** A page that only shows the liquid behind its header. */ page?: Box }

export interface Chapter {
  /** Overall light, 0 to 1. */
  exposure: number;
  /** How far the project window has opened. */
  open: number;
  /** How much of a sea it is: 1 is seen at an angle with real waves, 0 is a still pool seen from above. */
  swell: number;
  /** The closing scene: light gathers in the middle and the particles come up. */
  gather: number;
  /** False when nothing of it can be seen, so the loop may rest. */
  visible: boolean;
}

export function tell(s: Sections, vh: number): Chapter {
  if (!s.hero && !s.work) {
    // Case studies and the 404 page: bright behind the header, then only a trace that answers the pointer.
    const gone = s.page ? clamp(-s.page.top / Math.max(1, (s.page.bottom - s.page.top) * 0.85)) : 1;
    return { exposure: 1 - 0.8 * smooth(gone), open: 0, swell: 1 - 0.5 * smooth(gone), gather: 0, visible: gone < 1 };
  }
  const work = s.work ?? { top: vh * 9, bottom: vh * 10 };
  // Dim where the introduction is read over it, bright for the gallery, dim again behind the lists.
  const left = s.hero ? smooth(clamp(-s.hero.top / (vh * 0.9))) : 1;
  const inside = smooth(clamp((vh * 0.95 - work.top) / (vh * 0.8)));
  const after = smooth(clamp((vh - work.bottom) / (vh * 0.9)));
  const gather = s.finale ? smooth(clamp((vh * 1.15 - s.finale.top) / (vh * 1.15))) : 0;
  const gallery = inside * (1 - after);
  return {
    exposure: 1 - 0.55 * left * (1 - gallery) * (1 - gather),
    open: smooth(clamp(1 - work.top / (vh * 0.62))) * (1 - after),
    swell: (1 - 0.35 * left) * (1 - 0.35 * gallery) * (1 - 0.55 * gather),
    gather,
    visible: true,
  };
}

/** Share of each step during which the current project stays put. */
const HOLD = 0.24;

/**
 * Turns even scrolling into arrive, stay, move on. A little of the raw movement is
 * kept while it stays, so no scrolling is ever without an answer.
 */
export function settleOn(raw: number, count: number): number {
  const p = clamp(raw, 0, count - 1), i = Math.floor(p), f = p - i;
  return i + smooth((f - HOLD) / (1 - 2 * HOLD)) * 0.97 + f * 0.03;
}

/** How present a project's words are when the gallery is at `position`: 1 when it is in the window. */
export const wordsAt = (position: number, index: number) => clamp(1 - Math.abs(position - index) / 0.34);

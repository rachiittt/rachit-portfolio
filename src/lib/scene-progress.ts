"use client";
import { useEffect, type RefObject } from "react";
import { run, stop } from "./ticker";

/** Writes how far the reader is through a pinned section to `--p`: 0 when it is half on screen, 1 at its end. Purely a function of scroll, with a little weight. */
export function useSceneProgress(ref: RefObject<HTMLElement | null>, reduced: boolean) {
  useEffect(() => {
    const el = ref.current!;
    let at = -1;
    const job = (_: number, elapsed: number) => {
      const r = el.getBoundingClientRect(), lead = innerHeight * 0.6;
      const raw = Math.min(1, Math.max(0, (lead - r.top) / Math.max(1, r.height - innerHeight + lead)));
      // Without motion there are two states and nothing in between.
      const to = reduced ? (raw > 0.75 ? 1 : 0.5) : raw;
      at = at < 0 || reduced || Math.abs(to - at) < 0.0005 ? to : at + (to - at) * (1 - Math.exp(-elapsed / 90));
      el.style.setProperty("--p", at.toFixed(4));
      return at !== to;
    };
    const ask = () => run(job);
    ask();
    addEventListener("scroll", ask, { passive: true });
    addEventListener("resize", ask);
    return () => { stop(job); removeEventListener("scroll", ask); removeEventListener("resize", ask); };
  }, [ref, reduced]);
}

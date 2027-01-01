"use client";
import { useEffect } from "react";

/**
 * A new window size changes the height of every scene, which would leave the
 * reader somewhere else. Remember the scene and how far through it they were,
 * and go back there. Height-only changes on a phone are its address bar: ignored.
 */
export function useKeepPlace() {
  useEffect(() => {
    let mark: { el: Element; share: number } | null = null, timer = 0, width = innerWidth;
    const length = (r: DOMRect) => (r.height > innerHeight * 1.05 ? r.height - innerHeight : r.height);
    const remember = () => {
      if (timer) return;
      for (const el of document.querySelectorAll("main [data-scene]")) {
        const r = el.getBoundingClientRect();
        if (r.top <= 1 && r.bottom > 1) { mark = { el, share: -r.top / length(r) }; return; }
      }
    };
    const restore = () => {
      if (innerWidth === width && matchMedia("(pointer: coarse)").matches) return;
      width = innerWidth;
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        timer = 0;
        if (!mark?.el.isConnected || scrollY < 2) return;
        const r = mark.el.getBoundingClientRect();
        scrollTo({ top: r.top + scrollY + mark.share * length(r), behavior: "instant" });
      }, 260);
    };
    addEventListener("scroll", remember, { passive: true });
    addEventListener("resize", restore);
    return () => { clearTimeout(timer); removeEventListener("scroll", remember); removeEventListener("resize", restore); };
  }, []);
}

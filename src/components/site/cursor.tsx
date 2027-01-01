"use client";
import { useEffect, useRef } from "react";
import { useMedia } from "@/hooks/use-media";
import { run, stop } from "@/lib/ticker";
import { isOpenGround } from "@/surface/store";

const HINT = "held-the-surface";

/**
 * A point that is exactly where the pointer is, and a ring that follows with some weight.
 * Text fields, code and dialogs keep the system's own pointer, and so does anyone on a
 * touch screen, with reduced motion or with forced colours.
 */
export function Cursor() {
  const wanted = useMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference) and (forced-colors: none)");
  const dot = useRef<HTMLDivElement>(null), ring = useRef<HTMLDivElement>(null), label = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!wanted) return;
    const root = document.documentElement, d = dot.current!, r = ring.current!, l = label.current!, circle = r.querySelector("i")!;
    const abort = new AbortController(), on = { signal: abort.signal, passive: true } as const;
    let x = 0, y = 0, rx = 0, ry = 0, angle = 0, stretch = 0, scale = 1, goal = 1, seen = false, travelled = 0, hint = 0;

    const say = (text: string) => { if (text) l.textContent = text; r.dataset.label = String(!!text); };
    const move = (_: number, elapsed: number) => {
      const dt = elapsed / 1000, k = 1 - Math.exp(-dt * 17), ox = rx, oy = ry;
      rx += (x - rx) * k; ry += (y - ry) * k;
      const vx = (rx - ox) / dt, vy = (ry - oy) / dt, v = Math.hypot(vx, vy);
      if (v > 40) angle = Math.atan2(vy, vx);
      stretch += (Math.min(0.42, v / 3400) - stretch) * (1 - Math.exp(-dt * 14));
      scale += (goal - scale) * (1 - Math.exp(-dt * 15));
      r.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
      circle.style.transform = `rotate(${angle}rad) scale(${scale * (1 + stretch)}, ${scale * (1 - stretch * 0.62)})`;
      return Math.abs(x - rx) + Math.abs(y - ry) > 0.05 || stretch > 0.002 || Math.abs(goal - scale) > 0.002;
    };
    const state = (e: PointerEvent) => {
      const target = e.target, el = target instanceof Element ? target : null;
      const named = el?.closest<HTMLElement>("[data-cursor]"), native = el?.closest("input, textarea, select, pre, dialog");
      const link = el?.closest("a, button, summary, label, [role=tab]");
      root.dataset.pointer = native ? "native" : "drawn";
      if (root.dataset.holding) return;
      say(named?.dataset.cursor ?? "");
      r.dataset.state = d.dataset.state = named ? "named" : link ? "link" : "open";
      goal = named ? 2.15 : link ? 1.42 : !isOpenGround(el, e.clientX, e.clientY) ? 0.72 : 1;
    };
    const clearHint = () => { clearTimeout(hint); hint = 0; r.dataset.hint = "false"; };

    addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
      if (seen) travelled += Math.hypot(e.clientX - x, e.clientY - y); else { rx = e.clientX; ry = e.clientY; }
      x = e.clientX; y = e.clientY; seen = true;
      d.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      state(e);
      run(move);
      // Said once, to somebody who is already playing with the surface and has not found it.
      if (!hint && travelled > 1500 && scrollY < innerHeight * 0.4 && root.dataset.surface === "on" && isOpenGround(e.target, x, y) && !sessionStorage.getItem(HINT)) {
        sessionStorage.setItem(HINT, "1");
        r.dataset.hint = "true";
        hint = window.setTimeout(clearHint, 3200);
      }
    }, on);
    addEventListener("pointerdown", (e) => { if (e.pointerType === "mouse") { goal *= 0.8; run(move); } }, on);
    addEventListener("pointerup", (e) => { if (e.pointerType === "touch") return; state(e); run(move); }, on);
    addEventListener("surface:hold", () => { sessionStorage.setItem(HINT, "1"); clearHint(); say(""); r.dataset.state = "hold"; goal = 0.5; run(move); }, on);
    addEventListener("surface:release", () => { r.dataset.state = "open"; scale = 1.9; goal = 1; run(move); }, on);
    root.addEventListener("pointerleave", () => { delete root.dataset.pointer; seen = false; }, on);
    return () => { abort.abort(); stop(move); clearTimeout(hint); delete root.dataset.pointer; };
  }, [wanted]);

  if (!wanted) return null;
  return (
    <div className="cursor" aria-hidden="true">
      <div ref={ring} className="cursor-ring"><i /><span ref={label} /><b>Press and hold</b></div>
      <div ref={dot} className="cursor-dot"><i /></div>
    </div>
  );
}

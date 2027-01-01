"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { useReducedMotion } from "@/hooks/use-media";
import type { CanvasStage } from "@/webgl/canvas-stage";
import type { SurfaceEngine } from "./engine";

/**
 * Mounts the liquid behind every page that has a place for it. Three.js arrives after the page is readable.
 * If it never does, `data-surface` is never set, the stylesheet keeps the still version, and only the
 * closing particles are drawn, in 2D.
 */
export function SurfaceStage() {
  const host = useRef<HTMLDivElement>(null), plain = useRef<HTMLDivElement>(null);
  const engine = useRef<SurfaceEngine | null>(null), fallback = useRef<CanvasStage | null>(null);
  const reduced = useReducedMotion();
  const reducedRef = useRef(reduced);
  const pathname = usePathname();

  useEffect(() => {
    reducedRef.current = reduced;
    engine.current?.setReduced(reduced);
  }, [reduced]);

  useEffect(() => {
    fallback.current?.scan();
    if (engine.current || fallback.current || !document.querySelector("[data-surface-hero], [data-surface-page]")) return;
    let cancelled = false;
    const start = async () => {
      try {
        const { SurfaceEngine } = await import("./engine");
        if (!cancelled && host.current) engine.current = new SurfaceEngine(host.current, reducedRef.current);
      } catch {
        host.current?.replaceChildren();
        const { CanvasStage } = await import("@/webgl/canvas-stage").catch(() => ({ CanvasStage: null }));
        if (CanvasStage && !cancelled && plain.current) fallback.current = new CanvasStage(plain.current, reducedRef.current);
      }
    };
    // After the load event, so it never competes with the font, the words and the first picture.
    let id = 0;
    const idle = "requestIdleCallback" in window;
    const queue = () => { id = idle ? requestIdleCallback(start, { timeout: 600 }) : window.setTimeout(start, 120); };
    if (document.readyState === "complete") queue(); else addEventListener("load", queue, { once: true });
    return () => {
      cancelled = true;
      removeEventListener("load", queue);
      if (idle) cancelIdleCallback(id); else clearTimeout(id);
    };
  }, [pathname]);

  useEffect(() => () => {
    engine.current?.dispose(); engine.current = null;
    fallback.current?.dispose(); fallback.current = null;
  }, []);

  return <><div ref={host} className="surface-host" aria-hidden="true" /><div ref={plain} className="plain-host" aria-hidden="true" /></>;
}

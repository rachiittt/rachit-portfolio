"use client";
import Image from "next/image";
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { Arrow } from "@/components/site/icons";
import { TransitionLink } from "@/components/site/navigation";
import type { ProjectCard, Shot } from "@/types/content";
import { run, stop as rest } from "@/lib/ticker";
import { surface } from "@/surface/store";
import { settleOn } from "@/surface/story";
import { clamp } from "@/webgl/math";

export type WorkItem = ProjectCard & { shot: Shot; /** How much light the picture gives off in the dark. */ bright: number };

/**
 * One stage, six projects. Vertical scrolling moves from one to the next; this
 * component decides where we are and keeps the words in step. Without
 * scripting or motion the same markup is a plain list.
 */
export function Work({ items }: { items: WorkItem[] }) {
  const section = useRef<HTMLElement>(null);
  const [now, setNow] = useState(0);
  const last = items.length - 1;

  useEffect(() => {
    const el = section.current!;
    const cards = [...el.querySelectorAll<HTMLElement>(".work-item")];
    let at = -1, shown = -1;
    const target = () => {
      const r = el.getBoundingClientRect(), room = r.height - (el.firstElementChild as HTMLElement).offsetHeight;
      return settleOn(clamp(-r.top / Math.max(1, room)) * last, items.length);
    };
    const place = () => {
      surface.position = at;
      cards.forEach((c, i) => c.style.setProperty("--off", (i - at).toFixed(4)));
      const near = Math.round(at);
      if (near !== shown) setNow((shown = near));
    };
    const tick = (_: number, elapsed: number) => {
      const to = target();
      // Nearly there, or a long way off after a jump: be there.
      at = at < 0 || Math.abs(to - at) < 0.0008 || Math.abs(to - at) > 1.6 ? to : at + (to - at) * (1 - Math.exp(-elapsed / 88));
      place();
      return at !== to;
    };
    const request = () => run(tick);
    // Sideways on a trackpad travels too, instead of leaving the page.
    const wheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || getComputedStyle(el.firstElementChild!).position !== "sticky") return;
      e.preventDefault();
      scrollBy({ top: e.deltaX, behavior: "instant" });
    };
    tick(0, 16);
    addEventListener("scroll", request, { passive: true });
    addEventListener("resize", request);
    el.addEventListener("wheel", wheel, { passive: false });
    return () => { rest(tick); removeEventListener("scroll", request); removeEventListener("resize", request); el.removeEventListener("wheel", wheel); };
  }, [items.length, last]);

  const goTo = (i: number, smoothly = true) => {
    const el = section.current!, stage = el.firstElementChild as HTMLElement;
    if (getComputedStyle(stage).position !== "sticky") return;
    const room = el.offsetHeight - stage.offsetHeight;
    scrollTo({ top: el.getBoundingClientRect().top + scrollY + (clamp(i, 0, last) / last) * room, behavior: smoothly ? "smooth" : "instant" });
  };

  // Drag with a mouse, or swipe.
  const drag = useRef<{ x: number; y: number; top: number; moved: boolean } | null>(null);
  const down = (e: PointerEvent) => { if (e.button === 0) drag.current = { x: e.clientX, y: e.clientY, top: scrollY, moved: false }; };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    // The button may have been let go outside the stage.
    if (d && e.pointerType === "mouse" && !(e.buttons & 1)) { drag.current = null; return; }
    if (!d || e.pointerType !== "mouse" || surface.holding) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) < 8) return;
    if (!d.moved) { d.moved = true; e.currentTarget.setPointerCapture(e.pointerId); }
    scrollTo({ top: d.top - dx * 0.9, behavior: "instant" });
  };
  const up = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x, swiped = e.pointerType !== "mouse" && Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(e.clientY - d.y) * 1.4;
    if (swiped) goTo(now - Math.sign(dx));
    if (d.moved) { goTo(now); addEventListener("click", stop, { capture: true, once: true }); setTimeout(() => removeEventListener("click", stop, { capture: true }), 60); }
    drag.current = null;
  };
  const onKey = (e: KeyboardEvent) => {
    const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!by) return;
    e.preventDefault();
    const to = clamp(now + by, 0, last);
    goTo(to);
    // The keyboard goes along: Enter must open the project that is showing.
    const stage = e.currentTarget, inWords = document.activeElement?.closest(".work-words"), inIndex = document.activeElement?.closest(".work-index");
    if (inWords) stage.querySelectorAll<HTMLElement>(".work-words a")[to]?.focus({ preventScroll: true });
    else if (inIndex) stage.querySelectorAll<HTMLElement>(".work-index button")[to]?.focus({ preventScroll: true });
  };

  return (
    <section ref={section} id="work" className="scene work" data-scene="base" data-surface-work aria-label="Selected work" style={{ "--count": items.length } as CSSProperties}>
      <div className="work-stage" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { drag.current = null; }} onKeyDown={onKey}>
        <h2 className="sr-only">Selected work</h2>
        <div className="work-window" data-surface-window aria-hidden="true" />
        <nav className="work-index" aria-label="Projects">
          {items.map((p, i) => <button key={p.slug} type="button" aria-current={i === now} onClick={() => goTo(i)}><span>{p.name}</span></button>)}
        </nav>
        <ol className="work-list">
          {items.map((p, i) => (
            <li key={p.slug} className="work-item" data-on={i === now} style={{ "--off": i } as CSSProperties}>
              <TransitionLink href={`/work/${p.slug}`} mediaId={`picture-${p.slug}`} id={`picture-${p.slug}`} className="work-picture" data-cursor="Open" tabIndex={-1} aria-hidden="true" draggable={false}>
                <Image src={p.shot.src} alt="" width={p.shot.width} height={p.shot.height} sizes="(min-width: 60rem) 62vw, 96vw" loading={i ? "lazy" : "eager"} fetchPriority="low" draggable={false} data-surface-image={i} data-accent={p.accent} data-bright={p.bright} />
              </TransitionLink>
              <div className="work-words">
                <p className="muted">{p.category}</p>
                <h3 className="work-name">{p.name}</h3>
                <p className="work-blurb">{p.blurb}</p>
                <p><TransitionLink href={`/work/${p.slug}`} mediaId={`picture-${p.slug}`} className="link" onFocus={(e) => { if (e.currentTarget.matches(":focus-visible") && i !== now) goTo(i, false); }}>Read the case study<span className="sr-only"> of {p.name}</span> <Arrow /></TransitionLink></p>
              </div>
            </li>
          ))}
        </ol>
      </div>
      {items.map((p, i) => <span key={p.slug} id={`work-${p.slug}`} className="work-marker" style={{ "--i": i } as CSSProperties} aria-hidden="true" />)}
    </section>
  );
}

function stop(e: Event) { e.preventDefault(); e.stopPropagation(); }

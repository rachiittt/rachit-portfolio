"use client";
import Image from "next/image";
import { useEffect, useRef, type PointerEvent } from "react";
import { Arrow } from "@/components/site/icons";
import { Rise } from "@/components/site/rise";
import { archive } from "@/content/archive";
import { useReducedMotion } from "@/hooks/use-media";
import { run, stop } from "@/lib/ticker";

/** Where the pointer is over one project, as shares of its picture, and how much it counts. */
interface Light { el: HTMLElement; x: number; y: number; on: number; toX: number; toY: number; goal: number }

/**
 * Smaller work, as an index: no boxes, just pictures and lines of type on the liquid.
 * Everything a row does under the pointer reads the same three numbers, which follow
 * with a little weight and settle when it leaves.
 */
export function Archive() {
  const still = useReducedMotion();
  const lights = useRef(new Map<HTMLElement, Light>());

  const tick = useRef((_: number, elapsed: number) => {
    const follow = 1 - Math.exp(-elapsed / 90), fade = 1 - Math.exp(-elapsed / 120);
    for (const l of lights.current.values()) {
      l.x += (l.toX - l.x) * follow; l.y += (l.toY - l.y) * follow; l.on += (l.goal - l.on) * fade;
      const done = l.goal === 0 && l.on < 0.002, s = l.el.style;
      if (done) { lights.current.delete(l.el); for (const p of ["--x", "--y", "--on"]) s.removeProperty(p); continue; }
      s.setProperty("--x", l.x.toFixed(4)); s.setProperty("--y", l.y.toFixed(4)); s.setProperty("--on", l.on.toFixed(4));
    }
    return [...lights.current.values()].some((l) => Math.abs(l.toX - l.x) + Math.abs(l.toY - l.y) + Math.abs(l.goal - l.on) > 0.002);
  });
  useEffect(() => { const job = tick.current; return () => stop(job); }, [still]);

  const light = (el: HTMLElement, goal: number, e?: PointerEvent) => {
    if (still) return;
    let l = lights.current.get(el);
    if (!l && !goal) return;
    let at = { x: 0.5, y: 0.5 };
    if (e) { const r = el.getBoundingClientRect(); at = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }; }
    if (!l) lights.current.set(el, (l = { el, ...at, on: 0, toX: at.x, toY: at.y, goal }));
    l.goal = goal;
    if (goal) { l.toX = at.x; l.toY = at.y; }
    run(tick.current);
  };

  return (
    <section id="archive" className="scene archive" data-scene="base" aria-label="Archive">
      <div className="archive-top">
        <h2 className="display"><Rise lines={["Also built"]} /></h2>
        <p className="archive-count muted tabular-nums">{archive.length} projects</p>
      </div>
      <ol className="archive-list">
        {archive.map((a, i) => {
          const main = a.live ?? { label: "GitHub", url: a.repo };
          const picture = (name: string) => <Image className={name} src={a.preview.src} alt="" width={a.preview.width} height={a.preview.height} sizes="(min-width: 44rem) 27vw, 38vw" />;
          return (
            <li key={a.name} className="archive-item"
              onPointerEnter={(e) => light(e.currentTarget, 1, e)} onPointerMove={(e) => light(e.currentTarget, 1, e)}
              onPointerLeave={(e) => light(e.currentTarget, 0)} onPointerCancel={(e) => light(e.currentTarget, 0)}
              onFocus={(e) => { if (e.target.matches(":focus-visible")) light(e.currentTarget, 1); }} onBlur={(e) => light(e.currentTarget, 0)}>
              {/* The same address as the first link, so the keyboard and screen readers meet it only once. */}
              <a className="archive-window" href={main.url} target="_blank" rel="noreferrer" tabIndex={-1} aria-hidden="true" data-cursor={a.live ? "Visit" : "Code"}>
                <span className="archive-settle">{picture("archive-day")}{picture("archive-night")}</span>
              </a>
              <div className="archive-head">
                <p className="archive-meta muted tabular-nums"><span aria-hidden="true">{String(i + 1).padStart(2, "0")}</span><span>{a.category}</span></p>
                <h3>{a.name}</h3>
              </div>
              <div className="archive-body">
                <p className="archive-line">{a.line} <span className="muted">{a.role}</span></p>
                <ul className="archive-stack" aria-label="Built with">{a.stack.map((s) => <li key={s}>{s}</li>)}</ul>
              </div>
              <div className="archive-side">
                <p className="muted tabular-nums">{a.year}</p>
                <p className="archive-links">
                  {a.live && <a className="link" href={a.live.url} target="_blank" rel="noreferrer" aria-label={`${a.name}, ${a.live.label.toLowerCase()}`}>{a.live.label} <Arrow up /></a>}
                  <a className="link" href={a.repo} target="_blank" rel="noreferrer" aria-label={`${a.name} on GitHub`}>GitHub <Arrow up /></a>
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

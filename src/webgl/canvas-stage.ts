import { run, stop } from "@/lib/ticker";
import { Closing } from "./closing";
import type { Pointer } from "./physics";
import { TIERS } from "./quality";
import { CanvasParticles } from "./renderer";

/** The closing scene for browsers without usable WebGL: the same simulation, drawn in 2D over a still page. */
export class CanvasStage {
  private readonly closing: Closing;
  private readonly painter: CanvasParticles;
  private readonly pointer: Pointer = { x: 0, y: 0, vx: 0, vy: 0, active: 0 };
  private aim = { x: 0, y: 0, on: 0 };
  private time = 0;
  private readonly abort = new AbortController();

  constructor(private readonly host: HTMLElement, private readonly reduced: boolean) {
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    host.replaceChildren(canvas);
    this.painter = new CanvasParticles(canvas);
    this.closing = new Closing(TIERS.low, reduced);
    const on = { signal: this.abort.signal, passive: true } as const;
    addEventListener("pointermove", (e) => { this.aim = { x: e.clientX - innerWidth / 2, y: host.clientHeight / 2 - e.clientY, on: 1 }; }, on);
    addEventListener("scroll", () => run(this.frame), on);
    addEventListener("resize", () => this.resize(), on);
    this.resize();
  }

  scan() { this.closing.scan(); run(this.frame); }

  private resize() {
    const w = this.host.clientWidth || 1, h = this.host.clientHeight || 1;
    this.painter.resize(w, h, Math.min(devicePixelRatio || 1, 1.5));
    this.closing.resize(w, h);
    run(this.frame);
  }

  private readonly frame = (_now: number, elapsed: number) => {
    const dt = Math.min(0.05, elapsed / 1000), p = this.pointer, k = 1 - Math.exp(-dt * 16);
    this.time += dt;
    const x = p.x + (this.aim.x - p.x) * k, y = p.y + (this.aim.y - p.y) * k;
    p.vx = (x - p.x) / dt; p.vy = (y - p.y) / dt; p.x = x; p.y = y;
    p.active += (this.aim.on - p.active) * (1 - Math.exp(-dt * 6));
    const f = this.closing.update(dt, this.time, p, 1);
    this.host.style.opacity = f ? "1" : "0";
    if (f) this.painter.render(this.closing.system, f);
    return !!f && !this.reduced;
  };

  dispose() { stop(this.frame); this.abort.abort(); this.host.replaceChildren(); }
}

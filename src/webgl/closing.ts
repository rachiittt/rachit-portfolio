import { BUILDERS, FORMATIONS, type Formation, type FormationName, type Rect } from "./formations";
import { hex } from "./color";
import type { Air } from "./air";
import { axisAngle, clamp, lerp, qblend, qmat, qmul, smooth, type Quat } from "./math";
import { ParticleSystem, type Pointer, type Pose } from "./physics";
import { lettersOf } from "./letters";
import type { Tier } from "./quality";
import type { Palette, RenderFrame } from "./renderer";
import { STRIDE } from "./slots";
import { presence, resolveBlend } from "./timeline";

interface Anchor {
  el: HTMLElement;
  trigger: HTMLElement;
  name: FormationName;
  excludes: HTMLElement[];
  words: HTMLElement[];
  /** Last centre, to know how far the page moved. */
  cx: number;
  cy: number;
  seen: boolean;
}

/**
 * The closing scene: which formation the page asks for, and the particles on their way
 * to it. It owns no canvas and no loop. Whoever draws calls `update` once per frame.
 */
export class Closing {
  readonly system: ParticleSystem;
  /** How far the particles have become the initials, 0 to 1. */
  mark = 0;
  private anchors: Anchor[] = [];
  private palette: Palette | null = null;
  private readonly cache = new Map<string, Formation>();
  private readonly scratch: [Float32Array, Float32Array];
  private readonly basis = new Float32Array(9);
  private vw = 1;
  private vh = 1;

  constructor(private readonly tier: Tier, private reduced: boolean, air?: Air) {
    this.system = new ParticleSystem(tier.particles, air);
    // They come up out of the liquid; there is no opening assembly to watch.
    this.system.skipIntro();
    this.scratch = [new Float32Array(tier.particles * STRIDE), new Float32Array(tier.particles * STRIDE)];
    this.scan();
  }

  setReduced(reduced: boolean) { this.reduced = reduced; }

  /** Finds the formation anchors on the current page. */
  scan() {
    this.palette = null;
    this.cache.clear();
    this.anchors = [...document.querySelectorAll<HTMLElement>("[data-formation]")]
      .filter((el) => (FORMATIONS as readonly string[]).includes(el.dataset.formation ?? "") && el.offsetParent !== null)
      .map((el) => {
        const scene = el.closest<HTMLElement>("[data-scene]") ?? el;
        const custom = el.dataset.trigger ? document.querySelector<HTMLElement>(el.dataset.trigger) : null;
        return {
          el, trigger: custom ?? scene, name: el.dataset.formation as FormationName,
          excludes: el.dataset.avoid ? [...scene.querySelectorAll<HTMLElement>("[data-exclude]")] : [],
          words: el.dataset.avoid ? [...scene.querySelectorAll<HTMLElement>("[data-word]")] : [],
          cx: 0, cy: 0, seen: false,
        };
      });
  }

  resize(w: number, h: number) { this.vw = w; this.vh = h; this.system.resize(w, h); }

  private colours(): Palette {
    if (!this.palette) {
      const css = getComputedStyle(this.anchors[0].trigger);
      const read = (name: string) => hex(css.getPropertyValue(name));
      this.palette = { bg: read("--bg"), ink: read("--glyph"), quiet: read("--glyph-quiet"), accent: read("--electric") };
    }
    return this.palette;
  }

  private formation(a: Anchor, rect: DOMRect): Formation {
    const w = Math.max(40, Math.round(rect.width / 8) * 8);
    const h = Math.max(40, Math.round(rect.height / 8) * 8);
    const key = `${a.name}:${w}:${h}`;
    let f = this.cache.get(key);
    if (!f) {
      const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
      const exclude: Rect[] = a.excludes.map((el) => {
        const r = el.getBoundingClientRect();
        return { x0: r.left - cx, x1: r.right - cx, y0: cy - r.bottom, y1: cy - r.top };
      });
      f = BUILDERS[a.name]({ w, h, total: this.tier.particles, exclude, letters: a.words.length ? lettersOf(a.words, rect) : undefined });
      if (this.cache.size > 12) this.cache.delete(this.cache.keys().next().value!);
      this.cache.set(key, f);
    }
    return f;
  }

  private pose(f: Formation, rect: DOMRect, slot: 0 | 1, time: number, pointer: Pointer): Pose {
    const slots = this.scratch[slot];
    slots.set(f.slots);
    f.animate?.(slots, { time: this.reduced ? 1.4 : time });
    let tilt: Quat = f.tilt;
    if (f.sway && !this.reduced) {
      const k = f.sway * pointer.active, x = pointer.x / (this.vw / 2), y = pointer.y / (this.vh / 2);
      tilt = qmul(qmul(axisAngle(0, 1, 0, x * k + Math.sin(time * 0.35) * 0.035), axisAngle(1, 0, 0, -y * k)), tilt);
    }
    return {
      slots, tilt, repel: f.repel, reach: f.reach, stiffness: f.stiffness, order: f.order,
      cx: rect.left + rect.width / 2 - this.vw / 2, cy: this.vh / 2 - (rect.top + rect.height / 2),
    };
  }

  /** Moves everything one frame on. Null when none of it can be seen. */
  update(dt: number, time: number, pointer: Pointer, share: number): RenderFrame | null {
    if (!this.anchors.length) return null;
    // Reads first: every rectangle this frame needs, before any style is written.
    const { vh, vw } = this;
    const rects = this.anchors.map((a) => a.el.getBoundingClientRect());
    const triggers = this.anchors.map((a) => a.trigger.getBoundingClientRect());
    const emerge = presence(triggers[0].top, vh);
    if (emerge <= 0) { this.anchors.forEach((a) => (a.seen = false)); this.mark = 0; return null; }
    const blend = resolveBlend(triggers, vh), t = this.reduced ? (blend.t > 0.5 ? 1 : 0) : blend.t;

    const A = this.anchors[blend.from], B = this.anchors[blend.to], ra = rects[blend.from], rb = rects[blend.to];
    const fa = this.formation(A, ra), fb = this.formation(B, rb);
    const poseA = this.pose(fa, ra, 0, time, pointer), poseB = A === B ? poseA : this.pose(fb, rb, 1, time, pointer);

    const moved = (a: Anchor, p: Pose) => (a.seen ? [p.cx - a.cx, p.cy - a.cy] : [0, 0]);
    const da = moved(A, poseA), db = moved(B, poseB), dx = lerp(da[0], db[0], t), dy = lerp(da[1], db[1], t);
    // Follow scrolling closely; let long jumps play out as flight instead.
    if ((dx || dy) && Math.abs(dy) < vh * 1.4) this.system.carry(dx, dy);
    this.anchors.forEach((a, i) => {
      a.cx = rects[i].left + rects[i].width / 2 - vw / 2;
      a.cy = vh / 2 - (rects[i].top + rects[i].height / 2);
      a.seen = true;
    });
    this.system.collide = share === 1;
    this.system.step(dt, poseA, poseB, t, pointer, this.reduced);
    qmat(qblend(poseA.tilt, poseB.tilt, smooth(t)), this.basis);
    this.mark = B.name === "monogram" ? smooth(clamp((t - 0.45) / 0.55)) : 0;
    return {
      palette: this.colours(), basis: this.basis, flat: lerp(fa.flat, fb.flat, smooth(t)), share, emerge, mark: this.mark,
      torch: [pointer.x, pointer.y, this.reduced ? 0 : pointer.active],
      pool: [lerp(poseA.cx, poseB.cx, t), lerp(poseA.cy, poseB.cy, t) + vh * 0.04, Math.max(vw * 0.36, vh * 0.5)],
    };
  }
}

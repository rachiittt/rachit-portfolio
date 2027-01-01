import { Air } from "./air";
import { Contacts } from "./contacts";
import { clamp, qmat, smooth, type Quat } from "./math";
import { STRIDE } from "./slots";

/**
 * Particle simulation. No WebGL and no DOM in here, so it can be tested in Node.
 * World space is CSS px with the origin at the viewport centre and y up.
 *
 * Each frame: work out where every particle wants to be, let the spring take it
 * there, let the pointer and the air it moves disturb it, then resolve contacts.
 */
export const PHYSICS = {
  stiffness: 74, // spring constant, 1/s²
  damping: 11.5, // 1/s. Slightly under-damped, so things settle rather than stop.
  pointerRadius: 112,
  pointerForce: 9800,
  pointerCore: 40, // px; nothing enters this
  lag: 0.45, // screen heights a particle may fall behind a fast scroll
  holdReach: 340, // px from which a held pointer gathers pieces
  stirRadius: 96, // px of air the pointer drags along
  airGrip: 8.5, // 1/s, how firmly moving air holds a particle
  spinStiffness: 30,
  spinDamping: 4.4, // turning settles later than position: the last thing to stop is the wobble
  contactReach: 170, // px from the pointer within which particles collide
  waveSpeed: 980,
  waveWidth: 120,
  waveForce: 15000,
  waveLife: 1.9,
  maxStep: 1 / 30,
  stagger: 0.95,
  strands: 5,
  birth: 1.5, // s, the opening assembly
} as const;

export interface Pose {
  /** Formation-space slots, already animated for this frame. */
  slots: Float32Array;
  tilt: Quat;
  cx: number;
  cy: number;
  repel: number;
  reach: number;
  stiffness: number;
  /** Who leaves first, 0 to 1 per particle. */
  order?: Float32Array;
}

export interface Pointer {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** 0 when absent, eases to 1. */
  active: number; /** 1 while the visitor presses and holds. */ hold?: number }

export interface Wave { x: number; y: number; age: number; power: number }

/** Text that particles shrink around. World space, y up; `amount` 0 to 1. */
export interface Quiet { x0: number; y0: number; x1: number; y1: number; amount: number }

const CLASSES = 16;

/**
 * One step of a damped spring, solved exactly instead of approximated. The answer
 * does not depend on the length of the frame, so 60 Hz and 120 Hz screens move
 * alike, and no step is ever too long to be stable.
 * [x' from x, x' from v, v' from x, v' from v], x measured from the target.
 */
export function springStep(stiffness: number, damping: number, dt: number): [number, number, number, number] {
  const z = damping / 2, w = Math.sqrt(Math.max(1e-6, stiffness - z * z));
  const e = Math.exp(-z * dt), c = Math.cos(w * dt) * e, s = (Math.sin(w * dt) / w) * e;
  return [c + z * s, s, -stiffness * s, c - z * s];
}

export class ParticleSystem {
  readonly pos: Float32Array;
  readonly vel: Float32Array;
  /** Per-instance render data: x, y, z, size. */
  readonly place: Float32Array;
  /** Per-instance render data: roll, tumble, tone, seed. */
  readonly look: Float32Array;
  readonly seed: Float32Array;
  readonly waves: Wave[] = [];
  /** Set by the engine each frame. */
  quiet: Quiet[] = [];
  readonly air: Air;
  /** Contacts found in the last step. */
  hits = 0;
  /** The quality governor switches this off before it thins the scene. */
  collide = true;
  /** Roll offset, roll speed, tumble offset, tumble speed. */
  private readonly spin: Float32Array;
  private readonly radius: Float32Array;
  private readonly loose: Float32Array;
  private readonly contacts: Contacts;
  private readonly ma = new Float32Array(9);
  private readonly mb = new Float32Array(9);
  private readonly table = new Float32Array(CLASSES * 4);
  private last = { x: 0, y: 0 };
  private w = 1440;
  private h = 900;
  private primed = false;
  /** Seconds since the first frame; the opening assembly runs on it. */
  private age = 0;

  /** `shared` is a current somebody else already stirs and steps, such as the one under the pointer. */
  constructor(readonly count: number, private readonly shared?: Air) {
    this.air = shared ?? new Air();
    this.pos = new Float32Array(count * 3);
    this.vel = new Float32Array(count * 3);
    this.place = new Float32Array(count * 4);
    this.look = new Float32Array(count * 4);
    this.spin = new Float32Array(count * 4);
    this.seed = new Float32Array(count);
    this.radius = new Float32Array(count);
    this.loose = new Float32Array(count);
    this.contacts = new Contacts(count);
    for (let i = 0; i < count; i++) {
      this.seed[i] = (i * 0.6180339887) % 1;
      this.look[i * 4 + 3] = this.seed[i];
    }
    if (!shared) this.air.resize(this.w, this.h);
  }

  resize(w: number, h: number) {
    if (w === this.w && h === this.h) return;
    this.w = w; this.h = h;
    if (!this.shared) this.air.resize(w, h);
  }

  /** Start with everything in place, without the opening assembly. */
  skipIntro() { this.age = PHYSICS.birth; }

  /** Waves share one budget, so clicking fast cannot empty the scene. */
  wave(x: number, y: number, power = 0.5) {
    if (this.waves.length > 4) this.waves.shift();
    const running = this.waves.reduce((sum, w) => sum + w.power * (1 - w.age / PHYSICS.waveLife), 0);
    this.waves.push({ x, y, age: 0, power: Math.min(power, Math.max(0.12, 1 - running)) });
  }

  /** Moves everything with the page, so particles trail a scroll instead of missing it. */
  carry(dx: number, dy: number) {
    for (let i = 0; i < this.pos.length; i += 3) {
      const share = 0.8 + this.seed[i / 3] * 0.17;
      this.pos[i] += dx * share;
      this.pos[i + 1] += dy * share;
    }
  }

  /**
   * Advances the simulation. `t` is the position between pose a and pose b and
   * comes only from scroll, so running it backwards retraces the same path.
   */
  step(dt: number, a: Pose, b: Pose, t: number, pointer: Pointer, instant = false) {
    const { count, pos, vel, place, look, seed, spin, radius, loose, table, air } = this;
    const P = PHYSICS;
    const ma = qmat(a.tilt, this.ma), mb = qmat(b.tilt, this.mb);
    const first = !this.primed;
    this.primed = true;
    const h = Math.min(dt, P.maxStep);
    this.age = instant ? P.birth : this.age + h;
    const born = this.age < P.birth ? this.age / P.birth : 1;
    const mix = smooth(t);
    const repel = (a.repel + (b.repel - a.repel) * mix) * pointer.active;
    const rad = P.pointerRadius * (a.reach + (b.reach - a.reach) * mix), r2 = rad * rad;
    const stiff = P.stiffness * (a.stiffness + (b.stiffness - a.stiffness) * mix);
    const damp = P.damping * Math.sqrt(stiff / P.stiffness);
    for (let c = 0; c < CLASSES; c++) table.set(springStep(stiff * (0.72 + ((c + 0.5) / CLASSES) * 0.56), damp, h), c * 4);
    const [r0, r1, r3, r4] = springStep(P.spinStiffness, P.spinDamping, h);
    const speed = Math.min(2, Math.hypot(pointer.vx, pointer.vy) / 900);

    if (!instant && !this.shared) {
      if (pointer.active > 0.2) air.stir(this.last.x, this.last.y, pointer.x, pointer.y, pointer.vx, pointer.vy, P.stirRadius, h);
      air.step(h);
    }
    this.last.x = pointer.x; this.last.y = pointer.y;
    const windy = air.speed > 6;
    for (const w of this.waves) w.age += dt;
    while (this.waves.length && this.waves[0].age > P.waveLife) this.waves.shift();
    const waves = this.waves;
    const sa = a.slots, sb = b.slots, oa = a.order;
    const strandR = Math.min(this.w, this.h) * 0.075;
    const near2 = P.contactReach * P.contactReach;
    let anyLoose = false;

    for (let i = 0; i < count; i++) {
      const o = i * STRIDE, p = i * 3, q = i * 4;
      const sd = seed[i];
      // Each particle leaves at its own moment, mostly decided by where it sat.
      const turn = oa ? oa[i] * 0.72 + sd * 0.28 : sd;
      const k = t <= 0 ? 0 : t >= 1 ? 1 : smooth(clamp(t * (1 + P.stagger) - turn * P.stagger));
      let tx = 0, ty = 0, tz = 0;
      if (k < 1) {
        const x = sa[o], y = sa[o + 1], z = sa[o + 2], w = 1 - k;
        tx += (ma[0] * x + ma[3] * y + ma[6] * z + a.cx) * w;
        ty += (ma[1] * x + ma[4] * y + ma[7] * z + a.cy) * w;
        tz += (ma[2] * x + ma[5] * y + ma[8] * z) * w;
      }
      if (k > 0) {
        const x = sb[o], y = sb[o + 1], z = sb[o + 2];
        tx += (mb[0] * x + mb[3] * y + mb[6] * z + b.cx) * k;
        ty += (mb[1] * x + mb[4] * y + mb[7] * z + b.cy) * k;
        tz += (mb[2] * x + mb[5] * y + mb[8] * z) * k;
      }
      const flight = k > 0 && k < 1 ? Math.sin(k * Math.PI) : 0;
      if (flight) {
        // Between two shapes the pieces gather into a few strands that wind around each other.
        const strand = i % P.strands, ang = (strand / P.strands) * 6.2832 + k * 7;
        const own = ((sd * 7.13) % 1) - 0.5, wide = strandR * (1 + own * 0.7);
        const pull = flight * 0.86;
        tx += (a.cx + (b.cx - a.cx) * k + Math.cos(ang) * wide - tx) * pull;
        ty += (a.cy + (b.cy - a.cy) * k + own * strandR * 1.6 - ty) * pull;
        tz += (Math.sin(ang) * wide * 1.5 - tz) * pull;
      }

      const size = Math.max(0, sa[o + 3] + (sb[o + 3] - sa[o + 3]) * k);
      radius[i] = size;
      loose[i] = 0;
      let grow = 1;

      if (instant || (first && born === 1)) {
        pos[p] = tx; pos[p + 1] = ty; pos[p + 2] = tz;
        vel[p] = vel[p + 1] = vel[p + 2] = 0;
        spin[q] = spin[q + 1] = spin[q + 2] = spin[q + 3] = 0;
      } else {
        // The opening: the scene builds from the bottom up, each piece dropping into place.
        if (born < 1) {
          const due = (1 - (oa ? oa[i] : sd)) * 0.55 + sd * 0.12;
          if (first || born < due) {
            pos[p] = tx + (sd - 0.5) * 60; pos[p + 1] = ty + this.h * (0.34 + sd * 0.3); pos[p + 2] = tz + 160 * sd;
            vel[p] = vel[p + 1] = vel[p + 2] = 0;
            spin[q + 2] = 2 + sd * 3;
            radius[i] = 0;
            place[q + 3] = 0;
            continue;
          }
          grow = clamp((born - due) * 7);
        }
        // A long flick must not leave the scene behind: nothing trails further than this.
        const behind = pos[p + 1] - ty, lag = this.h * P.lag;
        if (Math.abs(behind) > lag) pos[p + 1] = ty + Math.sign(behind) * lag;
        const mass = size < 2 ? 0.7 : size > 9 ? 2.2 : 0.7 + (size - 2) * 0.21;
        const ux = vel[p], uy = vel[p + 1];
        const hold = pointer.hold ?? 0;
        if (hold > 0.01) {
          // Press and hold: pieces in reach leave their places and circle the pointer.
          const dx = pos[p] - pointer.x, dy = pos[p + 1] - pointer.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
          if (d < P.holdReach) {
            const orbit = 34 + sd * 92, f = hold * (1 - d / P.holdReach) * h;
            const inwards = (d - orbit) * 420 * f, round = (900 - sd * 300) * 4.5 * f;
            vel[p] += (-dx / d) * inwards - (dy / d) * round; vel[p + 1] += (-dy / d) * inwards + (dx / d) * round;
            const drag = Math.exp(-5 * f); vel[p] *= drag; vel[p + 1] *= drag;
          }
        } else if (repel > 0.01) {
          const dx = pos[p] - pointer.x, dy = pos[p + 1] - pointer.y, d2 = dx * dx + dy * dy;
          if (d2 < r2) {
            const d = Math.sqrt(d2) || 1, fall = 1 - d / rad;
            const f = (P.pointerForce * fall * fall * repel * (0.22 + 1.1 * speed) * h) / mass;
            vel[p] += (dx / d) * f; vel[p + 1] += (dy / d) * f; vel[p + 2] += f * 0.5 * (sd - 0.3);
            // The pointer itself is solid while it moves: touch it and you slide around it.
            const core = P.pointerCore * Math.min(1, speed * 3) * repel;
            if (d < core) {
              const nx = dx / d, ny = dy / d, into = (vel[p] - pointer.vx) * nx + (vel[p + 1] - pointer.vy) * ny;
              pos[p] = pointer.x + nx * core; pos[p + 1] = pointer.y + ny * core;
              if (into < 0) { vel[p] -= into * nx * 0.6; vel[p + 1] -= into * ny * 0.6; }
            }
          }
        }
        if (windy) {
          air.sample(pos[p], pos[p + 1]);
          const s = Math.abs(air.sx) + Math.abs(air.sy);
          if (s > 6) {
            const grip = 1 - Math.exp((-P.airGrip * Math.min(1, s / 140) * h * (0.35 + repel * 0.65)) / mass);
            vel[p] += (air.sx - vel[p]) * grip; vel[p + 1] += (air.sy - vel[p + 1]) * grip; vel[p + 2] += s * grip * 0.35 * (sd - 0.4);
          }
        }
        for (let n = 0; n < waves.length; n++) {
          const w = waves[n], dx = pos[p] - w.x, dy = pos[p + 1] - w.y;
          const d = Math.sqrt(dx * dx + dy * dy) || 1, edge = Math.abs(d - w.age * P.waveSpeed);
          if (edge < P.waveWidth) {
            const f = (P.waveForce * (1 - edge / P.waveWidth) * (1 - w.age / P.waveLife) * w.power * h) / mass;
            vel[p] += (dx / d) * f; vel[p + 1] += (dy / d) * f; vel[p + 2] += f * 0.35;
          }
        }
        // Whatever just shoved the piece also sets it turning.
        const kx = vel[p] - ux, ky = vel[p + 1] - uy;
        spin[q + 1] += (kx * (sd - 0.5) - ky * (((sd * 5.7) % 1) - 0.5)) * 0.05;
        spin[q + 3] += (Math.abs(kx) + Math.abs(ky)) * 0.018 * (sd > 0.5 ? 1 : -1);

        const off = Math.abs(pos[p] - tx) + Math.abs(pos[p + 1] - ty) + Math.abs(pos[p + 2] - tz);
        const c = Math.min(CLASSES - 1, (sd * CLASSES) | 0) * 4;
        for (let n = 0; n < 3; n++) {
          const goal = n === 0 ? tx : n === 1 ? ty : tz, x = pos[p + n] - goal, v = vel[p + n];
          pos[p + n] = goal + x * table[c] + v * table[c + 1];
          vel[p + n] = x * table[c + 2] + v * table[c + 3];
        }
        const x = spin[q], v = spin[q + 1], y = spin[q + 2], u = spin[q + 3];
        spin[q] = x * r0 + v * r1; spin[q + 1] = x * r3 + v * r4;
        spin[q + 2] = y * r0 + u * r1; spin[q + 3] = y * r3 + u * r4;
        // Out of place means free to bump into things; home means part of the furniture.
        // Only worth working out near the pointer, which is where anybody is looking.
        const gx = pos[p] - pointer.x, gy = pos[p + 1] - pointer.y;
        const free = pointer.active > 0.05 && gx * gx + gy * gy < near2 ? clamp((off - size * 2) / (size * 5 + 6)) : 0;
        loose[i] = free;
        if (free > 0) anyLoose = true;
      }

      place[q + 3] = size * grow;
      look[q] = sa[o + 4] + (sb[o + 4] - sa[o + 4]) * k;
      look[q + 1] = flight * (1.6 + sd * 2.6);
      look[q + 2] = sa[o + 5] + (sb[o + 5] - sa[o + 5]) * k;
    }

    this.hits = this.collide && anyLoose && !instant ? this.contacts.solve(pos, vel, radius, loose, count, pointer.x, pointer.y, PHYSICS.contactReach) : 0;

    for (let i = 0; i < count; i++) {
      const p = i * 3, q = i * 4;
      for (const z of this.quiet) {
        const edge = Math.min(pos[p] - z.x0, z.x1 - pos[p], pos[p + 1] - z.y0, z.y1 - pos[p + 1]);
        if (edge > -18) place[q + 3] *= 1 - z.amount * 0.85 * clamp((edge + 18) / 18);
      }
      place[q] = pos[p]; place[q + 1] = pos[p + 1]; place[q + 2] = pos[p + 2];
      look[q] += spin[q]; look[q + 1] += spin[q + 2];
    }
  }
}

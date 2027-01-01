import type { Air } from "@/webgl/air";
import { clamp, mulberry } from "@/webgl/math";

/**
 * The beads the pointer leaves in the liquid. A fixed pool: the oldest is reused, so
 * there is never more work than on the first day. No WebGL and no DOM, so it runs in tests.
 * World space is CSS px, origin at the viewport centre, y up.
 */
export const DROPLETS = {
  every: 13, // px of pointer travel per bead
  drag: 2.6, // 1/s, how fast a bead takes on the speed of the liquid around it
  pushRadius: 62,
  push: 2300,
  reach: 330, // px from which a held pointer gathers beads
} as const;

export interface Touch { x: number; y: number; vx: number; vy: number; active: number; hold: number }
/** Where beads may go to become part of something larger. */
export interface Goal { /** xyz per point */ points: Float32Array; amount: number }

export class Droplets {
  readonly pos: Float32Array;
  readonly vel: Float32Array;
  /** Per bead, for drawing: x, y, z, diameter in px. */
  readonly place: Float32Array;
  /** Per bead, for drawing: opacity, ring (1) or bead (0), tint 0 silver to 1 blue. */
  readonly look: Float32Array;
  private readonly age: Float32Array;
  private readonly life: Float32Array;
  private readonly size: Float32Array;
  private readonly rnd = mulberry(77);
  private next = 0;
  private travelled = 0;
  private last = { x: 0, y: 0 };
  /** Beads alive after the last step. */
  alive = 0;

  constructor(readonly count: number) {
    this.pos = new Float32Array(count * 3);
    this.vel = new Float32Array(count * 2);
    this.place = new Float32Array(count * 4);
    this.look = new Float32Array(count * 3);
    this.age = new Float32Array(count).fill(1);
    this.life = new Float32Array(count).fill(0);
    this.size = new Float32Array(count);
  }

  private add(x: number, y: number, vx: number, vy: number, life: number) {
    const i = this.next, { rnd } = this;
    this.next = (i + 1) % this.count;
    const kind = rnd();
    // Mostly fine beads; now and then a ring, or a larger translucent drop for depth.
    const large = kind > 0.93, ring = !large && kind > 0.82;
    this.size[i] = large ? 7 + rnd() * 6 : ring ? 4 + rnd() * 3.5 : 1.1 + rnd() ** 1.8 * 3;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = (rnd() - 0.4) * 90;
    this.vel[i * 2] = vx; this.vel[i * 2 + 1] = vy;
    this.age[i] = 0; this.life[i] = life * (0.7 + rnd() * 0.7);
    this.look[i * 3 + 1] = ring ? 1 : 0;
    this.look[i * 3 + 2] = rnd() ** 2;
    if (large) this.look[i * 3 + 1] = 0.5;
  }

  clear() { this.life.fill(0); this.age.fill(1); this.place.fill(0); this.look.fill(0); this.alive = 0; }

  /** A few beads rise by themselves as the closing scene comes near. */
  rise(w: number, h: number, dt: number, amount: number) {
    if (this.rnd() < dt * amount * 46) this.add((this.rnd() - 0.5) * w, (this.rnd() - 0.62) * h, (this.rnd() - 0.5) * 20, 14 + this.rnd() * 34, 3.4);
  }

  /** Letting go: everything near is thrown outwards. */
  scatter(x: number, y: number, power: number) {
    for (let i = 0; i < this.count; i++) {
      if (this.age[i] >= this.life[i]) continue;
      const dx = this.pos[i * 3] - x, dy = this.pos[i * 3 + 1] - y, d = Math.hypot(dx, dy) || 1;
      if (d > DROPLETS.reach * 1.2) continue;
      const f = (power * 900 * (0.35 + this.rnd() * 0.85)) / (1 + d / 110);
      this.vel[i * 2] += (dx / d) * f; this.vel[i * 2 + 1] += (dy / d) * f;
      this.age[i] = Math.min(this.age[i], this.life[i] * 0.35);
    }
  }

  /** `carry` is how far the liquid moved with the page since the last frame. */
  step(dt: number, t: Touch, air: Air, carry: number, goal: Goal | null) {
    const { pos, vel, age, life, size, place, look, rnd } = this, D = DROPLETS;
    const speed = Math.hypot(t.vx, t.vy);
    if (t.active > 0.4 && t.hold < 0.1) {
      this.travelled += Math.hypot(t.x - this.last.x, t.y - this.last.y);
      let n = Math.min(7, Math.floor(this.travelled / D.every));
      if (n) this.travelled = 0;
      for (const total = n; n > 0; n--) {
        const k = n / total, side = (rnd() - 0.5) * (14 + Math.min(40, speed * 0.022));
        const nx = speed ? -t.vy / speed : 0, ny = speed ? t.vx / speed : 0;
        const give = 0.16 + rnd() * 0.3;
        this.add(this.last.x + (t.x - this.last.x) * k + nx * side, this.last.y + (t.y - this.last.y) * k + ny * side,
          t.vx * give + nx * side * 3.4, t.vy * give + ny * side * 3.4, 1.5 + Math.min(1.1, speed / 1500));
      }
    } else if (t.hold > 0.1 && rnd() < dt * 60 * t.hold) {
      const a = rnd() * 6.2832, r = 130 + rnd() * 190;
      this.add(t.x + Math.cos(a) * r, t.y + Math.sin(a) * r, 0, 0, 2.6);
    }
    this.last.x = t.x; this.last.y = t.y;

    const slow = 1 - Math.exp(-D.drag * dt);
    let alive = 0;
    for (let i = 0; i < this.count; i++) {
      const p = i * 3, v = i * 2, q = i * 4;
      if (age[i] >= life[i]) { place[q + 3] = 0; look[p] = 0; continue; }
      alive++;
      const joining = goal ? goal.amount : 0;
      // On its way into the initials a bead does not get old.
      age[i] += dt * (1 - 0.8 * clamp(joining * 3));
      air.sample(pos[p], pos[p + 1]);
      vel[v] += (air.sx * 0.85 - vel[v]) * slow; vel[v + 1] += (air.sy * 0.85 - vel[v + 1]) * slow;
      const dx = pos[p] - t.x, dy = pos[p + 1] - t.y, d = Math.hypot(dx, dy) || 1;
      if (t.hold > 0.01 && d < D.reach) {
        const orbit = 26 + size[i] * 7 + (i % 9) * 9, f = t.hold * (1 - d / D.reach) * dt;
        vel[v] += (-dx / d) * (d - orbit) * 46 * f - (dy / d) * 2600 * f;
        vel[v + 1] += (-dy / d) * (d - orbit) * 46 * f + (dx / d) * 2600 * f;
        const calm = Math.exp(-4 * f); vel[v] *= calm; vel[v + 1] *= calm;
        age[i] = Math.min(age[i], life[i] * 0.55);
      } else if (d < D.pushRadius && t.active > 0.1) {
        const f = D.push * (1 - d / D.pushRadius) ** 2 * Math.min(1, speed / 260) * dt * t.active;
        vel[v] += (dx / d) * f; vel[v + 1] += (dy / d) * f;
      }
      let merge = 1;
      if (goal && joining > 0.02) {
        const g = ((i * 97) % (goal.points.length / 4)) * 4, gx = goal.points[g] - pos[p], gy = goal.points[g + 1] - pos[p + 1];
        const pull = 1 - Math.exp(-dt * 5 * joining);
        vel[v] += (gx * 3.2 - vel[v]) * pull; vel[v + 1] += (gy * 3.2 - vel[v + 1]) * pull;
        merge = clamp(Math.hypot(gx, gy) / 34);
        if (merge < 0.12) age[i] = life[i];
      }
      pos[p] += vel[v] * dt; pos[p + 1] += vel[v + 1] * dt + carry * (0.86 + (i % 7) * 0.02);
      const left = clamp(1 - age[i] / life[i]);
      place[q] = pos[p]; place[q + 1] = pos[p + 1]; place[q + 2] = pos[p + 2];
      // They sink back in rather than fade out: smaller and fainter together.
      place[q + 3] = size[i] * (0.35 + 0.65 * Math.sqrt(left)) * merge;
      look[p] = Math.min(1, age[i] * 11) * Math.min(1, left * 1.9) * (look[p + 1] === 0.5 ? 0.42 : 0.95);
    }
    this.alive = alive;
  }
}

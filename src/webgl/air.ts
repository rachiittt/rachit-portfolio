import { clamp } from "./math";

/**
 * The air the particles float in: a small incompressible fluid on a coarse grid.
 * The pointer moves the air and the air moves the particles, so a quick stroke
 * leaves a wake that curls and dies away instead of a hole that snaps shut.
 * World space is CSS px, origin at the viewport centre, y up.
 */
const LONG = 56; // cells along the longer side
const FADE = 1.5; // 1/s
const RELAX = 12; // pressure iterations
const LIMIT = 2600; // px/s

export class Air {
  cols = 2;
  rows = 2;
  /** px per cell */
  cell = 1;
  u = new Float32Array(4);
  v = new Float32Array(4);
  private u0 = new Float32Array(4);
  private v0 = new Float32Array(4);
  private p = new Float32Array(4);
  private div = new Float32Array(4);
  private w = 1;
  private h = 1;
  /** Fastest cell, px/s. Zero means still, and everything here is skipped. */
  speed = 0;
  /** Result of the last `sample`, kept here so the hot loop allocates nothing. */
  sx = 0;
  sy = 0;

  resize(w: number, h: number) {
    this.w = w; this.h = h;
    this.cell = Math.max(w, h) / LONG;
    this.cols = Math.max(8, Math.ceil(w / this.cell)) + 2;
    this.rows = Math.max(8, Math.ceil(h / this.cell)) + 2;
    const n = this.cols * this.rows;
    for (const k of ["u", "v", "u0", "v0", "p", "div"] as const) this[k] = new Float32Array(n);
    this.speed = 0;
  }

  /** Grid coordinates of the centre of cell (0, 0) sit half a cell outside the viewport. */
  private gx(x: number) { return (x + this.w / 2) / this.cell + 0.5; }
  private gy(y: number) { return (y + this.h / 2) / this.cell + 0.5; }

  /** Drags air along the segment the pointer covered this frame, so a flick has no gaps. */
  stir(x0: number, y0: number, x1: number, y1: number, vx: number, vy: number, radius: number, dt: number) {
    const fast = Math.hypot(vx, vy);
    if (fast < 8) return;
    const cap = Math.min(1, LIMIT / fast);
    vx *= cap; vy *= cap;
    const ax = this.gx(x0), ay = this.gy(y0), bx = this.gx(x1), by = this.gy(y1), r = radius / this.cell;
    const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy || 1;
    const gain = 1 - Math.exp(-dt * 22);
    const i0 = clamp(Math.floor(Math.min(ax, bx) - r), 1, this.cols - 2), i1 = clamp(Math.ceil(Math.max(ax, bx) + r), 1, this.cols - 2);
    const j0 = clamp(Math.floor(Math.min(ay, by) - r), 1, this.rows - 2), j1 = clamp(Math.ceil(Math.max(ay, by) + r), 1, this.rows - 2);
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const t = clamp(((i - ax) * dx + (j - ay) * dy) / len2);
        const d = Math.hypot(i - ax - dx * t, j - ay - dy * t) / r;
        if (d >= 1) continue;
        const k = (1 - d * d) ** 2 * gain, c = j * this.cols + i;
        this.u[c] += (vx - this.u[c]) * k;
        this.v[c] += (vy - this.v[c]) * k;
      }
    this.speed = Math.max(this.speed, fast * cap);
  }

  /** A slow whirlpool: round the point and gently towards it. */
  swirl(x: number, y: number, radius: number, strength: number, dt: number) {
    const cx = this.gx(x), cy = this.gy(y), r = radius / this.cell, gain = 1 - Math.exp(-dt * 6);
    for (let j = clamp(Math.floor(cy - r), 1, this.rows - 2); j <= clamp(Math.ceil(cy + r), 1, this.rows - 2); j++)
      for (let i = clamp(Math.floor(cx - r), 1, this.cols - 2); i <= clamp(Math.ceil(cx + r), 1, this.cols - 2); i++) {
        const dx = i - cx, dy = j - cy, d = Math.hypot(dx, dy), k = d / r;
        if (k >= 1 || d < 0.01) continue;
        // Fastest at a third of the way out, still at the centre and at the edge.
        const s = strength * 6.75 * k * (1 - k) ** 2, c = j * this.cols + i;
        this.u[c] += ((-dy / d) * s - (dx / d) * s * 0.35 - this.u[c]) * gain * (1 - k);
        this.v[c] += ((dx / d) * s - (dy / d) * s * 0.35 - this.v[c]) * gain * (1 - k);
      }
    this.speed = Math.max(this.speed, strength);
  }

  step(dt: number) {
    if (this.speed < 3) {
      if (this.speed) { this.u.fill(0); this.v.fill(0); this.speed = 0; }
      return;
    }
    const { cols, rows, cell, p, div } = this;
    // Carry the field along itself (semi-Lagrangian, so it cannot blow up).
    [this.u, this.u0] = [this.u0, this.u];
    [this.v, this.v0] = [this.v0, this.v];
    const { u, v, u0, v0 } = this;
    const back = dt / cell, fade = Math.exp(-FADE * dt);
    for (let j = 1; j < rows - 1; j++)
      for (let i = 1; i < cols - 1; i++) {
        const c = j * cols + i;
        const x = clamp(i - u0[c] * back, 0, cols - 1.001), y = clamp(j - v0[c] * back, 0, rows - 1.001);
        const xi = x | 0, yi = y | 0, fx = x - xi, fy = y - yi, k = yi * cols + xi;
        const a = (1 - fx) * (1 - fy), b = fx * (1 - fy), d = (1 - fx) * fy, e = fx * fy;
        u[c] = (u0[k] * a + u0[k + 1] * b + u0[k + cols] * d + u0[k + cols + 1] * e) * fade;
        v[c] = (v0[k] * a + v0[k + 1] * b + v0[k + cols] * d + v0[k + cols + 1] * e) * fade;
      }
    // Remove divergence: what flows into a cell must flow out. This is what makes it curl.
    for (let j = 1; j < rows - 1; j++)
      for (let i = 1; i < cols - 1; i++) {
        const c = j * cols + i;
        div[c] = (u[c + 1] - u[c - 1] + v[c + cols] - v[c - cols]) * 0.5;
      }
    p.fill(0);
    for (let n = 0; n < RELAX; n++)
      for (let j = 1; j < rows - 1; j++)
        for (let i = 1; i < cols - 1; i++) {
          const c = j * cols + i;
          p[c] = (p[c - 1] + p[c + 1] + p[c - cols] + p[c + cols] - div[c]) * 0.25;
        }
    let top = 0;
    for (let j = 1; j < rows - 1; j++)
      for (let i = 1; i < cols - 1; i++) {
        const c = j * cols + i;
        u[c] -= (p[c + 1] - p[c - 1]) * 0.5;
        v[c] -= (p[c + cols] - p[c - cols]) * 0.5;
        const s = Math.abs(u[c]) + Math.abs(v[c]);
        if (s > top) top = s;
      }
    this.speed = top;
  }

  /** Air velocity at a point, written to sx and sy. */
  sample(x: number, y: number) {
    const gx = (x + this.w / 2) / this.cell + 0.5, gy = (y + this.h / 2) / this.cell + 0.5;
    if (gx < 0 || gy < 0 || gx >= this.cols - 1 || gy >= this.rows - 1) { this.sx = this.sy = 0; return; }
    const xi = gx | 0, yi = gy | 0, fx = gx - xi, fy = gy - yi, k = yi * this.cols + xi, c = this.cols;
    const a = (1 - fx) * (1 - fy), b = fx * (1 - fy), d = (1 - fx) * fy, e = fx * fy;
    this.sx = this.u[k] * a + this.u[k + 1] * b + this.u[k + c] * d + this.u[k + c + 1] * e;
    this.sy = this.v[k] * a + this.v[k + 1] * b + this.v[k + c] * d + this.v[k + c + 1] * e;
  }
}

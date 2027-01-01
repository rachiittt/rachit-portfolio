import { mulberry } from "@/webgl/math";

/** Synthetic two-feature "transactions" and the two scoring approaches the fraud project compares. */
export interface Point { x: number; y: number; fraud: boolean }

const gauss = (r: () => number) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());

/** Legitimate behaviour lies along a curve; fraud lands off it. Unit square, roughly. */
export function makeData(seed: number, legit: number, fraud: number): Point[] {
  const r = mulberry(seed);
  const pts: Point[] = [];
  for (let i = 0; i < legit; i++) {
    const t = r() * 2 - 1;
    pts.push({ x: t * 0.8 + gauss(r) * 0.05, y: 0.62 * Math.cos(t * 2.5) - 0.12 + gauss(r) * 0.065, fraud: false });
  }
  for (let i = 0; i < fraud; i++) {
    const inside = i % 3 === 0;
    const a = r() * Math.PI * 2;
    pts.push(inside
      ? { x: (r() - 0.5) * 0.5, y: -0.28 + (r() - 0.5) * 0.36, fraud: true }
      : { x: Math.cos(a) * (0.75 + r() * 0.2), y: Math.sin(a) * (0.72 + r() * 0.22), fraud: true });
  }
  return pts;
}

export interface Component { w: number; mx: number; my: number; vx: number; vy: number }

/** Diagonal-covariance mixture fitted with EM, the family of model used in the project. */
export function fitGmm(points: Point[], k: number, iterations = 60, reg = 1e-3): Component[] {
  const r = mulberry(42 + k);
  // k-means++-style seeding: spread the starting centres out.
  const centres: Point[] = [points[Math.floor(r() * points.length)]];
  while (centres.length < k) {
    let best = points[0], far = -1;
    for (let i = 0; i < 40; i++) {
      const p = points[Math.floor(r() * points.length)];
      const d = Math.min(...centres.map((c) => (c.x - p.x) ** 2 + (c.y - p.y) ** 2));
      if (d > far) { far = d; best = p; }
    }
    centres.push(best);
  }
  let comps: Component[] = centres.map((c) => ({ w: 1 / k, mx: c.x, my: c.y, vx: 0.05, vy: 0.05 }));
  for (let it = 0; it < iterations; it++) {
    const acc = comps.map(() => ({ n: 0, x: 0, y: 0, xx: 0, yy: 0 }));
    for (const p of points) {
      const lik = comps.map((c) => c.w * density(c, p.x, p.y));
      const sum = lik.reduce((a, b) => a + b, 0) || 1e-300;
      lik.forEach((l, j) => {
        const g = l / sum, a = acc[j];
        a.n += g; a.x += g * p.x; a.y += g * p.y; a.xx += g * p.x * p.x; a.yy += g * p.y * p.y;
      });
    }
    comps = acc.map((a) => {
      const n = a.n + 1e-9, mx = a.x / n, my = a.y / n;
      return { w: a.n / points.length, mx, my, vx: a.xx / n - mx * mx + reg, vy: a.yy / n - my * my + reg };
    });
  }
  return comps;
}
const density = (c: Component, x: number, y: number) =>
  Math.exp(-0.5 * ((x - c.mx) ** 2 / c.vx + (y - c.my) ** 2 / c.vy)) / (2 * Math.PI * Math.sqrt(c.vx * c.vy));

/** Negative log-likelihood: high means "unlike anything seen in training". */
export const gmmScore = (comps: Component[]) => (x: number, y: number) =>
  -Math.log(comps.reduce((a, c) => a + c.w * density(c, x, y), 0) + 1e-300);

/** Tiny autoencoder, 2 → 10 → 1 → 10 → 2 with tanh, trained by full-batch Adam. */
export interface Autoencoder { w: number[]; hidden: number }
const H = 10;
const SIZE = H * 3 + (H + 1) + H * 2 + (H * 2 + 2);

function forward(w: ArrayLike<number>, x: number, y: number, cache?: { h1: number[]; code: number; h2: number[] }) {
  let o = 0;
  const h1: number[] = [];
  for (let i = 0; i < H; i++) h1.push(Math.tanh(w[o + i * 3] * x + w[o + i * 3 + 1] * y + w[o + i * 3 + 2]));
  o += H * 3;
  let code = w[o + H];
  for (let i = 0; i < H; i++) code += w[o + i] * h1[i];
  o += H + 1;
  const h2: number[] = [];
  for (let i = 0; i < H; i++) h2.push(Math.tanh(w[o + i * 2] * code + w[o + i * 2 + 1]));
  o += H * 2;
  let ox = w[o + H * 2], oy = w[o + H * 2 + 1];
  for (let i = 0; i < H; i++) { ox += w[o + i * 2] * h2[i]; oy += w[o + i * 2 + 1] * h2[i]; }
  if (cache) { cache.h1 = h1; cache.code = code; cache.h2 = h2; }
  return [ox, oy];
}

export function trainAutoencoder(points: Point[], epochs = 900, seed = 3): Autoencoder {
  const r = mulberry(seed);
  const w = Float64Array.from({ length: SIZE }, () => gauss(r) * 0.5);
  const m = new Float64Array(SIZE), v = new Float64Array(SIZE);
  const cache = { h1: [] as number[], code: 0, h2: [] as number[] };
  for (let e = 1; e <= epochs; e++) {
    const g = new Float64Array(SIZE);
    for (const p of points) {
      const [ox, oy] = forward(w, p.x, p.y, cache);
      const ex = ox - p.x, ey = oy - p.y;
      const o4 = H * 3 + H + 1 + H * 2, o3 = H * 3 + H + 1, o2 = H * 3;
      let dc = 0;
      for (let i = 0; i < H; i++) {
        g[o4 + i * 2] += ex * cache.h2[i]; g[o4 + i * 2 + 1] += ey * cache.h2[i];
        const dh = (ex * w[o4 + i * 2] + ey * w[o4 + i * 2 + 1]) * (1 - cache.h2[i] ** 2);
        g[o3 + i * 2] += dh * cache.code; g[o3 + i * 2 + 1] += dh;
        dc += dh * w[o3 + i * 2];
      }
      g[o4 + H * 2] += ex; g[o4 + H * 2 + 1] += ey;
      g[o2 + H] += dc;
      for (let i = 0; i < H; i++) {
        g[o2 + i] += dc * cache.h1[i];
        const dh = dc * w[o2 + i] * (1 - cache.h1[i] ** 2);
        g[i * 3] += dh * p.x; g[i * 3 + 1] += dh * p.y; g[i * 3 + 2] += dh;
      }
    }
    const lr = e < epochs * 0.7 ? 0.02 : 0.006;
    for (let i = 0; i < SIZE; i++) {
      const gi = g[i] / points.length;
      m[i] = 0.9 * m[i] + 0.1 * gi;
      v[i] = 0.999 * v[i] + 0.001 * gi * gi;
      w[i] -= (lr * (m[i] / (1 - 0.9 ** e))) / (Math.sqrt(v[i] / (1 - 0.999 ** e)) + 1e-8);
    }
  }
  return { w: Array.from(w, (n) => Math.round(n * 1e4) / 1e4), hidden: H };
}

/** Reconstruction error: high means the bottleneck could not describe the point. */
export const autoencoderScore = (model: Autoencoder) => (x: number, y: number) => {
  const [ox, oy] = forward(model.w, x, y);
  return (ox - x) ** 2 + (oy - y) ** 2;
};

export interface Outcome { threshold: number; caught: number; missed: number; falseAlarms: number; precision: number; recall: number }

/** Flags everything above the given percentile of legitimate training scores. */
export function evaluateAt(score: (x: number, y: number) => number, train: Point[], test: Point[], percentile: number): Outcome {
  const sorted = train.map((p) => score(p.x, p.y)).sort((a, b) => a - b);
  const threshold = sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil((percentile / 100) * sorted.length) - 1))];
  let caught = 0, missed = 0, falseAlarms = 0;
  for (const p of test) {
    const flagged = score(p.x, p.y) > threshold;
    if (p.fraud) { if (flagged) caught++; else missed++; } else if (flagged) falseAlarms++;
  }
  return { threshold, caught, missed, falseAlarms, precision: caught / Math.max(1, caught + falseAlarms), recall: caught / Math.max(1, caught + missed) };
}

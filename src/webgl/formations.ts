import { IDENTITY, axisAngle, clamp, qmat, qmul, rotate, smooth, type Quat } from "./math";
import { SHAPE, STRIDE, SlotList, TONE, assign, type Shape } from "./slots";

/** The two shapes of the closing scene: loose around the words, then gathered into the initials. */
export const FORMATIONS = ["field", "monogram"] as const;
export type FormationName = (typeof FORMATIONS)[number];

export interface Rect { x0: number; y0: number; x1: number; y1: number }

export interface FormationInput {
  /** Size of the DOM anchor in px. */
  w: number;
  h: number;
  /** Particle budget for this device. */
  total: number;
  /** Text to keep clear, relative to the anchor centre, y up. */
  exclude?: Rect[];
  /** Distance in px from a point to the nearest letter of the headline. */
  letters?: (x: number, y: number) => number;
}

export interface FormationFrame {
  /** Seconds since start. */
  time: number;
}

export interface Formation {
  slots: Float32Array;
  tilt: Quat;
  /** 0 = fully lit solids, 1 = flat graphic shapes. */
  flat: number;
  /** Pointer influence and radius multipliers. */
  repel: number;
  reach: number;
  /** Spring stiffness multiplier. */
  stiffness: number;
  /** How much the whole object turns toward the pointer (radians). */
  sway: number;
  /** Mutates a copy of the slots each frame. */
  animate?: (s: Float32Array, frame: FormationFrame) => void;
  /** Who leaves first when the scene breaks up, 0 to 1 per particle. */
  order: Float32Array;
}

const TAU = Math.PI * 2;

/** Lowest first, as seen on screen: a scene drains towards the next one like sand. */
function drainOrder(slots: Float32Array, tilt: Quat): Float32Array {
  const m = qmat(tilt), n = slots.length / STRIDE, y = new Float32Array(n);
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < n; i++) {
    const o = i * STRIDE;
    y[i] = rotate(m, slots[o], slots[o + 1], slots[o + 2])[1];
    if (slots[o + 6] >= 0 && slots[o + 3] > 0) { lo = Math.min(lo, y[i]); hi = Math.max(hi, y[i]); }
  }
  return y.map((v) => (hi > lo ? clamp((v - lo) / (hi - lo)) : 0.5));
}

const base = (f: Partial<Formation> & Pick<Formation, "slots">): Formation => ({
  tilt: IDENTITY, flat: 0.15, repel: 1, reach: 1, stiffness: 1, sway: 0,
  order: drainOrder(f.slots, f.tilt ?? IDENTITY), ...f,
});

/** Spare particles become sparse dust; `share` is how many of them stay visible. */
const dustIn = (w: number, h: number, depth: number, size = 1.6, share = 0.3) => (rnd: () => number) => ({
  x: (rnd() - 0.5) * w,
  y: (rnd() - 0.5) * h,
  z: (rnd() - 0.6) * depth,
  size: rnd() < share ? size * (0.5 + rnd()) : 0,
  tone: TONE.quiet,
  roll: rnd() * TAU,
  group: -1,
});
const hidden = () => ({ x: 0, y: 0, z: -200, size: 0, tone: 0, roll: 0, group: -1 });

/* ------------------------------------------------------------------ field */

const inRect = (x: number, y: number, r: Rect, pad: number) => x > r.x0 - pad && x < r.x1 + pad && y > r.y0 - pad && y < r.y1 + pad;

/**
 * The contact field: particles packed along contour lines, a different glyph on
 * each band. It parts around the letters themselves and thins out towards the dark.
 */
export function field({ w, h, total, exclude = [], letters }: FormationInput): Formation {
  const l = new SlotList(127);
  const height = (x: number, y: number) =>
    Math.sin(x * 0.0042 + 1.2) * 0.9 + Math.cos(y * 0.0061 - x * 0.0021) * 0.8 + Math.sin((x + y) * 0.0034) * 0.7;
  const W = w * 1.06, H = h * 1.1;
  const blocked = exclude.reduce((a, r) => a + Math.max(0, r.x1 - r.x0) * Math.max(0, r.y1 - r.y0), 0);
  const step = Math.sqrt((W * H - blocked * 0.8) / (total * 1.04));
  const order: Shape[] = [SHAPE.square, SHAPE.plus, SHAPE.disc, SHAPE.triangle, SHAPE.bar, SHAPE.ring];
  let row = 0;
  for (let y = -H / 2; y < H / 2; y += step * 0.9, row++)
    for (let x = -W / 2 + (row % 2) * step * 0.5; x < W / 2; x += step) {
      const jx = x + (l.rnd() - 0.5) * step * 0.28;
      const jy = y + (l.rnd() - 0.5) * step * 0.28;
      if (exclude.some((r) => inRect(jx, jy, r, step * 0.6))) continue;
      const near = letters ? letters(jx, jy) : 200;
      if (near < 20) continue;
      const v = height(jx, jy);
      const band = ((v * 2.6) % 1 + 1) % 1;
      const shape = order[((Math.floor(v * 2.6) % 6) + 6) % 6];
      const edge = letters ? 1 - smooth((Math.hypot(jx / (W * 0.5), jy / (H * 0.52)) - 0.5) / 0.6) : 1;
      const s = step * (0.2 + 0.2 * Math.sin(band * Math.PI)) * (0.3 + 0.7 * smooth((near - 20) / 90)) * edge;
      if (s < step * 0.05) continue;
      l.put(jx, jy, 0, s, TONE.ink, shape, v * 1.6, Math.floor(v * 2.6) + 40);
    }
  return base({
    slots: assign(l, total, hidden), flat: 0.12, repel: 2.1, reach: 1.45, stiffness: 0.55,
    animate(s, { time }) {
      for (let o = 0; o < s.length; o += STRIDE) {
        const p = s[o] * 0.008 + s[o + 1] * 0.006;
        s[o + 3] *= 0.92 + 0.2 * Math.sin(p - time * 1.1);
        s[o + 4] += Math.sin(p * 0.6 + time * 0.35) * 0.6;
        s[o + 1] += Math.sin(p + time * 0.8) * 4;
      }
    },
  });
}

/* --------------------------------------------------------------- monogram */

/**
 * RS, constructed from half-discs, blocks and one triangle on a 2×2 grid.
 * Unit space: each letter spans x 0–2, y 0–2 (y up).
 */
export function inMonogram(x: number, y: number): boolean {
  const half = (x0: number, y0: number, dir: 1 | -1) => {
    // A block 1.6 wide, 0.96 tall whose outer end is a semicircle.
    const rx = dir === 1 ? x - x0 : x0 - x;
    const ry = y - y0;
    if (ry < 0 || ry > 0.96 || rx < 0) return false;
    if (rx <= 1.12) return true;
    return Math.hypot(rx - 1.12, ry - 0.48) <= 0.48;
  };
  const slit = (cy: number, within: boolean) => within && Math.abs(y - cy) < 0.11;
  // R: bowl on top, stem below, triangular leg.
  if (half(0, 1.04, 1)) return !slit(1.52, x > 0.74 && x < 1.23);
  if (x >= 0 && x <= 0.74 && y >= 0 && y <= 0.96) return true;
  if (x >= 0.82 && x <= 1.6 && y >= 0 && y <= 0.96 && x - 0.82 <= (0.96 - y) * 0.8125) return true;
  // S: upper bowl opens left, lower bowl opens right.
  if (half(3.4, 1.04, -1)) return !slit(1.52, x > 2.17);
  if (half(1.8, 0, 1)) return !slit(0.48, x < 3.03);
  return false;
}

export function monogram({ w, h, total }: FormationInput): Formation {
  const l = new SlotList(131);
  const u = Math.min(w / 3.4, h / 2);
  const budget = total * 0.92, depth = 0.24;
  // A front of 5.35 square units and about 20 units of edge, whose walls are packed a little looser.
  const step = Math.sqrt((5.35 + (20 * depth) / 1.5) / budget);
  for (let y = step / 2; y < 2; y += step)
    for (let x = step / 2; x < 3.4; x += step) {
      if (!inMonogram(x, y)) continue;
      const put = (z: number, size: number, tone: number) => l.put((x - 1.7) * u, (y - 1) * u, z * u, step * u * size, tone, -1, 0, x > 1.7 ? 1 : 0);
      put(depth / 2, 0.4, TONE.ink);
      const rim = !inMonogram(x + step, y) || !inMonogram(x - step, y) || !inMonogram(x, y + step) || !inMonogram(x, y - step);
      if (rim) for (let z = depth / 2 - step * 1.5; z > -depth / 2; z -= step * 1.5) put(z, 0.36, 0.86);
    }
  return base({
    slots: assign(l, total, dustIn(w * 1.8, h * 1.9, 320, 2.2)), flat: 0.08, repel: 1.25, reach: 1, sway: 0.22,
    // Turned a little at rest, so that it is a solid thing and not a sign.
    tilt: qmul(axisAngle(0, 1, 0, -0.3), axisAngle(1, 0, 0, 0.1)),
    animate(s, { time }) {
      for (let o = 0; o < s.length; o += STRIDE) {
        const v = Math.sin(s[o] * 0.012 + s[o + 1] * 0.01 - time * 1.4);
        s[o + 2] += v * 5;
        s[o + 3] *= 0.96 + v * 0.08;
      }
    },
  });
}

export const BUILDERS: Record<FormationName, (input: FormationInput) => Formation> = { field, monogram };

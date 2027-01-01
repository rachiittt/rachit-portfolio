import { mulberry } from "./math";

/** Glyph geometry ids. Every particle keeps one shape for its whole life. */
export const SHAPE = { square: 0, disc: 1, triangle: 2, plus: 3, bar: 4, ring: 5 } as const;
export type Shape = (typeof SHAPE)[keyof typeof SHAPE];
export const SHAPE_COUNT = 6;
export const SHAPE_SHARE = [0.36, 0.19, 0.12, 0.13, 0.14, 0.06];

/** x, y, z (px, formation space) · half-size (px) · roll · tone · group */
export const STRIDE = 7;

/** Tone picks the colour: 0 = quiet, 0.5 = ink, 1 = electric blue. */
export const TONE = { quiet: 0.12, soft: 0.3, ink: 0.5, accent: 1 } as const;

export interface Slot {
  x: number;
  y: number;
  z: number;
  size: number;
  roll: number;
  tone: number;
  group: number;
  shape: Shape | -1;
}

export function shapeCounts(total: number): number[] {
  const counts = SHAPE_SHARE.map((s) => Math.floor(s * total));
  counts[0] += total - counts.reduce((a, b) => a + b, 0);
  return counts;
}

/** Collects slots while a formation is being drawn. */
export class SlotList {
  readonly items: Slot[] = [];
  readonly rnd: () => number;
  constructor(seed: number) {
    this.rnd = mulberry(seed);
  }

  put(x: number, y: number, z: number, size: number, tone: number = TONE.ink, shape: Shape | -1 = -1, roll = 0, group = 0) {
    this.items.push({ x, y, z, size, tone, shape, roll, group });
  }

}

/**
 * Hands every particle a slot. Slots are shuffled first, so drawing only the
 * first n% of each shape (what the quality governor does on slow devices)
 * thins a formation evenly instead of cutting a hole in it.
 */
export function assign(list: SlotList, total: number, dust: (rnd: () => number) => Omit<Slot, "shape">): Float32Array {
  const { items, rnd } = list;
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  const counts = shapeCounts(total);
  const start: number[] = [];
  counts.reduce((acc, c, i) => ((start[i] = acc), acc + c), 0);
  const used = new Array(SHAPE_COUNT).fill(0);
  const out = new Float32Array(total * STRIDE);
  const write = (index: number, s: Omit<Slot, "shape">) => {
    const o = index * STRIDE;
    out[o] = s.x;
    out[o + 1] = s.y;
    out[o + 2] = s.z;
    out[o + 3] = s.size;
    out[o + 4] = s.roll;
    out[o + 5] = s.tone;
    out[o + 6] = s.group;
  };
  const free = (shape: number) => counts[shape] - used[shape];
  const roomiest = () => {
    let best = 0;
    for (let s = 1; s < SHAPE_COUNT; s++) if (free(s) / counts[s] > free(best) / counts[best]) best = s;
    return best;
  };
  // Slots that asked for a shape choose first.
  const ordered = [...items.filter((s) => s.shape >= 0), ...items.filter((s) => s.shape < 0)].slice(0);
  if (ordered.length > total) {
    // Too many slots: keep a random (shuffled) subset.
    ordered.sort((a, b) => Number(b.tone === TONE.accent) - Number(a.tone === TONE.accent));
    ordered.length = total;
  }
  for (const s of ordered) {
    const shape = s.shape >= 0 && free(s.shape) > 0 ? s.shape : roomiest();
    if (free(shape) <= 0) break;
    write(start[shape] + used[shape]++, s);
  }
  for (let shape = 0; shape < SHAPE_COUNT; shape++)
    while (free(shape) > 0) write(start[shape] + used[shape]++, dust(rnd));
  return out;
}

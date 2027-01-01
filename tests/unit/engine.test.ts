import { describe, expect, it, vi } from "vitest";
import { BUILDERS, FORMATIONS, inMonogram } from "@/webgl/formations";
import { ParticleSystem, type Pointer, type Pose } from "@/webgl/physics";
import { Governor, TIERS, pickTier } from "@/webgl/quality";
import { STRIDE } from "@/webgl/slots";
import { enterAmount, presence, resolveBlend } from "@/webgl/timeline";

const finite = (a: Float32Array) => a.every(Number.isFinite);

describe("formations", () => {
  for (const name of FORMATIONS) {
    it(`${name} fills every slot with finite numbers, at desktop and phone budgets`, () => {
      for (const input of [{ w: 1200, h: 600, total: 5200 }, { w: 340, h: 260, total: 1800 }]) {
        const f = BUILDERS[name](input);
        expect(f.slots).toHaveLength(input.total * STRIDE);
        expect(finite(f.slots)).toBe(true);
        const copy = f.slots.slice();
        f.animate?.(copy, { time: 3.3 });
        expect(finite(copy)).toBe(true);
      }
    });
    it(`${name} is deterministic`, () => {
      const make = () => BUILDERS[name]({ w: 900, h: 500, total: 1800 }).slots;
      expect(make()).toEqual(make());
    });
  }
  it("keeps the contact field clear of the headline", () => {
    const r = { x0: -200, y0: -60, x1: 200, y1: 60 };
    const { slots } = BUILDERS.field({ w: 1200, h: 700, total: 3400, exclude: [r] });
    let inside = 0;
    for (let i = 0; i < slots.length; i += STRIDE) if (slots[i + 3] > 0 && Math.abs(slots[i]) < 200 && Math.abs(slots[i + 1]) < 60) inside++;
    expect(inside).toBe(0);
  });
  it("has counters cut into the monogram", () => {
    expect(inMonogram(0.2, 1.5)).toBe(true);
    expect(inMonogram(1, 1.52)).toBe(false);
  });
});

describe("scroll timeline", () => {
  const at = (scroll: number) => [0, 1000, 2400].map((y) => ({ top: y - scroll, height: 900 }));
  it("gives the same answer from either direction", () => {
    const down = Array.from({ length: 25 }, (_, i) => resolveBlend(at(i * 100), 900));
    const up = Array.from({ length: 25 }, (_, i) => resolveBlend(at((24 - i) * 100), 900)).reverse();
    expect(up).toEqual(down);
  });
  it("starts settled on the first formation and ends settled on the last", () => {
    expect(resolveBlend(at(0), 900)).toEqual({ from: 0, to: 0, t: 1 });
    expect(resolveBlend(at(2400), 900)).toEqual({ from: 1, to: 2, t: 1 });
  });
  it("only ever moves forward as a section rises", () => {
    let last = -1;
    for (let top = 900; top >= 0; top -= 20) { const v = enterAmount({ top, height: 900 }, 900); expect(v).toBeGreaterThanOrEqual(last); last = v; }
  });
});

describe("arrival of the particles", () => {
  it("is nothing until the closing scene comes into view, and everything once it is in place", () => {
    expect(presence(900, 900)).toBe(0);
    expect(presence(0.93 * 900, 900)).toBe(0);
    expect(presence(-0.04 * 900, 900)).toBe(1);
  });
});

describe("physics", () => {
  const N = 600;
  const pose = (): Pose => { const f = BUILDERS.monogram({ w: 600, h: 400, total: N }); return { slots: f.slots, tilt: f.tilt, cx: 0, cy: 0, repel: 1, reach: 1, stiffness: 1 }; };
  const away: Pointer = { x: 0, y: 0, vx: 0, vy: 0, active: 0 };
  const run = (s: ParticleSystem, p: Pose, pointer: Pointer, frames: number, dt = 1 / 60) => { for (let i = 0; i < frames; i++) s.step(dt, p, p, 1, pointer); };
  const spread = (a: Float32Array, b: Float32Array) => a.reduce((m, v, i) => Math.max(m, Math.abs(v - b[i])), 0);

  it("returns to rest after the pointer leaves", () => {
    const s = new ParticleSystem(N), p = pose();
    run(s, p, away, 240);
    const rest = s.pos.slice();
    run(s, p, { x: 0, y: 0, vx: 900, vy: 0, active: 1 }, 40);
    expect(spread(s.pos, rest)).toBeGreaterThan(30);
    // A pointer that stops lets the shape close again, almost.
    run(s, p, { x: 0, y: 0, vx: 0, vy: 0, active: 1 }, 240);
    expect(spread(s.pos, rest)).toBeLessThan(20);
    run(s, p, away, 360);
    expect(spread(s.pos, rest)).toBeLessThan(2);
  });
  it("survives huge time steps and repeated waves", () => {
    const s = new ParticleSystem(N), p = pose();
    for (let i = 0; i < 12; i++) { s.wave(0, 0); run(s, p, { x: 5, y: 5, vx: 9000, vy: -9000, active: 1 }, 6, 2); }
    expect(finite(s.pos)).toBe(true);
    expect(s.waves.length).toBeLessThanOrEqual(5);
  });
});

describe("quality", () => {
  it("picks lighter settings for weaker devices", () => {
    expect(pickTier({ width: 1440, cores: 10, memory: 16, coarse: false })).toBe(TIERS.high);
    expect(pickTier({ width: 390, cores: 4, coarse: true })).toBe(TIERS.low);
    expect(pickTier({ width: 1440, cores: 2, coarse: false })).toBe(TIERS.low);
  });
  const feed = (g: Governor, frames: number, ms: (level: number) => number) => { for (let i = 0; i < frames; i++) g.sample(ms(g.level)); };
  it("steps down while it helps, and ignores a tab waking up", () => {
    const g = new Governor();
    feed(g, 60, () => 900);
    expect(g.level).toBe(0);
    // A slow graphics chip: each level makes frames cheaper, but the last is still late.
    feed(g, 600, (level) => 44 - level * 6);
    expect(g.level).toBe(Governor.LEVELS.length - 1);
  });
  it("stops at the first level that is fast enough", () => {
    const g = new Governor();
    feed(g, 600, (level) => (level === 0 ? 30 : 16.7));
    expect(g.level).toBe(1);
  });
  it("gives full quality back when a 30 fps cap, not the work, is the reason", () => {
    const g = new Governor();
    feed(g, 900, () => 33.3);
    expect(g.level).toBe(0);
  });
  it.each([16.7, 8.3, 6.9])("leaves a healthy display alone at %s ms", (ms) => {
    const g = new Governor();
    feed(g, 600, () => ms);
    expect(g.level).toBe(0);
  });
});

describe("site address", () => {
  const read = async (value: string | undefined) => {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", value);
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", undefined);
    const { siteUrl } = await import("@/content/site");
    vi.unstubAllEnvs();
    return siteUrl;
  };
  it("treats an empty variable, as copied from .env.example, as missing", async () => {
    expect(() => new URL("")).toThrow();
    expect(await read("")).toBe("http://localhost:3000");
    expect(await read(undefined)).toBe("http://localhost:3000");
    expect(await read("https://example.com/")).toBe("https://example.com");
  });
});

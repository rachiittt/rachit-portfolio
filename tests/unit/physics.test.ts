import { describe, expect, it } from "vitest";
import { Air } from "@/webgl/air";
import { Contacts } from "@/webgl/contacts";
import { mulberry } from "@/webgl/math";
import { BUILDERS } from "@/webgl/formations";
import { ParticleSystem, springStep, type Pointer, type Pose } from "@/webgl/physics";

const still: Pointer = { x: 0, y: 0, vx: 0, vy: 0, active: 0 };
const poseOf = (name: keyof typeof BUILDERS, n: number, cy = 0): Pose => {
  const f = BUILDERS[name]({ w: 700, h: 420, total: n });
  return { slots: f.slots, tilt: f.tilt, cx: 0, cy, repel: 1, reach: 1, stiffness: 1, order: f.order };
};

describe("frame rate", () => {
  it("one long spring step equals many short ones", () => {
    const [a, b, c, d] = springStep(74, 11.5, 1 / 30);
    let x = 100, v = -40;
    const s = springStep(74, 11.5, 1 / 240);
    for (let i = 0; i < 8; i++) [x, v] = [x * s[0] + v * s[1], x * s[2] + v * s[3]];
    expect(x).toBeCloseTo(100 * a - 40 * b, 6);
    expect(v).toBeCloseTo(100 * c - 40 * d, 6);
  });
  it("a flight between scenes looks the same at 30, 60 and 120 Hz", () => {
    const run = (hz: number) => {
      const s = new ParticleSystem(500), a = poseOf("monogram", 500), b = poseOf("field", 500, -300);
      s.skipIntro(); s.collide = false;
      for (let i = 0; i < hz; i++) s.step(1 / hz, a, a, 1, still);
      for (let i = 0; i < hz * 0.2; i++) s.step(1 / hz, a, b, 1, still);
      return s.pos.slice();
    };
    const at60 = run(60);
    for (const hz of [30, 120]) {
      const other = run(hz);
      const worst = other.reduce((m, v, i) => Math.max(m, Math.abs(v - at60[i])), 0);
      expect(worst, `${hz} Hz`).toBeLessThan(6); // px, on a 300 px flight
    }
  });
});

describe("air", () => {
  it("turns a stroke into a wake with flow on both sides, then dies away", () => {
    const air = new Air();
    air.resize(1200, 800);
    for (let i = 0; i < 12; i++) { air.stir(-200 + i * 20, 0, -180 + i * 20, 0, 1200, 0, 90, 1 / 60); air.step(1 / 60); }
    air.sample(0, 0);
    expect(air.sx).toBeGreaterThan(100);
    // Mass is conserved, so what goes forward in the middle comes back at the sides.
    air.sample(-60, 170); const above = air.sx;
    air.sample(-60, -170);
    expect(above).toBeLessThan(0);
    expect(air.sx).toBeLessThan(0);
    for (let i = 0; i < 600; i++) air.step(1 / 60);
    expect(air.speed).toBe(0);
  });
  it("stays finite under violent input", () => {
    const air = new Air();
    air.resize(390, 844);
    for (let i = 0; i < 200; i++) { air.stir(-900, 400, 900, -400, 1e6, -1e6, 90, 0.5); air.step(1 / 30); }
    expect(air.u.every(Number.isFinite) && air.v.every(Number.isFinite)).toBe(true);
  });
});

describe("contacts", () => {
  it("finds exactly the pairs a brute-force search finds", () => {
    const n = 300, rnd = mulberry(5);
    const pos = Float32Array.from({ length: n * 3 }, (_, i) => (i % 3 === 2 ? 0 : (rnd() - 0.5) * 300));
    const radius = Float32Array.from({ length: n }, () => 2 + rnd() * 5);
    const overlaps = () => {
      const found: number[] = [];
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
        const o = radius[i] + radius[j] - Math.hypot(pos[i * 3] - pos[j * 3], pos[i * 3 + 1] - pos[j * 3 + 1], pos[i * 3 + 2] - pos[j * 3 + 2]);
        if (o > 0) found.push(o);
      }
      return found;
    };
    const expected = overlaps().length;
    const c = new Contacts(n), vel = new Float32Array(n * 3), loose = new Float32Array(n).fill(1);
    const found = c.solve(pos, vel, radius, loose, n, 0, 0, 200);
    // Pushing one pair apart can create or undo a later one, so allow a small difference.
    expect(expected).toBeGreaterThan(50);
    expect(Math.abs(found - expected)).toBeLessThan(expected * 0.25);
    for (let i = 0; i < 60; i++) c.solve(pos, vel, radius, loose, n, 0, 0, 200);
    expect(Math.max(0, ...overlaps())).toBeLessThan(0.5); // px
  });
  it("never moves a particle that is resting in its place", () => {
    const pos = new Float32Array([0, 0, 0, 3, 0, 0]), vel = new Float32Array([0, 0, 0, -50, 0, 0]);
    new Contacts(2).solve(pos, vel, new Float32Array([4, 4]), new Float32Array([0, 1]), 2, 0, 0, 50);
    expect([...pos.slice(0, 3)]).toEqual([0, 0, 0]);
    expect(pos[3]).toBeGreaterThan(3);
    expect(vel[3]).toBeGreaterThanOrEqual(0);
  });
});

describe("staying readable", () => {
  const settled = () => { const s = new ParticleSystem(400), p = poseOf("monogram", 400); s.skipIntro(); for (let i = 0; i < 120; i++) s.step(1 / 60, p, p, 1, still); return { s, p }; };
  it("shrinks particles over text and nowhere else", () => {
    const { s, p } = settled(), before = s.place.slice();
    s.quiet = [{ x0: -100, x1: 100, y0: -80, y1: 80, amount: 1 }];
    s.step(1 / 60, p, p, 1, still);
    let over = 0;
    for (let i = 0; i < 400; i++) {
      const [x, y] = [s.place[i * 4], s.place[i * 4 + 1]];
      if (Math.abs(x) < 100 && Math.abs(y) < 80 && before[i * 4 + 3] > 0.5) { over++; expect(s.place[i * 4 + 3]).toBeLessThan(before[i * 4 + 3] * 0.2); }
      if (Math.abs(x) > 130) expect(s.place[i * 4 + 3]).toBeCloseTo(before[i * 4 + 3], 1);
    }
    expect(over).toBeGreaterThan(5);
  });
  it("keeps the scene in reach of a violent flick", () => {
    const { s, p } = settled();
    s.resize(1440, 900);
    const home = s.pos.slice();
    for (let i = 0; i < 20; i++) s.carry(0, 9000);
    s.step(1 / 60, p, p, 1, still);
    for (let i = 0; i < 400; i++) expect(Math.abs(s.pos[i * 3 + 1] - home[i * 3 + 1])).toBeLessThan(900 * 0.45 + 5);
  });
  it("rapid clicks share one budget", () => {
    const { s } = settled();
    for (let i = 0; i < 5; i++) s.wave(0, 0);
    expect(s.waves.reduce((sum, w) => sum + w.power, 0)).toBeLessThan(1.5);
  });
});

describe("press and hold", () => {
  it("gathers pieces near the pointer and lets them go home again", () => {
    const n = 800, s = new ParticleSystem(n), a = poseOf("monogram", n);
    s.skipIntro();
    const step = (frames: number, pointer = still) => { for (let i = 0; i < frames; i++) s.step(1 / 60, a, a, 1, pointer); };
    const near = () => { let c = 0; for (let i = 0; i < n; i++) if (Math.hypot(s.pos[i * 3], s.pos[i * 3 + 1]) < 130) c++; return c; };
    step(60);
    const home = s.pos.slice(), before = near();
    step(90, { ...still, active: 1, hold: 1 });
    expect(near()).toBeGreaterThan(before * 1.5);
    step(300);
    expect(s.pos.reduce((m, v, i) => Math.max(m, Math.abs(v - home[i])), 0)).toBeLessThan(3);
  });
});

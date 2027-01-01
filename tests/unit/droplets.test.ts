import { describe, expect, it } from "vitest";
import { DROPLETS, Droplets, type Touch } from "@/surface/droplets";
import { Air } from "@/webgl/air";

const air = () => { const a = new Air(); a.resize(1440, 900); return a; };
const still: Touch = { x: 0, y: 0, vx: 0, vy: 0, active: 1, hold: 0 };
const dt = 1 / 60;

/** Moves the pointer to the right at `speed` px/s for `seconds`. */
function travel(d: Droplets, a: Air, speed: number, seconds: number) {
  const t = { ...still, x: -400, vx: speed };
  d.step(dt, { ...t, vx: 0 }, a, 0, null);
  for (let s = 0; s < seconds; s += dt) { t.x += speed * dt; d.step(dt, t, a, 0, null); }
  return t;
}

describe("the pointer's beads", () => {
  it("leaves none while the pointer is still, and more the further it travels", () => {
    const a = air(), rest = new Droplets(200), slow = new Droplets(200), fast = new Droplets(200);
    for (let i = 0; i < 60; i++) rest.step(dt, still, a, 0, null);
    expect(rest.alive).toBe(0);
    travel(slow, a, 200, 0.5); travel(fast, a, 1200, 0.5);
    expect(slow.alive).toBeGreaterThan(2);
    expect(fast.alive).toBeGreaterThan(slow.alive * 2);
  });
  it("never uses more than its pool, and all of them sink back in", () => {
    const a = air(), d = new Droplets(80);
    const t = travel(d, a, 2400, 2);
    expect(d.alive).toBeLessThanOrEqual(80);
    for (let i = 0; i < 60 * 6; i++) d.step(dt, { ...t, vx: 0, active: 0 }, a, 0, null);
    expect(d.alive).toBe(0);
  });
  it("inherits the direction of the movement", () => {
    const d = new Droplets(200);
    travel(d, air(), 900, 0.3);
    let sum = 0;
    for (let i = 0; i < 200; i++) sum += d.vel[i * 2];
    expect(sum).toBeGreaterThan(0);
  });
  it("gathers around a held pointer and is thrown outwards on release", () => {
    const a = air(), d = new Droplets(200), held = { ...still, hold: 1 };
    for (let i = 0; i < 120; i++) d.step(dt, held, a, 0, null);
    const spread = () => { let s = 0, n = 0; for (let i = 0; i < 200; i++) if (d.place[i * 4 + 3] > 0) { s += Math.hypot(d.pos[i * 3], d.pos[i * 3 + 1]); n++; } return s / n; };
    const gathered = spread();
    expect(d.alive).toBeGreaterThan(40);
    expect(gathered).toBeLessThan(DROPLETS.reach * 0.6);
    d.scatter(0, 0, 1);
    for (let i = 0; i < 24; i++) d.step(dt, still, a, 0, null);
    expect(spread()).toBeGreaterThan(gathered * 1.4);
  });
  it("stays finite when frames are long and the pointer jumps", () => {
    const a = air(), d = new Droplets(120);
    for (let i = 0; i < 200; i++) d.step(0.05, { x: i % 2 ? 700 : -700, y: i % 3 ? 400 : -400, vx: 28000, vy: 9000, active: 1, hold: i % 5 ? 0 : 1 }, a, 40, null);
    expect([...d.pos, ...d.vel, ...d.place].every(Number.isFinite)).toBe(true);
  });
});

import {
  DataTexture, HalfFloatType, LinearFilter, Mesh, NoBlending, OrthographicCamera, PlaneGeometry, RGBAFormat, RGFormat, Scene,
  ShaderMaterial, Vector2, Vector4, WebGLRenderTarget, type WebGLRenderer, DataUtils,
} from "three";
import type { Air } from "@/webgl/air";
import { FLUID_FRAG, SCREEN_VERT } from "./shaders";

const STEP = 1 / 120;
/** px/s. Slow enough to watch a ring cross the screen. */
const WAVE_SPEED = 430;

export interface Stroke { x0: number; y0: number; x1: number; y1: number; push: number; hold: number }

/** The liquid's memory: waves and drag on a small grid, stepped at a fixed rate whatever the display does. */
export class Fluid {
  private targets: [WebGLRenderTarget, WebGLRenderTarget];
  private current: DataTexture;
  private readonly scene = new Scene();
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly quad: Mesh<PlaneGeometry, ShaderMaterial>;
  private readonly drops: Vector4[] = [];
  private owed = 0;
  /** What happened in frames too short for a step of their own. */
  private pending: { x: number; y: number } | null = null;
  private carried = 0;
  private readonly u = {
    uLast: { value: null as unknown }, uCurrent: { value: null as unknown }, uView: { value: new Vector2(1, 1) }, uCell: { value: new Vector2(1, 1) },
    uStep: { value: STEP }, uTension: { value: 0.2 }, uCarry: { value: 0 }, uStroke: { value: new Vector4() }, uPush: { value: 0 }, uHold: { value: 0 },
    uDrops: { value: Array.from({ length: 4 }, () => new Vector4(0, 0, 1, 0)) },
  };

  constructor(private readonly long: number) {
    const make = () => new WebGLRenderTarget(4, 4, { type: HalfFloatType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false, generateMipmaps: false });
    this.targets = [make(), make()];
    this.current = this.makeCurrent(4, 4);
    this.quad = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ uniforms: this.u, vertexShader: SCREEN_VERT, fragmentShader: FLUID_FRAG, depthTest: false, depthWrite: false, blending: NoBlending }));
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }

  get texture() { return this.targets[0].texture; }

  private makeCurrent(w: number, h: number) {
    const t = new DataTexture(new Uint16Array(w * h * 2), w, h, RGFormat, HalfFloatType);
    t.minFilter = t.magFilter = LinearFilter;
    t.needsUpdate = true;
    return t;
  }

  resize(gl: WebGLRenderer, w: number, h: number, air: Air) {
    const cell = Math.max(w, h) / this.long, cols = Math.round(w / cell), rows = Math.round(h / cell);
    this.u.uView.value.set(w, h);
    this.u.uCell.value.set(1 / cols, 1 / rows);
    // Above one half the grid would tear itself apart.
    this.u.uTension.value = Math.min(0.45, ((WAVE_SPEED * STEP) / cell) ** 2);
    for (const t of this.targets) { t.setSize(cols, rows); gl.setRenderTarget(t); gl.clear(); }
    gl.setRenderTarget(null);
    this.current.dispose();
    this.current = this.makeCurrent(air.cols - 2, air.rows - 2);
    this.u.uCurrent.value = this.current;
  }

  /** One push at one place, for a click or for letting go. */
  drop(x: number, y: number, radius: number, strength: number) { if (this.drops.length < 4) this.drops.push(new Vector4(x, y, radius, strength)); }

  private readAir(air: Air) {
    const out = this.current.image.data as Uint16Array, w = air.cols - 2, h = air.rows - 2;
    if (out.length !== w * h * 2) return;
    for (let j = 0, o = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const c = (j + 1) * air.cols + i + 1;
      out[o++] = DataUtils.toHalfFloat(air.u[c]); out[o++] = DataUtils.toHalfFloat(air.v[c]);
    }
    this.current.needsUpdate = true;
  }

  step(gl: WebGLRenderer, dt: number, air: Air, stroke: Stroke, carry: number) {
    this.owed = Math.min(this.owed + dt, STEP * 5);
    const steps = Math.floor(this.owed / STEP);
    this.carried += carry;
    this.pending ??= { x: stroke.x0, y: stroke.y0 };
    if (!steps) return;
    const from = this.pending;
    this.owed -= steps * STEP;
    this.readAir(air);
    const { u } = this;
    u.uCarry.value = this.carried / steps;
    this.carried = 0; this.pending = null;
    u.uPush.value = stroke.push; u.uHold.value = stroke.hold;
    for (let i = 0; i < steps; i++) {
      const a = i / steps, b = (i + 1) / steps, dx = stroke.x1 - from.x, dy = stroke.y1 - from.y;
      u.uStroke.value.set(from.x + dx * a, from.y + dy * a, from.x + dx * b, from.y + dy * b);
      for (let n = 0; n < 4; n++) { const d = i === 0 ? this.drops[n] : undefined; if (d) u.uDrops.value[n].copy(d); else u.uDrops.value[n].set(0, 0, 1, 0); }
      u.uLast.value = this.targets[0].texture;
      gl.setRenderTarget(this.targets[1]);
      gl.render(this.scene, this.camera);
      this.targets.reverse();
    }
    this.drops.length = 0;
    gl.setRenderTarget(null);
  }

  dispose() {
    for (const t of this.targets) t.dispose();
    this.current.dispose();
    this.quad.geometry.dispose();
    this.quad.material.dispose();
  }
}

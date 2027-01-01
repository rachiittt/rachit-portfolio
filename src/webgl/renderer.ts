import {
  BufferGeometry, DynamicDrawUsage, ExtrudeGeometry, InstancedBufferAttribute,
  InstancedBufferGeometry, Matrix3, Mesh, PerspectiveCamera, Path, Scene, ShaderMaterial, Shape, Vector2, Vector3, WebGLRenderer,
} from "three";
import type { ParticleSystem } from "./physics";
import { shapeCounts } from "./slots";
import type { RGB } from "./color";
import { rotate } from "./math";

export interface Palette { bg: RGB; ink: RGB; quiet: RGB; accent: RGB }

export interface RenderFrame {
  palette: Palette;
  basis: Float32Array;
  flat: number;
  share: number;
  /** Pointer in world space, and how present it is: a small light travels with it. */
  torch: [number, number, number];
  /** How many have come up, 0 to 1. */
  emerge: number;
  /** Where the light of the closing scene falls: x, y, radius. */
  pool: [number, number, number];
  /** 0 while they are scattered, 1 once they are the initials. */
  mark: number;
}

export const FOV = 28;
/** Camera distance at which one world unit is exactly one CSS px on the z = 0 plane. */
export const cameraDistance = (h: number) => h / 2 / Math.tan((FOV * Math.PI) / 360);

const VERT = /* glsl */ `
attribute vec4 aPlace; // xyz, size
attribute vec4 aLook;  // roll, tumble, tone, seed
uniform mat3 uBasis;
uniform float uEmerge;
varying vec3 vNormal;
varying float vTone;
varying vec3 vWorld;

mat3 spin(vec3 axis, float a) {
  float s = sin(a), c = cos(a), t = 1.0 - c;
  return mat3(
    t*axis.x*axis.x + c, t*axis.x*axis.y + s*axis.z, t*axis.x*axis.z - s*axis.y,
    t*axis.x*axis.y - s*axis.z, t*axis.y*axis.y + c, t*axis.y*axis.z + s*axis.x,
    t*axis.x*axis.z + s*axis.y, t*axis.y*axis.z - s*axis.x, t*axis.z*axis.z + c);
}

void main() {
  float seed = aLook.w;
  vec3 axis = normalize(vec3(sin(seed * 91.7), cos(seed * 57.3), sin(seed * 33.1) * 0.6));
  mat3 turn = spin(axis, aLook.y) * spin(vec3(0.0, 0.0, 1.0), aLook.x);
  // Each piece has its own moment, so the scene comes up bead by bead and not as one picture.
  float up = clamp(uEmerge * 1.6 - fract(seed * 7.77) * 0.6, 0.0, 1.0); up = up * up * (3.0 - 2.0 * up);
  vec3 world = uBasis * (turn * (position * aPlace.w * up)) + aPlace.xyz - vec3(0.0, (1.0 - up) * 34.0, (1.0 - up) * 60.0);
  vNormal = uBasis * (turn * normal);
  vTone = aLook.z;
  vWorld = world;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}`;

const FRAG = /* glsl */ `
precision highp float;
uniform vec3 uBg, uInk, uQuiet, uAccent;
uniform float uFlat, uMark;
uniform vec3 uLight;
uniform vec3 uTorch;   // pointer x, y, presence
uniform vec3 uPool;    // light from the scene: x, y, radius
varying vec3 vNormal;
varying float vTone;
varying vec3 vWorld;

void main() {
  vec3 ink = vTone < 0.5 ? mix(uQuiet, uInk, vTone * 2.0) : mix(uInk, uAccent, vTone * 2.0 - 1.0);
  vec3 n = normalize(vNormal);
  float key = max(dot(n, uLight), 0.0), rim = pow(1.0 - clamp(n.z, 0.0, 1.0), 2.5);
  // Bright in the pool of light, then blue, then barely there.
  vec2 off = (vWorld.xy - uPool.xy) * vec2(1.0, 1.45) / uPool.z;
  float lit = exp(-dot(off, off));
  float solid = uMark * step(0.4, vTone);
  // The initials are lit from the upper left and fall away into blue: one object, not a field of dots.
  vec2 m = (vWorld.xy - uPool.xy) / uPool.z;
  float across = clamp(0.72 + dot(m, vec2(-0.30, 0.62)), 0.0, 1.0);
  lit = max(lit * (1.0 - uMark * 0.75), solid * (0.66 + 0.34 * across * across * (3.0 - 2.0 * across)));
  vec3 c = mix(uAccent * 0.62, ink, lit * lit * 0.9 + 0.1) * (0.24 + 0.76 * lit);
  c *= mix(0.36 + key * 0.84, 1.0, uFlat);
  // Electric light from below and behind, so the edges separate from the dark.
  c += uAccent * (max(dot(n, normalize(vec3(0.5, -0.75, 0.25))), 0.0) * 0.75 + rim * 0.5) * (0.12 + 0.55 * lit);
  float shine = pow(max(dot(n, normalize(uLight + vec3(0.0, 0.0, 1.0))), 0.0), 26.0) * 0.34 * lit;
  vec3 toTorch = vec3(uTorch.xy, 90.0) - vWorld;
  float torch = uTorch.z * max(dot(n, normalize(toTorch)), 0.0) * exp(-dot(toTorch, toTorch) / 40000.0);
  c += uInk * (torch * 0.75 + shine);
  // Distance sinks into the liquid.
  c = mix(c, uBg + uAccent * 0.22, clamp(-vWorld.z / 520.0, 0.0, 0.82));
  gl_FragColor = vec4(c, 1.0);
}`;

function glyphGeometry(kind: number): BufferGeometry {
  const extrude = (shape: Shape, depth: number) =>
    // A small bevel gives every edge something to catch the light with.
    new ExtrudeGeometry(shape, { depth: depth - 0.2, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.1, bevelOffset: -0.1, bevelSegments: 1, curveSegments: 9 }).translate(0, 0, 0.1 - depth / 2);
  const poly = (pts: [number, number][]) => new Shape(pts.map(([x, y]) => new Vector2(x, y)));
  switch (kind) {
    case 0: return extrude(poly([[-0.92, -0.92], [0.92, -0.92], [0.92, 0.92], [-0.92, 0.92]]), 1.1);
    case 1: return extrude(new Shape().absarc(0, 0, 1.04, 0, Math.PI * 2) as unknown as Shape, 0.8);
    case 2: return extrude(poly([[-1.16, -0.82], [1.16, -0.82], [0, 1.2]]), 0.9);
    case 3: {
      const a = 0.32, b = 1.22;
      return extrude(poly([[-a, -b], [a, -b], [a, -a], [b, -a], [b, a], [a, a], [a, b], [-a, b], [-a, a], [-b, a], [-b, -a], [-a, -a]]), 0.6);
    }
    case 4: return extrude(poly([[-1.5, -0.33], [1.5, -0.33], [1.5, 0.33], [-1.5, 0.33]]), 0.6);
    default: {
      const ring = new Shape().absarc(0, 0, 1.16, 0, Math.PI * 2) as unknown as Shape;
      const hole = new Path().absarc(0, 0, 0.68, 0, Math.PI * 2, true);
      (ring as Shape).holes.push(hole as unknown as Path);
      return extrude(ring as Shape, 0.6);
    }
  }
}

/** The particles as a layer: it draws into the renderer and through the camera it is given. */
export class ParticleLayer {
  private readonly scene = new Scene();
  private readonly meshes: { geometry: InstancedBufferGeometry; count: number }[] = [];
  private readonly attributes: InstancedBufferAttribute[] = [];
  private readonly material: ShaderMaterial;

  constructor(system: ParticleSystem) {
    this.material = new ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG,
      uniforms: {
        uBasis: { value: new Matrix3() }, uFlat: { value: 0 }, uMark: { value: 0 }, uEmerge: { value: 0 }, uPool: { value: new Vector3(0, 0, 500) }, uTorch: { value: new Vector3() },
        uLight: { value: new Vector3(-0.42, 0.66, 0.62).normalize() },
        ...Object.fromEntries(["uBg", "uInk", "uQuiet", "uAccent"].map((k) => [k, { value: new Vector3() }])),
      },
    });
    let start = 0;
    shapeCounts(system.count).forEach((count, kind) => {
      const source = glyphGeometry(kind);
      const g = new InstancedBufferGeometry();
      g.index = source.index;
      g.setAttribute("position", source.attributes.position);
      g.setAttribute("normal", source.attributes.normal);
      // Each draw call reads its own window of the shared simulation arrays: no copying.
      for (const [name, data] of [["aPlace", system.place], ["aLook", system.look]] as const) {
        const attr = new InstancedBufferAttribute(data.subarray(start * 4, (start + count) * 4), 4).setUsage(DynamicDrawUsage);
        g.setAttribute(name, attr);
        this.attributes.push(attr as InstancedBufferAttribute);
      }
      const mesh = new Mesh(g, this.material);
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      this.meshes.push({ geometry: g, count });
      start += count;
    });
  }

  /** Hands this frame to the GPU. Call once, then draw as often as needed. */
  update(f: RenderFrame) {
    const u = this.material.uniforms;
    (u.uBasis.value as Matrix3).fromArray(f.basis);
    u.uFlat.value = f.flat; u.uMark.value = f.mark; u.uEmerge.value = f.emerge;
    (u.uPool.value as Vector3).set(...f.pool);
    (u.uTorch.value as Vector3).set(...f.torch);
    const { bg, ink, quiet, accent } = f.palette;
    (u.uBg.value as Vector3).set(...bg);
    (u.uInk.value as Vector3).set(...ink);
    (u.uQuiet.value as Vector3).set(...quiet);
    (u.uAccent.value as Vector3).set(...accent);
    for (const a of this.attributes) a.needsUpdate = true;
    for (const m of this.meshes) m.geometry.instanceCount = Math.ceil(m.count * f.share);
  }

  draw(gl: WebGLRenderer, camera: PerspectiveCamera) { gl.render(this.scene, camera); }

  dispose() {
    for (const m of this.meshes) m.geometry.dispose();
    this.material.dispose();
  }
}

/** The same simulation drawn with Canvas 2D, for browsers without usable WebGL. */
export class CanvasParticles {
  private readonly ctx: CanvasRenderingContext2D;
  private w = 1;
  private h = 1;
  private dpr = 1;

  constructor(private readonly canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D is unavailable");
    this.ctx = ctx;
  }

  resize(w: number, h: number, dpr: number) {
    this.w = w; this.h = h; this.dpr = Math.min(dpr, 1.5);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
  }

  render(system: ParticleSystem, f: RenderFrame) {
    const { ctx, w, h, dpr } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const cam = cameraDistance(h);
    const css = (a: RGB, b: RGB, t: number) => `rgb(${a.map((v, i) => Math.round((v + (b[i] - v) * t) * 255)).join(",")})`;
    const p = f.palette, ramp = Array.from({ length: 9 }, (_, i) => (i < 4 ? css(p.quiet, p.ink, i / 4) : css(p.ink, p.accent, (i - 4) / 4)));
    const squash = Math.max(0.35, Math.abs(rotate(f.basis, 0, 0, 1)[2]));
    let i = 0;
    shapeCounts(system.count).forEach((count, kind) => {
      const end = i + count;
      const shown = i + Math.ceil(count * f.share);
      for (; i < shown; i++) {
        const q = i * 4;
        const up = Math.min(1, Math.max(0, f.emerge * 1.6 - ((system.seed[i] * 7.77) % 1) * 0.6));
        const size = system.place[q + 3] * up;
        if (size < 0.2) continue;
        const k = cam / Math.max(50, cam - system.place[q + 2]);
        const x = w / 2 + system.place[q] * k, y = h / 2 - system.place[q + 1] * k;
        const s = size * k;
        if (x < -s || y < -s || x > w + s || y > h + s) continue;
        const ox = (system.place[q] - f.pool[0]) / f.pool[2], oy = ((system.place[q + 1] - f.pool[1]) * 1.45) / f.pool[2];
        ctx.globalAlpha = Math.max(f.mark && system.look[q + 2] > 0.4 ? f.mark : 0, 0.12 + 0.88 * Math.exp(-ox * ox - oy * oy));
        ctx.fillStyle = ramp[Math.round(Math.min(1, Math.max(0, system.look[q + 2])) * 8)];
        const c = Math.cos(-system.look[q]), n = Math.sin(-system.look[q]);
        ctx.setTransform(dpr * c, dpr * n * squash, -dpr * n, dpr * c * squash, x * dpr, y * dpr);
        ctx.beginPath();
        if (kind === 1) ctx.arc(0, 0, s, 0, 7);
        else if (kind === 5) { ctx.arc(0, 0, s * 1.1, 0, 7); ctx.arc(0, 0, s * 0.65, 0, 7, true); }
        else if (kind === 2) { ctx.moveTo(-s * 1.1, s * 0.8); ctx.lineTo(s * 1.1, s * 0.8); ctx.lineTo(0, -s * 1.2); }
        else if (kind === 3) { ctx.rect(-s * 1.2, -s * 0.3, s * 2.4, s * 0.6); ctx.rect(-s * 0.3, -s * 1.2, s * 0.6, s * 2.4); }
        else if (kind === 4) ctx.rect(-s * 1.5, -s * 0.33, s * 3, s * 0.66);
        else ctx.rect(-s * 0.92, -s * 0.92, s * 1.84, s * 1.84);
        ctx.fill();
      }
      i = end;
    });
  }

}

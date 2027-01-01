import {
  BufferAttribute, BufferGeometry, Color, CustomBlending, DynamicDrawUsage, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Mesh,
  NoBlending, OneFactor, OneMinusSrcAlphaFactor, OrthographicCamera, PerspectiveCamera, PlaneGeometry, Points, Scene, ShaderMaterial, Texture,
  Vector2, Vector4, WebGLRenderTarget, WebGLRenderer,
} from "three";
import { run, stop } from "@/lib/ticker";
import { Air } from "@/webgl/air";
import type { Closing } from "@/webgl/closing";
import { hex } from "@/webgl/color";
import { clamp, lerp, smooth } from "@/webgl/math";
import { Governor, pickTier, type Tier } from "@/webgl/quality";
import { FOV, cameraDistance, type ParticleLayer } from "@/webgl/renderer";
import { Droplets } from "./droplets";
import { Fluid } from "./fluid";
import { drawName } from "./name";
import { Pictures } from "./pictures";
import { DROPLET_FRAG, DROPLET_VERT, LIQUID_FRAG, SCREEN_VERT, SLOPE_FRAG } from "./shaders";
import { isOpenGround, surface } from "./store";
import { tell, type Box, type Chapter, type Sections } from "./story";

const DETAIL = {
  high: { waves: 300, slopes: 720, beads: 420, dpr: 1.5 },
  medium: { waves: 240, slopes: 540, beads: 260, dpr: 1.35 },
  low: { waves: 180, slopes: 420, beads: 130, dpr: 1.25 },
} as const;
const HERO_LIGHT = "#4264ff";
/** How much of the page's own movement the liquid takes part in. */
const TRAVEL = 0.24;
/** Seconds of stillness before a press counts as holding. */
const HOLD_AFTER = 0.2;

/** What the current page offers the liquid. */
interface Page { hero: HTMLElement | null; name: HTMLElement | null; work: HTMLElement | null; window: HTMLElement | null; finale: HTMLElement | null; mark: HTMLElement | null; header: HTMLElement | null; images: HTMLImageElement[]; accents: Color[]; bright: number[] }

const color = (v: string | undefined) => new Color().setRGB(...hex(v ?? HERO_LIGHT));

/**
 * One canvas for the whole site. Each frame: read the page, move the current and the
 * waves, move the beads and the closing particles, then draw the liquid with
 * everything reflected in it.
 */
export class SurfaceEngine {
  private readonly renderer: WebGLRenderer;
  private readonly camera = new PerspectiveCamera(FOV, 1, 10, 6000);
  private readonly flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly governor = new Governor();
  private readonly tier: Tier;
  private readonly detail: (typeof DETAIL)[keyof typeof DETAIL];
  private readonly air = new Air();
  private readonly fluid: Fluid;
  private readonly droplets: Droplets;
  private readonly slopes = new WebGLRenderTarget(4, 4, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false });
  private readonly glow = new WebGLRenderTarget(4, 4, { minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true });
  private glowing = true;
  private readonly slopeScene = new Scene();
  private readonly liquidScene = new Scene();
  private readonly beadScene = new Scene();
  private readonly owned: { dispose(): void }[] = [];
  private readonly beadGeometry = new BufferGeometry();
  private readonly pictures: Pictures;
  private readonly blank = new Texture();
  private readonly u;
  private closing: Closing | null = null;
  private particles: ParticleLayer | null = null;
  private fetching = false;
  private attempts = 0;
  /** Milliseconds of frames left out while nobody is doing anything. */
  private skipped = 0;
  private page: Page = { hero: null, name: null, work: null, window: null, finale: null, mark: null, header: null, images: [], accents: [], bright: [] };
  private pad = 0;
  private nameWidth = 0;
  private chapter: Chapter | null = null;
  private vw = 1;
  private vh = 1;
  private time = 0;
  private lastScroll = 0;
  private speed = 0;
  private readonly aim = { x: 0, y: 0, on: 0 };
  private readonly pointer = { x: 0, y: 0, vx: 0, vy: 0, active: 0, hold: 0 };
  private ring = { x: 0, y: 0, age: 9, power: 0 };
  private pressed: { at: number; x: number; y: number } | null = null;
  /** Seconds since the visitor last did anything. */
  private idle = 0;
  private drawn = false;
  private lost = false;
  private readonly abort = new AbortController();
  private readonly resizeObserver: ResizeObserver;

  constructor(private readonly host: HTMLElement, private reduced: boolean) {
    this.tier = pickTier({ width: innerWidth, cores: navigator.hardwareConcurrency, memory: (navigator as Navigator & { deviceMemory?: number }).deviceMemory, coarse: matchMedia("(pointer: coarse)").matches });
    this.detail = DETAIL[this.tier.name];
    this.renderer = new WebGLRenderer({ antialias: this.tier.name !== "low", alpha: false, powerPreference: "high-performance", stencil: false });
    if (!this.renderer.extensions.has("EXT_color_buffer_float") && !this.renderer.extensions.has("EXT_color_buffer_half_float")) { this.renderer.dispose(); throw new Error("This GPU cannot draw into floating-point textures"); }
    this.renderer.autoClear = false;
    const canvas = this.renderer.domElement;
    canvas.setAttribute("aria-hidden", "true");
    host.replaceChildren(canvas);
    this.fluid = new Fluid(this.detail.waves);
    this.droplets = new Droplets(this.detail.beads);

    const css = getComputedStyle(document.documentElement);
    this.u = {
      uFluid: { value: this.blank as Texture }, uSlope: { value: this.slopes.texture }, uGlow: { value: this.glow.texture }, uName: { value: this.blank as Texture }, uImage0: { value: this.blank as Texture }, uImage1: { value: this.blank as Texture },
      uView: { value: new Vector2(1, 1) }, uTexel: { value: new Vector2(1, 1) }, uSlopeSize: { value: new Vector2(1, 1) }, uScale: { value: 400 },
      uTime: { value: 0 }, uTravel: { value: 0 }, uSwell: { value: 1 }, uExposure: { value: 0 }, uGather: { value: 0 }, uOpen: { value: 0 }, uFrac: { value: 0 }, uTall: { value: 0 }, uBorn: { value: reduced ? 1 : 0 }, uQuiet: { value: 0 },
      uAccent: { value: color(HERO_LIGHT) }, uElectric: { value: color(css.getPropertyValue("--electric")) }, uCold: { value: color(css.getPropertyValue("--cold")) },
      uWindow: { value: new Vector4(0, 0, 800, 500) }, uNameBox: { value: new Vector4(0, 0, 1, 1) }, uNameShow: { value: 0 },
      uImages: { value: new Vector4(0, 0, 1, 1) }, uTorch: { value: new Vector4() }, uRing: { value: new Vector4() }, uCentre: { value: new Vector4(0, 0, 200, 0) }, uDpr: { value: 1 },
    };
    const screen = (scene: Scene, fragmentShader: string) => {
      const mesh = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ uniforms: this.u, vertexShader: SCREEN_VERT, fragmentShader, depthTest: false, depthWrite: false, blending: NoBlending }));
      mesh.frustumCulled = false;
      scene.add(mesh);
      this.owned.push(mesh.geometry, mesh.material);
    };
    screen(this.slopeScene, SLOPE_FRAG);
    screen(this.liquidScene, LIQUID_FRAG);
    this.beadGeometry.setAttribute("position", new BufferAttribute(new Float32Array(this.detail.beads * 3), 3));
    this.beadGeometry.setAttribute("aPlace", new BufferAttribute(this.droplets.place, 4).setUsage(DynamicDrawUsage));
    this.beadGeometry.setAttribute("aLook", new BufferAttribute(this.droplets.look, 3).setUsage(DynamicDrawUsage));
    const beads = new Points(this.beadGeometry, new ShaderMaterial({ uniforms: this.u, vertexShader: DROPLET_VERT, fragmentShader: DROPLET_FRAG, transparent: true, depthTest: false, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor }));
    beads.frustumCulled = false;
    this.beadScene.add(beads);
    this.owned.push(this.beadGeometry, beads.material);
    this.pictures = new Pictures(this.renderer, () => this.wake());

    const on = { signal: this.abort.signal, passive: true } as const;
    addEventListener("pointermove", (e) => { if (e.pointerType !== "touch") this.follow(e.clientX, e.clientY); }, on);
    // Touch events keep coming while the page scrolls under the finger; pointer events stop.
    addEventListener("touchmove", (e) => this.follow(e.touches[0].clientX, e.touches[0].clientY), on);
    addEventListener("pointerdown", (e) => this.press(e), on);
    for (const type of ["pointerup", "pointercancel", "blur", "dragstart", "contextmenu"] as const) addEventListener(type, () => this.release(), on);
    for (const type of ["touchend", "touchcancel"] as const) addEventListener(type, () => { this.aim.on = 0; }, on);
    document.documentElement.addEventListener("pointerleave", () => (this.aim.on = 0), on);
    addEventListener("scroll", () => this.wake(), on);
    canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); this.lost = true; stop(this.frame); this.show(false); });
    canvas.addEventListener("webglcontextrestored", () => { this.lost = false; this.pictures.dispose(); this.resize(); this.measureName(); this.wake(); });
    this.resizeObserver = new ResizeObserver(() => { this.resize(); this.measureName(); this.closing?.scan(); this.wake(); });
    this.resizeObserver.observe(host);
    document.fonts?.ready.then(() => { if (!this.abort.signal.aborted) { this.measureName(); this.wake(); } });

    let queued = false;
    surface.refresh = () => { if (queued) return; queued = true; queueMicrotask(() => { queued = false; if (!this.abort.signal.aborted) this.scan(); }); };
    surface.wake = () => this.wake();
    this.lastScroll = scrollY;
    this.resize();
    this.scan();
  }

  setReduced(reduced: boolean) {
    this.reduced = reduced;
    this.u.uBorn.value = 1;
    this.closing?.setReduced(reduced);
    if (reduced) {
      // Nothing may be left hanging in the air.
      this.release();
      this.droplets.clear();
      this.ring.age = 9;
      this.pointer.active = this.pointer.hold = this.aim.on = 0;
    }
    this.scan();
  }

  /** Finds what the current page has for the liquid. */
  scan() {
    const q = <T extends HTMLElement>(s: string) => document.querySelector<T>(s);
    const window_ = q("[data-surface-window]");
    const items = [...document.querySelectorAll<HTMLImageElement>("[data-surface-image]")];
    this.page = {
      hero: q("[data-surface-hero]"), name: q("[data-surface-name]"), work: window_ ? q("[data-surface-work]") : null, window: window_,
      finale: q("[data-surface-finale]"), mark: q("[data-formation=monogram]"), header: q("[data-surface-page]"),
      images: items, accents: items.map((i) => color(i.dataset.accent)), bright: items.map((i) => Number(i.dataset.bright ?? 1)),
    };
    this.chapter = null;
    this.closing?.scan();
    this.pictures.prune();
    this.measureName();
    this.wake();
  }

  private measureName() {
    const { name } = this.page, { u } = this;
    if (u.uName.value !== this.blank) u.uName.value.dispose();
    u.uName.value = this.blank;
    this.nameWidth = 0;
    const made = name && drawName(name, Math.min(devicePixelRatio || 1, 2));
    if (!made) return;
    u.uName.value = made.texture;
    this.pad = made.pad;
    this.nameWidth = name.getBoundingClientRect().width;
  }

  private resize() {
    this.vw = this.host.clientWidth || 1;
    this.vh = this.host.clientHeight || 1;
    const { vw, vh, u } = this, level = this.governor.current;
    const dpr = Math.min(devicePixelRatio || 1, this.detail.dpr) * level.dpr;
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(vw, vh, false);
    this.camera.aspect = vw / vh;
    this.camera.position.z = cameraDistance(vh);
    this.camera.updateProjectionMatrix();
    this.air.resize(vw, vh);
    this.fluid.resize(this.renderer, vw, vh, this.air);
    const long = this.detail.slopes * (level.dpr < 0.75 ? 0.7 : 1), k = long / Math.max(vw, vh);
    this.slopes.setSize(Math.round(vw * k), Math.round(vh * k));
    this.glow.setSize(Math.round(vw / 3), Math.round(vh / 3));
    this.closing?.resize(vw, vh);
    u.uView.value.set(vw, vh);
    u.uSlopeSize.value.set(this.slopes.width, this.slopes.height);
    u.uTexel.value.set(1 / this.slopes.width, 1 / this.slopes.height);
    u.uScale.value = clamp(Math.sqrt(vw * vh) * 0.40, 250, 560);
    u.uDpr.value = dpr;
    u.uTall.value = smooth((1.15 - vw / vh) / 0.45);
  }

  private follow(x: number, y: number) {
    const { aim, pointer } = this;
    aim.x = x - this.vw / 2; aim.y = this.vh / 2 - y;
    if (!aim.on && pointer.active < 0.3) { pointer.x = aim.x; pointer.y = aim.y; }
    aim.on = 1;
    // Travelling before the hold begins means the visitor wanted something else.
    if (this.pressed && !surface.holding && Math.hypot(x - this.pressed.x, y - this.pressed.y) > 9) this.pressed = null;
    if (!this.reduced) this.wake();
  }

  private press(e: PointerEvent) {
    if (this.reduced || e.button !== 0 || e.ctrlKey) return;
    this.follow(e.clientX, e.clientY);
    this.fluid.drop(this.aim.x, this.aim.y, 30, 0.085);
    this.closing?.system.wave(this.aim.x, this.aim.y, 0.3);
    if (isOpenGround(e.target, e.clientX, e.clientY)) this.pressed = { at: this.time, x: e.clientX, y: e.clientY };
  }

  /** Letting go: the light bursts into a ring and everything gathered is thrown outwards. */
  private release() {
    const { pointer } = this;
    this.pressed = null;
    if (!surface.holding) return;
    surface.holding = false;
    delete document.documentElement.dataset.holding;
    dispatchEvent(new CustomEvent("surface:release"));
    if (pointer.hold < 0.2) return;
    this.fluid.drop(pointer.x, pointer.y, 52, 0.30 * pointer.hold);
    this.ring = { x: pointer.x, y: pointer.y, age: 0, power: pointer.hold };
    this.droplets.scatter(pointer.x, pointer.y, pointer.hold);
    this.closing?.system.wave(pointer.x, pointer.y, 0.9 * pointer.hold);
  }

  private wake() { this.idle = 0; if (!this.lost && !this.abort.signal.aborted) run(this.frame, 10); }
  private show(on: boolean) {
    if (on === this.drawn) return;
    this.drawn = on;
    if (on) document.documentElement.dataset.surface = "on"; else delete document.documentElement.dataset.surface;
  }

  /** The closing particles are a download of their own, asked for well before they are needed. */
  private async prepareClosing() {
    if (this.fetching || this.attempts > 2) return;
    this.attempts++;
    this.fetching = true;
    try {
      const [{ Closing }, { ParticleLayer }] = await Promise.all([import("@/webgl/closing"), import("@/webgl/renderer")]);
      if (this.abort.signal.aborted) return;
      const closing = new Closing(this.tier, this.reduced, this.air), particles = new ParticleLayer(closing.system);
      closing.resize(this.vw, this.vh);
      this.closing = closing;
      this.particles = particles;
      this.wake();
    } catch {
      // Perhaps the connection. Twice more, a few seconds apart, and then the scene does without.
      setTimeout(() => { this.fetching = false; }, 4000);
    }
  }

  private readonly frame = (_now: number, elapsed: number) => {
    const { page } = this;
    // Nothing on this page shows the liquid.
    if (!page.hero && !page.work && !page.header) return false;
    // Left alone, it slows down to save the battery, and after a while it stops until something happens.
    this.skipped += elapsed;
    if (this.idle > 90) { this.skipped = 0; return false; }
    if (this.idle > 12 && this.skipped < 30) return true;
    const since = this.skipped;
    this.skipped = 0;
    const keep = this.draw(since);
    this.show(true);
    return keep && !this.reduced;
  };

  /** Draws one frame. Returns whether there is anything left to animate. */
  private draw(elapsed: number): boolean {
    // The first seconds belong to loading; judging them would lower quality for the whole visit.
    if (this.time > 4 && this.idle < 12 && this.governor.sample(elapsed)) this.resize();
    const dt = clamp(elapsed / 1000, 0.001, 0.05);
    this.time += dt; this.idle += dt;
    const { u, vw, vh, page, pointer, aim } = this;

    // Every read first.
    const box = (el: HTMLElement | null): Box | undefined => { if (!el) return undefined; const r = el.getBoundingClientRect(); return { top: r.top, bottom: r.bottom }; };
    const sections: Sections = { hero: box(page.hero), work: box(page.work), finale: box(page.finale), page: box(page.header) };
    const win = page.window?.getBoundingClientRect(), mark = page.mark?.getBoundingClientRect();
    const nameRect = this.nameWidth && sections.hero && sections.hero.bottom > -vh * 0.2 ? page.name!.getBoundingClientRect() : null;
    const scroll = scrollY;

    const target = tell(sections, vh);
    if (sections.finale && sections.finale.top < vh * 3) this.prepareClosing();
    const c = this.settle(target, 1 - Math.exp(-dt * 11));

    // The pointer, a touch behind the real one: that is the weight of the liquid.
    const moved = scroll - this.lastScroll;
    this.lastScroll = scroll;
    this.speed = lerp(this.speed, this.reduced ? 0 : clamp(moved / dt / 4200, -1, 1), 1 - Math.exp(-dt * 6));
    const carry = this.reduced ? 0 : clamp(moved * TRAVEL, -160, 160);
    const px = pointer.x, py = pointer.y, ease = 1 - Math.exp(-dt * 24), keep = 1 - Math.exp(-dt * 30);
    pointer.x += (aim.x - px) * ease; pointer.y += (aim.y - py) * ease;
    pointer.vx = lerp(pointer.vx, (pointer.x - px) / dt, keep); pointer.vy = lerp(pointer.vy, (pointer.y - py) / dt, keep);
    pointer.active = lerp(pointer.active, this.reduced ? 0 : aim.on, 1 - Math.exp(-dt * 6));
    if (this.pressed && !surface.holding && this.time - this.pressed.at > HOLD_AFTER) { surface.holding = true; document.documentElement.dataset.holding = "true"; dispatchEvent(new CustomEvent("surface:hold")); }
    pointer.hold = lerp(pointer.hold, surface.holding ? 1 : 0, 1 - Math.exp(-dt * (surface.holding ? 2.6 : 16)));
    if (pointer.hold < 0.004) pointer.hold = 0;

    if (!this.reduced) {
      const fast = Math.hypot(pointer.vx, pointer.vy);
      if (pointer.active > 0.2) this.air.stir(px, py, pointer.x, pointer.y, pointer.vx * 0.8, pointer.vy * 0.8, 84, dt);
      if (pointer.hold > 0.02) this.air.swirl(pointer.x, pointer.y, 330, 640 * pointer.hold, dt);
      this.air.step(dt);
      this.fluid.step(this.renderer, dt, this.air, { x0: px, y0: py, x1: pointer.x, y1: pointer.y, push: Math.min(1.5, fast / 900) * 0.021 * pointer.active, hold: pointer.hold }, carry);
      if (c.gather > 0.03 && c.gather < 0.98) this.droplets.rise(vw, vh, dt, c.gather);
    }
    const frame = this.closing?.update(dt, this.time, pointer, this.governor.current.share) ?? null;
    if (!this.reduced) this.droplets.step(dt, pointer, this.air, carry, frame && this.closing!.mark > 0 ? { points: this.closing!.system.place, amount: this.closing!.mark } : null);

    u.uTime.value = this.reduced ? 21 : 21 + this.time;
    u.uTravel.value = this.reduced ? 0 : -scroll * TRAVEL;
    u.uSwell.value = c.swell; u.uGather.value = c.gather;     u.uOpen.value = this.reduced ? 0 : c.open;
    if (u.uBorn.value < 1) u.uBorn.value = Math.min(1, u.uBorn.value + dt / 1.5);
    u.uExposure.value = c.exposure * (0.25 + 0.75 * smooth(u.uBorn.value));
    u.uTorch.value.set(pointer.x, pointer.y, pointer.active, pointer.hold);
    // Without motion the gallery is a list and the window has no size, which the shader would divide by.
    if (win?.width) u.uWindow.value.set(win.left + win.width / 2 - vw / 2, vh / 2 - (win.top + win.height / 2), win.width, win.height);
    if (mark) u.uCentre.value.set(mark.left + mark.width / 2 - vw / 2, vh / 2 - (mark.top + mark.height / 2), Math.min(mark.width / 3.4, mark.height / 2), this.closing?.mark ?? 0);
    u.uNameShow.value = nameRect ? 1 : 0;
    if (nameRect) u.uNameBox.value.set(nameRect.left + nameRect.width / 2 - vw / 2, vh / 2 - (nameRect.top + nameRect.height / 2), nameRect.width + this.pad * 2, nameRect.height + this.pad * 2);
    // It starts fast and slows down, and is gone after a second and a half.
    const ring = this.ring;
    ring.age += dt;
    u.uRing.value.set(ring.x, ring.y, 1250 * (1 - Math.exp(-ring.age * 1.15)), ring.age > 1.8 ? 0 : ring.power * Math.exp(-ring.age * 1.7) * Math.min(1, ring.age * 14));
    u.uFluid.value = this.fluid.texture;
    this.light(c, dt);

    const { renderer, camera, flat } = this, beads = this.droplets.alive > 0;
    if (beads) { this.beadGeometry.attributes.aPlace.needsUpdate = true; this.beadGeometry.attributes.aLook.needsUpdate = true; }
    if (frame) this.particles!.update(frame);
    renderer.setClearColor(0x000000, 1);
    if (frame || beads || this.glowing) {
      this.glowing = !!frame || beads;
      renderer.setRenderTarget(this.glow);
      renderer.clear();
      if (frame) this.particles!.draw(renderer, camera);
      if (beads) renderer.render(this.beadScene, camera);
    }
    renderer.setRenderTarget(this.slopes);
    renderer.render(this.slopeScene, flat);
    renderer.setRenderTarget(null);
    renderer.clear();
    renderer.render(this.liquidScene, flat);
    if (frame) this.particles!.draw(renderer, camera);
    if (beads) renderer.render(this.beadScene, camera);

    const settled = this.chapter !== null && Math.abs(c.exposure - target.exposure) < 0.004;
    return target.visible || !settled || this.idle < 3 || beads;
  }

  /** Eases towards the story, so a notched mouse wheel does not show. The first frame of a page starts in place. */
  private settle(to: Chapter, k: number): Chapter {
    if (!this.chapter || this.reduced) return (this.chapter = { ...to });
    const c = this.chapter;
    for (const key of ["exposure", "open", "swell", "gather"] as const) {
      c[key] = lerp(c[key], to[key], k);
      if (Math.abs(c[key] - to[key]) < 0.0005) c[key] = to[key];
    }
    c.visible = to.visible;
    return c;
  }

  private readonly accent = color(HERO_LIGHT);
  /** Colour and pictures for wherever the gallery is. */
  private light(c: Chapter, dt: number) {
    const { u, page } = this, n = page.images.length, goal = color(page.header?.dataset.accent);
    if (n) {
      const p = clamp(surface.position, 0, n - 1), i = Math.min(Math.floor(p), n - 1), j = Math.min(i + 1, n - 1), f = p - i;
      goal.lerp(new Color().lerpColors(page.accents[i], page.accents[j], smooth(f)), c.open);
      u.uFrac.value = f;
      if (c.exposure > 0) {
        const a = this.pictures.get(page.images[i]), b = this.pictures.get(page.images[j]);
        u.uImage0.value = a ?? this.blank;
        u.uImage1.value = b ?? this.blank;
        u.uImages.value.set(a ? 1 : 0, b ? 1 : 0, page.bright[i], page.bright[j]);
        if (j + 1 < n) this.pictures.get(page.images[j + 1]);
      }
    }
    u.uQuiet.value = c.open;
    if (surface.tint && c.gather < 0.2) goal.lerp(color(surface.tint), 0.8);
    // Scrolling decides the colour in the gallery exactly; elsewhere it drifts there.
    this.accent.lerp(goal, this.reduced || c.open > 0.5 ? 1 : 1 - Math.exp(-dt * 3));
    u.uAccent.value.copy(this.accent);
  }

  dispose() {
    stop(this.frame);
    this.show(false);
    this.abort.abort();
    this.resizeObserver.disconnect();
    this.pictures.dispose();
    this.fluid.dispose();
    this.particles?.dispose();
    this.slopes.dispose();
    this.glow.dispose();
    this.u.uName.value.dispose();
    for (const o of this.owned) o.dispose();
    this.renderer.dispose();
    surface.wake = () => {};
    surface.refresh = () => {};
    surface.holding = false;
    delete document.documentElement.dataset.holding;
    this.host.replaceChildren();
  }
}

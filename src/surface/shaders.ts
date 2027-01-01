/** smoothstep whose edges may run either way round; the built-in leaves that undefined. */
const COMMON = /* glsl */ `
float ramp(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }
float square(float x) { return x * x; }
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 hash2(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy) * 2.0 - 1.0; }
/** Gradient noise with a fifth-order fade, so its slope is smooth as well as its height. */
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(dot(hash2(i), f), dot(hash2(i + vec2(1, 0)), f - vec2(1, 0)), u.x),
             mix(dot(hash2(i + vec2(0, 1)), f - vec2(0, 1)), dot(hash2(i + vec2(1, 1)), f - vec2(1, 1)), u.x), u.y);
}`;

export const SCREEN_VERT = /* glsl */ `varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

/**
 * One step of the liquid that remembers. Red and green are the height and the speed of
 * a wave travelling over a grid; blue and alpha are how far the current has dragged the
 * surface out of place, in px, which it slowly gives back.
 */
export const FLUID_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uLast, uCurrent;
uniform vec2 uView, uCell;     // viewport in px, one cell in uv
uniform float uStep, uTension; // seconds; how strongly neighbours pull, kept below what is stable
uniform float uCarry;          // px the page moved the liquid during this step
uniform vec4 uStroke;          // pointer path during this step, px
uniform float uPush, uHold;
uniform vec4 uDrops[4];        // x, y, radius, strength: once each
varying vec2 vUv;
${COMMON}
float dip(float d, float r) { float k = d * d / (r * r); return (1.0 - k) * exp(-k); }
void main() {
  vec2 uv = vUv - vec2(0.0, uCarry / uView.y);
  vec4 c = texture2D(uLast, uv);
  vec4 around = texture2D(uLast, uv + vec2(uCell.x, 0.0)) + texture2D(uLast, uv - vec2(uCell.x, 0.0)) + texture2D(uLast, uv + vec2(0.0, uCell.y)) + texture2D(uLast, uv - vec2(0.0, uCell.y));
  float side = around.r;
  float corner = texture2D(uLast, uv + uCell).r + texture2D(uLast, uv - uCell).r + texture2D(uLast, uv + vec2(uCell.x, -uCell.y)).r + texture2D(uLast, uv - vec2(uCell.x, -uCell.y)).r;
  // Nine points instead of five, or rings would come out square.
  float bend = (side * 4.0 + corner - 20.0 * c.r) / 6.0;
  float height = c.r, speed = c.g + bend * uTension;

  vec2 p = (vUv - 0.5) * uView;
  vec2 ab = uStroke.zw - uStroke.xy;
  float along = clamp(dot(p - uStroke.xy, ab) / max(dot(ab, ab), 1e-4), 0.0, 1.0);
  float d = distance(p, uStroke.xy + ab * along);
  speed -= dip(d, 44.0) * uPush;
  float held = distance(p, uStroke.zw);
  // Held down, the liquid is drawn towards a slowly turning funnel of a certain depth. A plain push would fill the whole grid.
  float turn = atan(p.y - uStroke.w, p.x - uStroke.z);
  speed += uHold * exp(-held * held / 26000.0) * ((-1.9 * exp(-held * held / 5200.0) - height) * 0.035 + 0.0046 * sin(turn * 2.0 + held * 0.035));
  // Everything finds its level again.
  speed -= height * 0.0016;
  for (int i = 0; i < 4; i++) speed += dip(distance(p, uDrops[i].xy), max(uDrops[i].z, 1.0)) * uDrops[i].w;

  // Waves lose energy as they go, and do not come back from the edge of the screen.
  float edge = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
  speed *= exp(-uStep * (1.05 + 9.0 * ramp(0.07, 0.0, edge)));
  height = (height + speed) * exp(-uStep * 0.35);

  vec2 v = texture2D(uCurrent, vUv).rg;
  vec2 dragged = texture2D(uLast, uv - v * uStep / uView).ba + v * uStep;
  // A little is shared with the neighbours, so that shear folds the surface instead of tearing it.
  dragged = mix(dragged, around.ba * 0.25, 0.10);
  dragged *= exp(-uStep / 1.35);
  dragged *= min(1.0, 170.0 / max(length(dragged), 1.0));
  gl_FragColor = vec4(clamp(height, -3.0, 3.0), clamp(speed, -2.0, 2.0), dragged);
}`;

/**
 * The whole surface as slopes, at a few hundred px: slow swell folded by its own flow, dragged by
 * the current, plus the waves. Full-size shading then only has to look things up.
 */
export const SLOPE_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uFluid;
uniform vec2 uView, uTexel;
uniform float uTime, uSwell, uTravel, uScale;
varying vec2 vUv;
${COMMON}
vec2 lay(vec2 p) {
  // Seen at an angle: further away is higher up, smaller and closer together.
  float away = 1.0 + uSwell * 0.55 * (p.y / uView.y + 0.5);
  return vec2(p.x * mix(1.0, away, 0.6), (p.y + uTravel) * away) / uScale;
}
float swell(vec2 p) {
  vec2 q = lay(p);
  q = mat2(0.93, -0.36, 0.36, 0.93) * q;
  q.x *= 0.50;
  float t = uTime * 0.055;
  // Each layer is pushed around by the one below it, which is what folds the surface.
  vec2 a = vec2(noise(q * 0.85 + vec2(t, -t * 0.6)), noise(q * 0.85 + vec2(7.3 - t * 0.7, 2.1 + t)));
  vec2 b = vec2(noise(q * 1.1 + a * 1.35 + vec2(-t * 1.2, 4.0)), noise(q * 1.1 + a * 1.35 + vec2(9.1, t)));
  float h = noise(q * 0.95 + b * 1.15 + t * 0.4);
  h += 0.20 * noise(q * 1.9 + b * 1.5 - a + vec2(0.0, -t * 1.7));
  h += 0.030 * noise(q * 4.6 + b * 2.2 + vec2(t * 3.0, 0.0));
  return h;
}
float heightAt(vec2 uv) {
  vec4 f = texture2D(uFluid, uv);
  return swell((uv - 0.5) * uView - f.ba) * uScale * 0.60;
}
void main() {
  vec2 e = uTexel;
  float h = heightAt(vUv), hx = heightAt(vUv + vec2(e.x, 0.0)), hy = heightAt(vUv + vec2(0.0, e.y));
  vec2 slow = vec2(hx - h, hy - h) / (e * uView);
  vec2 s = uTexel * 1.5;
  vec4 f = texture2D(uFluid, vUv);
  vec2 fast = vec2(texture2D(uFluid, vUv + vec2(s.x, 0.0)).r - texture2D(uFluid, vUv - vec2(s.x, 0.0)).r, texture2D(uFluid, vUv + vec2(0.0, s.y)).r - texture2D(uFluid, vUv - vec2(0.0, s.y)).r) / (2.0 * s * uView);
  gl_FragColor = vec4(slow, fast * 32.0);
}`;

/** Everything seen on the first canvas: liquid, name, pictures, and the light of the particles in it. */
export const LIQUID_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uSlope, uFluid, uGlow, uName, uImage0, uImage1;
uniform vec2 uView, uSlopeSize;
uniform vec3 uAccent, uElectric, uCold;
uniform float uTime, uTravel, uExposure, uSwell, uGather, uOpen, uFrac, uTall, uBorn;
uniform vec4 uWindow;      // centre x, centre y, width, height, px
uniform vec4 uNameBox;     // the same for the heading
uniform float uNameShow;
uniform vec4 uImages;      // readiness of each picture; brightness of each
uniform vec4 uTorch;       // pointer x, y, presence, hold
uniform vec4 uRing;        // the last release: x, y, radius, strength
uniform vec4 uCentre;      // the initials: x, y, half their height, how complete they are
uniform float uQuiet;      // words down the left side
varying vec2 vUv;
${COMMON}

/** Four samples placed to act as sixteen: no facets in the reflections. */
vec4 soft(sampler2D tex, vec2 uv, vec2 size) {
  vec2 p = uv * size - 0.5, f = fract(p); p -= f;
  vec2 f2 = f * f, f3 = f2 * f;
  vec2 w0 = (1.0 - 3.0 * f + 3.0 * f2 - f3) / 6.0, w3 = f3 / 6.0, w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0, w2 = 1.0 - w0 - w1 - w3;
  vec2 g0 = w0 + w1, g1 = w2 + w3;
  vec2 a = (p - 0.5 + w1 / g0) / size, b = (p + 1.5 + w3 / g1) / size;
  return (texture2D(tex, vec2(a.x, a.y)) * g0.x + texture2D(tex, vec2(b.x, a.y)) * g1.x) * g0.y + (texture2D(tex, vec2(a.x, b.y)) * g0.x + texture2D(tex, vec2(b.x, b.y)) * g1.x) * g1.y;
}

/** A dark studio: one long softbox, one narrow strip, and a wide cold panel. Nothing here is a picture. */
vec3 studio(vec3 r) {
  float bow = r.y + 0.22 * r.x * r.x;
  float box = ramp(0.33, 0.56, bow) * ramp(1.0, 0.68, bow) * ramp(-0.95, -0.1, r.x);
  float line = ramp(0.17, 0.0, abs(r.x * 0.62 - r.y * 0.78 - 0.42));
  float panel = ramp(0.05, 0.95, -r.x * 0.75 - r.y * 0.5);
  float floor_ = ramp(-0.1, -0.9, r.y);
  vec3 cold = mix(uCold, uAccent, 0.62);
  vec3 c = vec3(0.86, 0.91, 1.0) * (box * 0.74 + line * 0.55);
  c += cold * (panel * 0.80 + floor_ * 0.26);
  c += mix(uElectric, uAccent, 0.7) * ramp(0.35, 0.95, r.x) * 0.42;
  return c + vec3(0.010, 0.013, 0.022);
}
float letters(vec2 p) {
  vec2 uv = (p - uNameBox.xy) / uNameBox.zw + 0.5;
  return uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0 ? 0.0 : textureLod(uName, uv, 0.0).a;
}
float lettersGlow(vec2 p, float lod) {
  vec2 uv = (p - uNameBox.xy) / uNameBox.zw + 0.5, away = max(abs(uv - 0.5) - 0.5, 0.0);
  return textureLod(uName, clamp(uv, 0.0, 1.0), lod).a * exp(-dot(away, away) * 90.0);
}
vec3 picture(vec2 uv, float second, float lod) {
  uv = clamp(uv, 0.002, 0.998);
  vec3 none = vec3(0.030, 0.034, 0.046);
  if (second > 0.5) return uImages.y > 0.5 ? (lod > 0.0 ? textureLod(uImage1, uv, lod) : texture2D(uImage1, uv)).rgb * uImages.w : none;
  return uImages.x > 0.5 ? (lod > 0.0 ? textureLod(uImage0, uv, lod) : texture2D(uImage0, uv)).rgb * uImages.z : none;
}

void main() {
  vec2 p = (vUv - 0.5) * uView;
  float unit = min(uView.x, uView.y * 1.7);
  vec4 both = soft(uSlope, vUv, uSlopeSize);
  vec4 fluid = texture2D(uFluid, vUv);
  vec2 slow = both.xy, fast = both.zw;
  // The pressure wave of a release: one crest with a trough behind it, thinning as it grows.
  vec2 fromRing = p - uRing.xy;
  float ringAt = length(fromRing), behind = (ringAt - uRing.z) / (26.0 + uRing.z * 0.055);
  float wave = uRing.w * exp(-behind * behind) * behind;
  fast += fromRing / max(ringAt, 1.0) * wave * 1.5;

  // ---- The project window: a still pool in the moving liquid.
  vec2 cell = (p - uWindow.xy) / uWindow.zw, corner = abs(p - uWindow.xy) - uWindow.zw * 0.5 + 3.0;
  float outside = length(max(corner, 0.0)) + min(max(corner.x, corner.y), 0.0) - 3.0;
  float inside = ramp(0.8, -0.8, outside) * step(0.001, uOpen);
  // It opens from its middle, along an edge the liquid decides.
  float rough = noise(cell * vec2(3.1, 2.3) + 4.0) * 0.5 + slow.x * 0.12;
  float opened = ramp(-0.10, 0.10, uOpen * 1.5 - length(cell) * 1.25 - 0.28 - rough * (1.0 - uOpen));
  float pool = inside * opened;
  // Between two projects one wave crosses the picture and leaves the next one behind it.
  float moving = ramp(0.0, 0.06, uFrac) * ramp(1.0, 0.94, uFrac);
  float crossing = cell.x + 0.17 * sin(cell.y * 2.6 + 0.6) + noise(vec2(cell.y * 2.3, uTime * 0.12)) * 0.20 + fluid.b * 0.0009 - mix(0.86, -0.86, uFrac);
  float next = step(0.0, crossing);
  float crest = exp(-crossing * crossing / 0.013) * moving;
  slow = mix(slow, slow * 0.10, pool);
  // The wave does not begin at the frame: it comes in out of the liquid and goes on into it.
  float around = pool + (1.0 - inside) * uOpen * exp(-max(outside, 0.0) / (uWindow.z * 0.16)) * 0.8;
  slow.x += crest * around * -crossing * 11.0;
  slow.y += crest * pool * noise(cell * 7.0 + uFrac * 3.0) * 0.8;

  // ---- The surface itself.
  // At the end the liquid is flat in the air behind the initials and alive below them, where they stand in it.
  float shore = uCentre.y - uCentre.z * 0.93 + slow.y * 16.0 + fluid.r * 10.0;
  float sea = ramp(10.0, -14.0, p.y - shore) * uCentre.w;
  float calm = mix(mix(1.0, 0.45, uGather), 0.95, sea);
  vec2 slope = slow * 0.92 * mix(0.55, 1.0, uSwell) * calm + fast * mix(1.0, 0.34, pool);
  float fine = noise(p * 0.045 + fluid.ba * 0.02 + uTime * 0.10) + 0.6 * noise(p * 0.11 - uTime * 0.13);
  slope += vec2(fine, noise(p * 0.052 + 31.0 - uTime * 0.08)) * 0.018 * (1.0 - pool);
  vec3 n = normalize(vec3(-slope, 1.0));
  vec3 eye = normalize(vec3(-p.x * 0.55, -p.y * 0.75 - uSwell * uView.y * 0.30, uView.y * 1.25));
  float facing = max(dot(n, eye), 0.0);
  float fresnel = 0.13 + 0.87 * square(square(1.0 - min(facing, 1.0)));
  vec3 r = reflect(-eye, n);
  vec3 light = studio(r);
  // Depth: hollows sink towards black, the crests carry a little of the room's colour.
  vec3 deep = vec3(0.0095, 0.0125, 0.0215) + mix(uCold, uAccent, 0.6) * 0.050 * (0.5 + 0.5 * n.y);
  vec3 c = deep + light * (0.075 + fresnel * 1.02);

  // ---- One lamp follows the pointer, close to the surface.
  vec3 toLamp = vec3(uTorch.xy - p, 150.0);
  float near = exp(-dot(toLamp.xy, toLamp.xy) / (uTorch.w > 0.01 ? 30000.0 : 52000.0));
  float glint = pow(max(dot(n, normalize(normalize(toLamp) + eye)), 0.0), 60.0);
  c += (vec3(0.80, 0.88, 1.0) * glint * 0.42 + mix(uElectric, uAccent, 0.5) * 0.050) * near * uTorch.z;
  c += mix(uElectric, vec3(0.8, 0.9, 1.0), 0.35) * uTorch.w * near * (0.14 + 0.35 * light.b + 0.7 * glint);
  c += mix(uElectric, vec3(0.75, 0.84, 1.0), 0.45) * uRing.w * exp(-behind * behind * 1.6) * 0.30;
  // Fast waves show their crests even where the room is dark.
  c += vec3(0.55, 0.68, 1.0) * dot(fast, vec2(0.62, 0.78)) * 0.13 * step(0.0, dot(fast, vec2(0.62, 0.78)));

  // ---- The light at the end gathers behind the words and the initials.
  vec2 g = (p - uCentre.xy) / vec2(unit * 0.62, unit * 0.34);
  c += (uElectric * 0.25 + uCold * 0.09) * uGather * exp(-dot(g, g) * 1.5) * (0.50 + 0.5 * light.b + 0.35 * n.y);
  // Behind text it stays dark on the side that is read, with one light travelling over the other.
  float lane = exp(-square((vUv.x - 0.86 + 0.10 * sin(uTravel * 0.0045)) / 0.21)) * (0.55 + 0.45 * sin(uTravel * 0.0062 + vUv.y * 3.0));
  c *= mix(uExposure, 1.0, lane * 0.55 * (1.0 - uTall * 0.55)) * mix(1.0, 0.70, uQuiet * ramp(uWindow.x - uWindow.z * 0.36, uWindow.x - uWindow.z * 0.62, p.x) * (1.0 - uTall));
  c *= 1.0 - 0.30 * ramp(0.55, 1.35, length((vUv - 0.5) * vec2(1.7, 1.5)));

  // ---- What the particles shed on it: mirrored below them, and a soft bloom around.
  vec2 bent = vUv + slope * 0.055;
  vec3 mirror = textureLod(uGlow, bent + vec2(slope.x * 0.05, 0.13), 3.6).rgb * uElectric * 0.8 * (1.0 - uCentre.w);
  c += mirror * (0.30 + fresnel) + textureLod(uGlow, vUv, 4.4).rgb * uElectric * mix(0.62, 0.34, uCentre.w);
  if (sea > 0.001) {
    // The initials stand at the edge of it: the same picture upside down, broken by the waves and longer the deeper it goes.
    float below = shore - p.y;
    vec2 at = vec2(p.x + slope.x * (18.0 + below * 0.30), shore + below * 0.80 + slope.y * (14.0 + below * 0.35));
    vec3 image = textureLod(uGlow, at / uView + 0.5, 0.6 + below / 90.0).rgb;
    c += (image * vec3(0.52, 0.62, 1.0) * 0.95) * sea * exp(-max(below, 0.0) / (uCentre.z * 0.62));
    c += vec3(0.62, 0.74, 1.0) * uCentre.w * exp(-abs(below) / 2.2) * textureLod(uGlow, vUv + vec2(0.0, 0.03), 3.0).b * 0.45;
  }

  // The brightest reflections roll off softly. Type and pictures below keep their own values.
  c = c / (1.0 + 0.16 * max(max(c.r, c.g), c.b));

  // ---- The name stands in the liquid: its feet are under, bent and colder.
  if (uNameShow > 0.001) {
    float row = (p.y - uNameBox.y) / uNameBox.w * 2.56, line = row < -0.97 ? 0.0 : fract(row);
    // Whatever the liquid does, the letters are bent only a little and the waterline stays low: a name has to be read.
    vec2 gentle = slope / (1.0 + 1.6 * length(slope));
    float level = 0.25 + gentle.y * 0.30 + gentle.x * 0.18 + 0.09 * noise(vec2(p.x * 0.0052, uTime * 0.16)) + clamp(fluid.r, -1.0, 1.0) * 0.05;
    float under = ramp(0.030, -0.030, line - level) * uBorn;
    float skin = ramp(0.034, 0.0, abs(line - level)) * uBorn;
    float a = letters(p + gentle * unit * mix(0.0015, 0.0135, under) + fast * unit * 0.006);
    vec3 dry = vec3(0.925, 0.940, 0.968) * (0.94 + 0.06 * n.y) + glint * near * uTorch.z * 0.1;
    // Under the surface the letters keep their shape and take the light of the room.
    vec3 wet = mix(vec3(0.22, 0.32, 0.80), vec3(0.66, 0.76, 1.0), clamp(line / max(level, 0.05) * 0.9 + gentle.y * 0.8, 0.0, 1.0)) + light * 0.22;
    float shed = lettersGlow(p + gentle * unit * 0.12 + vec2(0.0, unit * 0.034), 5.0);
    c += vec3(0.42, 0.54, 0.98) * shed * (0.06 + fresnel * 0.40) * uNameShow * uBorn;
    c = mix(c, mix(dry, wet, under), a * uNameShow);
    // The waterline goes on between the letters, as long as their light reaches it.
    c += vec3(0.75, 0.84, 1.0) * skin * (a * 0.22 + (1.0 - a) * shed * 0.34) * uNameShow;
  }

  // ---- Pictures. Their colours spill onto the liquid around the frame.
  if (uOpen > 0.001) {
    vec2 past = clamp(cell, -0.5, 0.5), mirrored = past * 2.0 - cell;
    float reach = exp(-max(outside, 0.0) / (uWindow.z * 0.10));
    vec3 spill = mix(picture(mirrored + 0.5 + slope * 0.10, 0.0, 5.5), picture(mirrored + 0.5 + slope * 0.10, 1.0, 5.5), ramp(0.3, 0.7, uFrac));
    c += spill * reach * (1.0 - inside) * uOpen * (0.10 + 0.95 * fresnel);
    vec2 shift = vec2(next > 0.5 ? (uFrac - 1.0) * 0.10 : uFrac * 0.10, 0.0);
    vec2 bend = slope * mix(0.0035, 0.052, crest) + fluid.ba * 0.00012 * moving;
    vec2 uv = cell / (1.0 - 0.05 * (next > 0.5 ? 1.0 - uFrac : uFrac)) + shift + bend + 0.5;
    vec3 image = picture(uv, next, 0.0);
    if (crest > 0.02) { image.r = picture(uv + bend * 0.10, next, 0.0).r; image.b = picture(uv - bend * 0.10, next, 0.0).b; }
    image *= 1.0 - 0.10 * ramp(0.35, 0.75, length(cell));
    image += light * fresnel * 0.16;
    c = mix(c, mix(image, c * 1.6 + image * 0.16, crest * 0.94) + vec3(0.72, 0.82, 1.0) * moving * exp(-square(crossing - 0.035) / 0.0007) * (0.10 + 0.55 * light.b), pool);
    float rim = ramp(1.6, 0.0, abs(outside + 0.4)) * opened * step(0.001, uOpen);
    // Not an outline: the liquid only catches the light where it climbs the edge.
    c += (uAccent * 0.25 + 0.30) * rim * ramp(0.05, 0.6, dot(slope, vec2(0.6, 0.8)) + light.b * 0.35);
    c += vec3(0.7, 0.8, 1.0) * (1.0 - abs(opened * 2.0 - 1.0)) * inside * (1.0 - uOpen) * 0.18;
  }

  c += (hash(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) * 0.013;
  gl_FragColor = vec4(c, 1.0);
}`;

export const DROPLET_VERT = /* glsl */ `
attribute vec4 aPlace; // x, y, z, diameter
attribute vec3 aLook;  // opacity, ring, tint
uniform float uDpr;
varying vec3 vLook;
varying float vSize;
void main() {
  vLook = aLook;
  gl_Position = projectionMatrix * viewMatrix * vec4(aPlace.xyz, 1.0);
  vSize = aPlace.w * uDpr * (1.0 + aPlace.z / 700.0);
  gl_PointSize = aPlace.w > 0.05 ? vSize + 2.0 : 0.0;
}`;
export const DROPLET_FRAG = /* glsl */ `
precision highp float;
uniform vec3 uElectric, uAccent;
varying vec3 vLook;
varying float vSize;
void main() {
  vec2 q = (gl_PointCoord - 0.5) * (vSize + 2.0) / max(vSize, 0.01) * 2.0;
  float d = length(q), aa = 2.6 / max(vSize, 1.0);
  float body = smoothstep(1.0 + aa * 0.5, 1.0 - aa * 0.5, d);
  float edge = smoothstep(0.45, 1.0, d);
  // A bead is brightest where it faces the lamp and along its far edge, like a drop of mercury.
  float spark = exp(-dot(q - vec2(-0.36, -0.42), q - vec2(-0.36, -0.42)) * 7.0);
  vec3 tint = mix(vec3(0.90, 0.94, 1.0), mix(uElectric, uAccent, 0.4) * 1.25 + 0.16, vLook.z * 0.85);
  float a = vLook.y > 0.75 ? edge * body * 0.95 : vLook.y > 0.25 ? body * (0.16 + 0.75 * edge * edge + spark) : body * (0.72 + 0.28 * edge);
  vec3 c = tint * (0.62 + 0.5 * edge) + spark * 0.55;
  a = clamp(a, 0.0, 1.0) * vLook.x;
  gl_FragColor = vec4(c * a, a);
}`;

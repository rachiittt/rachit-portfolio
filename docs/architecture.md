# How it works

## The idea

One dark liquid lies under every page. The name stands in it, each project surfaces in it, it grows quiet behind text, and at the end its light gathers in the middle and particles rise out of it to build the RS monogram. It has momentum: what the pointer does travels on, curls and settles.

**The 30-second version:** "There is one WebGL canvas and one animation loop. A small wave simulation runs on the GPU and a coarse air simulation on the CPU. Together they bend a surface that is lit like polished metal in a dark studio. What the surface shows is a pure function of where the page's sections are, so scrolling back plays it in reverse. The name and the pictures are the page's own text and images, and the page works without any of it."

## Layers

```
z 90   the drawn pointer (mouse only)
z 2    text, buttons, links
z 1    a 2D canvas, only when there is no WebGL
z 0    the one WebGL canvas: liquid, droplets, closing particles
```

## Who does what

| File | Job |
| --- | --- |
| `lib/ticker.ts` | The one `requestAnimationFrame` of the site. Jobs drop out when they have nothing to do |
| `surface/engine.ts` | One frame: read the page, move the simulations, draw |
| `surface/story.ts` | Pure function: section positions in; light, swell and window opening out |
| `surface/fluid.ts` | The wave simulation on the GPU, stepped 120 times a second |
| `surface/shaders.ts` | The wave step, the surface's slopes, the studio light, name, pictures, droplets |
| `surface/droplets.ts` | The beads the pointer leaves. A fixed pool, no DOM or WebGL, so Node can test it |
| `surface/name.ts` | Draws the heading's own text to a texture, so the liquid can reach it |
| `surface/pictures.ts` | Turns the page's `<img>` elements into textures when needed |
| `surface/store.ts` | The small bridge between React and the liquid; decides what counts as empty ground |
| `webgl/closing.ts` | The closing scene: which formation the page asks for. Owns no canvas and no loop |
| `webgl/formations.ts`, `slots.ts` | Pure functions: the scattered field and the monogram |
| `webgl/timeline.ts` | Pure function: scroll position in, "from A to B, 40%" out |
| `webgl/physics.ts`, `air.ts`, `contacts.ts` | Springs, pointer, air and collisions. Also free of DOM and WebGL |
| `webgl/renderer.ts` | Particle drawing, as a layer and in Canvas 2D |
| `webgl/canvas-stage.ts` | The closing scene for browsers without WebGL |
| `webgl/quality.ts` | Picks a tier; steps down if frames run late |
| `components/site/cursor.tsx` | The point and the ring that follows it |
| `components/site/guard.tsx` | Contains a crash to one section |
| `content/` | All text, checked with zod at build time |
| `lib/sim/` | Demo logic with no React |

## Scrolling

Scroll position is the only clock. `tell()` keeps no history, so scrolling back, refreshing half-way or jumping from the menu gives the same picture. A short easing hides the steps of a mouse wheel. Native scrolling is never intercepted.

Headings rise with CSS scroll-driven animations (`animation-timeline: view()`). Browsers without them simply show the text. The closing headline reads one custom property, `--p`, which `lib/scene-progress.ts` sets from the scroll position.

## The liquid

Four things add up to one surface:

1. **Swell.** Layers of noise, each pushed around by the one below it. That is what folds it like a liquid instead of a sine wave.
2. **Waves.** A grid of heights and speeds, at most 300 cells wide, where every cell is pulled towards its neighbours. The pointer dents it and the dents travel, fade, and are absorbed at the edges of the screen.
3. **Drag.** `Air` works out the current the pointer leaves behind. The surface is carried along by it and gives the distance back over about a second. This is what curls.
4. **Light.** No textures or environment maps: `studio()` describes a few softboxes, looked up with the reflected view direction.

The slopes are worked out at up to 720 px and read back with a bicubic filter, so shading at full resolution costs a few lookups per pixel.

**Press and hold** on empty ground pulls the surface towards a funnel of fixed depth and turns the current. An early version simply kept pushing, which filled the grid up to its limit: a flat plateau with nothing to see. Letting go frees the funnel and sends out one ring. `isOpenGround()` asks the browser which letters are under the pointer, so text can still be selected and controls stay controls.

## The gallery

`features/home/work.tsx` is a tall section with a pinned screen inside. Vertical scroll moves `surface.position` from 0 to 5. Around each whole number the window is a still pool and the picture is perfectly clear. Between two, one crest crosses it and leaves the next project behind.

- `settleOn()` gives each project a resting stretch, so a picture is still while it is read.
- The index, arrow keys, Tab, dragging and swiping all scroll the page. They have no state of their own, so they cannot disagree.
- CSS decides where the window is (`data-surface-window`); the shader follows that rectangle.
- Without the liquid, the same pictures appear as ordinary images.

Opening a project hands the picture to a View Transition, so it grows into the case study. "Back to all projects" returns to `/#work-<slug>`, a marker inside the gallery.

## The hero

The heading is real text. Once the liquid has drawn its first frame, the heading turns transparent and the same letters are drawn in the shader: dry above a moving waterline, bent and blue below it. How far they may bend is capped, because a name has to be read. If the canvas is lost, the text returns.

## Keeping the reader's place

Scenes are measured in screen heights, so a new window size changes them all. `lib/keep-place.ts` remembers the scene and how far through it the reader was, and returns there after a resize. Height-only changes on touch screens are the address bar and are ignored.

## Particle physics

Each particle hangs on a damped spring. The spring is solved exactly (`springStep`), not approximated in small steps, so the spring itself does not depend on the frame rate and no time step can make it explode. Pushes, air and contacts are still applied once per frame, so those differ slightly between displays. Below 30 fps the scene runs in slow motion instead of jumping. Tests compare a flight between scenes at 30, 60 and 120 Hz.

What can disturb it:

| | How |
| --- | --- |
| The pointer | A push that grows with its speed, and a solid core while it moves. A still pointer barely holds a gap, so shapes close around it |
| The air (`air.ts`) | A coarse grid of velocities. The pointer drags it, pressure keeps it from piling up, and particles are carried along. This is what makes a wake curl |
| Each other (`contacts.ts`) | Near the pointer only. A grid finds neighbours; overlapping pairs are pushed apart |
| A click | A ring that travels outwards. Rings share one budget, so clicking fast cannot empty the scene |
| Press and hold | Pieces within 340 px leave their places and circle the pointer. Letting go throws them, and the springs bring them home |

Bigger pieces are heavier, so they move less. Whatever pushes a piece also sets it turning, on a softer spring of its own.

**Between two scenes** pieces leave in the order they sat, lowest first, and gather into five strands that wind around each other. A particle may lag at most 0.45 screen heights behind a fast scroll.

**Text stays readable** because the field skips the headline's rectangles.

**World units are CSS pixels**, so a DOM rectangle is directly a place in the scene.

Why the CPU? 5,200 particles take 1 to 2.5 ms on an Apple M3 Pro, the code is testable, and pointer rules stay simple. A GPU version would allow far more particles, but would be harder to debug and need float textures. At this count it buys nothing.

## Drawing

Per frame: up to five small wave steps, the particles' and droplets' light at a third of the resolution, the slopes, then the liquid, particles and droplets on screen. The small copy of the particles is what lets the liquid mirror them, and gives a bloom that stays near its source.

Six shapes (cube, disc, triangle, plus, ring, bar) mean six instanced draw calls. Each reads its own slice of the simulation's arrays. React never renders per frame.

## Performance

- Three.js and the engine load after the page's load event. Text and images never wait for them. `/overview` never downloads them.
- The closing particles are a separate download, asked for about three screens before they are needed: up to 5,200 on a desktop, 1,800 to 2,400 on a phone.
- Droplets come from a fixed pool of 420, 260 or 130.
- Pixel ratio is capped at 1.25 to 1.5. A soft surface does not need more.
- `Governor` watches the median of 50 frames, starting four seconds in, so slow loading is not mistaken for a slow device. If they run late it lowers resolution first, then density. It never steps back up, because flicker looks worse than softness, with one exception: if even the lowest level is no faster, the display is capped (low-power mode) and full quality returns.
- The loop stops while the tab is hidden, and on case studies once the header has gone and the pointer rests.
- On the homepage it draws half as often after 12 seconds without input and stops after 90, until something moves. `/overview` draws nothing.
- A failed download of the closing scene is tried twice more, four seconds apart, and then left alone.
- Header and search read `project-index.ts`, so case-study text stays out of the other pages.
- Demos load when needed. Code is highlighted at build time, so no highlighter is shipped.

## When something fails

| Problem | Result |
| --- | --- |
| No WebGL | A still picture of the liquid, project images as ordinary images, closing particles in Canvas 2D |
| Graphics context lost | The still version appears; the liquid returns with the context |
| Engine fails to load | The still version |
| A canvas crashes | The page keeps working without it |
| The layout crashes | `global-error.tsx`, plain HTML with links to the overview and email |
| A demo crashes | That panel says so and offers a reload; the rest of the page keeps working |
| Reduced motion | One still frame of the liquid, projects as a plain list, no pinned gallery, the system's own pointer |
| No JavaScript | All writing, images and links |
| 400% zoom | Pinned scenes become ordinary flow |

## The demos

| Demo | What is real | What is not |
| --- | --- | --- |
| Sell 15 units | Allocation, idempotency and rollback follow the SQL function | Stock is invented; locking is shown by running one request after the other |
| Break the service | Port of Pulse's `nextHealth` | No site is contacted; checks are faster |
| Who may do what | The role and ownership checks follow EduTrack's middleware and services | Accounts and courses are invented; there is no server |
| Move the threshold | Both models are really fitted in the browser | Two made-up features, far more fraud than real life |
| Follow a player | Risk bands, text search and rules from the app | The percentage is a hand-written formula, not the trained model |
| Draft a proposal | ProposalPilot's template engine and text patterns, shortened | No language model is called; the job posts are invented |

## Decisions worth defending

- **One canvas, one loop.** The particles must be mirrored in the liquid, so they have to share a renderer. It also means one place that decides about quality.
- **Two simulations, not one.** Waves are cheap on a GPU and pointless on a CPU. The current is needed by droplets and particles, which live on the CPU, so it is worked out there once and uploaded as a small texture.
- **Formulas, not models or videos.** Nothing has to be downloaded, and all of it can be read in one file.
- **Plain Three.js, not React Three Fiber.** There is one object that updates every frame and never re-renders. A React layer would add weight and hide the loop.
- **No animation library.** The one thing left for it to do was the closing headline, which is six lines of CSS.
- **DOM boxes choose the layout.** CSS already solves responsive design, so the scene follows it.
- **No back end.** Nothing here needs one. It also means no visitor data and nothing to keep running.
- **Two typefaces**, Geist and Geist Mono, both served from the site itself.
- **Dark only.** The light in the liquid is the design; a light theme would have been a second one.

## Known limits

- The engine reads layout every frame. That is fine for a handful of sections, not for hundreds.
- It needs textures that can store fractions. Browsers without them get the still version.
- `resolveBlend` handles two particle scenes at a time.
- On screens shorter than about 416 px, such as a phone on its side, the gallery becomes a plain list.
- Particles collide only near the pointer; elsewhere dense areas overlap.

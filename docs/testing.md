# What was tested

Last full run: 1 January 2027, production build, Chrome on an Apple M3 Pro: 69 unit and 79 browser tests passed.

On GitHub the browser tests run on four machines at once, a quarter each. Those machines have no graphics card, so the processor draws the liquid a few frames a second. The tests therefore wait for frames as well as time (`tests/e2e/support.ts`), and the pages are drawn at half the pixels with the same layout. `CI=1 npm run test:e2e` gives the same settings anywhere. When a test fails, its screenshot, trace and report are kept with the run for 14 days.

There were 91 unit and 75 browser tests before the V2 redesign. The ones that went tested things that no longer exist: the processor project, the project reel, the theme switch, the falling box and the per-project particle shapes.

## Automated

**Unit tests**: demo logic (FEFO allocation, duplicate requests, rollback; health threshold; roles and ownership; proposal patterns; anomaly models; churn rules), the liquid's story in both directions, the droplets, the particle shapes, physics stability, frame-rate comparison, collisions, quality selection, content schema, search.

**Browser tests**: each route loads top to bottom without console errors or broken images; no sideways scroll at 360×800, 390×844, 430×932, 768×1024, 1024×768, 1440×900, 1920×1080 and 844×390; axe on every route; all six demos; dark only, even with a light system; the gallery by scroll in both directions, index, arrow keys, Tab, drag and swipe; back, forward and return to the same project; words and pictures never overlapping; the closing scene; no JavaScript; no WebGL; a lost and restored WebGL context; reduced motion; 404; one-page print; the résumé download; every internal link; the removed project is gone from every public page.

**The liquid and the pointer** (`surface.spec.ts`): press and hold, and that it never starts on a link or on text; selecting text; the drawn pointer; the dark ending; turning a device; the arrow keys taking the focus along; a drag let go outside the gallery; shaders compiling without a complaint; the closing line clear of the contact details at eight sizes.

**Regressions** (`regressions.spec.ts`): defects from the December 2026 audit that can still happen, each with its id from that audit.

## Measured

| Lighthouse 12, server on the same machine | Phone (simulated) | Desktop |
| --- | --- | --- |
| Homepage performance | 95 | 100 |
| EduTrack case study | 95 | 100 |
| Overview | 96 | 100 |
| Accessibility, best practices, SEO, all three pages | 100 each | 100 each |
| Homepage Largest Contentful Paint | 2.9 s | 0.6 s |
| Homepage Cumulative Layout Shift | 0 | 0 |

The phone performance scores and the phone paint time are medians of three runs; the homepage runs were 86, 95 and 95, the first straight after a server start. The rest are single runs. The 2.9 s is an estimate; with the network really slowed to 1.6 Mbit/s and the CPU four times slower, the name painted at 0.8 s.

A 13-second scroll through the homepage had a 99th percentile frame of 16.8 ms at 1440×900 and 390×844, also with the CPU slowed four times. The worst single frame was 33 ms, and 50 ms with the slower CPU. Moving the pointer, holding, and the closing scene at 1920×1080 on a double-density screen: 99th percentile 16.8 ms, worst 33 ms.

Left alone, the homepage draws half as often after 12 seconds and stops after 90. `/overview` draws nothing.

WebKit 27.2 and Firefox 162 (Playwright builds) opened every route at two sizes with the liquid running and no sideways scroll. WebKit's 99th percentile frame was 19 ms, Firefox's 11 ms.

Slowing the CPU does not slow the GPU, and the liquid is mostly GPU work. Measure again after deploying.

## Not tested

- Real phones and tablets. Touch and small screens were emulated in desktop Chrome.
- Safari itself, on a Mac or an iPhone. Playwright's WebKit is close, but not the same.
- Windows high contrast on Windows.
- A screen reader. axe and keyboard checks passed; they do not replace listening to it.
- Slow or integrated graphics.

axe cannot judge the hero name while the liquid draws it, because the heading itself is transparent then. It is checked in its still form instead.

## Claims about the projects

Each case study lists its own claims and where they come from. The PharmaTrack and Pulse suites were run again for this site. The machine learning results were read from their repositories and not reproduced. The fraud project's autoencoder and hybrid scores are left out because they could not be checked.

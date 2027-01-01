import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { wait } from "./support";

/** One test per defect found in the December 2026 audit. Each keeps its id from that audit. */

const settle = (page: Page, ms = 900) => wait(page, ms);
const errorsOf = (page: Page) => { const list: string[] = []; page.on("pageerror", (e) => list.push(e.message)); return list; };
/** Scrolls to a share of a pinned element's own distance. */
const toShare = (page: Page, selector: string, share: number) => page.evaluate(([q, k]) => {
  const r = document.querySelector(q as string)!.getBoundingClientRect();
  scrollTo({ top: r.top + scrollY + Math.max(0, r.height - innerHeight) * (k as number), behavior: "instant" });
}, [selector, share]);
/** Counts what is drawn to the screen, not into textures, and the frames displayed. */
const countDraws = (page: Page) => page.addInitScript(() => {
  const w = window as unknown as { draws: number; frames: number };
  w.draws = 0; w.frames = 0;
  const gl = WebGL2RenderingContext.prototype, elements = gl.drawElements;
  gl.drawElements = function (...a) { if (!this.getParameter(this.FRAMEBUFFER_BINDING)) w.draws++; return elements.apply(this, a); };
  const tick = () => { w.frames++; requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
});
const rate = (page: Page, ms: number) => page.evaluate(async (t) => {
  const w = window as unknown as { draws: number; frames: number };
  const d = w.draws, f = w.frames;
  // At least a few frames as well, or the share of them says nothing on a slow machine.
  const end = performance.now() + t;
  while (performance.now() < end || w.frames - f < t / 50) await new Promise((r) => setTimeout(r, 20));
  return { perFrame: (w.draws - d) / (w.frames - f), draws: w.draws - d };
}, ms);

test("E-01 a slow device never runs two frame loops", async ({ page }) => {
  await countDraws(page);
  await page.goto("/");
  await settle(page, 1500);
  await page.evaluate(() => { const burn = () => { const end = performance.now() + 34; while (performance.now() < end); requestAnimationFrame(burn); }; requestAnimationFrame(burn); });
  await settle(page, 9000);
  const { perFrame } = await rate(page, 1500);
  // The liquid is one picture per frame. A second loop would make it two.
  expect(perFrame).toBeGreaterThan(0.8);
  expect(perFrame).toBeLessThan(1.2);
});

test("E-03 a tap works straight after a swipe in the gallery", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto("/");
  await settle(page);
  await toShare(page, ".work", 0);
  await settle(page);
  const touch = await context.newCDPSession(page);
  const send = (type: "touchStart" | "touchMove" | "touchEnd", x: number) => touch.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y: 420 }] });
  await send("touchStart", 320);
  for (let x = 300; x >= 200; x -= 20) await send("touchMove", x);
  await send("touchEnd", 200);
  await settle(page, 1200);
  await page.getByRole("link", { name: /case study\s+of Pulse/ }).tap();
  await expect(page).toHaveURL(/\/work\/pulse/, { timeout: 5000 });
  await context.close();
});

test("E-04 number fields accept what is typed", async ({ page }) => {
  await page.goto("/work/pharmatrack#demo");
  const units = page.getByLabel("Units");
  await units.click();
  await units.press("ControlOrMeta+a");
  await units.press("Backspace");
  await units.pressSequentially("20");
  await expect(units).toHaveValue("20");
  await expect(page.getByRole("button", { name: "Sell 20 units" })).toBeVisible();
  await units.fill("500");
  await units.blur();
  await expect(units).toHaveValue("99");
});

test("E-06 focus follows a page change", async ({ page }) => {
  await page.goto("/overview");
  await settle(page);
  await page.locator("main a[href='/work/pulse']").first().press("Enter");
  await expect(page).toHaveURL(/work\/pulse/);
  await expect(page.locator("#main")).toBeFocused();
});

test("E-07 nothing overlaps at 400% zoom", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 256 });
  await page.goto("/");
  await settle(page);
  const overlaps = await page.evaluate(() => {
    const groups = [[".hero-name", ".hero-foot"], [".about-line", ".about-more"], [".finale-title", ".finale-talk", ".finale-bar > p:not(.finale-talk)", ".finale-bar > div"]];
    return groups.flatMap((g) => g.slice(1).flatMap((q, i) => {
      const a = document.querySelector(g[i])!.getBoundingClientRect(), b = document.querySelector(q)!.getBoundingClientRect();
      return a.bottom > b.top + 2 ? [`${g[i]} runs into ${q} by ${Math.round(a.bottom - b.top)}px`] : [];
    }));
  });
  expect(overlaps).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test("E-09 the liquid rests when the header has gone, and wakes on scroll", async ({ page }) => {
  await countDraws(page);
  await page.goto("/work/pulse");
  await settle(page);
  await page.getByRole("heading", { name: "The key code" }).evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
  await settle(page, 3500);
  expect((await rate(page, 1000)).draws).toBe(0);
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await settle(page, 300);
  // 20 pictures in half a second at 60 frames a second, said so that it holds at any speed.
  expect((await rate(page, 500)).perFrame).toBeGreaterThan(20 / 30);
});

test("E-11 a canvas that crashes leaves the rest of the page", async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => { throw new Error("forced"); };
  });
  await page.goto("/");
  await settle(page, 1500);
  await expect(page.locator("h1")).toBeVisible();
  await expect(page.locator("#work .work-name").first()).toBeVisible();
  await expect(page.locator("#contact .button")).toBeAttached();
});

test("E-12 without the engine there are no invisible links", async ({ page }) => {
  await page.addInitScript(() => { window.requestIdleCallback = () => 0; });
  await page.goto("/");
  await settle(page);
  const hidden = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>("header a, .hero a")].filter((a) => a.checkVisibility({ visibilityProperty: true }) && !a.checkVisibility({ opacityProperty: true })).map((a) => a.textContent));
  expect(hidden).toEqual([]);
});

test("E-13 the overview does not download the 3D engine", async ({ page }) => {
  let bytes = 0;
  page.on("response", async (r) => { if (r.url().includes("/_next/") && r.url().includes(".js")) bytes = Math.max(bytes, (await r.body().catch(() => Buffer.alloc(0))).length); });
  await page.goto("/overview");
  await settle(page, 2500);
  expect(await page.locator("canvas").count()).toBe(0);
  expect(bytes, "largest script").toBeLessThan(450_000);
  // It still arrives when a page needs it.
  await page.locator("main a[href='/work/pulse']").first().click();
  await expect(page.locator(".surface-host canvas")).toBeAttached();
});

test("C-02 the contact link shows the contact buttons", async ({ page }) => {
  for (const [width, height] of [[1440, 900], [1024, 768], [390, 844]]) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await settle(page);
    await page.getByRole("button", { name: "Menu", exact: true }).click();
    await page.locator("dialog.menu").getByRole("link", { name: "Contact" }).click();
    await settle(page, 3000);
    await expect(page.locator(".finale-bar .button")).toBeInViewport({ ratio: 1 });
    expect(Math.abs(await page.locator("#contact").evaluate((el) => el.getBoundingClientRect().top)), `${width}×${height}`).toBeLessThan(3);
  }
});

test("C-07 the case study opens with its screenshot on screen", async ({ page }) => {
  for (const slug of ["pharmatrack", "pulse", "edutrack", "churnsense", "fraud-triage", "proposalpilot"]) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/work/${slug}`);
    await expect(page.locator(".case-shot img")).toBeInViewport({ ratio: 0.3 });
  }
});

test("axe finds nothing with motion on, at the end of each section", async ({ page }) => {
  // The liquid draws the hero name; the heading itself is transparent then, which axe cannot see past.
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await settle(page);
  for (const q of [".hero", "#about", "#work", "#skills", "#experience", "#archive", "#contact"]) {
    await toShare(page, q, 1);
    await settle(page, 1200);
    const { violations } = await new AxeBuilder({ page }).include(q).exclude(".hero-name").analyze();
    expect(violations.map((v) => `${q} ${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target).join(" | ")}`)).toEqual([]);
  }
});

/* ---- Refinement pass before publication ---- */

test("R-02 a new window size keeps the reader in the same scene", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await settle(page);
  await toShare(page, "#work", 0.6);
  await settle(page);
  for (const [width, height] of [[1100, 800], [820, 1100], [1440, 900]]) {
    await page.setViewportSize({ width, height });
    await settle(page, 1200);
    const at = await page.evaluate(() => { const r = document.querySelector("#work")!.getBoundingClientRect(); return r.top <= 2 && r.bottom > innerHeight * 0.3; });
    expect(at, `${width}x${height}`).toBe(true);
    await expect(page.locator(".work-index button").nth(3), `${width}x${height}`).toHaveAttribute("aria-current", "true");
  }
});

test("R-03 no detection or accuracy score that was not re-run is shown", async ({ page, request }) => {
  for (const path of ["/", "/overview", "/work/fraud-triage", "/work/churnsense"]) {
    await page.goto(path);
    const text = await page.locator("main").evaluate((el) => el.textContent ?? "");
    expect(text, path).not.toMatch(/94\.8|0\.898|0\.272|0\.187|23 of 52|24 of 52|46\.9%|44\.2%|0\.7248/);
  }
  expect((await request.get("/rachit-singh-resume.pdf")).status()).toBe(200);
});

test("R-04 a recruiter reaches the overview and the résumé from the first screen, on a phone too", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  for (const name of ["Overview", "Résumé"]) await expect(page.locator("header, .hero").getByRole("link", { name, exact: true }).first()).toBeInViewport();
  await page.locator(".hero").getByRole("link", { name: "Overview" }).click();
  await expect(page).toHaveURL(/overview/);
});

/* ---- V2 and V3, the liquid ---- */

test("V-01 words and picture never collide in the gallery, at any size", async ({ page }) => {
  for (const [width, height] of [[1024, 768], [1280, 720], [1440, 900], [1920, 1080], [768, 1024], [390, 844], [360, 640], [844, 600]]) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await settle(page, 500);
    for (const i of [0, 3, 5]) {
      await toShare(page, ".work", i / 5);
      await settle(page, 700);
      const bad = await page.evaluate((n) => {
        const item = document.querySelectorAll(".work-item")[n], box = (el: Element) => el.getBoundingClientRect();
        const p = box(document.querySelector(".work-window")!), words = [...item.querySelectorAll(".work-words > *")].map((el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect(); }), nav = box(document.querySelector(".work-index")!);
        const hit = (a: DOMRect, b: DOMRect) => a.left < b.right - 2 && a.right > b.left + 2 && a.top < b.bottom - 2 && a.bottom > b.top + 2;
        return [words.some((w) => hit(w, p)) && "words over picture", words.some((w) => hit(w, nav)) && "words over index", words.some((w) => w.bottom > innerHeight || w.right > innerWidth) && `words cut off: ${words.map((w) => `${Math.round(w.right)},${Math.round(w.bottom)}`)}`].filter(Boolean);
      }, i);
      expect(bad, `${width}x${height}, project ${i + 1}`).toEqual([]);
    }
  }
});

test("V-02 reduced motion gets six pictures and their words in plain order, and a still surface", async ({ page }) => {
  await countDraws(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await settle(page, 1500);
  expect((await rate(page, 800)).draws).toBe(0);
  await expect(page.locator(".work-index")).toBeHidden();
  const tops = await page.locator(".work-name").evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top));
  expect([...tops].sort((a, b) => a - b)).toEqual(tops);
  for (const p of await page.locator(".work-picture").all()) expect(await p.evaluate((el) => getComputedStyle(el).position)).not.toBe("absolute");
});

test("V-03 no particles before the closing scene, on any page", async ({ page }) => {
  await page.goto("/");
  await settle(page);
  for (const q of [".hero", "#about", ".work", "#skills", "#experience", "#education"]) {
    await toShare(page, q, 1);
    await settle(page, 500);
    expect(await page.locator("#contact").evaluate((el) => el.getBoundingClientRect().top / innerHeight), q).toBeGreaterThan(0.92);
  }
  await page.goto("/work/pulse");
  await settle(page, 1500);
  // One canvas for the whole site, and the 2D one only without WebGL.
  await expect(page.locator("canvas")).toHaveCount(1);
});

test("V-04 the initials are complete when the page ends", async ({ page }) => {
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
    await settle(page);
    const top = await page.locator("#finale-assemble").evaluate((el) => el.getBoundingClientRect().top / innerHeight);
    expect(top, `${width}x${height}`).toBeLessThan(0.17);
  }
});

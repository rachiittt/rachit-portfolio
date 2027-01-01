import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";

/** The liquid, the pointer and the closing scene, as a visitor meets them. */

const ready = async (page: Page, route = "/") => {
  await page.goto(route);
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.surface)).toBe("on");
  await page.waitForTimeout(1900);
};
const held = (page: Page) => page.evaluate(() => document.documentElement.dataset.holding === "true");
/** Mean and spread of each colour channel in part of the window. */
const look = async (page: Page, clip?: { x: number; y: number; width: number; height: number }) => (await sharp(await page.screenshot({ clip })).stats()).channels;
const toEnd = (page: Page) => page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
/** A place in the hero with nothing in it. */
const GROUND = { x: 380, y: 610 };

test("pressing and holding open ground gathers the liquid, and letting go sends out a wave", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await ready(page);
  const area = { x: GROUND.x - 90, y: GROUND.y - 70, width: 180, height: 140 };
  await page.mouse.move(GROUND.x, GROUND.y);
  await page.waitForTimeout(400);
  const before = (await look(page, area))[2].mean;
  await page.mouse.down();
  await page.waitForTimeout(1300);
  expect(await held(page)).toBe(true);
  expect((await look(page, area))[2].mean).toBeGreaterThan(before * 1.25);
  await page.mouse.up();
  expect(await held(page)).toBe(false);
});

test("a hold never starts on a link, on text, or while the pointer travels", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await ready(page);
  const intro = (await page.locator(".hero-intro").boundingBox())!, link = (await page.locator(".hero-links .link").first().boundingBox())!;
  for (const [x, y] of [[intro.x + 60, intro.y + 14], [link.x + 12, link.y + 12], [140, 260]]) {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.waitForTimeout(500);
    expect(await held(page), `${x},${y}`).toBe(false);
    // Away from the edge of the window, where a drag would scroll the page.
    await page.mouse.move(700, 700);
    await page.mouse.up();
  }
  await page.mouse.move(GROUND.x, GROUND.y);
  await page.mouse.down();
  for (let i = 1; i <= 12; i++) { await page.mouse.move(GROUND.x + i * 12, GROUND.y); await page.waitForTimeout(30); }
  expect(await held(page)).toBe(false);
  await page.mouse.up();
});

test("text can still be selected with the mouse", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await ready(page);
  const box = (await page.locator(".hero-intro").boundingBox())!;
  await page.mouse.move(box.x + 2, box.y + 14);
  await page.mouse.down();
  await page.mouse.move(box.x + 260, box.y + 14, { steps: 8 });
  await page.mouse.up();
  expect((await page.evaluate(() => getSelection()!.toString())).length).toBeGreaterThan(10);
});

test("the drawn pointer is for a mouse with motion, and steps aside for fields", async ({ page, browser, baseURL }) => {
  await ready(page);
  await page.mouse.move(300, 300);
  await expect(page.locator(".cursor-dot")).toBeAttached();
  expect(await page.evaluate(() => document.documentElement.dataset.pointer)).toBe("drawn");
  await page.getByRole("link", { name: "See the work" }).hover();
  await expect(page.locator(".cursor-ring")).toHaveAttribute("data-state", "link");
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox").hover();
  expect(await page.evaluate(() => document.documentElement.dataset.pointer)).toBe("native");
  for (const options of [{ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } }, { reducedMotion: "reduce" as const }]) {
    const context = await browser.newContext({ baseURL, ...options }), other = await context.newPage();
    await other.goto("/");
    await other.waitForTimeout(700);
    await expect(other.locator(".cursor")).toHaveCount(0);
    await context.close();
  }
});

test("the page ends dark, with light in the middle of it", async ({ page }) => {
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    await page.setViewportSize({ width, height });
    await ready(page);
    for (const share of [0, 0.5, 1]) {
      await page.evaluate((k) => { const r = document.getElementById("contact")!.getBoundingClientRect(); scrollTo({ top: r.top + scrollY + (r.height - innerHeight) * k, behavior: "instant" }); }, share);
      await page.waitForTimeout(1500);
      const [r, g, b] = await look(page);
      // Solid electric blue would be a mean of 255 here.
      expect(b.mean, `${width} at ${share}`).toBeLessThan(110);
      expect(Math.max(r.mean, g.mean)).toBeLessThan(80);
      expect(b.max).toBeGreaterThan(200);
    }
  }
});

test("reduced motion shows a still of the liquid and not a black screen", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, reducedMotion: "reduce", viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await ready(page);
  expect((await look(page, { x: 60, y: 160, width: 760, height: 260 }))[0].stdev).toBeGreaterThan(40);
  await toEnd(page);
  await page.waitForTimeout(900);
  expect((await look(page, { x: 300, y: 160, width: 840, height: 480 }))[2].stdev).toBeGreaterThan(30);
  await context.close();
});

test("turning the device keeps the scene and the initials", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  const page = await context.newPage(), errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await ready(page);
  await toEnd(page);
  for (const [width, height] of [[844, 390], [390, 844], [390, 760], [768, 1024], [390, 844]]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(1200);
    const at = await page.evaluate(() => { const c = document.querySelector(".surface-host canvas")!.getBoundingClientRect(); return { w: c.width, contact: document.getElementById("contact")!.getBoundingClientRect().top, over: document.documentElement.scrollWidth - innerWidth }; });
    expect(at.w, `${width}×${height}`).toBe(width);
    expect(at.contact).toBeLessThan(1);
    expect(at.over).toBeLessThanOrEqual(0);
  }
  expect(errors).toEqual([]);
  await context.close();
});

test("choosing a skill answers with the project, directly below it on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await ready(page, "/#skills");
  const tab = page.getByRole("button", { name: "Supabase" });
  await tab.click();
  const panel = page.locator(".skill-panel:visible");
  await expect(panel).toContainText("PharmaTrack Pro");
  const [a, b] = [(await tab.boundingBox())!, (await panel.boundingBox())!];
  expect(b.y - a.y).toBeLessThan(160);
});

test("education is the degree alone, and nothing private is left", async ({ page }) => {
  for (const route of ["/", "/overview"]) {
    await page.goto(route);
    const text = await page.locator("body").innerText();
    for (const gone of [/Bal Bharati/i, /Class X/i, /volleyball/i, /kabaddi/i, /flute/i, /Away from the screen/i, /RV32I/i]) expect(text, route).not.toMatch(gone);
    expect(text).toContain("Newton School of Technology");
  }
  await page.goto("/");
  await expect(page.locator("#education")).toHaveCount(1);
  await expect(page.locator("#experience")).not.toContainText("Newton School");
});

test("in the gallery the arrow keys take the focus along", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await ready(page);
  await page.getByRole("link", { name: /case study\s+of Pulse/ }).focus();
  await page.waitForTimeout(900);
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(":focus")).toHaveAttribute("href", "/work/edutrack");
  await expect(page.locator(".work-item[data-on=true] .work-name")).toHaveText("EduTrack LMS");
});

test("a mouse button let go outside the gallery does not leave it dragging", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await ready(page, "/#work");
  await page.mouse.move(500, 200);
  await page.mouse.down();
  await page.mouse.move(501, 40, { steps: 4 });
  await page.mouse.up();
  await page.waitForTimeout(400);
  const before = await page.evaluate(() => scrollY);
  await page.mouse.move(900, 400, { steps: 12 });
  await page.waitForTimeout(300);
  expect(Math.abs((await page.evaluate(() => scrollY)) - before)).toBeLessThan(3);
});

test("every shader compiles without a complaint", async ({ page }) => {
  const said: string[] = [];
  page.on("console", (m) => { if (/THREE|WebGL|shader/i.test(m.text()) && m.type() !== "log") said.push(m.text()); });
  await ready(page);
  await toEnd(page);
  await page.waitForTimeout(1500);
  expect(said).toEqual([]);
});

test("the last line never touches the contact details, at any size", async ({ page }) => {
  await ready(page);
  for (const [width, height] of [[1920, 1080], [1440, 900], [1366, 768], [1024, 768], [768, 1024], [390, 844], [375, 812], [844, 390]]) {
    await page.setViewportSize({ width, height });
    await toEnd(page);
    const gap = await page.evaluate(() => {
      const box = (s: string) => [...document.querySelectorAll(s)].map((e) => e.getBoundingClientRect()).filter((r) => r.height);
      const talk = box(".finale-talk")[0], rest = box(".finale-bar > p:not(.finale-talk), .finale-bar a, .finale-bar button");
      return Math.min(...rest.map((r) => r.top)) - talk.bottom;
    });
    expect(gap, `${width}x${height}`).toBeGreaterThanOrEqual(0);
  }
});

test("every smaller project shows its picture while scrolling, without a pointer over it", async ({ page }) => {
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    await page.setViewportSize({ width, height });
    await ready(page);
    const pictures = page.locator(".archive-window .archive-night");
    await expect(pictures).toHaveCount(4);
    for (const img of await pictures.all()) {
      await img.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
      await expect(img).toBeInViewport({ ratio: 0.9 });
      await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
    }
  }
});

test("a skill used at work leads to the experience, not to code", async ({ page }) => {
  await ready(page, "/#skills");
  await page.getByRole("button", { name: "Alpha research and backtesting" }).click();
  const panel = page.locator(".skill-panel:visible");
  await expect(panel).toContainText("WorldQuant");
  await expect(panel.getByRole("link", { name: /code/ })).toHaveCount(0);
  await panel.getByRole("link", { name: "WorldQuant under Experience" }).click();
  await expect(page.locator("#experience")).toBeInViewport();
});

test("smaller projects: the picture answers inside its own frame, and nothing else on the page moves", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await ready(page);
  const item = page.locator(".archive-item").nth(2), frame = item.locator(".archive-window"), img = item.locator("img").first();
  await item.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  await page.mouse.move(4, 4);
  await page.waitForTimeout(900);
  const height = await page.evaluate(() => document.documentElement.scrollHeight), rest = (await img.boundingBox())!;
  const before = (await frame.boundingBox())!;
  await page.mouse.move(before.x + before.width * 0.3, before.y + before.height * 0.3);
  await page.mouse.move(before.x + before.width * 0.85, before.y + before.height * 0.8, { steps: 10 });
  await page.waitForTimeout(900);
  const grown = (await img.boundingBox())!, f = (await frame.boundingBox())!;
  expect(grown.width / rest.width).toBeGreaterThan(1.03);
  expect(grown.width / rest.width).toBeLessThan(1.055);
  // Never so far that an edge of the picture shows.
  expect(grown.x).toBeLessThanOrEqual(f.x + 0.5); expect(grown.y).toBeLessThanOrEqual(f.y + 0.5);
  expect(grown.x + grown.width).toBeGreaterThanOrEqual(f.x + f.width - 0.5); expect(grown.y + grown.height).toBeGreaterThanOrEqual(f.y + f.height - 0.5);
  expect(Math.abs(f.y - before.y)).toBeLessThan(5);
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(height);
  await page.mouse.move(4, 4);
  await page.waitForTimeout(1600);
  expect(Math.abs((await img.boundingBox())!.width - rest.width)).toBeLessThan(0.5);
  expect(await item.getAttribute("style")).toBeFalsy();
});

test("smaller projects: a compact index with the picture beside the name, and every link leads out", async ({ page }) => {
  for (const [width, height, tallest] of [[1440, 900, 235], [1024, 768, 235], [768, 1024, 235], [390, 844, 320]] as const) {
    await page.setViewportSize({ width, height });
    await ready(page);
    for (const item of await page.locator(".archive-item").all()) {
      await item.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
      const row = (await item.boundingBox())!, picture = (await item.locator(".archive-window").boundingBox())!, name = (await item.locator("h3").boundingBox())!;
      expect(picture.x + picture.width).toBeLessThan(name.x);
      expect(row.height, `row at ${width}`).toBeLessThan(tallest);
    }
  }
  const links = page.locator(".archive-links a");
  await expect(links).toHaveCount(7);
  for (const a of await links.all()) { await expect(a).toHaveAttribute("href", /^https:/); await expect(a).toHaveAttribute("target", "_blank"); }
});

test("smaller projects stay still with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const item = page.locator(".archive-item").first(), img = item.locator("img").first();
  await item.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  await page.waitForTimeout(400);
  const before = await img.boundingBox();
  await item.locator(".archive-window").hover();
  await page.waitForTimeout(500);
  expect(await img.boundingBox()).toEqual(before);
});

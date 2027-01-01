import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const CASES = ["pharmatrack", "pulse", "edutrack", "churnsense", "fraud-triage", "proposalpilot"];
const ROUTES = ["/", "/overview", ...CASES.map((c) => `/work/${c}`)];
const VIEWPORTS = [[360, 800], [390, 844], [430, 932], [768, 1024], [1024, 768], [1440, 900], [1920, 1080], [844, 390]];

const watch = (page: Page) => {
  const errors: string[] = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
};
const walk = async (page: Page) => {
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y <= height; y += 800) { await page.evaluate((top) => scrollTo({ top, behavior: "instant" }), y); await page.waitForTimeout(40); }
};

for (const route of ROUTES) {
  test(`${route} loads cleanly from top to bottom`, async ({ page }) => {
    const errors = watch(page);
    expect((await page.goto(route))?.status()).toBe(200);
    await expect(page.locator("h1")).toHaveCount(1);
    await walk(page);
    const broken = await page.evaluate(() => [...document.images].filter((i) => i.complete && !i.naturalWidth).map((i) => i.src));
    expect(broken).toEqual([]);
    expect(errors).toEqual([]);
  });

  test(`${route} never scrolls sideways`, async ({ page }) => {
    for (const [width, height] of VIEWPORTS) {
      await page.setViewportSize({ width, height });
      await page.goto(route);
      await walk(page);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${width}×${height}`).toBeLessThanOrEqual(0);
    }
  });

  test(`${route} passes axe`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(route);
    await walk(page);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.slice(0, 4).map((n) => `${n.target} ${n.any[0]?.message ?? ""}`).join(" | ")}`)).toEqual([]);
  });
}

test("every demo does what it claims", async ({ page }) => {
  const open = async (slug: string) => { await page.goto(`/work/${slug}#demo`); return page.locator("#demo"); };
  let demo = await open("pharmatrack");
  await demo.getByRole("button", { name: "Sell 15 units" }).click();
  await expect(demo).toContainText("10 from A, 5 from B");
  await demo.getByText("Two cashiers, one unit").click();
  await demo.getByRole("button", { name: "Both tills sell 1" }).click();
  await expect(demo).toContainText("Till 1 complete");
  await expect(demo).toContainText("Till 2 refused");

  demo = await open("pulse");
  await demo.getByRole("button", { name: "Take the site down" }).click();
  await expect(demo).toContainText("Incident opened", { timeout: 9000 });
  await demo.getByRole("button", { name: "Bring it back" }).click();
  await expect(demo).toContainText("Incident resolved", { timeout: 5000 });

  demo = await open("edutrack");
  await demo.getByRole("button", { name: /Submit the quiz/ }).click();
  await expect(demo).toContainText("Allowed");
  await demo.getByRole("button", { name: /Submit the quiz/ }).click();
  await expect(demo).toContainText("One attempt per student");
  await demo.getByText("Teacher", { exact: true }).click();
  await demo.getByText("Has been invited").click();
  await demo.getByRole("button", { name: /Add a quiz/ }).click();
  await expect(demo).toContainText("Refused");
  await demo.getByRole("button", { name: /Accept an invitation/ }).click();
  await demo.getByRole("button", { name: /Add a quiz/ }).click();
  await expect(demo).toContainText("This account teaches the course");

  demo = await open("fraud-triage");
  const alarms = demo.locator(".fraud-out div", { hasText: "False alarms" }).locator("dd");
  const before = Number(await alarms.textContent());
  await demo.getByLabel("Accept this share of normal behaviour").fill("85");
  await expect.poll(async () => Number(await alarms.textContent())).toBeGreaterThan(before);

  demo = await open("churnsense");
  await expect(demo).toContainText("High risk");
  await demo.getByLabel("Sessions a week").fill("16");
  await expect(demo).not.toContainText("High risk");

  demo = await open("proposalpilot");
  await expect(demo.locator(".pp-draft")).toContainText("Hi Meera,");
  await demo.getByLabel(/Job post/).fill("I'm Ada. A mobile app in 6 weeks, $900.");
  await expect(demo.locator(".pp-draft")).toContainText("approximately 6 weeks");
  await expect(demo.locator(".pp-found")).toContainText("mobile application");
});

test("keyboard: skip link, palette, menu, skills", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.locator(":focus")).toHaveAttribute("href", "#main");
  await page.waitForTimeout(500);
  await page.keyboard.press("ControlOrMeta+k");
  await expect(page.getByRole("combobox")).toBeFocused();
  await page.keyboard.type("mongoose");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/work\/edutrack/);
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Menu" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Menu" })).toBeHidden();
  await page.goto("/#skills");
  await page.getByRole("button", { name: "Node.js and Express" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("button", { name: "Durable Objects" })).toBeFocused();
  await expect(page.locator(".skill-panel:visible")).toHaveCount(1);
  await expect(page.locator(".skill-panel:visible")).toContainText("Pulse");
  await expect(page.locator(".skill-panel:visible").getByRole("link", { name: "Pulse case study" })).toHaveAttribute("href", "/work/pulse");
});

test("dark is the only theme, whatever the system asks for", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("theme", "light"));
  await page.emulateMedia({ colorScheme: "light" });
  for (const route of ["/", "/overview", "/work/pulse"]) {
    await page.goto(route, { waitUntil: "commit" });
    await page.locator("h1").waitFor();
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor), route).toBe("rgb(3, 5, 8)");
    await expect(page.getByRole("button", { name: /theme/i })).toHaveCount(0);
  }
});

test("the retired processor project and the page about the engine are gone from everything public", async ({ page, request }) => {
  expect((await request.get("/work/rv32i")).status()).toBe(404);
  expect(await (await request.get("/sitemap.xml")).text()).not.toMatch(/rv32i/i);
  for (const route of ROUTES) {
    const html = await (await request.get(route)).text();
    expect(html, route).not.toMatch(/rv32i|risc-?v|verilog|datapath/i);
    expect(html, route).not.toMatch(/How this website works|Lighthouse/i);
  }
  await page.goto("/");
  // The shortcut exists once the page is interactive.
  await expect(async () => { await page.keyboard.press("ControlOrMeta+k"); await expect(page.getByRole("combobox")).toBeFocused({ timeout: 500 }); }).toPass();
  await page.keyboard.type("processor");
  await expect(page.getByRole("dialog", { name: "Search the site" })).toContainText("Nothing matches");
});

test("the homepage introduces each project exactly once", async ({ page }) => {
  await page.goto("/");
  for (const name of ["PharmaTrack Pro", "Pulse", "EduTrack LMS", "ChurnSense AI", "Card Fraud Triage", "ProposalPilot"]) await expect(page.locator("main").getByRole("heading", { name, exact: true }), name).toHaveCount(1);
  expect(await page.locator("main .demo").count()).toBe(0);
  const screens = await page.evaluate(() => document.documentElement.scrollHeight / innerHeight);
  expect(screens).toBeGreaterThan(8);
  expect(screens).toBeLessThan(13);
});

test("in-page links and back navigation land in the right place", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: /See the work/ }).click();
  await expect.poll(() => page.evaluate(() => Math.abs(document.getElementById("work")!.getBoundingClientRect().top)), { timeout: 9000 }).toBeLessThan(120);
  await page.goto("/overview");
  await page.getByRole("link", { name: "Pulse", exact: true }).click();
  await expect(page).toHaveURL(/work\/pulse/);
  await page.goBack();
  await expect(page).toHaveURL(/overview/);
});

test("content survives without JavaScript", async ({ browser, baseURL }) => {
  const page = await (await browser.newContext({ javaScriptEnabled: false, baseURL })).newPage();
  await page.goto("/work/pharmatrack");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("PharmaTrack Pro");
  await expect(page.getByText("A medical shop holds the same medicine")).toBeVisible();
});

const surfaceOn = (page: Page) => page.evaluate(() => document.documentElement.dataset.surface === "on");

test("without WebGL the page is still, complete and quiet about it", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      return /webgl/.test(type) ? null : (original as (...a: unknown[]) => unknown).call(this, type, ...rest);
    } as typeof original;
  });
  await page.goto("/");
  await page.waitForTimeout(1500);
  expect(await surfaceOn(page)).toBe(false);
  expect(await page.locator(".hero-name").evaluate((el) => getComputedStyle(el).color)).toBe("rgb(232, 237, 247)");
  await toWork(page, 0.4);
  await page.waitForTimeout(900);
  // Not exactly 1: the scroll position is rounded to a pixel.
  await expect.poll(() => page.locator(".work-item[data-on=true] .work-picture").evaluate((el) => Number(getComputedStyle(el).opacity))).toBeGreaterThan(0.99);
  // The closing scene still has its particles, drawn in 2D.
  await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
  await expect(page.locator(".plain-host canvas")).toBeAttached();
  await expect.poll(() => page.locator(".plain-host").evaluate((el) => Number(el.style.opacity))).toBe(1);
  expect(errors).toEqual([]);
});

test("losing the WebGL context shows the still version, and getting it back restores the liquid", async ({ page }) => {
  await page.goto("/");
  await expect.poll(() => surfaceOn(page)).toBe(true);
  await page.evaluate(() => { const x = (document.querySelector(".surface-host canvas") as HTMLCanvasElement).getContext("webgl2")!.getExtension("WEBGL_lose_context")!; (window as unknown as { x: WEBGL_lose_context }).x = x; x.loseContext(); });
  await expect.poll(() => surfaceOn(page)).toBe(false);
  await page.evaluate(() => (window as unknown as { x: WEBGL_lose_context }).x.restoreContext());
  await expect.poll(() => surfaceOn(page)).toBe(true);
});

test("jumping straight to contact shows the headline", async ({ page }) => {
  for (const [width, height] of [[1440, 900], [390, 844], [844, 390]]) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await page.waitForTimeout(400);
    await page.evaluate(() => scrollTo({ top: document.getElementById("contact")!.getBoundingClientRect().top + scrollY, behavior: "instant" }));
    await page.waitForTimeout(2500);
    const hidden = await page.evaluate(() => [...document.querySelectorAll(".finale-word")].filter((w) => Math.abs(w.getBoundingClientRect().top - w.parentElement!.getBoundingClientRect().top) > 20).length);
    expect(hidden, `${width}×${height}`).toBe(0);
  }
});

const toWork = (page: Page, share: number) => page.evaluate((k) => {
  const el = document.querySelector<HTMLElement>(".work")!;
  scrollTo({ top: el.getBoundingClientRect().top + scrollY + (el.offsetHeight - innerHeight) * k, behavior: "instant" });
}, share);
const offsets = (page: Page) => page.evaluate(() => [...document.querySelectorAll<HTMLElement>(".work-item")].map((p) => p.style.getPropertyValue("--off")));

test("the gallery travels with scroll and comes back exactly", async ({ page }) => {
  await page.goto("/");
  await page.waitForTimeout(800);
  await toWork(page, 0.35);
  await page.waitForTimeout(1200);
  const there = await offsets(page);
  await toWork(page, 0.9);
  await page.waitForTimeout(1200);
  expect(await offsets(page)).not.toEqual(there);
  await toWork(page, 0.35);
  await page.waitForTimeout(1200);
  expect(await offsets(page)).toEqual(there);
});

test("the gallery answers to its index, arrow keys, Tab and dragging, and opens a project", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.waitForTimeout(800);
  await toWork(page, 0);
  const index = page.locator(".work-index button"), at = (i: number) => expect(index.nth(i)).toHaveAttribute("aria-current", "true", { timeout: 6000 });
  await index.nth(3).click();
  await at(3);
  await page.waitForTimeout(900);
  await page.keyboard.press("ArrowRight");
  await at(4);
  await page.waitForTimeout(900);
  await page.getByRole("link", { name: /case study\s+of Card Fraud Triage/ }).focus();
  await page.keyboard.press("Tab");
  await at(5);
  await page.waitForTimeout(500);
  await page.mouse.move(700, 380);
  await page.mouse.down();
  await page.mouse.move(1350, 380, { steps: 12 });
  await page.mouse.up();
  await at(4);
  expect(new URL(page.url()).pathname, "a drag is not a click").toBe("/");
  await page.waitForTimeout(1500);
  await toWork(page, 0);
  await page.waitForTimeout(1200);
  await page.mouse.click(1000, 420);
  await expect(page).toHaveURL(/work\/pharmatrack/);
});

test("coming back from a case study lands on the same project", async ({ page }) => {
  await page.goto("/");
  await page.waitForTimeout(800);
  await toWork(page, 0.6);
  await page.waitForTimeout(900);
  const y = await page.evaluate(() => scrollY);
  await page.getByRole("link", { name: /case study\s+of ChurnSense AI/ }).click();
  await expect(page).toHaveURL(/work\/churnsense/);
  await page.waitForTimeout(1200);
  await page.goBack();
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(y - 40);
  await expect(page.locator(".work-index button").nth(3)).toHaveAttribute("aria-current", "true");
  await page.goForward();
  await expect(page).toHaveURL(/work\/churnsense/);
  await page.getByRole("link", { name: "Back to all projects" }).click();
  await expect(page.locator(".work-index button").nth(3)).toHaveAttribute("aria-current", "true", { timeout: 6000 });
});

test("the résumé downloads as a PDF", async ({ page }) => {
  await page.goto("/");
  const [download] = await Promise.all([page.waitForEvent("download"), page.locator(".hero").getByRole("link", { name: "Résumé" }).click()]);
  expect(download.suggestedFilename()).toBe("rachit-singh-resume.pdf");
  const file = await page.request.get("/rachit-singh-resume.pdf");
  expect((await file.body()).subarray(0, 5).toString()).toBe("%PDF-");
});

test("every internal link and fragment leads somewhere", async ({ page }) => {
  const seen = new Set<string>();
  for (const route of ROUTES) {
    await page.goto(route);
    for (const href of await page.evaluate(() => [...document.querySelectorAll<HTMLAnchorElement>("a[href]")].map((a) => a.href))) if (href.startsWith(new URL(page.url()).origin)) seen.add(href);
  }
  for (const href of seen) {
    const url = new URL(href);
    const res = await page.request.get(url.pathname);
    expect(res.status(), href).toBe(200);
    if (url.hash) expect(await res.text(), href).toContain(`id="${url.hash.slice(1)}"`);
  }
});

test("the overview prints on one page", async ({ page }) => {
  await page.goto("/overview");
  const pdf = (await page.pdf({ preferCSSPageSize: true })).toString("latin1");
  expect(pdf.match(/\/Type\s*\/Page\b/g)).toHaveLength(1);
});

test("unknown pages return a real 404", async ({ page }) => {
  expect((await page.goto("/work/nothing"))?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Nothing here.");
});

test("sitemap, robots and social image are served", async ({ request }) => {
  expect(await (await request.get("/sitemap.xml")).text()).toContain("/work/churnsense");
  expect(await (await request.get("/robots.txt")).text()).toContain("Sitemap");
  expect((await request.get("/og.png")).headers()["content-type"]).toBe("image/png");
});

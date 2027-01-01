/** Prints resume/resume.html to public/rachit-singh-resume.pdf with the installed Chrome. Run: npm run resume */
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";

const at = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage();
await page.goto(pathToFileURL(at("resume/resume.html")).href);
const pdf = await page.pdf({ path: at("public/rachit-singh-resume.pdf"), preferCSSPageSize: true, tagged: true });
await browser.close();
const pages = pdf.toString("latin1").match(/\/Type\s*\/Page\b/g)?.length ?? 0;
console.log(`public/rachit-singh-resume.pdf, ${pages} page${pages === 1 ? "" : "s"}`);
if (pages !== 1) { console.error("The résumé should fit on one page. Shorten something."); process.exitCode = 1; }

/**
 * Pulls the short code excerpts shown in the case studies out of local clones,
 * recording the commit and line numbers so every excerpt links to its source.
 *
 *   node scripts/extract-excerpts.mjs <folder-with-clones>
 */
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = process.argv[2];
if (!root) throw new Error("Usage: node scripts/extract-excerpts.mjs <folder-with-clones>");

/** from/to are substrings of the first and last line; the match is inclusive. */
const wanted = [
  { id: "pharmatrack-fefo", repo: "PharmaTrack-Pro", file: "supabase/migrations/20261114000004_workflows.sql", lang: "sql", after: "create or replace function public.create_sale(", from: "for v_batch in", to: "perform private.record_movement(v_batch, 'sale'" },
  { id: "pharmatrack-idempotency", repo: "PharmaTrack-Pro", file: "supabase/migrations/20261114000004_workflows.sql", lang: "sql", after: "create or replace function public.create_sale(", from: "exception when unique_violation then", to: "end;" },
  { id: "pulse-health", repo: "pulse-uptime-monitor", file: "server/health.ts", lang: "ts", from: "export function nextHealth(", to: "return { state: { status: state.status, consecutiveFailures }, transition: null };" },
  { id: "edutrack-accept", repo: "edutrack-lms", file: "backend/src/services/courseService.ts", lang: "ts", from: "async acceptCollaboration(", to: "return updatedCourse!;", extra: 1 },
  { id: "edutrack-guard", repo: "edutrack-lms", file: "backend/src/middleware/roleGuard.ts", lang: "ts", from: "export const roleGuard", to: "    next();", extra: 2 },
  { id: "proposal-fallback", repo: "ProposalPilot", file: "scripts/main.js", lang: "js", from: "      if (response.ok) {", to: "generateLocalProposal({", extra: 9 },
  { id: "proposal-extract", repo: "ProposalPilot", file: "scripts/main.js", lang: "js", from: "function extractBudget(", to: "return match ? match[1] : null;", extra: 1 },
  { id: "fraud-score", repo: "card-fraud-triage", file: "src/fraud_detection/model.py", lang: "python", from: "def train_gmm(", to: "return -model.score_samples(X)" },
  { id: "churn-rag", repo: "player-churn-AI", file: "app.py", lang: "python", from: "def node_rag(", to: "return state" },
];

const out = {};
for (const w of wanted) {
  const dir = join(root, w.repo);
  const commit = execFileSync("git", ["-C", dir, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  const lines = readFileSync(join(dir, w.file), "utf8").split("\n");
  const base = w.after ? lines.findIndex((l) => l.includes(w.after)) : 0;
  const start = lines.findIndex((l, i) => i >= base && l.includes(w.from));
  let end = lines.findIndex((l, i) => i >= start && l.includes(w.to));
  if (base < 0 || start < 0 || end < 0) throw new Error(`Excerpt ${w.id} no longer matches its source`);
  end += w.extra ?? 0;
  const body = lines.slice(start, end + 1);
  const indent = Math.min(...body.filter((l) => l.trim()).map((l) => l.match(/^ */)[0].length));
  out[w.id] = {
    lang: w.lang,
    file: w.file,
    startLine: start + 1,
    endLine: end + 1,
    commit,
    url: `https://github.com/rachiittt/${w.repo}/blob/${commit}/${w.file}#L${start + 1}-L${end + 1}`,
    code: body.map((l) => l.slice(indent)).join("\n"),
  };
}
writeFileSync(new URL("../src/content/generated/excerpts.json", import.meta.url), JSON.stringify(out, null, 2) + "\n");
console.log(Object.entries(out).map(([k, v]) => `${k}: ${v.file}:${v.startLine}-${v.endLine}`).join("\n"));

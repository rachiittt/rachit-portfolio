import { z } from "zod";
import { archive } from "./archive";
import { projects } from "./projects";
import { skills } from "./skills";
import { timeline } from "./timeline";
import excerpts from "./generated/excerpts.json";

/** Runs during the production build and in tests: broken content fails the build, not the visitor. */
const text = z.string().trim().min(1);
const https = z.url({ protocol: /^https$/ });
const media = z.string().regex(/^\/media\/[\w-]+\.webp$/);

const projectSchema = z.object({
  slug: z.enum(["pharmatrack", "pulse", "edutrack", "churnsense", "fraud-triage", "proposalpilot"]),
  name: text, line: text, summary: text, role: text, contribution: text, period: text, demo: text, users: text,
  category: text, accent: z.string().regex(/^#[0-9a-f]{6}$/),
  blurb: text.refine((t) => { const n = t.split(/\s+/).length; return n >= 12 && n <= 25; }, "The homepage description should be 12 to 25 words"),
  ownership: z.enum(["Personal project", "Team project"]),
  stack: z.array(text).min(3), repo: https, live: z.object({ label: text, url: https }).optional(),
  problem: z.array(text).min(1),
  architecture: z.object({
    intro: text,
    nodes: z.array(z.object({ id: text, label: text, note: text, x: z.number().min(0).max(100), y: z.number().min(0).max(100) })).min(3),
    flows: z.array(z.object({ id: text, label: text, steps: z.array(z.object({ node: text, text })).min(2) })).min(1),
  }).refine((a) => a.flows.every((f) => f.steps.every((s) => a.nodes.some((n) => n.id === s.node))), "A flow step points at a node that does not exist"),
  choices: z.array(z.object({ title: text, body: text })).min(1),
  why: z.array(z.object({ question: text, answer: text })).min(1),
  broke: z.array(z.object({ problem: text, fix: text, source: z.object({ label: text, url: https }) })),
  code: z.array(z.object({ excerpt: z.string().refine((id) => id in excerpts, "Unknown excerpt"), title: text, body: text })).min(1),
  verification: z.array(z.object({ claim: text, status: z.enum(["Run by author", "Re-run for this site", "Reported in repository", "Not verified"]), source: text })).min(1),
  results: z.array(z.object({ value: text, label: text })).length(3),
  limitations: z.array(text).min(1), next: z.array(text).min(1),
  shots: z.array(z.object({ src: media, alt: text, caption: text, width: z.number(), height: z.number() })),
});

export function validateContent() {
  z.array(projectSchema).length(6).parse(projects);
  z.array(z.object({ name: text, concepts: z.array(text).min(1), evidence: z.array(z.object({ project: text, did: text, url: https.optional() })).min(1) })).min(12).max(18).parse(skills);
  z.array(z.object({ name: text, category: text, line: text, role: text, year: text, stack: z.array(text).min(1).max(4), repo: https, live: z.object({ label: text, url: https }).optional(), preview: z.object({ src: media, width: z.number(), height: z.number() }) })).parse(archive);
  z.array(z.object({ title: text, org: text, from: text, to: text, body: text.optional(), tags: z.array(text).optional() })).min(1).parse(timeline);
}

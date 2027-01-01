/**
 * ProposalPilot's template engine, ported from scripts/main.js at 70c076f. It keeps
 * the original's habit of matching words inside other words, which the page admits to.
 */
export const PLATFORMS = ["upwork", "fiverr", "direct", "toptal"] as const;
export const TONES = ["professional", "friendly", "confident", "consultative"] as const;
export type Platform = (typeof PLATFORMS)[number];
export type Tone = (typeof TONES)[number];

const TEMPLATES: Record<Platform, { opener: string; closing: string }> = {
  upwork: { opener: "Hi {client},", closing: "I'd love to discuss this further. When's a good time for a quick call?" },
  fiverr: { opener: "Hello!", closing: "Feel free to message me if you have any questions. I'm ready to start right away!" },
  direct: { opener: "Dear {client},", closing: "I've attached my portfolio for reference. Looking forward to hearing from you." },
  toptal: { opener: "Hello,", closing: "I'm available for an introductory call at your convenience." },
};
const VOICE: Record<Tone, { greeting: string; verb: string }> = {
  professional: { greeting: "I hope this message finds you well.", verb: "deliver" },
  friendly: { greeting: "Thanks for posting this — it caught my eye right away!", verb: "build" },
  confident: { greeting: "This is exactly the kind of project I specialize in.", verb: "execute" },
  consultative: { greeting: "I've reviewed your requirements carefully and have some thoughts to share.", verb: "architect" },
};
const TERMS = ["react", "vue", "angular", "node", "python", "javascript", "typescript", "css", "html", "api", "rest", "graphql", "database", "sql", "mongodb", "aws", "gcp", "azure", "docker", "kubernetes", "ci/cd", "devops", "machine learning", "ai", "data", "analytics", "dashboard", "mobile", "ios", "android", "flutter", "react native", "wordpress", "shopify", "e-commerce", "saas", "backend", "frontend", "full-stack", "fullstack", "d3", "chart", "visualization", "responsive", "figma", "design", "ux", "ui", "seo", "performance", "security", "authentication", "payment", "stripe", "firebase", "supabase", "next.js", "tailwind", "rust", "go", "java", "c#", ".net", "php", "laravel", "django", "flask"];

export interface Reading { keywords: string[]; type: string; budget: string | null; timeline: string | null; client: string | null }

export function read(post: string): Reading {
  const t = post.toLowerCase();
  const has = (...w: string[]) => w.some((x) => t.includes(x));
  return {
    keywords: TERMS.filter((w) => t.includes(w)),
    type: has("website", "web app") ? "web application" : has("mobile app", "ios", "android") ? "mobile application" : has("api", "backend") ? "backend/API" : has("dashboard") ? "dashboard" : has("e-commerce", "store", "shop") ? "e-commerce" : has("design", "ui", "ux") ? "design" : has("data", "analytics") ? "data/analytics" : "project",
    budget: post.match(/\$[\d,]+(?:\s*[-–]\s*\$?[\d,]+)?/)?.[0] ?? null,
    timeline: post.match(/(\d+)\s*(weeks?|months?|days?)/i)?.[0] ?? null,
    client: post.match(/(?:I'm|I am|my name is|this is)\s+([A-Z][a-z]+)/)?.[1] ?? null,
  };
}

const goal = (k: string[]) =>
  k.includes("dashboard") ? "provides clear, actionable data visualization"
    : k.includes("e-commerce") ? "drives conversions and provides a seamless buying experience"
      : k.includes("api") ? "is robust, well-documented, and scalable"
        : k.includes("mobile") ? "delivers a native-quality experience across devices"
          : k.includes("design") ? "is both beautiful and intuitive for end users"
            : k.includes("ai") || k.includes("machine learning") ? "leverages intelligent automation effectively"
              : "meets your business objectives while being maintainable long-term";

/** The opening of the draft, which is the part that depends on the post. */
export function draft(post: string, platform: Platform, tone: Tone): string[] {
  const r = read(post), t = TEMPLATES[platform], v = VOICE[tone];
  const money = r.budget ? `Your budget of ${r.budget} is reasonable for the scope described, and I can work within it.` : "";
  const time = r.timeline ? `Based on the scope, I estimate this will take approximately ${r.timeline}.` : "";
  return [
    t.opener.replace("{client}", r.client ?? "there"),
    v.greeting,
    `After reading through your ${r.type} requirements, I can see you need someone who can ${v.verb} a solution that ${goal(r.keywords)}.`,
    [time, money].filter(Boolean).join(" "),
    t.closing,
  ].filter(Boolean);
}

export type Slug = "pharmatrack" | "pulse" | "edutrack" | "churnsense" | "fraud-triage" | "proposalpilot";

export interface ArchNode { id: string; label: string; note: string; x: number; y: number }
export interface ArchFlow { id: string; label: string; steps: { node: string; text: string }[] }

export interface Shot { src: string; alt: string; width: number; height: number; caption: string }

export interface ProjectCard {
  slug: Slug;
  name: string;
  /** One line a visitor should remember. */
  line: string;
  stack: string[];
  /** What kind of thing it is, in two or three words. */
  category: string;
  /** All the homepage says about it: the problem first, then the answer. 12 to 25 words. */
  blurb: string;
  /** The light this project is shown in. */
  accent: string;
}

export interface Project extends ProjectCard {
  summary: string;
  ownership: "Personal project" | "Team project";
  role: string;
  /** Exactly what Rachit did. */
  contribution: string;
  period: string;
  repo: string;
  live?: { label: string; url: string };
  demo: string;
  problem: string[];
  users: string;
  architecture: { intro: string; nodes: ArchNode[]; flows: ArchFlow[] };
  choices: { title: string; body: string }[];
  why: { question: string; answer: string }[];
  broke: { problem: string; fix: string; source: { label: string; url: string } }[];
  code: { excerpt: string; title: string; body: string }[];
  verification: { claim: string; status: "Run by author" | "Re-run for this site" | "Reported in repository" | "Not verified"; source: string }[];
  results: { value: string; label: string }[];
  limitations: string[];
  next: string[];
  shots: Shot[];
}

export interface ArchiveItem {
  name: string; category: string; line: string; role: string; year: string; stack: string[];
  repo: string; live?: { label: string; url: string };
  preview: { src: string; width: number; height: number };
}

export type Layer = "Frontend engineering" | "Backend engineering" | "Databases and infrastructure" | "Machine learning and quantitative research" | "Development and testing tools";
export interface Skill {
  name: string;
  layer: Layer;
  concepts: string[];
  /** `project` is a project or an employer. No `url` when there is no public code. */
  evidence: { project: string; did: string; url?: string }[];
}

export interface TimelineItem {
  kind: "Work" | "Education";
  title: string; org: string; from: string; to: string; place?: string; /** Left out rather than filled with words. */ body?: string; tags?: string[];
}

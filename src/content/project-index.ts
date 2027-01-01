import type { ProjectCard } from "@/types/content";

/** What the gallery, navigation and search need, so they do not pull every case study into every page. */
export const projectIndex: ProjectCard[] = [
  {
    slug: "pharmatrack", name: "PharmaTrack Pro", category: "Pharmacy software", accent: "#22b8a6",
    line: "Pharmacy software that refuses to sell expired stock.",
    blurb: "A medical shop must not sell expired medicine. PharmaTrack handles billing, stock and purchasing, and its database refuses an expired batch.",
    stack: ["React 19", "Supabase", "PostgreSQL", "Row Level Security", "Express 5", "Tailwind CSS", "zod", "PGlite"],
  },
  {
    slug: "pulse", name: "Pulse", category: "Website monitoring", accent: "#2fd08a",
    line: "Knows the difference between a blip and an outage.",
    blurb: "An alert for every blip soon gets ignored. Pulse watches websites, raises an incident only when failures repeat, and keeps a public status page current.",
    stack: ["TypeScript", "Hono", "SQLite", "Durable Objects", "Server-Sent Events", "React 19", "Vitest", "Docker"],
  },
  {
    slug: "edutrack", name: "EduTrack LMS", category: "Learning platform", accent: "#6470ff",
    line: "Three roles, one course, and rules about who may do what.",
    blurb: "One course often has several teachers. A learning platform with student, teacher and admin roles, shared courses and timed quizzes, built by five people.",
    stack: ["React 19", "TypeScript", "Express", "MongoDB", "Mongoose", "JWT", "Tailwind CSS"],
  },
  {
    slug: "churnsense", name: "ChurnSense AI", category: "Machine learning", accent: "#8b5cff",
    line: "Spots players who are losing interest, then drafts a plan.",
    blurb: "Knowing that a player may quit a game is only half the job. This predicts it, then drafts a plan to keep them.",
    stack: ["Python", "scikit-learn", "LangGraph", "FAISS", "Gemini", "Streamlit"],
  },
  {
    slug: "fraud-triage", name: "Card Fraud Triage", category: "Fraud detection", accent: "#ff8a45",
    line: "Finds unusual card payments by learning what normal ones look like.",
    blurb: "Only one card payment in 579 here is fraud. The model learns what ordinary ones look like and ranks the strangest for review.",
    stack: ["Python", "scikit-learn", "PyTorch", "pandas", "Jupyter"],
  },
  {
    slug: "proposalpilot", name: "ProposalPilot", category: "Applied AI", accent: "#b4bee6",
    line: "Drafts a proposal from a job post, with or without a model.",
    blurb: "Freelancers write the same letter again and again. This drafts it from the job post, with a model or entirely in the browser.",
    stack: ["JavaScript", "Vite", "Express", "Gemma 3", "Google GenAI SDK"],
  },
];

/**
 * Everything personal and configurable lives here. Set a value to null and the
 * matching button disappears; nothing on the site links to a missing file.
 */
export const site = {
  name: "Rachit Singh",
  title: "Rachit Singh, full-stack developer and computer science student",
  role: "Full-stack developer",
  /** What he makes, in things anybody can picture. */
  intro: "I build software for everyday problems, from pharmacy billing to website monitoring.",
  seeking: "Computer science student, graduating in 2028. Open to internships in 2027.",
  /** Rachit's own words, from his LinkedIn summary. */
  line: "I build software around real problems, and I say plainly what I have not tested yet.",
  description:
    "Rachit Singh is a full-stack developer and computer science student at Newton School of Technology. Six projects across web products, databases and applied machine learning, with working demos.",
  about: "I’m a computer science student at Newton School of Technology. I work mostly in React, TypeScript, Node.js and PostgreSQL, and in Python for machine learning.",
  availability: "Open to software engineering, frontend, backend, full-stack and applied AI internships for 2027.",
  email: "rachit.professional.20@gmail.com",
  github: "https://github.com/rachiittt",
  linkedin: "https://www.linkedin.com/in/rachit-singh-417221329/",
  /** Other public profiles, from the résumé. Shown on the overview page and in the menu. */
  profiles: [
    { label: "LeetCode", url: "https://leetcode.com/u/rachit_pro/" },
    { label: "Kaggle", url: "https://www.kaggle.com/rachitsinghybvy" },
  ],
  /** A PDF in /public. Set to null to remove every résumé link. */
  resume: "/rachit-singh-resume.pdf" as string | null,
  /** This site's own source. Null until the code is pushed: today that repository holds only a README. */
  repository: null as string | null,
} as const;

/** Canonical origin. An empty variable counts as unset. Vercel provides the second value automatically. */
export const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, "") ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

export const sections = [
  { id: "about", label: "About" },
  { id: "work", label: "Work" },
  { id: "skills", label: "Skills" },
  { id: "experience", label: "Experience" },
  { id: "education", label: "Education" },
  { id: "archive", label: "Archive" },
  { id: "contact", label: "Contact" },
] as const;

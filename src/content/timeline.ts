import type { TimelineItem } from "@/types/content";

/** Sources: Rachit's résumé, and his own text for WorldQuant. Supplied in December 2026 and January 2027. Newest first. */
export const timeline: TimelineItem[] = [
  {
    kind: "Work", title: "Quantitative Research Consultant", org: "WorldQuant", from: "Nov 2026", to: "Present", place: "Remote, part-time",
    body: "I develop and backtest quantitative trading signals (alphas) using WorldQuant’s BRAIN platform. My work involves exploring financial datasets, formulating mathematical hypotheses, and evaluating predictive signals through statistical analysis and historical simulations. I focus on identifying meaningful market patterns, refining models for robustness, and translating research ideas into systematic, data-driven strategies.",
    tags: ["Quantitative research", "Statistical analysis", "Alpha research", "Backtesting", "Financial modelling"],
  },
  {
    kind: "Work", title: "Full Stack Intern", org: "AgroEdge", from: "Apr 2025", to: "Jul 2025", place: "Remote, for a company in Bengaluru",
    body: "An agricultural platform for farmer education and loan information, built with a nine-member team. I worked on the learning modules for video lessons, timed quizzes and courses, connected the interface to the backend services for quizzes, questions and support tickets, and built separate workflows for users and administrators.",
  },
  {
    kind: "Education", title: "B.Tech, Computer Science and AI", org: "Newton School of Technology, Rishihood University", from: "Aug 2024", to: "May 2028",
    body: "Coursework that became projects here: full-stack development (EduTrack), machine learning (Card Fraud Triage) and data analysis (hospital readmissions, credit risk).",
  },
];

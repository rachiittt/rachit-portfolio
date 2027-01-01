import type { ArchiveItem } from "@/types/content";

const gh = (r: string) => `https://github.com/rachiittt/${r}`;
const preview = (name: string) => ({ src: `/media/${name}.webp`, width: 1280, height: 720 });

/** Facts come from each repository. The pictures are crops of the teams' own dashboards and of the live apps. */
export const archive: ArchiveItem[] = [
  {
    name: "DiabeticCare", category: "Healthcare analytics", year: "2026", role: "Analysis lead, with a team.",
    line: "Analysed 69,990 cleaned hospital encounters to investigate factors associated with 30‑day readmissions among patients with diabetes.",
    stack: ["Python", "pandas", "Tableau"], repo: gh("DiabeticCare"),
    live: { label: "Dashboard", url: "https://public.tableau.com/app/profile/shobhit.real/viz/G-15_DiabeticCare_17773552740700/Dashboard1" }, preview: preview("diabeticcare"),
  },
  {
    name: "Credit risk analysis", category: "Financial analytics", year: "2026", role: "Data and quality lead, with a team.",
    line: "Explored default patterns across 32,584 loan records and translated the findings into an interactive dashboard.",
    stack: ["Google Sheets", "Data cleaning", "Pivot tables"], repo: gh("DVA_PROJECT"), preview: preview("credit-risk"),
  },
  {
    name: "RachKart", category: "Online store", year: "2025", role: "19 of the 29 commits are mine.",
    line: "An online store with sign-in, protected routes, a cart and product filters, on a REST API and a relational database.",
    stack: ["React", "Express", "Prisma", "Tailwind CSS"], repo: gh("RachKart"), live: { label: "Live demo", url: "https://rach-kart.vercel.app" }, preview: preview("rachkart"),
  },
  {
    name: "TaskMaster", category: "Productivity app", year: "2025", role: "Personal project.",
    line: "Tasks with priorities and due dates, a Pomodoro timer and reminders, all stored in the browser.",
    stack: ["React 19", "React Router", "Vite"], repo: gh("Productivity-Management-App"), live: { label: "Live demo", url: "https://productivit-management-app.vercel.app" }, preview: preview("taskmaster"),
  },
];

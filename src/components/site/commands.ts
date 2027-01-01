import { projectIndex } from "@/content/project-index";
import { sections, site } from "@/content/site";

export interface Command { id: string; label: string; hint: string; keywords: string; href?: string; action?: "email" }

export const commands: Command[] = [
  ...projectIndex.map((p) => ({ id: p.slug, label: p.name, hint: "Case study", keywords: `${p.line} ${p.stack.join(" ")}`, href: `/work/${p.slug}` })),
  ...sections.map((s) => ({ id: s.id, label: s.label, hint: "Section", keywords: "go to jump home", href: `/#${s.id}` })),
  { id: "overview", label: "One-page overview", hint: "Page", keywords: "resume cv recruiter summary print", href: "/overview" },
  { id: "github", label: "GitHub", hint: "Opens in a new tab", keywords: "code repositories source", href: site.github },
  { id: "linkedin", label: "LinkedIn", hint: "Opens in a new tab", keywords: "profile connect", href: site.linkedin },
  ...(site.resume ? [{ id: "resume", label: "Résumé", hint: "PDF", keywords: "resume cv download", href: site.resume }] : []),
  { id: "email", label: "Copy email address", hint: site.email, keywords: "contact mail message hire", action: "email" },
];

/** Every word must match somewhere; label matches rank first. */
export function searchCommands(query: string, list = commands): Command[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return list;
  return list
    .map((c) => {
      const label = c.label.toLowerCase();
      const all = `${label} ${c.hint} ${c.keywords}`.toLowerCase();
      if (!words.every((w) => all.includes(w))) return { c, score: -1 };
      return { c, score: words.reduce((a, w) => a + (label.startsWith(w) ? 3 : label.includes(w) ? 2 : 1), 0) };
    })
    .filter((r) => r.score >= 0)
    .sort((a, b) => b.score - a.score)
    .map((r) => r.c);
}

import { createHighlighter } from "shiki";
import excerpts from "@/content/generated/excerpts.json";

export type Excerpt = (typeof excerpts)[keyof typeof excerpts];
export const getExcerpt = (id: string) => (excerpts as Record<string, Excerpt>)[id];

const highlighter = createHighlighter({ themes: ["github-dark-default"], langs: ["sql", "ts", "python", "js"] });

/** Highlighted at build time: visitors download markup, not a highlighter. */
export async function highlight(e: Excerpt) {
  const h = await highlighter;
  return h.codeToHtml(e.code, { lang: e.lang, theme: "github-dark-default" });
}

import type { Metadata } from "next";
import { Guard } from "@/components/site/guard";
import { projectIndex } from "@/content/project-index";
import { projectBySlug } from "@/content/projects";
import { site, siteUrl } from "@/content/site";
import { validateContent } from "@/content/validate";
import { About } from "@/features/home/about";
import { Archive } from "@/features/home/archive";
import { Education, Experience } from "@/features/home/experience";
import { Finale } from "@/features/home/finale";
import { Hero } from "@/features/home/hero";
import { Skills } from "@/features/home/skills";
import { Work, type WorkItem } from "@/features/home/work";

export const metadata: Metadata = { alternates: { canonical: "/" } };

validateContent();
if (process.env.NODE_ENV === "production" && siteUrl.includes("localhost"))
  console.warn("NEXT_PUBLIC_SITE_URL is not set: canonical links, the sitemap and social images point at localhost.");

/** Pictures of light interfaces are turned down a little, so the room stays dark. */
const BRIGHT: Record<string, number> = { churnsense: 0.78, proposalpilot: 1.25, edutrack: 1.12, pulse: 1.12 };
const work: WorkItem[] = projectIndex.map((p) => ({ ...p, shot: projectBySlug(p.slug)!.shots[0], bright: BRIGHT[p.slug] ?? 1 }));

const person = {
  "@context": "https://schema.org", "@type": "Person", name: site.name, url: siteUrl, description: site.description,
  sameAs: [site.github, site.linkedin], jobTitle: "Full-stack developer",
  affiliation: { "@type": "CollegeOrUniversity", name: "Newton School of Technology, Rishihood University" },
};

export default function Home() {
  return (
    <main id="main" tabIndex={-1}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(person) }} />
      <Guard name="Introduction"><Hero /></Guard>
      <Guard name="About"><About /></Guard>
      <Guard name="Work"><Work items={work} /></Guard>
      <Guard name="Skills"><Skills /></Guard>
      <Guard name="Experience"><Experience /></Guard>
      <Guard name="Education"><Education /></Guard>
      <Guard name="Archive"><Archive /></Guard>
      <Guard name="Contact"><Finale /></Guard>
    </main>
  );
}

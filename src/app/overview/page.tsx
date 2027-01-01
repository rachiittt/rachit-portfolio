import type { Metadata } from "next";
import { CopyEmail } from "@/components/site/copy-email";
import { Arrow } from "@/components/site/icons";
import { TransitionLink } from "@/components/site/navigation";
import { PrintButton } from "@/components/site/print-button";
import { archive } from "@/content/archive";
import { projects } from "@/content/projects";
import { site } from "@/content/site";
import { layers, skills } from "@/content/skills";
import { timeline } from "@/content/timeline";

export const metadata: Metadata = {
  title: "One-page overview",
  description: `${site.name}: six projects, experience, education, skills and contact details on one page.`,
  alternates: { canonical: "/overview" },
  openGraph: { title: `${site.name}: one-page overview`, description: "Six projects, experience, education, skills and contact details on one page.", url: "/overview", images: ["/og.png"] },
};

const short = (url: string) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

const Times = ({ kind }: { kind: "Work" | "Education" }) => (
  <ul className="overview-list">
    {timeline.filter((t) => t.kind === kind).map((t) => (
      <li key={t.org}>
        <div className="overview-row"><h3>{kind === "Work" ? `${t.title}, ${t.org}` : t.title}</h3><p className="muted tabular-nums">{t.from} – {t.to}</p></div>
        {kind === "Education" && <p>{t.org}</p>}
        {t.place && <p>{t.place}</p>}
        {t.body && <p className="muted">{t.body}</p>}
      </li>
    ))}
  </ul>
);

export default function Overview() {
  return (
    <main id="main" tabIndex={-1} className="overview" data-scene="base">
      <header>
        <h1 className="display">{site.name}</h1>
        <p className="lead">{site.role}. {site.intro}</p>
        <p className="muted">{site.availability} Computer science student, graduating in 2028.</p>
        <div className="overview-actions no-print">
          {site.resume && <a className="button" href={site.resume} download>Résumé (PDF)</a>}
          <CopyEmail className="button button-quiet" /><PrintButton />
        </div>
        <p className="overview-contact">
          <a className="link" href={`mailto:${site.email}`}>{site.email}</a>
          <a className="link" href={site.github} target="_blank" rel="noreferrer">{short(site.github)}</a>
          <a className="link" href={site.linkedin} target="_blank" rel="noreferrer" data-print-url={short(site.linkedin)}>LinkedIn</a>
          {site.profiles.map((p) => <a key={p.url} className="link" href={p.url} target="_blank" rel="noreferrer">{p.label}</a>)}
        </p>
      </header>
      <section className="overview-grid" aria-labelledby="o-projects">
        <h2 id="o-projects">Projects</h2>
        <ul className="overview-list">
          {projects.map((p) => (
            <li key={p.slug}>
              <div className="overview-row">
                <h3><TransitionLink href={`/work/${p.slug}`}>{p.name}</TransitionLink></h3>
                <p className="overview-links"><a className="link" href={p.repo} target="_blank" rel="noreferrer" aria-label={`${p.name} source`} data-print-url={short(p.repo)}>Source <Arrow up /></a>{p.live && <a className="link no-print" href={p.live.url} target="_blank" rel="noreferrer" aria-label={`${p.name}: ${p.live.label}`}>{p.live.label} <Arrow up /></a>}</p>
              </div>
              <p>{p.blurb}</p>
              <p className="muted">{p.role.startsWith("Team of") ? p.role : `${p.ownership}, ${p.role[0].toLowerCase()}${p.role.slice(1)}`}. {p.stack.join(", ")}.</p>
            </li>
          ))}
        </ul>
      </section>
      <section className="overview-grid" aria-labelledby="o-work"><h2 id="o-work">Experience</h2><Times kind="Work" /></section>
      <section className="overview-grid" aria-labelledby="o-education"><h2 id="o-education">Education</h2><Times kind="Education" /></section>
      <section className="overview-grid" aria-labelledby="o-skills">
        <h2 id="o-skills">Skills</h2>
        <dl className="overview-skills">
          {layers.map((l) => <div key={l}><dt className="muted">{l}</dt><dd>{skills.filter((s) => s.layer === l).map((s) => s.name).join(", ")}</dd></div>)}
        </dl>
      </section>
      <section className="overview-grid" aria-labelledby="o-also">
        <h2 id="o-also">Also built</h2>
        <p>{archive.map((a, i) => <span key={a.name}>{i > 0 && ", "}{a.repo ? <a className="underline underline-offset-2" href={a.repo} target="_blank" rel="noreferrer">{a.name}</a> : a.name}</span>)}.</p>
      </section>
    </main>
  );
}

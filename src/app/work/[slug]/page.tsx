import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Arrow } from "@/components/site/icons";
import { TransitionLink } from "@/components/site/navigation";
import { Rise } from "@/components/site/rise";
import { projectBySlug, projects } from "@/content/projects";
import { siteUrl } from "@/content/site";
import { Architecture } from "@/features/case-study/architecture";
import { Demo } from "@/features/demos/demo";
import { getExcerpt, highlight } from "@/lib/highlight";

export const dynamicParams = false;
export const generateStaticParams = () => projects.map((p) => ({ slug: p.slug }));

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const p = projectBySlug((await params).slug);
  if (!p) return {};
  return { title: p.name, description: p.summary, alternates: { canonical: `/work/${p.slug}` }, openGraph: { title: `${p.name}: ${p.line}`, description: p.summary, url: `/work/${p.slug}`, type: "article", images: ["/og.png"] } };
}

export default async function CaseStudy({ params }: Params) {
  const p = projectBySlug((await params).slug);
  if (!p) notFound();
  const next = projects[(projects.indexOf(p) + 1) % projects.length];
  const code = await Promise.all(p.code.map(async (c) => ({ ...c, source: getExcerpt(c.excerpt), html: await highlight(getExcerpt(c.excerpt)) })));
  const [hero, ...more] = p.shots;
  const ld = { "@context": "https://schema.org", "@type": "SoftwareSourceCode", name: p.name, description: p.summary, codeRepository: p.repo, url: `${siteUrl}/work/${p.slug}`, programmingLanguage: p.stack[0] };

  return (
    <main id="main" tabIndex={-1}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />

      <section className="scene case-hero" data-scene="base" data-surface-page data-accent={p.accent} aria-label={p.name}>
        <p className="muted">{p.category}</p>
        <h1 className="case-title"><Rise lines={[p.name]} /></h1>
        <div className="case-lead">
          <p className="case-line title">{p.line}</p>
          <div>
            <p className="muted">{p.role.startsWith("Team of") ? p.role : `${p.ownership}. ${p.role}`}. {p.period}.</p>
            <p className="case-actions">
              <a className="link" href={p.repo} target="_blank" rel="noreferrer">Source <Arrow up /></a>
              {p.live && <a className="link" href={p.live.url} target="_blank" rel="noreferrer">{p.live.label} <Arrow up /></a>}
              <a className="link" href="#demo">{p.demo}</a>
            </p>
          </div>
        </div>
        <figure className="case-shot">
          <Image src={hero.src} alt={hero.alt} width={hero.width} height={hero.height} sizes="(min-width: 60rem) 90vw, 94vw" priority />
          <figcaption className="muted small">{hero.caption}</figcaption>
        </figure>
        <div className="case-facts">
          <p className="lead">{p.summary}</p>
          <dl>
            <div><dt>My part</dt><dd>{p.role}</dd></div>
            <div><dt>Built with</dt><dd>{p.stack.join(", ")}</dd></div>
          </dl>
        </div>
      </section>

      <section className="scene case-body" data-scene="base" aria-label="Problem and role">
        <div className="case-split">
          <h2 className="case-h">The problem</h2>
          <div className="case-prose lead">{p.problem.map((t) => <p key={t}>{t}</p>)}</div>
        </div>
        <div className="case-split">
          <h2 className="case-h">Who it is for</h2>
          <p className="case-prose">{p.users}</p>
        </div>
        <div className="case-split">
          <h2 className="case-h">My part</h2>
          <p className="case-prose">{p.contribution}</p>
        </div>
      </section>

      <section id="demo" className="scene case-body" data-scene="base" aria-label="Demo">
        <h2 className="display">{p.demo}</h2>
        <div className="demo-panel mt-10"><Demo slug={p.slug} /></div>
      </section>

      <section className="scene case-body" data-scene="base" aria-label="Architecture">
        <div className="case-split case-split-wide">
          <h2 className="case-h">How it fits together</h2>
          <p className="case-prose lead">{p.architecture.intro}</p>
        </div>
        <Architecture data={p.architecture} name={p.name} />
      </section>

      <section className="scene case-body" data-scene="base" aria-label="Decisions">
        <div className="case-split">
          <h2 className="case-h">Choices and what they cost</h2>
          <dl className="case-choices">{p.choices.map((c) => <div key={c.title}><dt className="title">{c.title}</dt><dd className="muted mt-3">{c.body}</dd></div>)}</dl>
        </div>
        <div className="case-split">
          <h2 className="case-h">Why I built it this way</h2>
          <div>{p.why.map((w) => <details key={w.question} className="case-details"><summary className="title">{w.question}</summary><p>{w.answer}</p></details>)}</div>
        </div>
        {p.broke.length > 0 && (
          <div className="case-split">
            <h2 className="case-h">What broke, and the fix</h2>
            <div>{p.broke.map((b) => <details key={b.problem} className="case-details"><summary className="lead">{b.problem}</summary><p>{b.fix}</p><p className="mt-3"><a className="link small" href={b.source.url} target="_blank" rel="noreferrer">{b.source.label} <Arrow up /></a></p></details>)}</div>
          </div>
        )}
      </section>

      <section className="scene case-body" data-scene="base" aria-label="Code">
        <h2 className="display">The key code</h2>
        {code.map((c) => (
          <article key={c.title} className="case-code">
            <div><h3 className="title">{c.title}</h3><p className="muted mt-3">{c.body}</p>
              <p className="mt-4"><a className="link small" href={c.source.url} target="_blank" rel="noreferrer"><span className="mono">{c.source.file.split("/").at(-1)}</span> lines {c.source.startLine} to {c.source.endLine} <Arrow up /></a></p></div>
            <div className="code-frame" dangerouslySetInnerHTML={{ __html: c.html }} />
          </article>
        ))}
      </section>

      <section className="scene case-body" data-scene="base" aria-label="Results">
        <dl className="case-results">{p.results.map((r) => <div key={r.label}><dd className="display">{r.value}</dd><dt>{r.label}</dt></div>)}</dl>
        <div className="case-split">
          <h2 className="case-h">What was checked, and by whom</h2>
          <div className="case-table-wrap">
            <table className="case-table">
              <thead><tr><th scope="col">Claim</th><th scope="col">Status</th><th scope="col">Where it comes from</th></tr></thead>
              <tbody>{p.verification.map((v) => <tr key={v.claim}><td>{v.claim}</td><td data-unverified={v.status === "Not verified"}>{v.status}</td><td className="muted">{v.source}</td></tr>)}</tbody>
            </table>
          </div>
        </div>
        <div className="case-split">
          <h2 className="case-h">Where it falls short</h2>
          <ul className="case-list">{p.limitations.map((l) => <li key={l}>{l}</li>)}</ul>
        </div>
        <div className="case-split">
          <h2 className="case-h">What I would do next</h2>
          <ul className="case-list">{p.next.map((l) => <li key={l}>{l}</li>)}</ul>
        </div>
        {more.length > 0 && <div className="case-gallery">{more.map((s) => <figure key={s.src}><Image src={s.src} alt={s.alt} width={s.width} height={s.height} sizes="(min-width: 60rem) 46vw, 94vw" /><figcaption className="muted small mt-3">{s.caption}</figcaption></figure>)}</div>}
      </section>

      <section className="scene case-next" data-scene="base" aria-label="Next project">
        <TransitionLink href={`/work/${next.slug}`} mediaId="next-picture">
          <span className="case-next-words"><span className="muted">Next project</span><span className="work-name">{next.name}</span><span className="lead">{next.line}</span></span>
          <Image id="next-picture" src={next.shots[0].src} alt="" width={next.shots[0].width} height={next.shots[0].height} sizes="(min-width: 60rem) 56vw, 94vw" />
        </TransitionLink>
        <p className="mt-10 flex gap-6"><TransitionLink className="link" href={`/#work-${p.slug}`}>Back to all projects</TransitionLink><TransitionLink className="link" href="/#contact">Contact</TransitionLink></p>
      </section>
    </main>
  );
}

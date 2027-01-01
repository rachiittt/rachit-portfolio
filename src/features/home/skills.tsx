"use client";
import { useEffect, useId, useState, type KeyboardEvent } from "react";
import { Arrow } from "@/components/site/icons";
import { TransitionLink } from "@/components/site/navigation";
import { Rise } from "@/components/site/rise";
import { projectIndex } from "@/content/project-index";
import { layers, skills } from "@/content/skills";
import { timeline } from "@/content/timeline";
import { tintRoom } from "@/surface/store";

const groups = layers.map((layer) => ({ layer, items: skills.filter((s) => s.layer === layer) }));
const project = (name: string) => projectIndex.find((p) => p.name === name);

/**
 * Every technology is a question: where did you use it? Choosing one answers with the
 * project and what was done there. Without scripting every answer is simply on the page.
 */
export function Skills() {
  const [at, setAt] = useState("PostgreSQL and SQL");
  const id = useId();
  useEffect(() => () => tintRoom(null), []);

  const choose = (name: string) => {
    setAt(name);
    // The room takes the colour of the project for a moment.
    tintRoom(project(skills.find((s) => s.name === name)!.evidence[0].project)?.accent ?? null);
  };
  const onKey = (e: KeyboardEvent<HTMLButtonElement>, names: string[], i: number) => {
    const n = names.length;
    const to = e.key === "ArrowDown" || e.key === "ArrowRight" ? (i + 1) % n : e.key === "ArrowUp" || e.key === "ArrowLeft" ? (i + n - 1) % n : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1;
    if (to < 0) return;
    e.preventDefault();
    choose(names[to]);
    (e.currentTarget.parentElement!.children[to] as HTMLElement).focus();
  };

  return (
    <section id="skills" className="scene skills" data-scene="base" aria-label="Skills">
      <h2 className="display"><Rise lines={["What I work with,", "and where I used it"]} /></h2>
      <div className="skills-grid">
        {groups.map(({ layer, items }, g) => {
          const names = items.map((s) => s.name), mine = names.includes(at);
          return (
            <div key={layer} className="skill-group">
              <h3 className="skill-layer" id={`${id}-${g}`}>{layer}</h3>
              <div className="skill-names js-only" role="group" aria-labelledby={`${id}-${g}`}>
                {names.map((name, i) => (
                  <button key={name} type="button" aria-expanded={name === at} aria-controls={`${id}-${g}-${i}`}
                    tabIndex={name === at || (!mine && i === 0) ? 0 : -1} onClick={() => choose(name)} onKeyDown={(e) => onKey(e, names, i)}>{name}</button>
                ))}
              </div>
              {items.map((s, i) => (
                <div key={s.name} id={`${id}-${g}-${i}`} className="skill-panel" data-on={s.name === at}>
                  <h4 className="title">{s.name}</h4>
                  <p className="muted">{s.concepts.join(", ")}</p>
                  <ul>
                    {s.evidence.map((e) => {
                      const p = project(e.project);
                      return (
                        <li key={e.project}>
                          <p><strong>{e.project}</strong>. {e.did}.</p>
                          <p className="skill-links">
                            {p && <TransitionLink className="link" href={`/work/${p.slug}`} aria-label={`${e.project} case study`}>Case study <Arrow /></TransitionLink>}
                            {timeline.some((t) => t.org === e.project) && <a className="link" href="#experience" aria-label={`${e.project} under Experience`}>Experience <Arrow /></a>}
                            {e.url && <a className="link" href={e.url} target="_blank" rel="noreferrer" aria-label={`${s.name} in ${e.project}, code`}>Code <Arrow up /></a>}
                          </p>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </section>
  );
}

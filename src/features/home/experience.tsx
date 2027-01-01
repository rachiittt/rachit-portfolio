import { Rise } from "@/components/site/rise";
import { timeline } from "@/content/timeline";

export function Experience() {
  return (
    <section id="experience" className="scene experience" data-scene="base" aria-label="Experience">
      <h2 className="display"><Rise lines={["Experience"]} /></h2>
      <ol>
        {timeline.filter((t) => t.kind === "Work").map((t) => (
          <li key={t.org} className="time">
            <p className="muted tabular-nums">{t.from} – {t.to}</p>
            <div>
              <h3 className="time-org"><Rise lines={[t.org]} /></h3>
              <p className="lead mt-3">{t.title}{t.place && <span className="muted">. {t.place}</span>}</p>
              {t.body && <p className="time-body">{t.body}</p>}
              {t.tags && <ul className="time-tags" aria-label="Skills used">{t.tags.map((x) => <li key={x}>{x}</li>)}</ul>}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function Education() {
  return (
    <section id="education" className="scene education" data-scene="base" aria-label="Education">
      {timeline.filter((t) => t.kind === "Education").map((t) => {
        const [school, ...rest] = t.org.split(", ");
        return (
          <div key={t.org} className="education-grid">
            <h2 className="education-school"><Rise lines={[school]} /></h2>
            <div>
              <p className="lead">{t.title}</p>
              <p className="muted">{rest.join(", ")}. {t.from} – {t.to}</p>
              <p className="time-body">{t.body}</p>
            </div>
          </div>
        );
      })}
    </section>
  );
}

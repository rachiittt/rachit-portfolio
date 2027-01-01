import { Arrow } from "@/components/site/icons";
import { TransitionLink } from "@/components/site/navigation";
import { site } from "@/content/site";

export function Hero() {
  const [first, last] = site.name.split(" ");
  return (
    <section id="top" className="scene hero" data-scene="base" data-surface-hero aria-label="Introduction">
      <h1 className="hero-name" data-surface-name aria-label={site.name}><span>{first}</span><span>{last}</span></h1>
      <div className="hero-foot">
        <p className="hero-intro">{site.role}. {site.intro} <span className="muted">{site.seeking}</span></p>
        <div className="hero-links">
          <TransitionLink href="/#work" className="button">See the work <Arrow /></TransitionLink>
          <TransitionLink href="/overview" className="link">Overview</TransitionLink>
          {site.resume && <a href={site.resume} download className="link">Résumé</a>}
          <TransitionLink href="/#contact" className="link">Contact</TransitionLink>
        </div>
      </div>
    </section>
  );
}

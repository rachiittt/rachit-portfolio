import type { CSSProperties } from "react";
import { site } from "@/content/site";

export function About() {
  return (
    <section id="about" className="scene about" data-scene="base" aria-label="About">
      <h2 className="about-line">{site.line.split(" ").map((w, i) => <span key={i} style={{ "--i": i } as CSSProperties}>{w} </span>)}</h2>
      <p className="about-more lead">{site.about}</p>
    </section>
  );
}

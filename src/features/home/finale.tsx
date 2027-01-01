"use client";
import { useRef, type CSSProperties } from "react";
import { Anchor } from "@/components/site/anchor";
import { CopyEmail } from "@/components/site/copy-email";
import { Arrow } from "@/components/site/icons";
import { TransitionLink } from "@/components/site/navigation";
import { site } from "@/content/site";
import { useReducedMotion } from "@/hooks/use-media";
import { useKeepPlace } from "@/lib/keep-place";
import { useSceneProgress } from "@/lib/scene-progress";

const Word = ({ i, children }: { i: number; children: string }) => <span className="finale-clip" data-word><span className="finale-word" style={{ "--i": i } as CSSProperties}>{children}</span></span>;

export function Finale() {
  const ref = useRef<HTMLElement>(null);
  useSceneProgress(ref, useReducedMotion());
  useKeepPlace();
  return (
    <section ref={ref} id="contact" data-scene="base" data-surface-finale className="scene finale" aria-label="Contact">
      <span id="finale-assemble" className="finale-marker" aria-hidden="true" />
      <div className="finale-stage">
        <Anchor formation="field" avoid className="inset-0" />
        <Anchor formation="monogram" trigger="#finale-assemble" className="finale-mark" />
        <h2 className="finale-title" aria-label="Let’s build something.">
          <span aria-hidden="true"><Word i={0}>Let’s</Word><Word i={1}>build</Word></span>
          <span aria-hidden="true"><Word i={2}>something.</Word></span>
        </h2>
        <div className="finale-bar" data-exclude>
          <p className="finale-talk"><span className="finale-clip"><span className="finale-second">Hiring for 2027? Let’s talk.</span></span></p>
          <p className="max-w-[34ch]">{site.availability}</p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <a className="button" href={`mailto:${site.email}`}>Write to me <Arrow /></a>
            <CopyEmail className="link" />
            <a className="link" href={site.github} target="_blank" rel="noreferrer">GitHub <Arrow up /></a>
            <a className="link" href={site.linkedin} target="_blank" rel="noreferrer">LinkedIn <Arrow up /></a>
            {site.resume && <a className="link" href={site.resume} download>Résumé</a>}
            <TransitionLink className="link" href="/overview">Overview</TransitionLink>
            <a className="link" href="#top">Back to top</a>
          </div>
        </div>
      </div>
    </section>
  );
}

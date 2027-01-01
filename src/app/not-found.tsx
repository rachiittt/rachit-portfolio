import type { Metadata } from "next";
import { Arrow } from "@/components/site/icons";
import { TransitionLink } from "@/components/site/navigation";

export const metadata: Metadata = { title: "Page not found", robots: { index: false } };

export default function NotFound() {
  return (
    <main id="main" tabIndex={-1}>
      <section className="scene lost" data-scene="base" data-surface-page data-accent="#3f63ff" aria-label="Page not found">
        <h1 className="display">Nothing here.</h1>
        <p className="lead muted mt-4 max-w-[40ch]">The address may have changed, or there may be a typo in it.</p>
        <p className="mt-7 flex flex-wrap items-center gap-6"><TransitionLink href="/" className="button">Go to the start <Arrow /></TransitionLink><TransitionLink href="/#work" className="link">See the projects</TransitionLink></p>
      </section>
    </main>
  );
}

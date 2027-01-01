"use client";
import dynamic from "next/dynamic";
import { Component, type ComponentType, type ReactNode } from "react";
import type { Slug } from "@/types/content";

const loading = () => <><p className="muted js-only" role="status">Loading the demo…</p><noscript>The demo needs JavaScript. Everything else on this page works without it.</noscript></>;
const demos: Record<Slug, ComponentType> = {
  pharmatrack: dynamic(() => import("./pharmatrack-demo"), { ssr: false, loading }),
  pulse: dynamic(() => import("./pulse-demo"), { ssr: false, loading }),
  edutrack: dynamic(() => import("./edutrack-demo"), { ssr: false, loading }),
  "fraud-triage": dynamic(() => import("./fraud-demo"), { ssr: false, loading }),
  churnsense: dynamic(() => import("./churn-demo"), { ssr: false, loading }),
  proposalpilot: dynamic(() => import("./proposal-demo"), { ssr: false, loading }),
};

/** A demo that fails to load or crashes must not take the page with it. */
class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return <div role="alert"><p>This demo stopped working. The rest of the page is fine.</p><button type="button" className="button mt-4" onClick={() => location.reload()}>Reload the page</button></div>;
  }
}

export function Demo({ slug }: { slug: Slug }) {
  const View = demos[slug];
  return <Boundary key={slug}><View /></Boundary>;
}

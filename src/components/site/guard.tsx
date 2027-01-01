"use client";
import { Component, type ReactNode } from "react";
import { site } from "@/content/site";

/** Keeps one broken part from taking the page with it. Without a name it fails silently, for parts nobody would miss. */
export class Guard extends Component<{ name?: string; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    if (!this.props.name) return null;
    return (
      <section data-scene="base" className="scene guard" role="alert">
        <p className="lead">The “{this.props.name}” section failed to load. The rest of the page still works.</p>
        <p className="mt-4 flex flex-wrap gap-6"><a className="link" href="/overview">One-page overview</a><a className="link" href={`mailto:${site.email}`}>Email</a></p>
      </section>
    );
  }
}

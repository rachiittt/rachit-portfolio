"use client";
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main id="main" tabIndex={-1} className="overview">
      <h1 className="display">Something broke on this page.</h1>
      <p className="lead muted mt-4">Try again. If it keeps happening, the overview page has everything important.</p>
      <p className="mt-7 flex gap-4"><button type="button" className="button" onClick={reset}>Try again</button><a className="button button-quiet" href="/overview">Open the overview</a></p>
    </main>
  );
}

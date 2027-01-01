"use client";
import { useState } from "react";
import type { Project } from "@/types/content";

/** Pick a flow, step through it, and see which parts of the system take part. */
export function Architecture({ data, name }: { data: Project["architecture"]; name: string }) {
  const [flowId, setFlow] = useState(data.flows[0].id);
  const [step, setStep] = useState(0);
  const flow = data.flows.find((f) => f.id === flowId)!;
  // Stretch the layout to the box, whatever range the content file uses.
  const xs = data.nodes.map((n) => n.x), ys = data.nodes.map((n) => n.y);
  const fit = (v: number, all: number[]) => { const lo = Math.min(...all), hi = Math.max(...all); return hi === lo ? 50 : ((v - lo) / (hi - lo)) * 100; };
  const nodes = data.nodes.map((n) => ({ ...n, x: fit(n.x, xs), y: fit(n.y, ys) }));
  const at = (id: string) => nodes.find((n) => n.id === id)!;
  const active = at(flow.steps[step].node);
  const visited = new Set(flow.steps.slice(0, step + 1).map((s) => s.node));
  const points = flow.steps.map((s) => at(s.node));
  return (
    <div className="arch">
      <div className="arch-flows" role="group" aria-label="Choose a flow">
        {data.flows.map((f) => <button key={f.id} type="button" aria-pressed={f.id === flowId} onClick={() => { setFlow(f.id); setStep(0); }}>{f.label}</button>)}
      </div>
      <div className="arch-map" role="group" aria-label={`Parts of ${name}`}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {points.slice(1).map((p, i) => { const a = points[i]; return <path key={i} data-on={i < step} d={`M${a.x} ${a.y}L${p.x} ${p.y}`} vectorEffect="non-scaling-stroke" />; })}
        </svg>
        {nodes.map((n) => {
          const first = flow.steps.findIndex((s) => s.node === n.id);
          return (
            <button key={n.id} type="button" style={{ "--x": n.x, "--y": n.y } as React.CSSProperties} data-state={n.id === active.id ? "now" : visited.has(n.id) ? "seen" : first < 0 ? "idle" : "next"}
              disabled={first < 0} onClick={() => setStep(flow.steps.findLastIndex((s, i) => s.node === n.id && i <= Math.max(step, first)))}>{n.label}</button>
          );
        })}
      </div>
      <div className="arch-detail">
        <div aria-live="polite">
          <p className="muted small">Step {step + 1} of {flow.steps.length}</p>
          <h3 className="title mt-1">{active.label}</h3>
          <p className="lead mt-3">{flow.steps[step].text}</p>
          <p className="muted mt-3 max-w-[60ch]">{active.note}</p>
        </div>
        <div className="flex gap-3">
          <button type="button" className="button button-quiet" onClick={() => setStep(step - 1)} disabled={step === 0}>Back</button>
          <button type="button" className="button" onClick={() => setStep((step + 1) % flow.steps.length)}>{step === flow.steps.length - 1 ? "Start again" : "Next step"}</button>
        </div>
      </div>
    </div>
  );
}

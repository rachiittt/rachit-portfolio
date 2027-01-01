"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { createMonitor, recordCheck, type Monitor } from "@/lib/sim/health";
import { Note, Slider } from "./parts";

const TICK = 950;
type Entry = { n: number; text: string; tone: "good" | "bad" | "plain" };

export default function PulseDemo() {
  const [monitor, setMonitor] = useState<Monitor>(() => {
    let m = createMonitor(3);
    for (let i = 0; i < 24; i++) m = recordCheck(m, true, 80 + ((i * 37) % 60));
    return m;
  });
  const [log, setLog] = useState<Entry[]>([]);
  const [siteUp, setSiteUp] = useState(true);
  const [running, setRunning] = useState(true);
  const root = useRef<HTMLDivElement>(null);
  const visible = useRef(true);
  const live = useRef({ monitor, siteUp, blip: false });
  useEffect(() => { live.current.siteUp = siteUp; }, [siteUp]);

  const probe = useCallback(() => {
    const s = live.current;
    const ok = s.siteUp && !s.blip;
    s.blip = false;
    const before = s.monitor;
    const n = (before.checks.at(-1)?.n ?? 0) + 1;
    const after = recordCheck(before, ok, ok ? 80 + ((n * 37) % 60) : 0);
    s.monitor = after;
    setMonitor(after);
    const opened = after.incidents.length > before.incidents.length;
    const resolved = before.health.status === "down" && after.health.status === "up";
    const add = (text: string, tone: Entry["tone"]) => setLog((l) => [{ n, text, tone }, ...l].slice(0, 6));
    if (opened) add(`Incident opened. Dated from check ${after.incidents.at(-1)!.startedAt}, the first failure. One alert sent.`, "bad");
    else if (resolved) add("One success. Incident resolved.", "good");
    else if (!ok && after.health.status !== "down") add(`Failed, ${after.health.consecutiveFailures} of ${after.threshold}. Nobody is woken up yet.`, "plain");
    else if (ok && before.health.consecutiveFailures > 0) add("Recovered before the threshold. No incident.", "good");
  }, []);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => { visible.current = e.isIntersecting; });
    io.observe(el);
    const id = setInterval(() => { if (running && visible.current && !document.hidden) probe(); }, TICK);
    return () => { io.disconnect(); clearInterval(id); };
  }, [probe, running]);

  const threshold = (t: number) => { live.current.monitor = { ...live.current.monitor, threshold: t }; setMonitor(live.current.monitor); };
  const down = monitor.health.status === "down";
  const fails = monitor.health.consecutiveFailures;
  return (
    <div ref={root} className="demo">
      <div className="pulse-top">
        <div>
          <p className="muted small">shop.example, checked every second here</p>
          <p className="display pulse-state" data-down={down}>{down ? "Down" : fails ? "Failing" : "Up"}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button type="button" className="button" onClick={() => setSiteUp((v) => !v)}>{siteUp ? "Take the site down" : "Bring it back"}</button>
          <button type="button" className="button button-quiet" onClick={() => { live.current.blip = true; }} disabled={!siteUp || !running}>Drop one check</button>
          <button type="button" className="button button-quiet" onClick={() => setRunning((v) => !v)}>{running ? "Pause" : "Resume"}</button>
        </div>
      </div>
      <div className="pulse-bars" role="img" aria-label={`Last ${monitor.checks.length} checks, ${monitor.checks.filter((c) => !c.ok).length} failed`}>
        {monitor.checks.map((c) => <i key={c.n} data-ok={c.ok} style={{ height: c.ok ? `${28 + c.latency * 0.36}%` : "100%" }} />)}
      </div>
      <div className="pulse-grid">
        <div>
          <Slider label="Failures in a row before an incident" min={1} max={10} value={monitor.threshold} onChange={threshold} />
          <div className="pulse-count" role="img" aria-label={`${Math.min(fails, monitor.threshold)} of ${monitor.threshold} failures`}>
            {Array.from({ length: monitor.threshold }, (_, i) => <i key={i} data-on={i < fails} />)}
          </div>
          <ol className="pulse-machine" aria-label="State machine">
            {(["Up", "Failing", "Down"] as const).map((s) => <li key={s} aria-current={(down ? "Down" : fails ? "Failing" : "Up") === s ? "step" : undefined}>{s}</li>)}
          </ol>
          <p className="muted small">Failures reach the threshold: opened. One success: resolved.</p>
        </div>
        <div className="demo-log" aria-live="polite">
          {log.length ? log.map((e) => <p key={e.n} data-tone={e.tone}><span className="mono muted">#{e.n}</span> {e.text}</p>) : <p className="muted">All quiet. Take the site down and watch how long it waits before raising an incident.</p>}
        </div>
      </div>
      <Note>Nothing is being pinged: the site and its failures are simulated. The decision comes from a direct port of Pulse’s nextHealth function, and is tested against the same rules.</Note>
    </div>
  );
}

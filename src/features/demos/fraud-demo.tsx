"use client";
import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { autoencoderScore, evaluateAt, fitGmm, gmmScore, makeData, trainAutoencoder, type Autoencoder } from "@/lib/sim/anomaly";
import { Note, Segmented, Slider } from "./parts";

const TRAIN = makeData(1, 320, 0);
const TEST = makeData(2, 240, 24);
const GRID = 84;
const VIEW = 1.12;
const MODELS = [{ id: "gmm", label: "Gaussian mixture" }, { id: "ae", label: "Autoencoder" }] as const;

export default function FraudDemo() {
  const [model, setModel] = useState<"gmm" | "ae">("gmm");
  const [k, setK] = useState(6);
  const [percentile, setPercentile] = useState(97);
  const [net, setNet] = useState<Autoencoder | null>(null);
  const [probe, setProbe] = useState<{ x: number; y: number } | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  // The network is trained in the browser the first time someone asks for it.
  useEffect(() => {
    if (model !== "ae" || net) return;
    const id = setTimeout(() => setNet(trainAutoencoder(TRAIN)), 30);
    return () => clearTimeout(id);
  }, [model, net]);

  const score = useMemo(() => (model === "ae" ? (net ? autoencoderScore(net) : null) : gmmScore(fitGmm(TRAIN, k))), [model, net, k]);
  const field = useMemo(() => {
    if (!score) return null;
    const f = new Float32Array(GRID * GRID);
    for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) f[j * GRID + i] = score((((i + 0.5) / GRID) * 2 - 1) * VIEW, (1 - ((j + 0.5) / GRID) * 2) * VIEW);
    return f;
  }, [score]);
  const sorted = useMemo(() => (score ? TRAIN.map((p) => score(p.x, p.y)).sort((a, b) => a - b) : []), [score]);
  const result = useMemo(() => (score ? evaluateAt(score, TRAIN, TEST, percentile) : null), [score, percentile]);

  useEffect(() => {
    const el = canvas.current;
    if (!el || !field || !result || !score) return;
    const draw = () => {
      const size = el.clientWidth;
      if (!size) return;
      const dpr = Math.min(devicePixelRatio || 1, 2);
      el.width = el.height = Math.round(size * dpr);
      const ctx = el.getContext("2d")!;
      const css = getComputedStyle(el);
      const get = (n: string) => css.getPropertyValue(n).trim();
      ctx.scale(dpr, dpr);
      ctx.fillStyle = get("--bg");
      ctx.fillRect(0, 0, size, size);
      const cell = size / GRID;
      const lo = sorted[0], span = result.threshold - lo || 1;
      ctx.fillStyle = get("--electric");
      for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) {
        const v = field[j * GRID + i];
        if (v <= result.threshold) {
          // Accepted region: darker blue where the model has seen the most.
          ctx.globalAlpha = 0.16 + 0.62 * Math.max(0, 1 - (v - lo) / span);
          ctx.fillRect(i * cell, j * cell, cell + 0.5, cell + 0.5);
        }
      }
      ctx.globalAlpha = 1;
      const X = (x: number) => ((x / VIEW + 1) / 2) * size, Y = (y: number) => ((1 - y / VIEW) / 2) * size;
      for (const p of TEST) {
        const flagged = score(p.x, p.y) > result.threshold;
        const x = X(p.x), y = Y(p.y);
        ctx.strokeStyle = ctx.fillStyle = get("--fg");
        if (p.fraud) {
          ctx.lineWidth = 2;
          ctx.strokeStyle = flagged ? get("--fg") : get("--bad");
          ctx.beginPath(); ctx.moveTo(x - 5, y - 5); ctx.lineTo(x + 5, y + 5); ctx.moveTo(x + 5, y - 5); ctx.lineTo(x - 5, y + 5); ctx.stroke();
        } else { ctx.globalAlpha = flagged ? 1 : 0.6; ctx.beginPath(); ctx.arc(x, y, 1.9, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
        if (flagged) { ctx.lineWidth = 1.4; ctx.strokeStyle = get("--fg"); ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.stroke(); }
      }
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(el);
    return () => ro.disconnect();
  }, [field, result, score, sorted]);

  const onMove = (e: PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setProbe({ x: (((e.clientX - r.left) / r.width) * 2 - 1) * VIEW, y: (1 - ((e.clientY - r.top) / r.height) * 2) * VIEW });
  };
  const rank = probe && score ? Math.round((sorted.filter((v) => v < score(probe.x, probe.y)).length / sorted.length) * 100) : null;
  const percent = (v: number) => `${Math.round(v * 100)}%`;

  return (
    <div className="demo">
      <div className="fraud-demo">
        <div>
          <canvas ref={canvas} className="fraud-canvas" role="img" aria-label={result ? `Scatter plot. ${result.caught} of 24 synthetic frauds flagged, ${result.falseAlarms} normal points flagged by mistake.` : "Scatter plot loading"} onPointerMove={onMove} onPointerLeave={() => setProbe(null)} />
          <p className="muted small mt-3 min-h-[2.9em]">{rank !== null ? `This spot is more surprising than ${rank}% of the normal points the model learned from.` : "Dots are normal, crosses are fraud. Shading is what the model accepts. A ring means flagged."}</p>
        </div>
        <div className="fraud-side">
          <Segmented label="Model" value={model} options={MODELS} onChange={setModel} />
          {model === "gmm" ? (
            <>
              <Slider label="Components" min={1} max={12} value={k} onChange={setK} />
              <p className="muted">Covers normal behaviour with {k === 1 ? "one soft ellipse" : `${k} soft ellipses`}, then scores a point by how unlikely it is: <span className="mono text-fg">−log p(x)</span>. With one, it cannot see that the middle of the arch is empty.</p>
            </>
          ) : (
            <p className="muted" role="status">{net ? <>Squeezes each point through a single number and tries to rebuild it. The score is what got lost: <span className="mono text-fg">‖x − x̂‖²</span>. Normal points sit on a curve it has learned. The rest rebuild badly.</> : "Training a small network in your browser…"}</p>
          )}
          <Slider label="Accept this share of normal behaviour" min={80} max={99.5} step={0.5} value={percentile} onChange={setPercentile} format={(v) => `${v}%`} />
          {result && (
            <dl className="fraud-out" aria-live="polite">
              <div><dt>Caught</dt><dd>{result.caught}<span className="muted"> of 24</span></dd></div>
              <div><dt>Missed</dt><dd>{result.missed}</dd></div>
              <div><dt>False alarms</dt><dd>{result.falseAlarms}</dd></div>
              <div><dt>Precision</dt><dd>{percent(result.precision)}</dd></div>
              <div><dt>Recall</dt><dd>{percent(result.recall)}</dd></div>
            </dl>
          )}
        </div>
      </div>
      <Note>Synthetic data with two invented features and far more fraud than real life, so the trade-off is easy to see. These numbers say nothing about the project’s results on real transactions, which are in the case study.</Note>
    </div>
  );
}

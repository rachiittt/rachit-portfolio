"use client";
import { useMemo, useState } from "react";
import { PLAYERS, runPipeline, type Player } from "@/lib/sim/churn";
import { Note, Segmented, Slider } from "./parts";

const OPTIONS = PLAYERS.map((p) => ({ id: p.name, label: `${p.name}, ${p.age}, ${p.genre}` }));

export default function ChurnDemo() {
  const [player, setPlayer] = useState<Player>(PLAYERS[0]);
  const r = useMemo(() => runPipeline(player), [player]);
  const set = (patch: Partial<Player>) => setPlayer((p) => ({ ...p, ...patch }));
  const pct = Math.round(r.probability * 100);
  return (
    <div className="demo">
      <Segmented label="Player" value={player.name} options={OPTIONS} onChange={(n) => setPlayer(PLAYERS.find((p) => p.name === n)!)} />
      <ol className="churn-flow">
        <li>
          <h3 className="title">Player</h3>
          <p className="muted small mt-1 mb-4">Level {player.level}, {player.difficulty.toLowerCase()} difficulty, {player.purchases ? "buys items" : "never buys items"}.</p>
          <Slider label="Sessions a week" min={0} max={20} value={player.sessions} onChange={(sessions) => set({ sessions })} />
          <Slider label="Minutes per session" min={10} max={180} step={5} value={player.avgSession} onChange={(avgSession) => set({ avgSession })} />
          <Slider label="Hours played" min={0} max={40} value={player.playtime} onChange={(playtime) => set({ playtime })} />
          <Slider label="Achievements" min={0} max={60} value={player.achievements} onChange={(achievements) => set({ achievements })} />
        </li>
        <li>
          <h3 className="title">Prediction</h3>
          <p className="churn-score display" aria-live="polite">{pct}%</p>
          <div className="churn-scale" aria-hidden="true"><i style={{ left: `${pct}%` }} /><b style={{ left: "40%" }}>40</b><b style={{ left: "70%" }}>70</b></div>
          <p className="mt-8">{r.risk[0] + r.risk.slice(1).toLowerCase()} risk.</p>
          <ul className="mt-3 space-y-1 muted">{r.flags.map((f) => <li key={f}>{f}</li>)}{r.good.map((g) => <li key={g}>{g}</li>)}{!r.flags.length && !r.good.length && <li>No rule fires for this player.</li>}</ul>
        </li>
        <li>
          <h3 className="title">Retrieval</h3>
          <p className="muted small mt-1 mb-4">“{r.query}”</p>
          <ul className="churn-hits">{r.strategies.map((s) => <li key={s.text}><span className="churn-bar" aria-hidden="true"><i style={{ width: `${Math.min(100, s.score * 200)}%` }} /></span>{s.text}<span className="sr-only"> Similarity {s.score.toFixed(2)}</span></li>)}</ul>
        </li>
        <li className="churn-plan">
          <h3 className="title">Plan</h3>
          <p className="lead mt-3">{r.priority === "Routine update" ? "Routine update. Nobody needs to act." : `Act within ${r.priority}.`}</p>
          <ol className="mt-4 list-decimal space-y-2 pl-5 small">{r.strategies.slice(0, 3).map((s) => <li key={s.text}>{s.text}</li>)}</ol>
        </li>
      </ol>
      <Note>Fictional players. The percentage comes from a hand-written formula standing in for the project’s trained Random Forest, so treat it as illustrative. Hours played only affects the written rules, not the percentage. The risk bands, text search and written rules are ported from the app, along the path it takes when no language model answers.</Note>
    </div>
  );
}

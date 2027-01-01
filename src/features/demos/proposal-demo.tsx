"use client";
import { useId, useState } from "react";
import { PLATFORMS, TONES, draft, read, type Platform, type Tone } from "@/lib/sim/proposal";
import { Note, Segmented } from "./parts";

const SAMPLES = [
  { id: "shop", label: "A bookshop", text: "Hi, I'm Meera. I run a small bookshop and need a dashboard for daily sales and low stock, built with React. Budget is $800-1200 and I would like it in 3 weeks." },
  { id: "app", label: "A mobile app", text: "This is Tomas from a running club. We want a mobile app on Android so members can log runs. 2 months, $4,000." },
  { id: "email", label: "A misread one", text: "Please maintain our email newsletter. No fixed budget." },
] as const;
const title = (s: string) => s[0].toUpperCase() + s.slice(1);

export default function ProposalDemo() {
  const [post, setPost] = useState<string>(SAMPLES[0].text);
  const [platform, setPlatform] = useState<Platform>("upwork");
  const [tone, setTone] = useState<Tone>("friendly");
  const id = useId();
  const found = read(post);
  const facts = [["Kind", found.type], ["Client", found.client], ["Budget", found.budget], ["Deadline", found.timeline], ["Words found", found.keywords.join(", ")]] as const;
  return (
    <div className="demo">
      <div className="pp-grid">
        <div className="pp-form">
          <Segmented label="Sample job post" value={SAMPLES.find((s) => s.text === post)?.id ?? "own"} options={SAMPLES} onChange={(v) => setPost(SAMPLES.find((s) => s.id === v)!.text)} />
          <div><label htmlFor={id} className="small muted">Job post, invented. Change it</label><textarea id={id} rows={5} value={post} maxLength={600} onChange={(e) => setPost(e.target.value)} /></div>
          <Segmented label="Platform" value={platform} options={PLATFORMS.map((p) => ({ id: p, label: title(p) }))} onChange={setPlatform} />
          <Segmented label="Tone" value={tone} options={TONES.map((t) => ({ id: t, label: title(t) }))} onChange={setTone} />
        </div>
        <div className="pp-out">
          <dl className="pp-found">{facts.map(([k, v]) => <div key={k}><dt className="muted small">{k}</dt><dd data-empty={!v}>{v || "Not found"}</dd></div>)}</dl>
          <div className="pp-draft" aria-live="polite">{draft(post, platform, tone).map((p) => <p key={p}>{p}</p>)}</div>
        </div>
      </div>
      <Note>This runs the project’s template engine, shortened to the parts that depend on the post. No language model is involved and nothing is sent. The third sample shows its weakness: “maintain” and “email” both contain “ai”.</Note>
    </div>
  );
}

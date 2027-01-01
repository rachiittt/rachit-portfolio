"use client";
import { useState } from "react";
import { ACTIONS, after, check, type ActionId, type Relation, type Role, type Verdict, type World } from "@/lib/sim/roles";
import { Note, Segmented } from "./parts";

const ROLES = [{ id: "student", label: "Student" }, { id: "teacher", label: "Teacher" }, { id: "admin", label: "Administrator" }] as const;
const RELATIONS = [{ id: "owner", label: "Owns the course" }, { id: "invited", label: "Has been invited" }, { id: "coteacher", label: "Co-teacher" }, { id: "none", label: "Another course" }] as const;
const ENROLLED = [{ id: "yes", label: "Enrolled" }, { id: "no", label: "Not enrolled" }] as const;
const GATES = [{ id: "token", label: "Signed in?" }, { id: "role", label: "Right role?" }, { id: "rule", label: "Right for this course?" }] as const;
const START: World = { role: "student", relation: "owner", enrolled: true, attempted: false };

export default function EduTrackDemo() {
  const [world, setWorld] = useState(START);
  const [last, setLast] = useState<{ id: ActionId; verdict: Verdict } | null>(null);
  const change = (next: Partial<World>) => { setWorld({ ...world, attempted: false, ...next }); setLast(null); };
  const run = (id: ActionId) => { setLast({ id, verdict: check(id, world) }); setWorld(after(id, world)); };
  const reached = last ? GATES.findIndex((g) => g.id === last.verdict.gate) : -1;
  return (
    <div className="demo">
      <div className="edu-who">
        <Segmented label="Signed in as" value={world.role} options={ROLES} onChange={(role: Role) => change({ role, relation: "owner", enrolled: true })} />
        {world.role === "teacher" && <Segmented label="This teacher" value={world.relation} options={RELATIONS} onChange={(relation: Relation) => change({ relation })} />}
        {world.role === "student" && <Segmented label="This student" value={world.enrolled ? "yes" : "no"} options={ENROLLED} onChange={(v) => change({ enrolled: v === "yes" })} />}
      </div>
      <div className="edu-grid">
        <ul className="edu-actions" aria-label="Things to try">
          {ACTIONS.map((a) => <li key={a.id}><button type="button" aria-pressed={last?.id === a.id} onClick={() => run(a.id)}><span>{a.label}</span><span className="mono muted">{a.route}</span></button></li>)}
        </ul>
        <div>
          <ol className="edu-gates" aria-hidden="true">
            {GATES.map((g, i) => <li key={g.id} data-state={reached < 0 ? "idle" : i < reached ? "pass" : i > reached ? "skip" : last!.verdict.allowed ? "pass" : "stop"}>{g.label}</li>)}
          </ol>
          <div aria-live="polite" className="edu-verdict">
            {last ? <><p className="title" data-allowed={last.verdict.allowed}>{last.verdict.allowed ? "Allowed" : "Refused"} <span className="muted tabular-nums">{last.verdict.status}</span></p><p className="lead mt-3">{last.verdict.reason}</p></>
              : <p className="lead muted">Pick something to try. The request stops at the first check that says no.</p>}
          </div>
        </div>
      </div>
      <Note>A simulation. The rules are copied from the project’s routes and services; no account and no server is involved.</Note>
    </div>
  );
}

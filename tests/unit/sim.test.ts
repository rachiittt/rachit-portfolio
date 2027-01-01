import { describe, expect, it } from "vitest";
import { createSale, createStore, total } from "@/lib/sim/fefo";
import { createMonitor, nextHealth, recordCheck } from "@/lib/sim/health";
import { ACTIONS, after, check, type World } from "@/lib/sim/roles";
import { draft, read } from "@/lib/sim/proposal";
import { autoencoderScore, evaluateAt, fitGmm, gmmScore, makeData, trainAutoencoder } from "@/lib/sim/anomaly";
import { PLAYERS, retrieve, riskOf, runPipeline } from "@/lib/sim/churn";

const today = "2027-01-01";
const batches = [
  { id: "B", expiry: "2027-06-30", quantity: 20 },
  { id: "C", expiry: "2027-12-31", quantity: 30 },
  { id: "A", expiry: "2027-02-28", quantity: 10 },
];

describe("first-expiry-first-out billing", () => {
  it("sells 15 as 10 from A and 5 from B, leaving C alone", () => {
    const r = createSale(createStore(batches), { quantity: 15, key: "k1", today });
    expect(r.ok && r.sale.lines).toEqual([{ batch: "A", quantity: 10 }, { batch: "B", quantity: 5 }]);
    expect(r.store.batches.find((b) => b.id === "C")?.quantity).toBe(30);
    expect(r.store.ledger.map((l) => l.change)).toEqual([-10, -5]);
  });
  it("replays a repeated request without selling twice", () => {
    const first = createSale(createStore(batches), { quantity: 15, key: "k1", today });
    const again = createSale(first.store, { quantity: 15, key: "k1", today });
    expect(again.ok && again.replayed).toBe(true);
    expect(total(again.store)).toBe(45);
  });
  it("changes nothing when stock is short, expired or the sale fails half-way", () => {
    const store = createStore(batches);
    const short = createSale(store, { quantity: 61, key: "k", today });
    expect(short.ok).toBe(false);
    expect(short.store).toBe(store);
    const crash = createSale(store, { quantity: 15, key: "k", today, failAfter: 1 });
    expect(crash.ok || crash.reached.length).toBe(1);
    expect(total(crash.store)).toBe(60);
    expect(crash.store.ledger).toHaveLength(0);
    const late = createSale(store, { quantity: 15, key: "k", today: "2027-03-01" });
    expect(late.ok && late.sale.lines).toEqual([{ batch: "B", quantity: 15 }]);
  });
  it("lets only one of two cashiers sell the last unit", () => {
    const store = createStore([{ id: "A", expiry: "2027-02-28", quantity: 1 }]);
    const one = createSale(store, { quantity: 1, key: "till-1", today });
    const two = createSale(one.store, { quantity: 1, key: "till-2", today });
    expect([one.ok, two.ok]).toEqual([true, false]);
  });
});

describe("incident state machine", () => {
  it("opens at the threshold, once, and resolves on one success", () => {
    let m = createMonitor(3);
    for (const ok of [true, false, false]) m = recordCheck(m, ok, 100);
    expect(m.health.status).toBe("up");
    m = recordCheck(m, false, 0);
    expect(m.incidents).toEqual([{ opened: 4, startedAt: 2, resolved: null }]);
    m = recordCheck(m, false, 0);
    expect(m.incidents).toHaveLength(1);
    m = recordCheck(m, true, 90);
    expect(m.incidents[0].resolved).toBe(6);
    expect(m.health).toEqual({ status: "up", consecutiveFailures: 0 });
  });
  it("resets the streak on any success and treats a threshold below 1 as 1", () => {
    let m = createMonitor(2);
    for (const ok of [false, true, false, true]) m = recordCheck(m, ok, 1);
    expect(m.incidents).toHaveLength(0);
    expect(nextHealth({ status: "up", consecutiveFailures: 0 }, false, 0).transition).toBe("opened");
  });
});

describe("anomaly scoring", () => {
  const train = makeData(1, 320, 0), test = makeData(2, 200, 18);
  it("trades false alarms for missed fraud as the threshold rises", () => {
    const score = gmmScore(fitGmm(train, 6));
    const strict = evaluateAt(score, train, test, 90), loose = evaluateAt(score, train, test, 99.5);
    expect(strict.falseAlarms).toBeGreaterThan(loose.falseAlarms);
    expect(strict.caught).toBeGreaterThanOrEqual(loose.caught);
    expect(strict.caught + strict.missed).toBe(18);
  });
  it("needs more than one Gaussian to see the hole in the curve", () => {
    const one = evaluateAt(gmmScore(fitGmm(train, 1)), train, test, 97);
    const eight = evaluateAt(gmmScore(fitGmm(train, 8)), train, test, 97);
    expect(eight.caught).toBeGreaterThan(one.caught);
  });
  it("trains an autoencoder that reconstructs normal points better than fraud", () => {
    const score = autoencoderScore(trainAutoencoder(train));
    const mean = (f: boolean) => { const p = test.filter((t) => t.fraud === f); return p.reduce((a, t) => a + score(t.x, t.y), 0) / p.length; };
    expect(mean(true)).toBeGreaterThan(mean(false) * 5);
  });
});

describe("churn pipeline", () => {
  it("uses the app's risk boundaries", () => {
    expect([0.39, 0.4, 0.69, 0.7].map(riskOf)).toEqual(["LOW", "MEDIUM", "MEDIUM", "HIGH"]);
  });
  it("retrieves four strategies and prefers the matching genre", () => {
    const hits = retrieve("RPG players story content");
    expect(hits).toHaveLength(4);
    expect(hits[0].text).toContain("RPG");
  });
  it("covers all three tiers with the sample players", () => {
    expect(PLAYERS.map((p) => runPipeline(p).risk)).toEqual(["HIGH", "MEDIUM", "LOW"]);
  });
});

describe("EduTrack permissions", () => {
  const w = (over: Partial<World> = {}): World => ({ role: "student", relation: "none", enrolled: true, attempted: false, ...over });
  it("allows one attempt, and only when enrolled", () => {
    expect(check("attempt", w()).status).toBe(201);
    expect(check("attempt", after("attempt", w())).status).toBe(409);
    expect(check("attempt", w({ enrolled: false })).status).toBe(403);
    expect(check("attempt", w({ role: "teacher", relation: "owner" })).gate).toBe("role");
  });
  it("gives an invited teacher nothing until they accept", () => {
    const invited = w({ role: "teacher", relation: "invited" });
    expect(check("createQuiz", invited).allowed).toBe(false);
    const joined = after("accept", invited);
    expect(check("createQuiz", joined).allowed).toBe(true);
    expect(check("remove", joined).allowed).toBe(false);
    expect(check("accept", joined).allowed).toBe(false);
  });
  it("lets an administrator delete a course but not invite to it, as in the code", () => {
    expect(check("remove", w({ role: "admin" })).allowed).toBe(true);
    expect(check("invite", w({ role: "admin" })).allowed).toBe(false);
  });
  it("answers every action for every role with a reason", () => {
    for (const role of ["student", "teacher", "admin"] as const) for (const relation of ["owner", "invited", "coteacher", "none"] as const) for (const a of ACTIONS) expect(check(a.id, w({ role, relation })).reason).toMatch(/\.$/);
  });
});

describe("ProposalPilot templates", () => {
  const post = "Hi, I'm Meera. I need a dashboard built with React. Budget is $800-1200 and I want it in 3 weeks.";
  it("reads budget, deadline, client and kind from a post", () => {
    expect(read(post)).toMatchObject({ budget: "$800-1200", timeline: "3 weeks", client: "Meera", type: "dashboard" });
  });
  it("leaves out what the post does not say instead of guessing", () => {
    const text = draft("Please help.", "upwork", "friendly").join(" ");
    expect(text).toContain("Hi there,");
    expect(text).not.toMatch(/budget|estimate/i);
  });
  it("keeps the original's flaw, which the page points out", () => expect(read("Please maintain our email newsletter.").keywords).toContain("ai"));
});

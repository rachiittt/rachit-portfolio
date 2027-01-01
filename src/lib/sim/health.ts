/**
 * Port of `nextHealth` from Pulse (server/health.ts at be7321d).
 * Its own tests, and tests/unit/sim.test.ts here, cover the transitions the original documents.
 */
export type Status = "pending" | "up" | "down";
export interface Health { status: Status; consecutiveFailures: number }
export type Transition = "opened" | "resolved" | null;

export function nextHealth(state: Health, ok: boolean, threshold: number): { state: Health; transition: Transition } {
  if (ok) return { state: { status: "up", consecutiveFailures: 0 }, transition: state.status === "down" ? "resolved" : null };
  const consecutiveFailures = state.consecutiveFailures + 1;
  if (state.status !== "down" && consecutiveFailures >= Math.max(1, threshold))
    return { state: { status: "down", consecutiveFailures }, transition: "opened" };
  return { state: { status: state.status, consecutiveFailures }, transition: null };
}

export interface Check { n: number; ok: boolean; latency: number }
export interface Incident { opened: number; startedAt: number; resolved: number | null }
export interface Monitor { health: Health; checks: Check[]; incidents: Incident[]; threshold: number }

export const createMonitor = (threshold = 2): Monitor => ({ health: { status: "pending", consecutiveFailures: 0 }, checks: [], incidents: [], threshold });

/** One probe result: the check, the health and the incident change together. */
export function recordCheck(m: Monitor, ok: boolean, latency: number): Monitor {
  const n = (m.checks.at(-1)?.n ?? 0) + 1;
  const { state, transition } = nextHealth(m.health, ok, m.threshold);
  let incidents = m.incidents;
  // Downtime starts at the first failure of the streak, not when it was confirmed.
  if (transition === "opened") incidents = [...incidents, { opened: n, startedAt: n - state.consecutiveFailures + 1, resolved: null }];
  if (transition === "resolved") incidents = incidents.map((i) => (i.resolved === null ? { ...i, resolved: n } : i));
  return { ...m, health: state, checks: [...m.checks, { n, ok, latency }].slice(-60), incidents };
}

/**
 * The page's one animation loop. Everything that moves subscribes here, so there is
 * a single requestAnimationFrame, all layout reads happen in the same frame, and the
 * loop stops when nobody needs it.
 */
type Job = (now: number, elapsed: number) => boolean | void;

const jobs = new Map<Job, number>();
let frame = 0, last = 0;

function tick(now: number) {
  frame = 0;
  const elapsed = last ? Math.max(1, Math.min(250, now - last)) : 16.7;
  last = now;
  for (const [job] of [...jobs].sort((a, b) => a[1] - b[1])) {
    if (!jobs.has(job)) continue;
    if (job(now, elapsed) !== true) jobs.delete(job);
  }
  if (jobs.size) request(); else last = 0;
}
function request() { if (!frame && !document.hidden) frame = requestAnimationFrame(tick); }

/** Asks for frames until `job` returns something other than true. Lower `order` runs earlier. */
export function run(job: Job, order = 0) { jobs.set(job, order); request(); }
export function stop(job: Job) { jobs.delete(job); }

if (typeof document !== "undefined") document.addEventListener("visibilitychange", () => {
  if (document.hidden) { cancelAnimationFrame(frame); frame = 0; last = 0; } else if (jobs.size) request();
});

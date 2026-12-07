/** A deadline clock, so background tabs do not lose time between ticks. */
export function createTimer(initialMinutes = 25, now = () => Date.now()) {
  let minutes = Math.min(60, Math.max(5, Math.round(initialMinutes / 5) * 5));
  let remainingMs = minutes * 60_000;
  let deadline = null;
  let started = false;

  function sync() {
    if (deadline !== null) {
      remainingMs = Math.max(0, deadline - now());
      if (remainingMs === 0) { deadline = null; started = false; }
    }
  }
  function snapshot() {
    sync();
    return { minutes, total: minutes * 60, remaining: Math.ceil(remainingMs / 1000),
      running: deadline !== null, locked: started, progress: remainingMs / (minutes * 60_000) };
  }
  function setMinutes(value) {
    sync();
    if (started || !Number.isFinite(value)) return;
    minutes = Math.min(60, Math.max(5, Math.round(value / 5) * 5));
    remainingMs = minutes * 60_000;
  }
  function toggle() {
    sync();
    if (deadline !== null) { deadline = null; return; }
    if (remainingMs === 0) remainingMs = minutes * 60_000;
    started = true;
    deadline = now() + remainingMs;
  }
  function reset() { deadline = null; started = false; remainingMs = minutes * 60_000; }
  return { snapshot, setMinutes, adjust: delta => setMinutes(minutes + delta), toggle, reset };
}

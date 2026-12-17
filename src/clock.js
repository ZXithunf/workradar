// One shared clock for "how long ago" logic. Reading Date.now() during render
// makes components impure (React re-renders could disagree); this hook gives
// every component the same timestamp, refreshed every TICK ms.
import { useSyncExternalStore } from 'react';

const TICK = 5_000;
let now = Date.now();
const subs = new Set();
let timer = null;

function subscribe(cb) {
  subs.add(cb);
  if (!timer) timer = setInterval(() => { now = Date.now(); subs.forEach((f) => f()); }, TICK);
  return () => {
    subs.delete(cb);
    if (!subs.size) { clearInterval(timer); timer = null; }
  };
}

/** Move the clock forward now (e.g. when a live event arrives). */
export function syncClock() { now = Date.now(); subs.forEach((f) => f()); }

export const useNow = () => useSyncExternalStore(subscribe, () => now, () => now);

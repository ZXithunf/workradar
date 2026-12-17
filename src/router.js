import { useSyncExternalStore } from 'react';

const parse = () => {
  const raw = window.location.hash.slice(1) || '/';
  const [path, qs = ''] = raw.split('?');
  return { path, query: Object.fromEntries(new URLSearchParams(qs)) };
};
let cur = parse();
const subs = new Set();
window.addEventListener('hashchange', () => { cur = parse(); subs.forEach((f) => f()); window.scrollTo(0, 0); });

export const useRoute = () => useSyncExternalStore((cb) => (subs.add(cb), () => subs.delete(cb)), () => cur);
export const navigate = (to) => { window.location.hash = to; };

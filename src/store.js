// Tiny global store with localStorage persistence + undo.
import { useSyncExternalStore } from 'react';
import { buildMockItems } from './data/mock.js';

const KEY = 'workradar.v1';
const H = 3600_000;

function fresh() {
  return {
    items: buildMockItems(),
    sync: { jira: 'ok', github: 'ok', slack: 'ok', email: 'ok' },
    lastSync: Date.now() - 2 * 60_000,
    workspace: 'demo', // 'demo' | 'empty' | 'offline'
    apiKey: '',
    toast: null,
  };
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw);
      // Re-base mock timestamps if the saved session is from an earlier day.
      if (Date.now() - (s.savedAt || 0) > 6 * H) return { ...fresh(), apiKey: s.apiKey || '' };
      return { ...fresh(), ...s, toast: null };
    }
  } catch {}
  return fresh();
}

let state = load();
let undoStack = [];
const subs = new Set();

function persist() {
  const { toast, ...rest } = state;
  try { localStorage.setItem(KEY, JSON.stringify({ ...rest, savedAt: Date.now() })); } catch {}
}
function set(patch) {
  state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) };
  persist();
  subs.forEach((f) => f());
}

export function useStore(sel = (s) => s) {
  return useSyncExternalStore((cb) => (subs.add(cb), () => subs.delete(cb)), () => sel(state));
}
export const getState = () => state;

let toastTimer;
export function toast(msg, undoable = false) {
  clearTimeout(toastTimer);
  set({ toast: { msg, undoable, id: Math.random() } });
  toastTimer = setTimeout(() => set({ toast: null }), 5000);
}

function updateItem(id, fn, msg) {
  undoStack.push(state.items);
  set((s) => ({ items: s.items.map((it) => (it.id === id ? { ...it, ...fn(it), updatedAt: Date.now() } : it)) }));
  toast(msg, true);
}

export const actions = {
  assign(id, personId, label) {
    updateItem(id, () => ({ assignee: personId }), `${id} assigned to ${label}`);
  },
  markDone(id) {
    updateItem(id, (it) => ({
      status: 'done', doneAt: Date.now(), prevStatus: it.status,
      timeline: [...(it.timeline || []), { at: Date.now(), actor: 'Priya Nair', text: 'Marked done in WorkRadar', source: it.source }],
    }), `${id} marked done`);
  },
  reopen(id) {
    updateItem(id, (it) => ({ status: it.prevStatus || 'open', doneAt: null }), `${id} reopened`);
  },
  snooze(id, until, label) {
    updateItem(id, () => ({ snoozedUntil: until }), `${id} snoozed ${label}`);
  },
  unsnooze(id) {
    updateItem(id, () => ({ snoozedUntil: null }), `${id} is back in your feed`);
  },
  undo() {
    const prev = undoStack.pop();
    if (prev) { set({ items: prev, toast: null }); }
  },
  dismissToast() { set({ toast: null }); },
  setApiKey(k) { set({ apiKey: k.trim() }); },
  // ---- demo controls ----
  failSource(src) { set((s) => ({ sync: { ...s.sync, [src]: 'error' } })); },
  async retrySync() {
    set((s) => ({ sync: Object.fromEntries(Object.entries(s.sync).map(([k, v]) => [k, v === 'error' ? 'syncing' : v])) }));
    await new Promise((r) => setTimeout(r, 1200));
    set((s) => ({ sync: Object.fromEntries(Object.keys(s.sync).map((k) => [k, 'ok'])), lastSync: Date.now(), workspace: s.workspace === 'offline' ? 'demo' : s.workspace }));
    toast('All sources synced');
  },
  setWorkspace(ws) { set({ workspace: ws }); },
  reset() {
    undoStack = [];
    const k = state.apiKey;
    state = { ...fresh(), apiKey: k };
    persist();
    subs.forEach((f) => f());
    toast('Demo data reset');
  },
};

export const snoozeOptions = () => {
  const now = new Date();
  const tomorrow9 = new Date(now); tomorrow9.setDate(now.getDate() + 1); tomorrow9.setHours(9, 0, 0, 0);
  const nextWeek = new Date(now); nextWeek.setDate(now.getDate() + ((8 - now.getDay()) % 7 || 7)); nextWeek.setHours(9, 0, 0, 0);
  return [
    { label: 'for 3 hours', until: Date.now() + 3 * H },
    { label: 'until tomorrow 9:00', until: tomorrow9.getTime() },
    { label: 'until next Monday', until: nextWeek.getTime() },
  ];
};

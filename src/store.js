// Tiny global store with localStorage persistence, undo and a live event feed.
import { useSyncExternalStore } from 'react';
import { buildMockItems } from './data/mock.js';
import { applyLiveStep } from './data/liveEvents.js';
import { syncClock } from './clock.js';

const KEY = 'workradar.v2';
const H = 3600_000;
const LIVE_FIRST_MS = 6000;
const LIVE_EVERY_MS = 14000;

function fresh() {
  return {
    items: buildMockItems(),
    sync: { jira: 'ok', github: 'ok', slack: 'ok', email: 'ok' },
    lastSync: Date.now() - 2 * 60_000,
    workspace: 'demo', // 'demo' | 'empty' | 'offline'
    apiKey: '',
    theme: matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light',
    live: true,
    liveStep: 0,
    activity: [], // live notices, newest first
    unseen: 0,
    palette: false,
    toast: null,
  };
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw);
      const keep = { apiKey: s.apiKey || '', theme: s.theme || 'light', live: s.live ?? true };
      // Re-base mock timestamps if the saved session is old.
      if (Date.now() - (s.savedAt || 0) > 6 * H) return { ...fresh(), ...keep };
      return { ...fresh(), ...s, ...keep, toast: null, palette: false };
    }
  } catch { /* corrupt or unavailable storage: start fresh */ }
  return fresh();
}

let state = load();
let undoStack = [];
const subs = new Set();

function persist() {
  const { toast: _toast, palette: _palette, ...rest } = state;
  try { localStorage.setItem(KEY, JSON.stringify({ ...rest, savedAt: Date.now() })); } catch { /* storage full or blocked */ }
}
function set(patch) {
  state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) };
  persist();
  subs.forEach((f) => f());
}
const applyTheme = () => document.documentElement.setAttribute('data-theme', state.theme);
applyTheme();

export function useStore(sel = (s) => s) {
  return useSyncExternalStore((cb) => (subs.add(cb), () => subs.delete(cb)), () => sel(state));
}
export const getState = () => state;

let toastTimer;
export function toast(msg, undoable = false, kind = 'ok') {
  clearTimeout(toastTimer);
  set({ toast: { msg, undoable, kind, id: Math.random() } });
  toastTimer = setTimeout(() => set({ toast: null }), 5000);
}

function updateItem(id, fn, msg) {
  undoStack.push(state.items);
  set((s) => ({ items: s.items.map((it) => (it.id === id ? { ...it, ...fn(it), updatedAt: Date.now() } : it)) }));
  toast(msg, true);
}

// ---------- live feed ----------
let liveTimer;
function scheduleLive(delay = LIVE_EVERY_MS) {
  clearTimeout(liveTimer);
  if (!state.live || state.workspace !== 'demo') return;
  liveTimer = setTimeout(() => {
    if (document.hidden) return scheduleLive(3000);
    syncClock();
    const r = applyLiveStep(state.items, state.liveStep);
    set((s) => ({
      items: r.items,
      liveStep: r.step,
      lastSync: Date.now(),
      activity: r.notice ? [r.notice, ...s.activity].slice(0, 30) : s.activity,
      unseen: r.notice ? s.unseen + 1 : s.unseen,
    }));
    if (r.notice) toast(`${r.notice.actor} ${r.notice.text}`, false, 'live');
    scheduleLive();
  }, delay);
}
scheduleLive(LIVE_FIRST_MS);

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
    if (prev) set({ items: prev, toast: null });
  },
  dismissToast() { set({ toast: null }); },
  setApiKey(k) { set({ apiKey: k.trim() }); },
  toggleTheme() { set((s) => ({ theme: s.theme === 'dark' ? 'light' : 'dark' })); applyTheme(); },
  toggleLive() {
    set((s) => ({ live: !s.live }));
    if (state.live) scheduleLive(1500); else clearTimeout(liveTimer);
    toast(state.live ? 'Live updates on' : 'Live updates paused');
  },
  markSeen() { if (state.unseen) set({ unseen: 0 }); },
  openPalette(open = true) { set({ palette: open }); },
  // ---- demo controls ----
  failSource(src) { set((s) => ({ sync: { ...s.sync, [src]: 'error' } })); },
  async retrySync() {
    set((s) => ({ sync: Object.fromEntries(Object.entries(s.sync).map(([k, v]) => [k, v === 'error' ? 'syncing' : v])) }));
    await new Promise((r) => setTimeout(r, 1200));
    set((s) => ({ sync: Object.fromEntries(Object.keys(s.sync).map((k) => [k, 'ok'])), lastSync: Date.now(), workspace: s.workspace === 'offline' ? 'demo' : s.workspace }));
    scheduleLive(LIVE_FIRST_MS);
    toast('All sources synced');
  },
  setWorkspace(ws) { set({ workspace: ws }); if (ws === 'demo') scheduleLive(LIVE_FIRST_MS); else clearTimeout(liveTimer); },
  reset() {
    undoStack = [];
    const { apiKey, theme, live } = state;
    state = { ...fresh(), apiKey, theme, live };
    persist();
    subs.forEach((f) => f());
    scheduleLive(LIVE_FIRST_MS);
    toast('Demo data reset. Live events replay from the start.');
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

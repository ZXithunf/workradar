// WorkRadar "local AI engine": transparent priority scoring + daily brief.
// Runs fully in the browser so the demo works offline. When a Claude API key
// is configured, the daily brief is written by Claude instead (see claude.js);
// the scores stay rule-based on purpose so every ranking can be explained.

import { TEAM, MANAGER } from '../data/mock.js';

const H = 3600_000;
const SEV_POINTS = { P0: 35, P1: 22, P2: 10, P3: 3 };

export function personName(id) {
  if (!id) return 'Unassigned';
  if (id === 'me') return `${MANAGER.first} (you)`;
  return TEAM.find((t) => t.id === id)?.name ?? id;
}
export const firstName = (id) => (id === 'me' ? 'you' : personName(id).split(' ')[0]);

/** Returns { score, bucket, reasons[] } with every point explained. */
export function scoreItem(item, now = Date.now()) {
  if (item.status === 'done') return { score: 0, bucket: 'done', reasons: [] };
  const r = [];
  const s = item.signals || {};
  r.push({ label: `${item.severity} severity`, pts: SEV_POINTS[item.severity] ?? 0 });
  if (s.customerImpact >= 10) r.push({ label: `${s.customerImpact.toLocaleString()} customers affected`, pts: 15 });
  else if (s.customerImpact > 0) r.push({ label: 'Customer-facing', pts: 8 });
  if (s.exec) r.push({ label: 'Executive / key-account stakeholder', pts: 8 });
  if (s.security) r.push({ label: 'Security risk', pts: 10 });
  if (item.status === 'blocked' || item.blockedBy) {
    const hrs = item.blockedBy ? (now - item.blockedBy.since) / H : 0;
    r.push({ label: `Blocked ${fmtDuration(hrs)}`, pts: 12 + Math.min(8, Math.floor(hrs / 4)) });
  }
  if (item.dueAt) {
    const dh = (item.dueAt - now) / H;
    if (dh < 0) r.push({ label: 'Overdue', pts: 18 });
    else if (dh <= 8) r.push({ label: `Due in ${fmtDuration(dh)}`, pts: 14 });
    else if (dh <= 36) r.push({ label: 'Due within ~1 day', pts: 9 });
    else if (dh <= 72) r.push({ label: 'Due within 3 days', pts: 4 });
  }
  if (s.mentionsYou) r.push({ label: 'Asks you directly', pts: 6 });
  if (s.unansweredH >= 2) r.push({ label: `No reply for ${Math.round(s.unansweredH)}h`, pts: 6 });
  if (!item.assignee && ['P0', 'P1'].includes(item.severity)) r.push({ label: 'High priority but unassigned', pts: 8 });
  const score = Math.max(0, Math.min(100, r.reduce((a, b) => a + b.pts, 0)));
  const bucket = score >= 55 ? 'now' : score >= 30 ? 'today' : 'later';
  return { score, bucket, reasons: r.filter((x) => x.pts > 0).sort((a, b) => b.pts - a.pts) };
}

/** Group linked items (e.g. a ticket and its fix PR) so the same problem isn't listed twice. */
export function dedupeLinked(list) {
  const out = [], seen = new Set();
  for (const it of list) {
    if (seen.has(it.id)) continue;
    const grouped = list.filter((o) => o.id !== it.id && !seen.has(o.id) && ((it.links || []).includes(o.id) || (o.links || []).includes(it.id)));
    grouped.forEach((g) => seen.add(g.id));
    seen.add(it.id);
    out.push({ ...it, grouped });
  }
  return out;
}

export function isSnoozed(item, now = Date.now()) {
  return item.snoozedUntil && item.snoozedUntil > now;
}

export function enrich(items, now = Date.now()) {
  return items
    .map((it) => ({ ...it, ...scoreItem(it, now), snoozed: isSnoozed(it, now) }))
    .sort((a, b) => b.score - a.score);
}

export function blockedPeople(enriched) {
  const map = new Map();
  for (const it of enriched) {
    if (it.status === 'done' || it.snoozed) continue;
    if (!(it.status === 'blocked' || it.blockedBy) || !it.assignee) continue;
    const cur = map.get(it.assignee) || { person: it.assignee, items: [] };
    cur.items.push(it);
    map.set(it.assignee, cur);
  }
  return [...map.values()].sort((a, b) => b.items[0].score - a.items[0].score);
}

export function isToday(ts, now = Date.now()) {
  const d = new Date(ts), n = new Date(now);
  return d.toDateString() === n.toDateString() || now - ts < 12 * H;
}

export function happenedToday(enriched, now = Date.now()) {
  const evs = [];
  for (const it of enriched) {
    for (const e of it.timeline || []) if (now - e.at < 12 * H) evs.push({ ...e, item: it });
    if (it.doneAt && now - it.doneAt < 12 * H && !(it.timeline || []).some((e) => e.at === it.doneAt))
      evs.push({ at: it.doneAt, actor: personName(it.assignee), text: 'Marked done', source: it.source, item: it });
  }
  return evs.sort((a, b) => b.at - a.at);
}

/** Local, deterministic daily brief. Same shape as the Claude version. */
export function localBrief(enriched, now = Date.now()) {
  const open = enriched.filter((i) => i.status !== 'done' && !i.snoozed);
  const nowItems = dedupeLinked(open.filter((i) => i.bucket === 'now'));
  const blocked = blockedPeople(enriched);
  const shipped = enriched.filter((i) => i.status === 'done' && i.doneAt && now - i.doneAt < 12 * H);
  const unassignedHot = open.filter((i) => !i.assignee && i.score >= 40);

  const headline = nowItems.length
    ? `${nowItems.length} ${nowItems.length === 1 ? 'thing needs' : 'things need'} you now${nowItems[0].severity === 'P0' ? `, led by a P0: ${shortTitle(nowItems[0])}` : ''}.`
    : 'Nothing urgent. Your team is unblocked and on track.';

  return {
    engine: 'local',
    generatedAt: now,
    headline,
    now: nowItems.slice(0, 4).map((i) => ({ id: i.id, text: `${shortTitle(i)}${i.grouped.length ? ` (+ ${i.grouped.map((g) => g.id).join(', ')})` : ''}: ${i.nextAction || i.tldr}` })),
    blocked: blocked.map((b) => ({
      person: b.person,
      text: `${firstName(b.person)}: ${b.items[0].blockedBy?.reason || 'blocked on a dependency'}${b.items[0].blockedBy?.on ? `. ${firstName(b.items[0].blockedBy.on)} can unblock` : ''}.`,
      id: b.items[0].id,
    })),
    shipped: shipped.map((i) => ({ id: i.id, text: i.title })),
    risk: unassignedHot.length
      ? `${unassignedHot.length} high-priority ${unassignedHot.length === 1 ? 'item has' : 'items have'} no owner: ${unassignedHot.slice(0, 3).map((i) => i.id).join(', ')}${unassignedHot.length > 3 ? ` and ${unassignedHot.length - 3} more` : ''}.`
      : null,
    stats: { open: open.length, now: nowItems.length, blocked: blocked.length, shipped: shipped.length },
  };
}

export function shortTitle(i) {
  const t = i.title.replace(/\s*\(.*?\)\s*$/, '');
  return t.length > 70 ? t.slice(0, 67) + '…' : t;
}

export function fmtDuration(hours) {
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))}m`;
  if (hours < 48) return `${Math.round(hours)}h`;
  return `${Math.round(hours / 24)}d`;
}
export function fmtAgo(ts, now = Date.now()) {
  const h = (now - ts) / H;
  return h < 0 ? `in ${fmtDuration(-h)}` : `${fmtDuration(h)} ago`;
}
export function fmtDue(ts, now = Date.now()) {
  if (!ts) return '—';
  const h = (ts - now) / H;
  if (h < 0) return `Overdue by ${fmtDuration(-h)}`;
  return `Due in ${fmtDuration(h)}`;
}

// ---------- Search ----------
// Supports free text plus operators: is:blocked is:unassigned is:done p0 p1
// from:slack|jira|github|email @name due:today mine
export function parseQuery(q) {
  const tokens = q.trim().split(/\s+/).filter(Boolean);
  const f = { text: [], filters: [] };
  for (const t of tokens) {
    const low = t.toLowerCase();
    if (/^p[0-3]$/.test(low)) f.filters.push({ key: 'sev', val: low.toUpperCase(), label: low.toUpperCase() });
    else if (low.startsWith('from:')) f.filters.push({ key: 'source', val: low.slice(5), label: `from ${low.slice(5)}` });
    else if (low.startsWith('@')) f.filters.push({ key: 'person', val: low.slice(1), label: `@${low.slice(1)}` });
    else if (['is:blocked', 'blocked'].includes(low)) f.filters.push({ key: 'blocked', label: 'blocked' });
    else if (['is:unassigned', 'unassigned'].includes(low)) f.filters.push({ key: 'unassigned', label: 'unassigned' });
    else if (low === 'is:done') f.filters.push({ key: 'done', label: 'done' });
    else if (low === 'due:today') f.filters.push({ key: 'dueToday', label: 'due today' });
    else if (low === 'mine') f.filters.push({ key: 'mine', label: 'assigned to me' });
    else f.text.push(low);
  }
  return f;
}

export function searchItems(enriched, q, now = Date.now()) {
  const f = parseQuery(q);
  if (!f.text.length && !f.filters.length) return [];
  return enriched
    .filter((it) => {
      for (const flt of f.filters) {
        if (flt.key === 'sev' && it.severity !== flt.val) return false;
        if (flt.key === 'source' && !it.source.startsWith(flt.val)) return false;
        if (flt.key === 'person' && ['me', 'priya'].includes(flt.val)) {
          if (!(it.assignee === 'me' || it.signals?.mentionsYou)) return false;
          continue;
        }
        if (flt.key === 'person') {
          const names = [personName(it.assignee), it.reporter, it.blockedBy ? personName(it.blockedBy.on) : ''].join(' ').toLowerCase();
          if (!names.includes(flt.val)) return false;
        }
        if (flt.key === 'blocked' && !(it.status === 'blocked' || it.blockedBy) ) return false;
        if (flt.key === 'blocked' && it.status === 'done') return false;
        if (flt.key === 'unassigned' && (it.assignee || it.status === 'done')) return false;
        if (flt.key === 'done' && it.status !== 'done') return false;
        if (flt.key === 'dueToday' && !(it.dueAt && it.dueAt - now < 24 * H && it.status !== 'done')) return false;
        if (flt.key === 'mine' && it.assignee !== 'me') return false;
      }
      if (!f.text.length) return true;
      const hay = [it.id, it.title, it.tldr, it.kind, it.reporter, personName(it.assignee), ...(it.labels || []), ...(it.timeline || []).map((e) => e.text)]
        .join(' ').toLowerCase();
      return f.text.every((w) => hay.includes(w));
    })
    .sort((a, b) => b.score - a.score);
}

import { useEffect, useMemo, useState } from 'react';
import ItemRow from '../components/ItemRow.jsx';
import { EmptyState, Icon } from '../components/ui.jsx';
import { SOURCES, TEAM } from '../data/mock.js';
import { actions, snoozeOptions } from '../store.js';
import { navigate, useRoute } from '../router.js';

const TABS = [
  { id: 'now', label: 'Needs attention', test: (i) => i.status !== 'done' && !i.snoozed && i.bucket === 'now' },
  { id: 'today', label: 'Today', test: (i) => i.status !== 'done' && !i.snoozed && i.bucket === 'today' },
  { id: 'later', label: 'Later', test: (i) => i.status !== 'done' && !i.snoozed && i.bucket === 'later' },
  { id: 'all', label: 'All open', test: (i) => i.status !== 'done' && !i.snoozed },
  { id: 'snoozed', label: 'Snoozed', test: (i) => i.status !== 'done' && i.snoozed },
  { id: 'done', label: 'Done', test: (i) => i.status === 'done' },
];
const EMPTY = {
  now: { icon: 'check', tone: 'good', title: 'Nothing needs you right now', body: 'Every high-priority item is handled, assigned or snoozed. Nice.' },
  today: { title: 'Nothing else for today' },
  later: { title: 'No low-priority items' },
  all: { icon: 'check', tone: 'good', title: 'Inbox zero', body: 'No open work across your tools.' },
  snoozed: { icon: 'clock', title: 'Nothing snoozed', body: 'Snoozed items come back automatically at the time you pick.' },
  done: { icon: 'ship', title: 'Nothing completed yet today' },
};

export default function Feed({ enriched }) {
  const { query } = useRoute();
  const tab = query.tab || 'now';
  const [source, setSourceRaw] = useState('all');
  const [person, setPersonRaw] = useState('all');
  const [rawSel, setSel] = useState(0);
  const [selTab, setSelTab] = useState(tab);
  if (selTab !== tab) { setSelTab(tab); setSel(0); } // new tab: start at the top
  const setSource = (v) => { setSourceRaw(v); setSel(0); };
  const setPerson = (v) => { setPersonRaw(v); setSel(0); };

  const list = useMemo(() => {
    const t = TABS.find((x) => x.id === tab) || TABS[0];
    return enriched.filter(t.test)
      .filter((i) => source === 'all' || i.source === source)
      .filter((i) => person === 'all' || (person === 'none' ? !i.assignee : i.assignee === person));
  }, [enriched, tab, source, person]);

  const sel = Math.min(rawSel, Math.max(0, list.length - 1)); // stay in range as items leave the list

  // Keyboard triage: j/k move, Enter open, e done, s snooze 3h.
  useEffect(() => {
    const onKey = (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
      const cur = list[sel];
      if (e.key === 'j') setSel(Math.min(list.length - 1, sel + 1));
      else if (e.key === 'k') setSel(Math.max(0, sel - 1));
      else if (e.key === 'Enter' && cur && document.activeElement === document.body) navigate(`/item/${cur.id}`);
      else if (e.key === 'e' && cur && cur.status !== 'done') actions.markDone(cur.id);
      else if (e.key === 's' && cur && !cur.snoozed && cur.status !== 'done') { const o = snoozeOptions()[0]; actions.snooze(cur.id, o.until, o.label); }
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [list, sel]);

  useEffect(() => {
    document.querySelector(`.row[data-id="${list[sel]?.id}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [sel, list]);

  const counts = Object.fromEntries(TABS.map((t) => [t.id, enriched.filter(t.test).length]));

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="page-title">Priority feed</h1>
          <p className="muted">One ranked list from every tool. The chips under each item explain its score.</p>
        </div>
        <div className="kbd-hint muted small"><kbd>j</kbd><kbd>k</kbd> move · <kbd>Enter</kbd> open · <kbd>e</kbd> done · <kbd>s</kbd> snooze</div>
      </div>

      <div className="tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className={`tab ${tab === t.id ? 'is-active' : ''}`} onClick={() => navigate(`/feed?tab=${t.id}`)}>
            {t.label} <span className="tab-count">{counts[t.id]}</span>
          </button>
        ))}
      </div>

      <div className="filters">
        <label>Source
          <select value={source} onChange={(e) => setSource(e.target.value)}>
            <option value="all">All sources</option>
            {Object.values(SOURCES).map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
        </label>
        <label>Owner
          <select value={person} onChange={(e) => setPerson(e.target.value)}>
            <option value="all">Anyone</option>
            <option value="me">Me</option>
            <option value="none">Unassigned</option>
            {TEAM.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </label>
        {(source !== 'all' || person !== 'all') && <button className="link" onClick={() => { setSource('all'); setPerson('all'); }}><Icon name="x" size={12} /> Clear filters</button>}
        <span className="muted small ml-auto">{list.length} items</span>
      </div>

      <div className="rows">
        {list.length ? list.map((i, idx) => <ItemRow key={i.id} item={i} selected={idx === sel} onFocus={() => setSel(idx)} />)
          : <EmptyState {...(EMPTY[tab] || EMPTY.all)} {...(source !== 'all' || person !== 'all' ? { title: 'No items match these filters', body: 'Try another source or owner.', icon: 'search', tone: 'neutral' } : {})} />}
      </div>
    </div>
  );
}

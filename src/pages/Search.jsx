import { useEffect, useRef, useState } from 'react';
import ItemRow from '../components/ItemRow.jsx';
import { EmptyState, Icon } from '../components/ui.jsx';
import { parseQuery, searchItems } from '../ai/engine.js';
import { useRoute } from '../router.js';

const SUGGESTIONS = [
  { q: 'blocked', d: 'Everything that is blocked' },
  { q: 'unassigned p0', d: 'P0s with no owner' },
  { q: 'from:slack @priya', d: 'Slack threads that mention you' },
  { q: 'due:today', d: 'Due in the next 24 hours' },
  { q: '@tom', d: 'Owned by or waiting on Tom' },
  { q: 'acme', d: 'Everything about the Acme account' },
];

export default function Search({ enriched }) {
  const { query } = useRoute();
  const [q, setQ] = useState(query.q || '');
  const ref = useRef();
  const [urlQ, setUrlQ] = useState(query.q);
  if (urlQ !== query.q) { setUrlQ(query.q); setQ(query.q || ''); } // navigated to a new ?q=
  useEffect(() => { ref.current?.focus(); }, []);

  const parsed = parseQuery(q);
  const results = searchItems(enriched, q);
  const update = (v) => { setQ(v); window.history.replaceState(null, '', `#/search${v ? `?q=${encodeURIComponent(v)}` : ''}`); };

  return (
    <div className="page">
      <h1 className="page-title">Search</h1>
      <div className="searchbox big">
        <Icon name="search" size={18} />
        <input ref={ref} value={q} onChange={(e) => update(e.target.value)} placeholder="Search tickets, PRs, threads and emails… try “blocked” or “@sara”" aria-label="Search all work" />
        {q && <button className="btn-icon btn" onClick={() => update('')} aria-label="Clear search"><Icon name="x" size={14} /></button>}
      </div>
      {parsed.filters.length > 0 && (
        <div className="chips filter-chips">
          <span className="muted small">Understood as:</span>
          {parsed.filters.map((f, i) => <span key={i} className="chip chip-filter">{f.label}</span>)}
          {parsed.text.length > 0 && <span className="chip">text: “{parsed.text.join(' ')}”</span>}
        </div>
      )}

      {!q ? (
        <div className="suggest">
          <h4 className="muted">Try a smart filter</h4>
          <div className="suggest-grid">
            {SUGGESTIONS.map((s) => (
              <button key={s.q} className="suggest-card" onClick={() => update(s.q)}>
                <span className="mono">{s.q}</span><span className="muted small">{s.d}</span>
              </button>
            ))}
          </div>
          <p className="muted small">Operators: <code>p0</code>–<code>p3</code> · <code>from:jira|github|slack|email</code> · <code>@name</code> · <code>blocked</code> · <code>unassigned</code> · <code>due:today</code> · <code>is:done</code> · <code>mine</code></p>
        </div>
      ) : results.length ? (
        <>
          <p className="muted small">{results.length} result{results.length === 1 ? '' : 's'}, ranked by priority</p>
          <div className="rows">{results.map((i) => <ItemRow key={i.id} item={i} words={parsed.text} showReasons={false} />)}</div>
        </>
      ) : (
        <EmptyState icon="search" title={`No results for “${q}”`}
          body="Check the spelling, remove a filter, or search by ticket id, person or label."
          action={<div className="chips">{SUGGESTIONS.slice(0, 3).map((s) => <button key={s.q} className="chip chip-btn" onClick={() => update(s.q)}>{s.q}</button>)}</div>} />
      )}
    </div>
  );
}

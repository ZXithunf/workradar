import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon, SourceBadge } from './ui.jsx';
import { actions, useStore } from '../store.js';
import { navigate } from '../router.js';
import { fmtAgo, shortTitle } from '../ai/engine.js';

/** Topbar live indicator + activity inbox. */
export function LiveControl() {
  const live = useStore((s) => s.live);
  const activity = useStore((s) => s.activity);
  const unseen = useStore((s) => s.unseen);
  const [open, setOpen] = useState(false);
  const ref = useRef();
  useEffect(() => {
    const h = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);
  const latest = activity[0];
  return (
    <div className="live-wrap" ref={ref}>
      <button className={`live-pill ${live ? 'is-on' : ''}`} onClick={actions.toggleLive} title={live ? 'Pause live updates' : 'Resume live updates'}>
        <span className="live-dot" /> {live ? 'Live' : 'Paused'} <Icon name={live ? 'pause' : 'play'} size={12} />
      </button>
      {latest && <button className="live-ticker" key={latest.at} onClick={() => navigate(`/item/${latest.id}`)}><SourceBadge source={latest.source} /> <b>{latest.actor}</b> {latest.text}</button>}
      <button className="btn btn-icon bell" onClick={() => { setOpen((o) => !o); actions.markSeen(); }} aria-label={`Activity, ${unseen} new`}>
        <Icon name="bell" />{unseen > 0 && <span className="bell-n">{unseen}</span>}
      </button>
      {open && (
        <div className="activity-pop">
          <div className="menu-title">Live activity</div>
          {activity.length ? activity.slice(0, 12).map((a) => (
            <button key={a.key + a.at} className="activity-row" onClick={() => { setOpen(false); navigate(`/item/${a.id}`); }}>
              <SourceBadge source={a.source} />
              <span><b>{a.actor}</b> {a.text}<span className="muted small"> · {fmtAgo(a.at)}</span></span>
            </button>
          )) : <p className="muted small" style={{ padding: '4px 8px' }}>New events from your tools appear here as they happen.</p>}
        </div>
      )}
    </div>
  );
}

/** Bars of events per hour today. Single series: one hue, no legend, hover tooltip, table view. */
export function ActivityChart({ enriched }) {
  const [hover, setHover] = useState(null);
  const [table, setTable] = useState(false);
  const data = useMemo(() => {
    const now = new Date(), start = new Date(now); start.setHours(Math.max(0, now.getHours() - 11), 0, 0, 0);
    const buckets = Array.from({ length: 12 }, (_, i) => ({ h: new Date(start.getTime() + i * 36e5), n: 0, bySrc: {} }));
    for (const it of enriched) for (const e of it.timeline || []) {
      const idx = Math.floor((e.at - start.getTime()) / 36e5);
      if (idx >= 0 && idx < 12) { buckets[idx].n++; buckets[idx].bySrc[e.source] = (buckets[idx].bySrc[e.source] || 0) + 1; }
    }
    return buckets;
  }, [enriched]);
  const max = Math.max(4, ...data.map((d) => d.n));
  const total = data.reduce((a, d) => a + d.n, 0);
  const W = 560, Hh = 140, pad = 22, bw = (W - pad) / data.length;
  const label = (d) => d.h.toLocaleTimeString([], { hour: 'numeric' });
  return (
    <div className="chart">
      <div className="chart-head">
        <div><span className="chart-big">{total}</span> <span className="muted">events across tools, last 12 hours</span></div>
        <button className="link small" onClick={() => setTable((t) => !t)}>{table ? 'Show chart' : 'View as table'}</button>
      </div>
      {table ? (
        <table className="mini-table"><thead><tr><th>Hour</th><th>Events</th></tr></thead>
          <tbody>{data.map((d) => <tr key={+d.h}><td>{label(d)}</td><td>{d.n}</td></tr>)}</tbody></table>
      ) : (
        <div className="chart-plot" onMouseLeave={() => setHover(null)}>
          <svg viewBox={`0 0 ${W} ${Hh + 18}`} role="img" aria-label={`Events per hour: ${data.map((d) => `${label(d)} ${d.n}`).join(', ')}`}>
            {[0, 0.5, 1].map((g) => <line key={g} x1={pad} x2={W} y1={Hh - g * (Hh - 8)} y2={Hh - g * (Hh - 8)} className="grid" />)}
            <text x={pad - 6} y={12} className="axis" textAnchor="end">{max}</text>
            <text x={pad - 6} y={Hh} className="axis" textAnchor="end">0</text>
            {data.map((d, i) => {
              const h = (d.n / max) * (Hh - 8), x = pad + i * bw + 3, w = bw - 6;
              return (
                <g key={i} onMouseEnter={() => setHover(i)}>
                  <rect x={pad + i * bw} y={0} width={bw} height={Hh} fill="transparent" />
                  {d.n > 0 && <path className={`bar ${hover === i ? 'is-hover' : ''}`} d={`M${x},${Hh} v${-Math.max(0, h - 4)} q0,-4 4,-4 h${w - 8} q4,0 4,4 v${Math.max(0, h - 4)} z`} style={{ animationDelay: `${i * 30}ms` }} />}
                  {(i % 2 === 1 || i === data.length - 1) && <text x={pad + i * bw + bw / 2} y={Hh + 14} className="axis" textAnchor="middle">{label(d)}</text>}
                </g>
              );
            })}
          </svg>
          {hover != null && (
            <div className="tip" style={{ left: `${((pad + hover * bw + bw / 2) / W) * 100}%` }}>
              <b>{label(data[hover])}</b> · {data[hover].n} event{data[hover].n === 1 ? '' : 's'}
              <div className="tip-src">{Object.entries(data[hover].bySrc).map(([k, v]) => <span key={k}><SourceBadge source={k} /> {v}</span>)}</div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** ⌘K command palette: jump to items, pages and actions. */
export function CommandPalette({ enriched }) {
  const open = useStore((s) => s.palette);
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const inputRef = useRef();
  useEffect(() => {
    const k = (e) => {
      if (e.key === 'k' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); actions.openPalette(!open); }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open]);
  useEffect(() => { if (open) { setQ(''); setSel(0); setTimeout(() => inputRef.current?.focus(), 0); } }, [open]);

  const commands = useMemo(() => [
    { id: 'go-dash', label: 'Go to Dashboard', icon: 'home', run: () => navigate('/') },
    { id: 'go-feed', label: 'Go to Priority feed', icon: 'list', run: () => navigate('/feed') },
    { id: 'go-team', label: 'Go to Team', icon: 'users', run: () => navigate('/team') },
    { id: 'go-search', label: 'Search everything', icon: 'search', run: () => navigate('/search') },
    { id: 'theme', label: 'Toggle dark mode', icon: 'moon', run: actions.toggleTheme },
    { id: 'live', label: 'Pause / resume live updates', icon: 'pause', run: actions.toggleLive },
    { id: 'blocked', label: 'Show everything blocked', icon: 'block', run: () => navigate('/search?q=blocked') },
    { id: 'reset', label: 'Reset demo data', icon: 'refresh', run: actions.reset },
  ], []);
  const ql = q.toLowerCase();
  const results = [
    ...commands.filter((c) => c.label.toLowerCase().includes(ql)).map((c) => ({ ...c, group: 'Actions' })),
    ...enriched.filter((i) => !ql || i.id.toLowerCase().includes(ql) || i.title.toLowerCase().includes(ql)).slice(0, ql ? 8 : 5)
      .map((i) => ({ id: i.id, label: shortTitle(i), sub: i.id, source: i.source, group: 'Work items', run: () => navigate(`/item/${i.id}`) })),
  ];
  if (!open) return null;
  const run = (r) => { actions.openPalette(false); r.run(); };
  return (
    <div className="palette-bg" onMouseDown={() => actions.openPalette(false)}>
      <div className="palette" onMouseDown={(e) => e.stopPropagation()} role="dialog" aria-label="Command palette">
        <div className="palette-in">
          <Icon name="search" size={18} />
          <input ref={inputRef} value={q} placeholder="Type a command or search work…" onChange={(e) => { setQ(e.target.value); setSel(0); }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(results.length - 1, s + 1)); }
              else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(0, s - 1)); }
              else if (e.key === 'Enter' && results[sel]) run(results[sel]);
              else if (e.key === 'Escape') actions.openPalette(false);
            }} />
          <kbd>esc</kbd>
        </div>
        <div className="palette-list">
          {results.length === 0 && <p className="muted small" style={{ padding: 14 }}>No matches for “{q}”.</p>}
          {results.map((r, i) => (
            <div key={r.group + r.id}>
              {(i === 0 || results[i - 1].group !== r.group) && <div className="menu-title">{r.group}</div>}
              <button className={`palette-row ${i === sel ? 'is-sel' : ''}`} onMouseEnter={() => setSel(i)} onClick={() => run(r)}>
                {r.source ? <SourceBadge source={r.source} /> : <Icon name={r.icon} />}
                <span>{r.label}</span>{r.sub && <span className="mono muted ml-auto">{r.sub}</span>}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

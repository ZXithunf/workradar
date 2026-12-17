import { useEffect, useRef, useState } from 'react';
import { TEAM, MANAGER, SOURCES } from '../data/mock.js';
import { actions, snoozeOptions, useStore } from '../store.js';
import { personName } from '../ai/engine.js';

const PATHS = {
  radar: 'M12 2a10 10 0 1 0 10 10M12 6a6 6 0 1 0 6 6M12 12l7-7',
  home: 'M3 11l9-8 9 8M5 10v10h14V10',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3',
  users: 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
  check: 'M20 6L9 17l-5-5',
  clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2',
  user: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  sparkle: 'M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z',
  alert: 'M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01',
  block: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM4.9 4.9l14.2 14.2',
  refresh: 'M23 4v6h-6M1 20v-6h6M3.5 9a9 9 0 0 1 14.9-3.4L23 10M1 14l4.6 4.4A9 9 0 0 0 20.5 15',
  arrowLeft: 'M19 12H5M12 19l-7-7 7-7',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  x: 'M18 6L6 18M6 6l12 12',
  ship: 'M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z',
  zap: 'M13 2L3 14h9l-1 8 10-12h-9l1-8z',
  inbox: 'M22 12h-6l-2 3h-4l-2-3H2M5.5 5.1L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.8 4H7.2a2 2 0 0 0-1.7 1.1z',
  wifiOff: 'M1 1l22 22M16.7 11.1A11 11 0 0 1 19 12.6M5 12.6a11 11 0 0 1 5.2-2.5M10.7 5A16 16 0 0 1 22.6 9M1.4 9a16 16 0 0 1 4.7-3M8.5 16.1a5 5 0 0 1 7 0M12 20h.01',
  link: 'M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7',
  undo: 'M3 7v6h6M21 17a9 9 0 0 0-15-6.7L3 13',
  moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z',
  sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4',
  bell: 'M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0',
  pause: 'M6 4h4v16H6zM14 4h4v16h-4z',
  play: 'M5 3l14 9-14 9V3z',
  command: 'M18 3a3 3 0 0 0-3 3v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6a3 3 0 1 0-3 3h12a3 3 0 0 0 0-6z',
  chart: 'M3 3v18h18M7 16v-4M12 16V8M17 16v-7',
  trend: 'M23 6l-9.5 9.5-5-5L1 18M17 6h6v6',
};
export function Icon({ name, size = 16, className = '', style }) {
  return (
    <svg className={`icon ${className}`} style={style} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}

export function Avatar({ id, size = 28 }) {
  if (!id) return <span className="avatar avatar-empty" style={{ width: size, height: size }} title="Unassigned">?</span>;
  const p = id === 'me' ? { name: MANAGER.name, color: '#111827' } : TEAM.find((t) => t.id === id) || { name: id, color: '#64748b' };
  const ini = p.name.split(' ').map((x) => x[0]).join('').slice(0, 2);
  return <span className="avatar" title={personName(id)} style={{ width: size, height: size, background: p.color, fontSize: size * 0.38 }}>{ini}</span>;
}

export function SourceBadge({ source, withLabel = false }) {
  const s = SOURCES[source];
  return (
    <span className="source" style={{ '--c': s.color }} title={s.label}>
      <span className="source-dot">{s.label[0]}</span>{withLabel && <span>{s.label}</span>}
    </span>
  );
}

export function ScoreBadge({ score, bucket, size = 40 }) {
  const r = (size - 6) / 2, c = 2 * Math.PI * r, pct = Math.min(100, score) / 100;
  return (
    <span className={`score score-${bucket}`} style={{ width: size, height: size }} title={`Priority score ${score}/100`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} className="score-track" />
        <circle cx={size / 2} cy={size / 2} r={r} className="score-arc" strokeDasharray={`${c * pct} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      </svg>
      <b>{score}</b>
    </span>
  );
}

/** Animates a number from its previous value. */
export function CountUp({ value, ms = 700 }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = performance.now(), a = from.current, b = value;
    if (a === b) return;
    let raf;
    const tick = (t) => {
      const k = Math.min(1, (t - start) / ms), e = 1 - Math.pow(1 - k, 3);
      setShown(Math.round(a + (b - a) * e));
      if (k < 1) raf = requestAnimationFrame(tick); else from.current = b;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);
  return <>{shown}</>;
}

const STATUS_LABEL = { open: 'Open', in_progress: 'In progress', blocked: 'Blocked', done: 'Done' };
export function StatusPill({ status }) {
  return <span className={`pill pill-${status}`}>{STATUS_LABEL[status]}</span>;
}
export function SevPill({ sev }) {
  return <span className={`sev sev-${sev}`}>{sev}</span>;
}

function useOutside(ref, onClose) {
  useEffect(() => {
    const h = (e) => ref.current && !ref.current.contains(e.target) && onClose();
    const k = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('mousedown', h); document.addEventListener('keydown', k);
    return () => { document.removeEventListener('mousedown', h); document.removeEventListener('keydown', k); };
  }, [ref, onClose]);
}

function Menu({ label, icon, children, compact, title }) {
  const [open, setOpen] = useState(false);
  const ref = useRef();
  useOutside(ref, () => setOpen(false));
  return (
    <div className="menu" ref={ref}>
      <button className={`btn ${compact ? 'btn-icon' : ''}`} onClick={(e) => { e.stopPropagation(); setOpen((o) => !o); }} title={title || label} aria-haspopup="menu" aria-expanded={open}>
        <Icon name={icon} />{!compact && <span>{label}</span>}
      </button>
      {open && <div className="menu-pop" role="menu" onClick={(e) => { e.stopPropagation(); setOpen(false); }}>{children}</div>}
    </div>
  );
}

export function ItemActions({ item, compact = false }) {
  if (item.status === 'done')
    return <button className="btn" onClick={(e) => { e.stopPropagation(); actions.reopen(item.id); }}><Icon name="undo" />{!compact && 'Reopen'}</button>;
  return (
    <div className="actions" onClick={(e) => e.stopPropagation()}>
      <Menu label="Assign" icon="user" compact={compact}>
        <div className="menu-title">Assign to</div>
        {[{ id: 'me', name: `${MANAGER.first} (you)` }, ...TEAM].map((p) => (
          <button key={p.id} className={`menu-item ${item.assignee === p.id ? 'is-current' : ''}`} onClick={() => actions.assign(item.id, p.id, p.name)}>
            <Avatar id={p.id} size={20} /> {p.name}{item.assignee === p.id && <Icon name="check" className="ml-auto" />}
          </button>
        ))}
      </Menu>
      {item.snoozed ? (
        <button className="btn" onClick={() => actions.unsnooze(item.id)} title="Unsnooze"><Icon name="clock" />{!compact && 'Unsnooze'}</button>
      ) : (
        <Menu label="Snooze" icon="clock" compact={compact}>
          <div className="menu-title">Snooze</div>
          {snoozeOptions().map((o) => <button key={o.label} className="menu-item" onClick={() => actions.snooze(item.id, o.until, o.label)}>{o.label}</button>)}
        </Menu>
      )}
      <button className="btn btn-primary" onClick={() => actions.markDone(item.id)} title="Mark done (e)"><Icon name="check" />{!compact && 'Mark done'}</button>
    </div>
  );
}

export function Toast() {
  const t = useStore((s) => s.toast);
  if (!t) return null;
  return (
    <div className={`toast toast-${t.kind || 'ok'}`} role="status" key={t.id}>
      {t.kind === 'live' ? <span className="live-dot" /> : <Icon name="check" />} <span>{t.msg}</span>
      {t.undoable && <button className="toast-undo" onClick={actions.undo}>Undo</button>}
      <button className="toast-x" onClick={actions.dismissToast} aria-label="Dismiss"><Icon name="x" size={14} /></button>
    </div>
  );
}

export function EmptyState({ icon = 'inbox', title, body, action, tone = 'neutral' }) {
  return (
    <div className={`empty empty-${tone}`}>
      <div className="empty-icon"><Icon name={icon} size={28} /></div>
      <h3>{title}</h3>
      {body && <p>{body}</p>}
      {action}
    </div>
  );
}

export function Card({ title, icon, right, children, className = '' }) {
  return (
    <section className={`card ${className}`}>
      {(title || right) && (
        <header className="card-h">
          <h2>{icon && <Icon name={icon} />} {title}</h2>
          {right}
        </header>
      )}
      {children}
    </section>
  );
}

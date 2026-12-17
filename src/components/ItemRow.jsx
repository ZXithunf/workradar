import { useNow } from '../clock.js';
import { Avatar, ItemActions, ScoreBadge, SevPill, SourceBadge, StatusPill, Icon } from './ui.jsx';
import { fmtAgo, fmtDue, personName } from '../ai/engine.js';
import { navigate } from '../router.js';

export function highlight(text, words) {
  if (!words?.length) return text;
  const re = new RegExp(`(${words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'ig');
  return text.split(re).map((part, i) => (i % 2 === 1 ? <mark key={i}>{part}</mark> : part));
}

export default function ItemRow({ item, selected, words, showReasons = true, onFocus }) {
  const now = useNow();
  return (
    <div
      className={`row ${selected ? 'is-selected' : ''} ${item.status === 'done' ? 'is-done' : ''} ${item.freshAt && now - item.freshAt < 20000 ? 'is-fresh' : ''}`}
      role="button" tabIndex={0}
      onClick={() => navigate(`/item/${item.id}`)}
      onKeyDown={(e) => e.key === 'Enter' && e.target === e.currentTarget && navigate(`/item/${item.id}`)}
      onFocus={onFocus}
      data-id={item.id}
    >
      <ScoreBadge score={item.score} bucket={item.bucket} />
      <div className="row-main">
        <div className="row-meta">
          <SourceBadge source={item.source} />
          <span className="mono">{item.id}</span>
          {item.freshAt && now - item.freshAt < 5 * 60000 && <span className="pill pill-new">Updated</span>}
          <SevPill sev={item.severity} />
          <StatusPill status={item.status} />
          {item.snoozed && <span className="pill pill-snoozed"><Icon name="clock" size={12} /> Snoozed</span>}
          <span className="muted">· {fmtAgo(item.updatedAt)}</span>
          {item.dueAt && item.status !== 'done' && <span className={`muted ${item.dueAt - now < 8 * 36e5 ? 'text-warn' : ''}`}>· {fmtDue(item.dueAt)}</span>}
        </div>
        <div className="row-title">{highlight(item.title, words)}</div>
        {item.blockedBy && item.status !== 'done' && (
          <div className="row-blocked"><Icon name="block" size={13} /> {item.blockedBy.reason} · waiting on {personName(item.blockedBy.on)}</div>
        )}
        {showReasons && item.reasons?.length > 0 && (
          <div className="chips">{item.reasons.slice(0, 3).map((r) => <span className="chip" key={r.label}>{r.label}</span>)}</div>
        )}
      </div>
      <div className="row-side">
        <Avatar id={item.assignee} size={26} />
        <ItemActions item={item} compact />
      </div>
    </div>
  );
}

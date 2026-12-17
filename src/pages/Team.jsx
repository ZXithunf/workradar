import { Avatar, Card, Icon } from '../components/ui.jsx';
import { blockedPeople, fmtAgo, personName } from '../ai/engine.js';
import { TEAM } from '../data/mock.js';
import { navigate } from '../router.js';

export default function Team({ enriched }) {
  const blocked = new Map(blockedPeople(enriched).map((b) => [b.person, b]));
  const open = enriched.filter((i) => i.status !== 'done' && !i.snoozed);
  // Who is a bottleneck for others?
  const waitingOn = {};
  for (const i of open) if (i.blockedBy?.on) (waitingOn[i.blockedBy.on] ||= []).push(i);

  return (
    <div className="page">
      <h1 className="page-title">Team</h1>
      <p className="muted">Who is blocked, who is the bottleneck, and how loaded everyone is.</p>
      <div className="team-grid">
        {TEAM.map((p) => {
          const mine = open.filter((i) => i.assignee === p.id);
          const b = blocked.get(p.id);
          const w = waitingOn[p.id] || [];
          return (
            <Card key={p.id} className={`member ${b ? 'is-blocked' : ''}`}>
              <div className="member-h">
                <Avatar id={p.id} size={40} />
                <div><b>{p.name}</b><div className="muted small">{p.role}</div></div>
                {b ? <span className="pill pill-blocked ml-auto"><Icon name="block" size={12} /> Blocked</span> : <span className="pill pill-ok ml-auto">On track</span>}
              </div>
              <div className="member-stats">
                <span><b>{mine.length}</b> open</span>
                <span><b>{mine.filter((i) => i.bucket === 'now').length}</b> urgent</span>
                <span className={w.length ? 'text-warn' : ''}><b>{w.length}</b> waiting on them</span>
              </div>
              {b && b.items.map((i) => (
                <button key={i.id} className="member-block" onClick={() => navigate(`/item/${i.id}`)}>
                  <span className="mono">{i.id}</span> {i.blockedBy?.reason}
                  <span className="muted small"> · {fmtAgo(i.blockedBy?.since || i.updatedAt).replace(' ago', '')} · waiting on {personName(i.blockedBy?.on)}</span>
                </button>
              ))}
              {w.length > 0 && <div className="small text-warn">⚠ Bottleneck: {[...new Set(w.map((i) => personName(i.assignee).split(' ')[0]))].join(', ')} waiting ({w.map((i) => i.id).join(', ')})</div>}
            </Card>
          );
        })}
      </div>
    </div>
  );
}

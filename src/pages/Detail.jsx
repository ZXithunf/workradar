import { Avatar, Card, EmptyState, Icon, ItemActions, ScoreBadge, SevPill, SourceBadge, StatusPill } from '../components/ui.jsx';
import { fmtAgo, fmtDue, personName } from '../ai/engine.js';
import { SOURCES } from '../data/mock.js';
import { navigate } from '../router.js';

export default function Detail({ id, enriched }) {
  const item = enriched.find((i) => i.id === id);
  if (!item) return (
    <div className="page">
      <EmptyState icon="alert" tone="error" title="We couldn't find that item"
        body={`"${id}" may have been deleted in its source tool, or you may not have access to it.`}
        action={<button className="btn" onClick={() => navigate('/feed')}>Back to priority feed</button>} />
    </div>
  );
  const linked = (item.links || []).map((l) => enriched.find((i) => i.id === l)).filter(Boolean);
  const max = Math.max(1, ...item.reasons.map((r) => r.pts));

  return (
    <div className="page detail">
      <button className="link back" onClick={() => history.length > 1 ? history.back() : navigate('/feed')}><Icon name="arrowLeft" size={14} /> Back</button>

      <header className="detail-head">
        <div className="row-meta">
          <SourceBadge source={item.source} withLabel />
          <span className="mono">{item.id}</span> <span className="muted">· {item.kind}</span>
          <SevPill sev={item.severity} /> <StatusPill status={item.status} />
          {item.snoozed && <span className="pill pill-snoozed"><Icon name="clock" size={12} /> Snoozed until {new Date(item.snoozedUntil).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' })}</span>}
        </div>
        <h1>{item.title}</h1>
        <div className="detail-actions">
          <ItemActions item={item} />
          <a className="btn btn-ghost" href="#" onClick={(e) => e.preventDefault()} title="Opens the item in its source tool (disabled in the mock)"><Icon name="link" /> Open in {SOURCES[item.source].label}</a>
        </div>
      </header>

      <div className="detail-grid">
        <div className="detail-main">
          <section className="card ai-card">
            <header className="card-h"><h2><Icon name="sparkle" /> AI summary</h2><span className="muted small">from {item.timeline.length} events</span></header>
            <p className="tldr">{item.tldr}</p>
            {item.nextAction && item.status !== 'done' && (
              <div className="next"><b>Suggested next step:</b> {item.nextAction}</div>
            )}
          </section>

          {item.status !== 'done' && (
            <Card title={<>Why it's ranked <ScoreBadge score={item.score} bucket={item.bucket} /></>} icon="zap">
              <ul className="reasons">
                {item.reasons.map((r) => (
                  <li key={r.label}>
                    <span>{r.label}</span>
                    <span className="bar"><span style={{ width: `${(r.pts / max) * 100}%` }} /></span>
                    <span className="mono muted">+{r.pts}</span>
                  </li>
                ))}
              </ul>
              <p className="muted small">Scores are rule-based so they can always be explained. Buckets: ≥55 needs attention now, 30–54 today, below 30 later.</p>
            </Card>
          )}

          <Card title="Activity across tools" icon="clock">
            <ul className="timeline">
              {[...item.timeline].sort((a, b) => b.at - a.at).map((e, i) => (
                <li key={i} className="no-click">
                  <span className="tl-time">{fmtAgo(e.at)}</span>
                  <SourceBadge source={e.source} />
                  <span><b>{e.actor}</b> {e.text}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <aside className="detail-side card">
          <dl>
            <dt>Owner</dt><dd><Avatar id={item.assignee} size={22} /> {personName(item.assignee)}</dd>
            <dt>Reported by</dt><dd>{item.reporter}</dd>
            {item.blockedBy && item.status !== 'done' && (<><dt>Blocked by</dt><dd className="text-blocked">{item.blockedBy.reason}<br /><span className="muted small">waiting on {personName(item.blockedBy.on)} · {fmtAgo(item.blockedBy.since).replace(' ago', '')}</span></dd></>)}
            <dt>Due</dt><dd>{item.status === 'done' ? `Done ${fmtAgo(item.doneAt)}` : fmtDue(item.dueAt)}</dd>
            <dt>Created</dt><dd>{fmtAgo(item.createdAt)}</dd>
            <dt>Updated</dt><dd>{fmtAgo(item.updatedAt)}</dd>
            <dt>Labels</dt><dd className="chips">{item.labels.map((l) => <span className="chip" key={l}>{l}</span>)}</dd>
          </dl>
          {linked.length > 0 && (<>
            <h4>Linked items</h4>
            <ul className="linked">
              {linked.map((l) => <li key={l.id}><button className="link" onClick={() => navigate(`/item/${l.id}`)}><SourceBadge source={l.source} /> <span className="mono">{l.id}</span> {l.title}</button></li>)}
            </ul>
          </>)}
        </aside>
      </div>
    </div>
  );
}

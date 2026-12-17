import { useNow } from '../clock.js';
import { useEffect, useState } from 'react';
import { Avatar, Card, CountUp, EmptyState, Icon, ScoreBadge, SourceBadge } from '../components/ui.jsx';
import { ActivityChart } from '../components/Live.jsx';
import { blockedPeople, dedupeLinked, fmtAgo, firstName, happenedToday, localBrief, personName, shortTitle } from '../ai/engine.js';
import { claudeBrief } from '../ai/claude.js';
import { actions, useStore } from '../store.js';
import { navigate } from '../router.js';
import { MANAGER } from '../data/mock.js';

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

function BriefCard({ enriched }) {
  const apiKey = useStore((s) => s.apiKey);
  const local = localBrief(enriched);
  const [llm, setLlm] = useState(null);
  const [state, setState] = useState('idle'); // idle | loading | error
  const [err, setErr] = useState('');
  const brief = llm || local;

  const run = async () => {
    if (!apiKey) return;
    setState('loading'); setErr('');
    try { setLlm(await claudeBrief(apiKey, enriched)); setState('idle'); }
    catch (e) { setState('error'); setErr(e?.message?.slice(0, 160) || 'Request failed'); }
  };
  // Live LLM brief once per load when a key exists; local brief otherwise.
  useEffect(() => { if (apiKey && !llm) run(); }, [apiKey]); // eslint-disable-line
  // Local brief always reflects the latest actions; LLM brief is a snapshot.
  const stale = llm && enriched.some((i) => i.updatedAt > llm.generatedAt);

  return (
    <section className={`card brief ${state === 'loading' ? 'is-loading' : ''}`}>
      <header className="card-h">
        <h2><Icon name="sparkle" /> AI daily brief</h2>
        <div className="brief-meta">
          <span className={`engine engine-${brief.engine}`}>{brief.engine === 'claude' ? 'Claude' : 'Local engine'}</span>
          <span className="muted">updated {fmtAgo(brief.generatedAt)}</span>
          {apiKey ? (
            <button className="btn btn-ghost" onClick={run} disabled={state === 'loading'}><Icon name="refresh" className={state === 'loading' ? 'spin' : ''} />{state === 'loading' ? 'Writing…' : 'Regenerate'}</button>
          ) : (
            <button className="btn btn-ghost" onClick={() => navigate('/settings')}><Icon name="zap" />Connect Claude</button>
          )}
        </div>
      </header>
      {state === 'error' && <div className="banner banner-warn"><Icon name="alert" /> Claude couldn't write the brief ({err}). Showing the local brief instead.</div>}
      {stale && <div className="banner banner-info"><Icon name="refresh" /> You've changed items since this brief was written. <button className="link" onClick={run}>Regenerate</button></div>}
      {state === 'loading' && <div className="ai-progress" />}
      {state === 'loading' && !llm ? (
        <div className="skeleton-wrap">{[90, 70, 80, 60].map((w, i) => <div key={i} className="skeleton" style={{ width: `${w}%` }} />)}</div>
      ) : (
        <div className="brief-body">
          <p className="brief-headline" key={brief.headline}>{brief.headline}</p>
          <div className="brief-cols">
            <div>
              <h4><span className="dot dot-now" /> Needs you now</h4>
              {brief.now.length ? <ul>{brief.now.map((n) => <li key={n.id}><button className="link mono" onClick={() => navigate(`/item/${n.id}`)}>{n.id}</button> {n.text}</li>)}</ul> : <p className="muted">Nothing urgent.</p>}
            </div>
            <div>
              <h4><span className="dot dot-blocked" /> Who's blocked</h4>
              {brief.blocked.length ? <ul>{brief.blocked.map((b) => <li key={b.id + b.person}><button className="link mono" onClick={() => navigate(`/item/${b.id}`)}>{b.id}</button> {b.text}</li>)}</ul> : <p className="muted">No one is blocked.</p>}
            </div>
          </div>
          {brief.shipped.length > 0 && <p className="brief-shipped"><Icon name="ship" size={14} /> <b>Shipped today:</b> {brief.shipped.map((s) => s.text).join(' · ')}</p>}
          {brief.risk && <p className="brief-risk"><Icon name="alert" size={14} /> {brief.risk}</p>}
        </div>
      )}
      <footer className="brief-foot muted">Generated from {enriched.length} items across Jira, GitHub, Slack and Email. AI can be wrong; every line links to its source.</footer>
    </section>
  );
}

function Stat({ label, value, tone, onClick, sub, icon }) {
  return (
    <button className={`stat stat-${tone}`} onClick={onClick}>
      <span className="stat-top"><span className="stat-l">{label}</span><span className="stat-ic"><Icon name={icon} size={16} /></span></span>
      <span className="stat-v"><CountUp value={value} /></span>
      {sub && <span className="stat-s">{sub}</span>}
    </button>
  );
}

export default function Dashboard({ enriched }) {
  const now = useNow();
  const open = enriched.filter((i) => i.status !== 'done' && !i.snoozed);
  const nowItems = dedupeLinked(open.filter((i) => i.bucket === 'now'));
  const blocked = blockedPeople(enriched);
  const events = happenedToday(enriched).slice(0, 14);
  const shipped = enriched.filter((i) => i.status === 'done' && i.doneAt && now - i.doneAt < 12 * 36e5);
  const dueToday = open.filter((i) => i.dueAt && i.dueAt - now < 24 * 36e5);
  const top = dedupeLinked(open).slice(0, 5);

  if (!enriched.length) return (
    <div className="page">
      <h1 className="page-title">{greeting()}, {MANAGER.first}</h1>
      <EmptyState icon="inbox" tone="good" title="You're all caught up"
        body="No open work from Jira, GitHub, Slack or Email needs you right now. New items appear here as soon as they sync."
        action={<button className="btn" onClick={() => actions.setWorkspace('demo')}>Load demo workspace</button>} />
    </div>
  );

  return (
    <div className="page">
      <section className="hero">
        <div className="hero-radar" aria-hidden="true"><span className="ring r1" /><span className="ring r2" /><span className="ring r3" /><span className="hero-sweep" />
          {nowItems.slice(0, 5).map((i, k) => <span key={i.id} className="blip" style={{ '--a': `${k * 67 + 20}deg`, '--d': `${40 + (100 - i.score) * 2}px` }} />)}
        </div>
        <div className="hero-text">
          <p className="hero-date">{new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })} · Payments &amp; Platform · 6 people</p>
          <h1>{greeting()}, {MANAGER.first}</h1>
          <p className="hero-sub">{nowItems.length ? <>You have <b>{nowItems.length} {nowItems.length === 1 ? 'thing' : 'things'}</b> to act on and <b>{blocked.length} {blocked.length === 1 ? 'person' : 'people'}</b> waiting on someone.</> : 'Nothing needs you right now. Your team is moving.'}</p>
          <div className="hero-actions">
            <button className="btn btn-hero" onClick={() => navigate('/feed?tab=now')}><Icon name="zap" /> Start triage</button>
            <button className="btn btn-hero-ghost" onClick={() => navigate('/team')}><Icon name="users" /> Unblock people</button>
          </div>
        </div>
      </section>

      <div className="stats">
        <Stat icon="zap" label="Need you now" value={nowItems.length} tone="now" onClick={() => navigate('/feed?tab=now')} sub={`${open.filter((i) => i.bucket === 'now').length} feed items, linked ones grouped`} />
        <Stat icon="block" label="People blocked" value={blocked.length} tone="blocked" onClick={() => navigate('/team')} sub={blocked.map((b) => firstName(b.person)).join(', ') || 'Nobody'} />
        <Stat icon="clock" label="Due in 24h" value={dueToday.length} tone="due" onClick={() => navigate('/search?q=due:today')} sub="across all sources" />
        <Stat icon="ship" label="Shipped today" value={shipped.length} tone="good" onClick={() => navigate('/feed?tab=done')} sub="closed, merged or released" />
      </div>

      <BriefCard enriched={enriched} />

      <div className="grid-2">
        <Card title="Top work for today" icon="list" right={<button className="link" onClick={() => navigate('/feed')}>Open priority feed →</button>}>
          {top.length ? (
            <ol className="toplist">
              {top.map((i) => (
                <li key={i.id} className={i.freshAt && now - i.freshAt < 20000 ? 'is-fresh' : ''} onClick={() => navigate(`/item/${i.id}`)}>
                  <ScoreBadge score={i.score} bucket={i.bucket} />
                  <div>
                    <div className="toplist-t">{shortTitle(i)}</div>
                    <div className="muted small"><SourceBadge source={i.source} /> <span className="mono">{i.id}</span>{i.grouped?.length > 0 && <span className="linked-n" title={i.grouped.map((g) => g.id).join(', ')}>+{i.grouped.length} linked</span>} · {i.reasons.slice(0, 2).map((r) => r.label).join(' · ')}</div>
                  </div>
                  <Avatar id={i.assignee} size={24} />
                </li>
              ))}
            </ol>
          ) : <EmptyState icon="check" tone="good" title="Inbox zero" body="Everything open is done or snoozed." />}
        </Card>

        <Card title="Who's blocked" icon="block" right={<button className="link" onClick={() => navigate('/team')}>Team view →</button>}>
          {blocked.length ? (
            <ul className="blocked-list">
              {blocked.map((b) => {
                const it = b.items[0];
                return (
                  <li key={b.person} onClick={() => navigate(`/item/${it.id}`)}>
                    <Avatar id={b.person} size={32} />
                    <div>
                      <div><b>{personName(b.person)}</b> <span className="muted">· blocked {fmtAgo(it.blockedBy?.since || it.updatedAt).replace(' ago', '')}</span></div>
                      <div className="small">{it.blockedBy?.reason} <span className="muted">({it.id})</span></div>
                      {it.blockedBy?.on && <div className="small muted">Can be unblocked by <b>{personName(it.blockedBy.on)}</b></div>}
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : <EmptyState icon="check" tone="good" title="Nobody is blocked" />}
        </Card>
      </div>

      <div className="grid-2 grid-2-even">
      <Card title="Activity today" icon="chart"><ActivityChart enriched={enriched} /></Card>
      <Card title="What happened today" icon="clock">
        <ul className="timeline timeline-scroll">
          {events.map((e, idx) => (
            <li key={e.at + e.item.id + idx} className={now - e.at < 20000 ? 'is-fresh' : ''} onClick={() => navigate(`/item/${e.item.id}`)}>
              <span className="tl-time">{new Date(e.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span>
              <SourceBadge source={e.source} />
              <span><b>{e.actor}</b> {e.text} <span className="muted mono">· {e.item.id}</span></span>
            </li>
          ))}
        </ul>
      </Card>
      </div>
    </div>
  );
}

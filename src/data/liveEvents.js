// Simulated real-time feed. In production these arrive as webhooks
// (Jira, GitHub, Slack Events API, Gmail push). Each event is a pure
// function of the current items so it can be unit-tested.

const H = 3600_000;

function patch(items, id, fn) {
  let hit = false;
  const next = items.map((it) => {
    if (it.id !== id || it.status === 'done') return it;
    hit = true;
    return fn(it);
  });
  return hit ? next : null; // null = event no longer applies (e.g. item closed)
}
const ev = (now, actor, text, source) => ({ at: now, actor, text, source });
const touch = (it, now, e, extra = {}) => ({ ...it, ...extra, updatedAt: now, freshAt: now, timeline: [...(it.timeline || []), e] });

export const LIVE_SCRIPT = [
  {
    key: 'pr-approved',
    apply: (items, now) => patch(items, 'PR-1287', (it) => touch(it, now, ev(now, 'Sara Kim', 'Approved: "LGTM, tested the redirect path"', 'github'),
      { status: 'in_progress', blockedBy: null, tldr: 'Both approvals in. CI is re-running before merge.', nextAction: 'No action needed. Merge is queued.' })),
    notice: { source: 'github', actor: 'Sara Kim', text: 'approved PR #1287, so Arjun is unblocked', id: 'PR-1287' },
  },
  {
    key: 'merchants-up',
    apply: (items, now) => patch(items, 'PAY-412', (it) => touch(it, now, ev(now, 'Support lead', '3 more merchants report failed checkouts (41 total)', 'slack'),
      { signals: { ...it.signals, customerImpact: 41 }, blockedBy: null, status: 'in_progress', tldr: '41 EU merchants affected. Fix PR #1287 is approved and merging; deploy expected within the hour.' })),
    notice: { source: 'slack', actor: 'Support lead', text: 'reports 41 merchants affected by PAY-412', id: 'PAY-412' },
  },
  {
    key: 'latency-alert',
    apply: (items, now) => (items.some((i) => i.id === 'SL-alert') ? null : [{
      id: 'SL-alert', source: 'slack', kind: 'Alert', title: 'checkout-api p95 latency above 1.2s for 10 minutes',
      status: 'open', severity: 'P1', assignee: null, reporter: 'Monitoring bot',
      createdAt: now, updatedAt: now, freshAt: now, dueAt: now + 2 * H, labels: ['alert', 'payments', 'performance'],
      signals: { customerImpact: 12, exec: false, mentionsYou: false, security: false },
      blockedBy: null, links: ['PAY-412'],
      tldr: 'Latency on checkout-api doubled in the last 10 minutes. Likely related to retries from the PAY-412 3DS bug.',
      nextAction: 'Ask Arjun to confirm it is the same root cause; assign Tom if not.',
      timeline: [ev(now, 'Monitoring bot', 'Alert fired in #payments-alerts', 'slack')],
    }, ...items]),
    notice: { source: 'slack', actor: 'Monitoring bot', text: 'new P1 alert: checkout-api latency', id: 'SL-alert' },
  },
  {
    key: 'tom-qa',
    apply: (items, now) => patch(items, 'SL-qa', (it) => touch(it, now, ev(now, 'Tom Okafor', 'On it: expanding the QA database volume now', 'slack'),
      { signals: { ...it.signals, unansweredH: 0 } })),
    notice: { source: 'slack', actor: 'Tom Okafor', text: 'is fixing the QA environment', id: 'SL-qa' },
  },
  {
    key: 'pr-merged',
    apply: (items, now) => {
      const a = patch(items, 'PR-1287', (it) => touch(it, now, ev(now, 'Arjun Mehta', 'Merged and deployed to production', 'github'), { status: 'done', doneAt: now }));
      return a && (patch(a, 'PAY-412', (it) => touch(it, now, ev(now, 'Arjun Mehta', 'Fix deployed. Monitoring checkout success rate.', 'jira'),
        { severity: 'P1', dueAt: now + 3 * H, tldr: 'Fix is live. Checkout success rate recovering; watching for 2 hours before closing.', nextAction: 'Tell the support lead the fix is live.' })) || a);
    },
    notice: { source: 'github', actor: 'Arjun Mehta', text: 'merged and deployed the PAY-412 fix', id: 'PR-1287' },
  },
  {
    key: 'duplicate-charge',
    apply: (items, now) => (items.some((i) => i.id === 'PAY-421') ? null : [{
      id: 'PAY-421', source: 'jira', kind: 'Bug', title: 'Customer charged twice after timeout on retry',
      status: 'open', severity: 'P1', assignee: null, reporter: 'Support lead',
      createdAt: now, updatedAt: now, freshAt: now, dueAt: now + 8 * H, labels: ['payments', 'customer-facing'],
      signals: { customerImpact: 3, exec: false, mentionsYou: true, security: false },
      blockedBy: null, links: ['PAY-415'],
      tldr: '3 customers were charged twice when the payment API timed out and the client retried. Refunds issued manually.',
      nextAction: 'Assign to Arjun with PAY-415: both need an idempotency key.',
      timeline: [ev(now, 'Support lead', 'Created from 3 support tickets, @Priya FYI', 'jira')],
    }, ...items]),
    notice: { source: 'jira', actor: 'Support lead', text: 'opened P1 PAY-421: double charges', id: 'PAY-421' },
  },
  {
    key: 'qa-back',
    apply: (items, now) => patch(items, 'SL-qa', (it) => touch(it, now, ev(now, 'Tom Okafor', 'QA environment is back up', 'slack'), { status: 'done', doneAt: now, blockedBy: null })),
    notice: { source: 'slack', actor: 'Tom Okafor', text: 'brought the QA environment back, so Mei is unblocked', id: 'SL-qa' },
  },
  {
    key: 'privacy-copy',
    apply: (items, now) => patch(items, 'MOB-88', (it) => touch(it, now, ev(now, 'Lena Fischer', 'Posted final privacy copy, Legal approved', 'jira'),
      { status: 'in_progress', blockedBy: null, tldr: 'Privacy copy approved. Diego is resubmitting build 4.2 to the App Store.', nextAction: 'None. Diego owns the resubmission.' })),
    notice: { source: 'jira', actor: 'Lena Fischer', text: 'delivered the privacy copy, so Diego is unblocked', id: 'MOB-88' },
  },
  {
    key: 'sales-followup',
    apply: (items, now) => patch(items, 'SL-sales', (it) => touch(it, now, ev(now, 'VP Sales', 'Following up: any update on the Acme demo env?', 'slack'),
      { severity: 'P1', signals: { ...it.signals, unansweredH: 4 } })),
    notice: { source: 'slack', actor: 'VP Sales', text: 'is following up on the Acme demo', id: 'SL-sales' },
  },
];

// After the script ends, keep the feed alive with small background events.
const AMBIENT = [
  { id: 'GH-ci', source: 'github', actor: 'CI', text: 'Pipeline passed on main' },
  { id: 'WEB-305', source: 'jira', actor: 'Sara Kim', text: 'Fixed focus states on 3 more pages' },
  { id: 'MOB-90', source: 'jira', actor: 'Diego Alvarez', text: 'Crash rate down to 0.9% after date-picker rollback' },
  { id: 'OPS-55', source: 'jira', actor: 'Tom Okafor', text: 'Status page notice drafted' },
  { id: 'EM-globex', source: 'email', actor: 'Support lead', text: 'Customer asked for an ETA' },
];

export function nextLiveEvent(step) {
  if (step < LIVE_SCRIPT.length) return LIVE_SCRIPT[step];
  const a = AMBIENT[(step - LIVE_SCRIPT.length) % AMBIENT.length];
  return {
    key: `ambient-${step}`,
    apply: (items, now) => patch(items, a.id, (it) => touch(it, now, ev(now, a.actor, a.text, a.source))),
    notice: { source: a.source, actor: a.actor, text: a.text.charAt(0).toLowerCase() + a.text.slice(1), id: a.id },
  };
}

/** Applies the event at `step`; skips forward past events that no longer apply. */
export function applyLiveStep(items, step, now = Date.now(), maxSkip = 20) {
  for (let s = step, n = 0; n < maxSkip; s++, n++) {
    const e = nextLiveEvent(s);
    const next = e.apply(items, now);
    if (next) return { items: next, notice: { ...e.notice, at: now, key: e.key }, step: s + 1 };
  }
  return { items, notice: null, step: step + maxSkip };
}

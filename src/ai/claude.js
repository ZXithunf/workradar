// Optional live LLM mode. The key stays in this browser's localStorage and is
// sent only to api.anthropic.com. For production this call moves server-side
// (see docs/PRD: "Real-time architecture").
import Anthropic from '@anthropic-ai/sdk';
import { personName } from './engine.js';

const SYSTEM = `You are WorkRadar, a chief-of-staff assistant for an engineering manager.
You receive a JSON snapshot of the team's work, merged from Jira, GitHub, Slack and Email,
with a rule-based priority score per item. Write the manager's daily brief.
Rules:
- Be specific: name items by id and people by first name. No filler, no greetings.
- Items that are linked (linkedTo) describe one problem: mention them once, together.
- "now" = at most 4 things the manager personally should act on today, each with the concrete next step.
- "blocked" = one line per blocked person: what blocks them and who can unblock it.
- "shipped" = what was completed in the last 12 hours.
- "risk" = one sentence on the biggest risk if nothing changes, or null.
- Only use facts present in the snapshot. Never invent numbers, people or tickets.`;

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['headline', 'now', 'blocked', 'shipped', 'risk'],
  properties: {
    headline: { type: 'string' },
    now: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['id', 'text'], properties: { id: { type: 'string' }, text: { type: 'string' } } } },
    blocked: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['person', 'id', 'text'], properties: { person: { type: 'string' }, id: { type: 'string' }, text: { type: 'string' } } } },
    shipped: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['id', 'text'], properties: { id: { type: 'string' }, text: { type: 'string' } } } },
    risk: { type: ['string', 'null'] },
  },
};

function snapshot(enriched, now) {
  const compact = (i) => ({
    id: i.id, source: i.source, title: i.title, status: i.status, severity: i.severity, score: i.score,
    assignee: i.assignee ? personName(i.assignee) : null, assigneeId: i.assignee,
    blockedBy: i.blockedBy ? { reason: i.blockedBy.reason, waitingOn: personName(i.blockedBy.on), hours: Math.round((now - i.blockedBy.since) / 36e5) } : null,
    dueInHours: i.dueAt ? Math.round((i.dueAt - now) / 36e5) : null,
    why: i.reasons.map((r) => r.label), summary: i.tldr, linkedTo: i.links || [],
  });
  return {
    open: enriched.filter((i) => i.status !== 'done' && !i.snoozed).slice(0, 18).map(compact),
    doneLast12h: enriched.filter((i) => i.status === 'done' && i.doneAt && now - i.doneAt < 12 * 36e5).map((i) => ({ id: i.id, title: i.title })),
  };
}

export async function claudeBrief(apiKey, enriched, now = Date.now()) {
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true });
  const res = await client.beta.messages.create({
    model: 'claude-opus-5-5',
    max_tokens: 4000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
    system: SYSTEM,
    messages: [{ role: 'user', content: `Snapshot (JSON):\n${JSON.stringify(snapshot(enriched, now))}` }],
  });
  if (res.stop_reason === 'refusal') throw new Error('The model declined this request.');
  const text = res.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  const brief = JSON.parse(text);
  // Map person names back to ids for avatars.
  brief.blocked = (brief.blocked || []).map((b) => {
    const item = enriched.find((i) => i.id === b.id);
    return { ...b, person: item?.assignee || b.person };
  });
  return { ...brief, engine: 'claude', model: res.model, generatedAt: Date.now() };
}

import { describe, it, expect } from 'vitest';
import { buildMockItems } from '../../src/data/mock.js';
import { scoreItem, enrich, dedupeLinked, parseQuery, searchItems, blockedPeople, localBrief } from '../../src/ai/engine.js';

const NOW = new Date('2026-12-17T15:00:00Z').getTime();
const H = 3600_000;
const base = { id: 'T-1', title: 't', source: 'jira', status: 'open', severity: 'P2', signals: {} };

describe('scoreItem', () => {
  it('gives done items zero and the done bucket', () => {
    expect(scoreItem({ ...base, status: 'done' }, NOW)).toMatchObject({ score: 0, bucket: 'done' });
  });
  it('explains every point and sums to the score', () => {
    const r = scoreItem({ ...base, severity: 'P0', signals: { customerImpact: 40, security: true } }, NOW);
    expect(r.reasons.reduce((s, x) => s + x.pts, 0)).toBe(r.score);
    expect(r.reasons[0].label).toBe('P0 severity');
  });
  it('buckets: now >= 55, today 30-54, later < 30', () => {
    expect(scoreItem({ ...base, severity: 'P0', signals: { customerImpact: 40 } }, NOW).bucket).toBe('now');
    expect(scoreItem({ ...base, severity: 'P1', signals: { exec: true } }, NOW).bucket).toBe('today');
    expect(scoreItem({ ...base, severity: 'P3', assignee: 'tom' }, NOW).bucket).toBe('later');
  });
  it('scores overdue above due-soon above no due date', () => {
    const s = (dueAt) => scoreItem({ ...base, assignee: 'tom', dueAt }, NOW).score;
    expect(s(NOW - H)).toBeGreaterThan(s(NOW + 4 * H));
    expect(s(NOW + 4 * H)).toBeGreaterThan(s(undefined));
  });
  it('blocked time adds up to 8 extra points', () => {
    const s = (hrs) => scoreItem({ ...base, assignee: 'tom', status: 'blocked', blockedBy: { on: 'tom', since: NOW - hrs * H } }, NOW).score;
    expect(s(100) - s(0)).toBe(8);
  });
  it('never goes above 100', () => {
    const r = scoreItem({ ...base, severity: 'P0', dueAt: NOW - H, signals: { customerImpact: 99, exec: true, security: true, mentionsYou: true, unansweredH: 9 } }, NOW);
    expect(r.score).toBeLessThanOrEqual(100);
  });
});

describe('mock data through the engine', () => {
  const enriched = enrich(buildMockItems(NOW), NOW);
  it('ranks the P0 checkout bug first', () => {
    expect(enriched[0].id).toBe('PAY-412');
  });
  it('is sorted by score', () => {
    for (let i = 1; i < enriched.length; i++) expect(enriched[i - 1].score).toBeGreaterThanOrEqual(enriched[i].score);
  });
  it('groups the bug with its fix PR', () => {
    const now = dedupeLinked(enriched.filter((i) => i.bucket === 'now'));
    const pay = now.find((i) => i.id === 'PAY-412');
    expect(pay.grouped.map((g) => g.id)).toContain('PR-1287');
    expect(now.some((i) => i.id === 'PR-1287')).toBe(false);
  });
  it('lists blocked people with the most urgent first', () => {
    const bp = blockedPeople(enriched);
    expect(bp.length).toBeGreaterThan(0);
    expect(bp[0].person).toBe('arjun');
  });
  it('writes a brief that names the top item', () => {
    const b = localBrief(enriched, NOW);
    expect(b.headline).toMatch(/Checkout fails/);
    expect(b.now[0].id).toBe('PAY-412');
    expect(b.blocked.length).toBe(b.stats.blocked);
  });
});

describe('search', () => {
  const enriched = enrich(buildMockItems(NOW), NOW);
  it('parses operators and free text', () => {
    const f = parseQuery('p0 from:jira @tom blocked checkout');
    expect(f.filters.map((x) => x.key)).toEqual(['sev', 'source', 'person', 'blocked']);
    expect(f.text).toEqual(['checkout']);
  });
  it('returns nothing for an empty query', () => {
    expect(searchItems(enriched, '   ', NOW)).toEqual([]);
  });
  it('filters by severity', () => {
    const r = searchItems(enriched, 'p0', NOW);
    expect(r.length).toBeGreaterThan(0);
    expect(r.every((i) => i.severity === 'P0')).toBe(true);
  });
  it('@me matches items assigned to or mentioning the manager', () => {
    const r = searchItems(enriched, '@me', NOW);
    expect(r.length).toBeGreaterThan(0);
    expect(r.every((i) => i.assignee === 'me' || i.signals?.mentionsYou)).toBe(true);
  });
  it('is:done only returns done items', () => {
    expect(searchItems(enriched, 'is:done', NOW).every((i) => i.status === 'done')).toBe(true);
  });
});

import { describe, it, expect } from 'vitest';
import { buildMockItems } from '../../src/data/mock.js';
import { applyLiveStep, nextLiveEvent, LIVE_SCRIPT } from '../../src/data/liveEvents.js';

const NOW = new Date('2026-12-17T15:00:00Z').getTime();

describe('live events', () => {
  it('applies the first scripted event and advances the step', () => {
    const items = buildMockItems(NOW);
    const r = applyLiveStep(items, 0, NOW);
    expect(r.step).toBe(1);
    expect(r.notice).toMatchObject({ at: NOW, key: LIVE_SCRIPT[0].key });
    expect(r.items).not.toBe(items);
  });
  it('marks the touched item as fresh', () => {
    const r = applyLiveStep(buildMockItems(NOW), 0, NOW);
    expect(r.items.find((i) => i.id === r.notice.id).freshAt).toBe(NOW);
  });
  it('does not mutate the input items', () => {
    const items = buildMockItems(NOW);
    const before = JSON.stringify(items);
    applyLiveStep(items, 0, NOW);
    expect(JSON.stringify(items)).toBe(before);
  });
  it('skips events whose item is already done', () => {
    const items = buildMockItems(NOW).map((i) => ({ ...i, status: 'done' }));
    // events 0 and 1 patch existing items, so both are skipped
    const r = applyLiveStep(items, 0, NOW, 2);
    expect(r.notice).toBeNull();
    expect(r.step).toBe(2);
    expect(applyLiveStep(items, 0, NOW).notice.key).toBe('latency-alert');
  });
  it('can run the whole script and keep going with ambient events', () => {
    let items = buildMockItems(NOW), step = 0;
    for (let n = 0; n < LIVE_SCRIPT.length + 5; n++) {
      const r = applyLiveStep(items, step, NOW + n * 1000);
      items = r.items; step = r.step;
    }
    expect(step).toBeGreaterThan(LIVE_SCRIPT.length);
    expect(nextLiveEvent(step).key).toMatch(/^ambient-/);
  });
});

import { TestBed } from '@angular/core/testing';

import { createDefaultAppState } from './dashboard.defaults';
import type { PersistedAppState } from './dashboard.models';
import { DashboardStore } from './dashboard.store';
import { STORAGE_KEYS } from '../persistence/storage-keys';

async function readStored(): Promise<PersistedAppState> {
  const result = await chrome.storage.local.get(STORAGE_KEYS.state);
  return result[STORAGE_KEYS.state] as PersistedAppState;
}

/** Lets queued storage reads/writes and change notifications run. */
async function settle(): Promise<void> {
  for (let i = 0; i < 20; i++) {
    await new Promise((resolve) => setTimeout(resolve));
  }
}

async function createStore(): Promise<DashboardStore> {
  const store = TestBed.inject(DashboardStore);
  await settle();
  return store;
}

describe('DashboardStore', () => {
  it('loads defaults when storage is empty', async () => {
    const store = await createStore();

    expect(store.isReady()).toBe(true);
    expect(store.metrics().map((metric) => metric.id)).toEqual([
      'applications',
      'interviews',
      'offers',
      'rejections',
    ]);
  });

  it('persists increments and never goes below zero', async () => {
    const store = await createStore();

    store.decrementMetric('applications');
    store.incrementMetric('applications');
    store.incrementMetric('applications');
    store.decrementMetric('applications');
    await settle();

    expect(store.allTimeMetricTotals().get('applications')).toBe(1);
    expect((await readStored()).events.map((event) => event.delta)).toEqual([1]);
  });

  it('decrement removes the latest event instead of recording -1', async () => {
    const yesterday = new Date(Date.now() - 86_400_000).toISOString();
    const state = createDefaultAppState();
    state.events.push(
      { id: 'old', metricId: 'applications', delta: 1, createdAt: yesterday },
      { id: 'bulk', metricId: 'applications', delta: 2, createdAt: yesterday },
    );
    await chrome.storage.local.set({ [STORAGE_KEYS.state]: state });
    const store = await createStore();

    store.decrementMetric('applications');
    await settle();

    // Nothing recorded today: the chart shows no negative day.
    expect((await readStored()).events).toEqual([
      { id: 'old', metricId: 'applications', delta: 1, createdAt: yesterday },
      { id: 'bulk', metricId: 'applications', delta: 1, createdAt: yesterday },
    ]);

    store.decrementMetric('applications');
    store.decrementMetric('applications');
    store.decrementMetric('applications');
    await settle();

    expect((await readStored()).events).toEqual([]);
    expect(store.allTimeMetricTotals().get('applications') ?? 0).toBe(0);
  });

  it('keeps events written by the background worker', async () => {
    const store = await createStore();

    // Simulates the keyboard shortcut handled by the background worker.
    const external = createDefaultAppState();
    external.events.push({
      id: 'from-background',
      metricId: 'interviews',
      delta: 1,
      createdAt: new Date().toISOString(),
    });
    // The popup changes state first; the background write lands before the
    // popup's save runs — previously the popup overwrote it.
    store.incrementMetric('applications');
    await chrome.storage.local.set({ [STORAGE_KEYS.state]: external });
    await settle();

    const stored = await readStored();
    expect(stored.events.map((event) => event.metricId).sort()).toEqual([
      'applications',
      'interviews',
    ]);
    expect(store.allTimeMetricTotals().get('interviews')).toBe(1);
  });

  it('archives metrics together with their conversions', async () => {
    const store = await createStore();

    store.archiveMetric('interviews');
    await settle();

    expect(store.metrics().some((metric) => metric.id === 'interviews')).toBe(false);
    expect(store.conversionRows()).toEqual([]);
    expect((await readStored()).dashboardConfig.chartMetricIds).toEqual(['applications']);
  });

  it('rejects invalid conversions and markers', async () => {
    const store = await createStore();

    store.addConversion({
      fromMetricId: 'applications',
      toMetricId: 'interviews',
    });
    store.addConversion({
      fromMetricId: 'offers',
      toMetricId: 'offers',
    });
    store.addChartMarker({
      date: '2999-01-01',
      description: 'Future',
      color: '#ffffff',
    });

    expect(store.conversions()).toHaveLength(2);
    expect(store.chartMarkers()).toHaveLength(0);
  });

  it('reorders metrics', async () => {
    const store = await createStore();

    store.reorderMetrics(0, 2);

    expect(store.metrics().map((metric) => metric.id)).toEqual([
      'interviews',
      'offers',
      'applications',
      'rejections',
    ]);
  });
});

describe('DashboardStore templates', () => {
  it('applies a template and undoes it', async () => {
    const { METRIC_TEMPLATES } = await import('./metric-templates');
    const store = await createStore();
    const sales = METRIC_TEMPLATES.find((item) => item.id === 'sales')!;

    const plan = store.applyTemplate(sales)!;
    await settle();

    expect(plan.metrics).toHaveLength(4);
    expect(
      store
        .metrics()
        .map((metric) => metric.name)
        .slice(-4),
    ).toEqual(['Calls', 'Meetings', 'Proposals', 'Deals won']);
    expect(store.conversionRows()).toHaveLength(5);
    expect((await readStored()).metrics).toHaveLength(8);

    // Applying again adds nothing.
    expect(store.applyTemplate(sales)).toBeNull();

    store.incrementMetric(plan.metrics[0].id); // Calls now has history
    store.revertTemplate(plan);
    await settle();

    expect(store.metrics().map((metric) => metric.name)).toEqual([
      'Applications',
      'Interviews',
      'Offers',
      'Rejections',
      'Calls',
    ]);
    expect(store.conversionRows()).toHaveLength(2);
  });
});

describe('DashboardStore conversion period', () => {
  it('counts conversions within the chosen period', async () => {
    const old = new Date(Date.now() - 60 * 86_400_000).toISOString();
    const now = new Date().toISOString();
    const state = createDefaultAppState();
    state.events.push(
      { id: 'a1', metricId: 'applications', delta: 4, createdAt: old },
      { id: 'a2', metricId: 'applications', delta: 2, createdAt: now },
      { id: 'i1', metricId: 'interviews', delta: 1, createdAt: now },
    );
    await chrome.storage.local.set({ [STORAGE_KEYS.state]: state });
    const store = await createStore();
    const row = () => store.conversionRows()[0];

    expect(store.conversionPeriod()).toBe('all');
    expect([row().fromValue, row().toValue]).toEqual([6, 1]);

    // All time: 6 per result, nothing sent after the interview yet.
    expect(row().remainingUntilNext).toBe(6);
    expect(row().forecastBasis).toBe('period');

    store.setConversionPeriod('30d');
    expect([row().fromValue, row().toValue]).toEqual([2, 1]);
    expect(row().percentage).toBe(50);
    // "Next in" follows the period average shown as "Per result".
    expect(row().averagePerResult).toBe(2);
    expect(row().remainingUntilNext).toBe(2);
  });
});

describe('DashboardStore deleted metrics', () => {
  it('records the deletion time, lists the latest first and clears it on restore', async () => {
    const store = await createStore();

    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-01T10:00:00Z'));
    store.archiveMetric('offers');
    vi.setSystemTime(new Date('2026-12-02T10:00:00Z'));
    store.archiveMetric('interviews');
    vi.useRealTimers();
    await settle();

    expect(store.archivedMetrics().map((metric) => [metric.id, metric.archivedAt])).toEqual([
      ['interviews', '2026-12-02T10:00:00.000Z'],
      ['offers', '2026-12-01T10:00:00.000Z'],
    ]);

    store.restoreMetric('interviews');
    await settle();

    const restored = (await readStored()).metrics.find((metric) => metric.id === 'interviews')!;
    expect(restored.archived).toBe(false);
    expect('archivedAt' in restored).toBe(false);
  });
});

import { createDefaultAppState } from '../dashboard/dashboard.defaults';
import { normalizeState, parseBackup } from './state-normalizer';

describe('normalizeState', () => {
  it('returns defaults for missing or malformed data', () => {
    expect(normalizeState(undefined)).toEqual(createDefaultAppState());
    expect(normalizeState('broken')).toEqual(createDefaultAppState());
    expect(normalizeState({ metrics: 'nope' })).toEqual(createDefaultAppState());
  });

  it('keeps a valid state unchanged', () => {
    const state = createDefaultAppState();
    state.events.push({
      id: 'e1',
      metricId: 'applications',
      delta: 1,
      createdAt: '2026-01-01T10:00:00.000Z',
    });

    expect(normalizeState(structuredClone(state))).toEqual(state);
  });

  it('repairs legacy and dangling data', () => {
    const state = createDefaultAppState() as unknown as Record<string, any>;
    delete state['dashboardConfig'].metricsPeriod;
    state['chartMarkers'] = [{ id: 'm1', date: '2026-01-02', description: 'CV' }];
    state['events'] = [
      { id: 'e1', metricId: 'unknown', delta: 1, createdAt: '2026-01-01' },
      { id: 'e2', metricId: 'offers', delta: 0, createdAt: '2026-01-01' },
    ];
    state['dashboardConfig'].chartMetricIds = ['applications', 'ghost'];
    state['dashboardConfig'].metricOrder = ['offers'];

    const result = normalizeState(state);

    expect(result.dashboardConfig.metricsPeriod).toBe('all');
    expect(result.chartMarkers[0].color).toBe('#d49b28');
    expect(result.events).toEqual([]);
    expect(result.dashboardConfig.chartMetricIds).toEqual(['applications']);
    expect(result.dashboardConfig.metricOrder).toEqual([
      'offers',
      'applications',
      'interviews',
      'rejections',
    ]);
  });

  it('drops conversions whose metrics are archived', () => {
    const state = createDefaultAppState();
    state.metrics[1].archived = true;

    const result = normalizeState(state);

    expect(result.conversions).toEqual([]);
    expect(result.dashboardConfig.conversionOrder).toEqual([]);
  });
});

describe('parseBackup', () => {
  it('accepts an exported state', () => {
    const result = parseBackup(createDefaultAppState());

    expect(result.ok).toBe(true);
  });

  it('rejects unsupported versions and broken data with a reason', () => {
    const wrongVersion = { ...createDefaultAppState(), schemaVersion: 99 };
    const badEvents = {
      ...createDefaultAppState(),
      events: [{ id: 'e', metricId: 'missing', delta: 1, createdAt: 'x' }],
    };

    expect(parseBackup(wrongVersion)).toEqual({
      ok: false,
      error: 'This backup version is not supported.',
    });
    expect(parseBackup(badEvents)).toEqual({
      ok: false,
      error: 'The backup contains invalid activity history.',
    });
    expect(parseBackup([]).ok).toBe(false);
  });
});

describe('chart scale setting', () => {
  it('defaults to real counts for older data and backups', () => {
    const legacy = createDefaultAppState() as unknown as Record<string, any>;
    delete legacy['dashboardConfig'].chartScale;

    expect(normalizeState(legacy).dashboardConfig.chartScale).toBe('count');
    expect(parseBackup(legacy).ok).toBe(true);
  });

  it('rejects an unknown scale in a backup', () => {
    const backup = createDefaultAppState() as unknown as Record<string, any>;
    backup['dashboardConfig'].chartScale = 'log';

    expect(parseBackup(backup).ok).toBe(false);
  });
});

import { createDefaultAppState } from '../dashboard/dashboard.defaults';
import { foldNegativeEvents, normalizeState, parseBackup } from './state-normalizer';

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

describe('foldNegativeEvents', () => {
  const ev = (id: string, delta: number, day: number, metricId = 'a') => ({
    id,
    metricId,
    delta,
    createdAt: `2026-12-0${day}T10:00:00.000Z`,
  });

  it('cancels the latest earlier positives of the same metric', () => {
    expect(
      foldNegativeEvents([ev('p1', 1, 1), ev('p2', 2, 2), ev('other', 1, 3, 'b'), ev('n1', -1, 4)]),
    ).toEqual([ev('p1', 1, 1), ev('p2', 1, 2), ev('other', 1, 3, 'b')]);
  });

  it('drops negatives with nothing before them and never goes below zero', () => {
    expect(foldNegativeEvents([ev('n0', -1, 1), ev('p1', 1, 2), ev('n1', -3, 3)])).toEqual([]);
  });

  it('applies when loading stored state', () => {
    const state = createDefaultAppState();
    state.events.push(
      ev('p1', 1, 1, 'applications'),
      ev('p2', 1, 2, 'applications'),
      ev('n1', -1, 3, 'applications'),
    );

    expect(normalizeState(state).events).toEqual([ev('p1', 1, 1, 'applications')]);
  });
});

describe('archivedAt', () => {
  it('keeps a valid deletion time for deleted metrics only', () => {
    const state = createDefaultAppState();
    state.metrics[3] = {
      ...state.metrics[3],
      archived: true,
      archivedAt: '2026-12-01T10:00:00.000Z',
    };
    state.metrics[2] = {
      ...state.metrics[2],
      archived: false,
      archivedAt: '2026-12-01T10:00:00.000Z',
    };
    state.metrics[1] = { ...state.metrics[1], archived: true, archivedAt: 'yesterday-ish' };

    const metrics = normalizeState(state).metrics;

    expect(metrics[3].archivedAt).toBe('2026-12-01T10:00:00.000Z');
    expect('archivedAt' in metrics[2]).toBe(false);
    expect('archivedAt' in metrics[1]).toBe(false);
  });
});

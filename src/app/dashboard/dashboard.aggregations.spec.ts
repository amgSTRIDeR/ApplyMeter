import {
  buildActivityChartData,
  buildMetricTotals,
  calculateConversionForecast,
  moveItem,
  normalizeChartSeries,
} from './dashboard.aggregations';
import { DEFAULT_METRICS } from './dashboard.defaults';
import { parseLocalDate } from './date-utils';

describe('buildActivityChartData', () => {
  it('includes earlier marker dates in the chart timeline', () => {
    const result = buildActivityChartData(
      DEFAULT_METRICS,
      [],
      ['applications'],
      [
        {
          id: 'cv-update',
          date: '2020-01-02',
          description: 'Updated CV',
          color: '#d49b28',
        },
      ],
    );

    expect(result.labels[0]).toBe('2020-01-02');
    expect(result.labels.length).toBeGreaterThan(7);
  });

  it('limits chart data to the selected number of days', () => {
    const periods = [
      ['7d', 7],
      ['30d', 30],
      ['90d', 90],
    ] as const;

    for (const [period, expectedDays] of periods) {
      const result = buildActivityChartData(
        DEFAULT_METRICS,
        [
          {
            id: 'old-event',
            metricId: 'applications',
            delta: 3,
            createdAt: '2020-01-02T12:00:00',
          },
        ],
        ['applications'],
        [
          {
            id: 'old-marker',
            date: '2020-01-02',
            description: 'Updated CV',
            color: '#d49b28',
          },
        ],
        period,
      );

      expect(result.labels).toHaveLength(expectedDays);
      expect(result.labels[0]).not.toBe('2020-01-02');
    }
  });
});

describe('normalizeChartSeries', () => {
  it('scales each series independently and preserves negative direction', () => {
    expect(normalizeChartSeries([10, 20])).toEqual([50, 100]);
    expect(normalizeChartSeries([100, 200])).toEqual([50, 100]);
    expect(normalizeChartSeries([0, -5, 10])).toEqual([0, -50, 100]);
  });

  it('keeps an empty activity series at zero', () => {
    expect(normalizeChartSeries([0, 0, 0])).toEqual([0, 0, 0]);
  });
});

describe('buildMetricTotals', () => {
  it('sums only events within the selected period', () => {
    const metrics = [DEFAULT_METRICS[0]];
    const events = [
      {
        id: 'inside-period',
        metricId: 'applications',
        delta: 2,
        createdAt: '2026-01-04T12:00:00',
      },
      {
        id: 'outside-period',
        metricId: 'applications',
        delta: 3,
        createdAt: '2026-01-03T12:00:00',
      },
    ];

    const referenceDate = new Date(2026, 0, 10, 12);
    const totals = buildMetricTotals(metrics, events, '7d', referenceDate);
    const allTimeTotals = buildMetricTotals(metrics, events, 'all', referenceDate);

    expect(totals.get('applications')).toBe(2);
    expect(allTimeTotals.get('applications')).toBe(5);
  });
});

describe('calculateConversionForecast', () => {
  const event = (metricId: string, delta = 1) => ({
    id: crypto.randomUUID(),
    metricId,
    delta,
    createdAt: '2026-01-01T00:00:00.000Z',
  });

  it('returns nulls without results', () => {
    expect(calculateConversionForecast([event('a')], 'a', 'b')).toEqual({
      historicalAverage: null,
      remainingUntilNext: null,
      sinceLastResult: 1,
    });
  });

  it('averages sources needed per result and counts what is left', () => {
    const events = [
      event('a'),
      event('a'),
      event('a'),
      event('b'),
      event('a'),
      event('b'),
      event('a'),
    ];

    expect(calculateConversionForecast(events, 'a', 'b')).toEqual({
      historicalAverage: 2,
      remainingUntilNext: 1,
      sinceLastResult: 1,
    });
  });

  it('never reports a negative remainder', () => {
    const events = [event('a'), event('b'), event('a'), event('a')];

    expect(calculateConversionForecast(events, 'a', 'b').remainingUntilNext).toBe(0);
  });
});

describe('moveItem', () => {
  it('moves items and rejects invalid indices', () => {
    expect(moveItem(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a']);
    expect(moveItem(['a'], 0, 0)).toBeNull();
    expect(moveItem(['a', 'b'], 0, 5)).toBeNull();
  });
});

describe('buildActivityChartData granularity', () => {
  // Wednesday, 2026-01-14.
  const reference = new Date(2026, 0, 14, 12);
  const event = (createdAt: string, delta = 1) => ({
    id: createdAt + delta,
    metricId: 'applications',
    delta,
    createdAt,
  });

  it('keeps days up to the weekly threshold in auto mode', () => {
    const result = buildActivityChartData(
      DEFAULT_METRICS,
      [],
      ['applications'],
      [],
      '30d',
      'auto',
      reference,
    );

    expect(result.granularity).toBe('day');
    expect(result.labels).toHaveLength(30);
  });

  it('groups long ranges into Monday-based weeks and maps notes into them', () => {
    const result = buildActivityChartData(
      DEFAULT_METRICS,
      [
        event('2026-01-12T10:00:00'), // Monday of the last week
        event('2026-01-14T10:00:00'), // Wednesday, same week
        event('2026-01-11T10:00:00', 2), // Sunday, previous week
      ],
      ['applications'],
      [],
      '90d',
      'auto',
      reference,
    );

    expect(result.granularity).toBe('week');
    expect(result.lastBucketPartial).toBe(true); // Wednesday
    expect(parseLocalDate(result.labels[0])!.getDay()).toBe(1); // starts on Monday
    expect(result.labels.at(-1)).toBe('2026-01-12');
    expect(result.labels.at(-2)).toBe('2026-01-05');
    expect(result.series[0].values.slice(-2)).toEqual([2, 2]);
    expect(result.indexByDate.get('2026-01-14')).toBe(result.labels.length - 1);
    expect(result.indexByDate.get('2026-01-11')).toBe(result.labels.length - 2);
  });
});

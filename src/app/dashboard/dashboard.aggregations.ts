import type {
  BadgePeriod,
  ChartMarker,
  Conversion,
  DashboardPeriod,
  Metric,
  MetricEvent,
  MetricId,
} from './dashboard.models';
import { getLocalDateString, getPeriodStartDate, parseLocalDate } from './date-utils';

export interface ChartSeries {
  id: MetricId;
  name: string;
  color: string;
  values: number[];
}

export type ChartGranularity = 'day' | 'week';

export interface ActivityChartData {
  /** Local dates (`YYYY-MM-DD`); for weeks, the Monday starting the week. */
  labels: string[];
  series: ChartSeries[];
  granularity: ChartGranularity;
  /** Index of the label containing each day in range (used for notes). */
  indexByDate: Map<string, number>;
  /** The last bucket is still in progress (a week that has not ended). */
  lastBucketPartial: boolean;
}

/** Ranges longer than this are grouped by week. */
export const WEEKLY_THRESHOLD_DAYS = 60;

function startOfWeek(date: Date): Date {
  const monday = new Date(date);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  return monday;
}

export interface ConversionRow extends Conversion {
  fromName: string;
  toName: string;
  fromColor: string;
  toColor: string;
  fromValue: number;
  toValue: number;
  percentage: number | null;
  averagePerResult: number | null;
  historicalAverage: number | null;
  remainingUntilNext: number | null;
  /** Which average "Next in" uses: the selected period, or all time as a fallback. */
  forecastBasis: 'period' | 'all' | null;
}

/** Minimum number of days shown for the "all time" chart. */
const MIN_ALL_TIME_DAYS = 7;

export function buildActivityChartData(
  metrics: Metric[],
  events: MetricEvent[],
  selectedIds: MetricId[],
  chartMarkers: ChartMarker[] = [],
  period: DashboardPeriod = 'all',
  granularity: ChartGranularity | 'auto' = 'day',
  referenceDate = new Date(),
): ActivityChartData {
  const metricById = new Map(metrics.map((metric) => [metric.id, metric]));
  const selectedMetrics = selectedIds
    .map((id) => metricById.get(id))
    .filter((metric): metric is Metric => !!metric && !metric.archived);
  const selectedIdSet = new Set(selectedMetrics.map((metric) => metric.id));

  const today = new Date(referenceDate);
  today.setHours(0, 0, 0, 0);

  let firstDay = getPeriodStartDate(period, today);

  if (!firstDay) {
    firstDay = new Date(today);
    firstDay.setDate(firstDay.getDate() - MIN_ALL_TIME_DAYS + 1);

    for (const event of events) {
      const date = new Date(event.createdAt);

      if (date < firstDay) {
        firstDay = date;
      }
    }

    for (const marker of chartMarkers) {
      const date = parseLocalDate(marker.date);

      if (date && date < firstDay) {
        firstDay = date;
      }
    }

    firstDay = new Date(firstDay);
    firstDay.setHours(0, 0, 0, 0);
  }

  const spanDays = Math.round((today.getTime() - firstDay.getTime()) / 864e5) + 1;
  const resolved: ChartGranularity =
    granularity === 'auto' ? (spanDays > WEEKLY_THRESHOLD_DAYS ? 'week' : 'day') : granularity;

  // Start weekly charts on a Monday so the first bucket is a full week.
  const rangeStart = resolved === 'week' ? startOfWeek(firstDay) : firstDay;
  const days: Date[] = [];

  for (const date = new Date(rangeStart); date <= today; date.setDate(date.getDate() + 1)) {
    days.push(new Date(date));
  }

  const labels: string[] = [];
  const indexByDate = new Map<string, number>();

  for (const day of days) {
    const label = getLocalDateString(resolved === 'week' ? startOfWeek(day) : day);

    if (labels.at(-1) !== label) {
      labels.push(label);
    }

    indexByDate.set(getLocalDateString(day), labels.length - 1);
  }

  const valuesById = new Map<MetricId, number[]>(
    selectedMetrics.map((metric) => [metric.id, new Array<number>(labels.length).fill(0)]),
  );

  for (const event of events) {
    if (!selectedIdSet.has(event.metricId)) {
      continue;
    }

    const index = indexByDate.get(getLocalDateString(new Date(event.createdAt)));

    if (index !== undefined) {
      valuesById.get(event.metricId)![index] += event.delta;
    }
  }

  return {
    labels,
    granularity: resolved,
    indexByDate,
    lastBucketPartial: resolved === 'week' && today.getDay() !== 0,
    series: selectedMetrics.map((metric) => ({
      id: metric.id,
      name: metric.name,
      color: metric.color,
      values: valuesById.get(metric.id)!,
    })),
  };
}

/** Daily net totals per metric for the last `days` days (oldest first). */
export function buildDailySeries(
  metrics: Metric[],
  events: MetricEvent[],
  days: number,
  referenceDate = new Date(),
): Map<MetricId, number[]> {
  const today = new Date(referenceDate);
  today.setHours(0, 0, 0, 0);

  const indexByDate = new Map<string, number>();
  for (let offset = 0; offset < days; offset++) {
    const date = new Date(today);
    date.setDate(date.getDate() - (days - 1 - offset));
    indexByDate.set(getLocalDateString(date), offset);
  }

  const series = new Map<MetricId, number[]>(
    metrics.map((metric) => [metric.id, new Array<number>(days).fill(0)]),
  );

  for (const event of events) {
    const values = series.get(event.metricId);
    const index = values && indexByDate.get(getLocalDateString(new Date(event.createdAt)));

    if (values && index !== undefined) {
      values[index] += event.delta;
    }
  }

  return series;
}

export function buildMetricTotals(
  metrics: Metric[],
  events: MetricEvent[],
  period: BadgePeriod = 'all',
  referenceDate = new Date(),
): Map<MetricId, number> {
  const totals = new Map<MetricId, number>(metrics.map((metric) => [metric.id, 0] as const));
  const periodStart = getPeriodStartDate(period, referenceDate)?.getTime();

  for (const event of events) {
    if (periodStart !== undefined && Date.parse(event.createdAt) < periodStart) {
      continue;
    }

    const total = totals.get(event.metricId);

    if (total !== undefined) {
      totals.set(event.metricId, total + event.delta);
    }
  }

  return totals;
}

/** Scales a series to percentages of its largest absolute value. */
export function normalizeChartSeries(values: number[]): number[] {
  const maximumMagnitude = values.reduce((maximum, value) => Math.max(maximum, Math.abs(value)), 0);

  if (maximumMagnitude === 0) {
    return values.map(() => 0);
  }

  return values.map((value) => Math.round((value / maximumMagnitude) * 1000) / 10);
}

export function sortByOrder<T extends { id: string }>(
  items: readonly T[],
  order: readonly string[],
): T[] {
  const position = new Map(order.map((id, index) => [id, index] as const));

  return [...items].sort(
    (a, b) =>
      (position.get(a.id) ?? Number.MAX_SAFE_INTEGER) -
      (position.get(b.id) ?? Number.MAX_SAFE_INTEGER),
  );
}

/** Moves an item inside an id list; returns null if indices are invalid. */
export function moveItem<T>(
  items: readonly T[],
  previousIndex: number,
  currentIndex: number,
): T[] | null {
  if (
    previousIndex === currentIndex ||
    previousIndex < 0 ||
    currentIndex < 0 ||
    previousIndex >= items.length ||
    currentIndex >= items.length
  ) {
    return null;
  }

  const result = [...items];
  const [moved] = result.splice(previousIndex, 1);
  result.splice(currentIndex, 0, moved);

  return result;
}

export function buildConversionRows(
  conversions: Conversion[],
  activeMetrics: Metric[],
  events: MetricEvent[],
  totals: Map<MetricId, number>,
  conversionOrder: string[],
): ConversionRow[] {
  const metrics = new Map(activeMetrics.map((metric) => [metric.id, metric] as const));
  const chronologicalEvents = [...events].sort(
    (a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt),
  );

  return sortByOrder(
    conversions.filter(
      (conversion) => metrics.has(conversion.fromMetricId) && metrics.has(conversion.toMetricId),
    ),
    conversionOrder,
  ).map((conversion) => {
    const fromMetric = metrics.get(conversion.fromMetricId)!;
    const toMetric = metrics.get(conversion.toMetricId)!;
    const fromValue = totals.get(conversion.fromMetricId) ?? 0;
    const toValue = totals.get(conversion.toMetricId) ?? 0;
    const averagePerResult = toValue > 0 ? Math.round((fromValue / toValue) * 10) / 10 : null;
    const forecast = calculateConversionForecast(
      chronologicalEvents,
      conversion.fromMetricId,
      conversion.toMetricId,
    );
    const forecastAverage =
      averagePerResult !== null && averagePerResult > 0
        ? averagePerResult
        : forecast.historicalAverage;

    return {
      ...conversion,
      fromName: fromMetric.name,
      toName: toMetric.name,
      fromColor: fromMetric.color,
      toColor: toMetric.color,
      fromValue,
      toValue,
      percentage: fromValue > 0 ? Math.round((toValue / fromValue) * 100) : null,
      averagePerResult,
      historicalAverage: forecast.historicalAverage,
      // Same average as "Per result" (the selected period); all time only
      // when the period has no results to average.
      remainingUntilNext:
        forecastAverage === null
          ? null
          : Math.max(0, Math.ceil(forecastAverage) - forecast.sinceLastResult),
      forecastBasis: forecastAverage === null ? null : averagePerResult !== null ? 'period' : 'all',
    };
  });
}

/**
 * Estimates how many more "from" events are typically needed before the
 * next "to" event, based on how many "from" events preceded each past
 * result. `events` must be sorted chronologically.
 */
export function calculateConversionForecast(
  events: MetricEvent[],
  fromMetricId: MetricId,
  toMetricId: MetricId,
): Pick<ConversionRow, 'historicalAverage' | 'remainingUntilNext'> & { sinceLastResult: number } {
  const sinceStart = events.reduce(
    (sum, event) => (event.metricId === fromMetricId ? sum + event.delta : sum),
    0,
  );
  const empty = { historicalAverage: null, remainingUntilNext: null, sinceLastResult: sinceStart };

  // Index of the event that produced each surviving result; decrements
  // cancel the most recent results.
  const resultEventIndices: number[] = [];

  events.forEach((event, index) => {
    if (event.metricId !== toMetricId) {
      return;
    }

    if (event.delta > 0) {
      for (let count = 0; count < event.delta; count++) {
        resultEventIndices.push(index);
      }
    } else {
      resultEventIndices.length = Math.max(0, resultEventIndices.length + event.delta);
    }
  });

  if (resultEventIndices.length === 0) {
    return empty;
  }

  let sourceSinceLastResult = 0;
  let completedSourceTotal = 0;
  let resultIndex = 0;

  events.forEach((event, index) => {
    if (event.metricId === fromMetricId) {
      sourceSinceLastResult += event.delta;
    }

    while (resultEventIndices[resultIndex] === index) {
      completedSourceTotal += sourceSinceLastResult;
      sourceSinceLastResult = 0;
      resultIndex++;
    }
  });

  const historicalAverage = completedSourceTotal / resultEventIndices.length;

  if (historicalAverage <= 0) {
    return { ...empty, sinceLastResult: sourceSinceLastResult };
  }

  return {
    sinceLastResult: sourceSinceLastResult,
    historicalAverage: Math.round(historicalAverage * 10) / 10,
    remainingUntilNext: Math.max(0, Math.ceil(historicalAverage) - sourceSinceLastResult),
  };
}

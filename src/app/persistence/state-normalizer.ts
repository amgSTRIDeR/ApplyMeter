/**
 * Validation and repair of persisted state. Shared by the popup UI and the
 * background service worker. Keep this file free of Angular imports.
 */
import {
  COLOR_PATTERN,
  createDefaultAppState,
  CURRENT_SCHEMA_VERSION,
  DEFAULT_CHART_MARKER_COLOR,
  MARKER_DESCRIPTION_MAX_LENGTH,
  METRIC_NAME_MAX_LENGTH,
} from '../dashboard/dashboard.defaults';
import {
  isChartScale,
  isDashboardPeriod,
  type ChartMarker,
  type Conversion,
  type Metric,
  type MetricEvent,
  type PersistedAppState,
} from '../dashboard/dashboard.models';
import { parseLocalDate } from '../dashboard/date-utils';

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

function isColor(value: unknown): value is string {
  return typeof value === 'string' && COLOR_PATTERN.test(value);
}

function isMetric(value: unknown): value is Metric {
  return (
    isRecord(value) &&
    isNonEmptyString(value['id']) &&
    typeof value['name'] === 'string' &&
    value['name'].trim().length > 0 &&
    value['name'].length <= METRIC_NAME_MAX_LENGTH &&
    isNonEmptyString(value['icon']) &&
    isColor(value['color']) &&
    typeof value['archived'] === 'boolean'
  );
}

function isMetricEvent(value: unknown): value is MetricEvent {
  return (
    isRecord(value) &&
    isNonEmptyString(value['id']) &&
    isNonEmptyString(value['metricId']) &&
    typeof value['delta'] === 'number' &&
    Number.isSafeInteger(value['delta']) &&
    value['delta'] !== 0 &&
    typeof value['createdAt'] === 'string' &&
    Number.isFinite(Date.parse(value['createdAt']))
  );
}

function isChartMarker(value: unknown): value is Omit<ChartMarker, 'color'> & { color?: string } {
  return (
    isRecord(value) &&
    isNonEmptyString(value['id']) &&
    typeof value['date'] === 'string' &&
    parseLocalDate(value['date']) !== null &&
    typeof value['description'] === 'string' &&
    value['description'].trim().length > 0 &&
    value['description'].length <= MARKER_DESCRIPTION_MAX_LENGTH &&
    (value['color'] === undefined || isColor(value['color']))
  );
}

function isConversion(value: unknown): value is Conversion {
  return (
    isRecord(value) &&
    isNonEmptyString(value['id']) &&
    isNonEmptyString(value['fromMetricId']) &&
    isNonEmptyString(value['toMetricId']) &&
    value['fromMetricId'] !== value['toMetricId']
  );
}

function isUniqueStringArray(value: unknown): value is string[] {
  return (
    Array.isArray(value) && value.every(isNonEmptyString) && new Set(value).size === value.length
  );
}

function uniqueById<T extends { id: string }>(items: T[]): T[] {
  const seen = new Set<string>();

  return items.filter((item) => {
    if (seen.has(item.id)) {
      return false;
    }

    seen.add(item.id);
    return true;
  });
}

function stringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter(isNonEmptyString) : [];
}

/**
 * Turns whatever is stored into a consistent state: drops malformed
 * records, removes dangling references and fills in defaults.
 * Never throws.
 */
export function normalizeState(raw: unknown): PersistedAppState {
  const defaults = createDefaultAppState();

  if (!isRecord(raw) || !Array.isArray(raw['metrics'])) {
    return defaults;
  }

  const metrics = uniqueById(raw['metrics'].filter(isMetric)).map(
    ({ id, name, icon, color, archived, archivedAt }): Metric => ({
      id,
      name,
      icon,
      color,
      archived,
      ...(archived && typeof archivedAt === 'string' && !Number.isNaN(Date.parse(archivedAt))
        ? { archivedAt }
        : {}),
    }),
  );
  const metricIds = new Set(metrics.map((metric) => metric.id));
  const activeIds = new Set(
    metrics.filter((metric) => !metric.archived).map((metric) => metric.id),
  );

  const events = foldNegativeEvents(
    uniqueById(
      (Array.isArray(raw['events']) ? raw['events'] : [])
        .filter(isMetricEvent)
        .filter((event) => metricIds.has(event.metricId)),
    ),
  );

  const chartMarkers: ChartMarker[] = uniqueById(
    (Array.isArray(raw['chartMarkers']) ? raw['chartMarkers'] : [])
      .filter(isChartMarker)
      .map((marker) => ({
        id: marker.id,
        date: marker.date,
        description: marker.description,
        color: marker.color ?? DEFAULT_CHART_MARKER_COLOR,
      })),
  );

  const seenPairs = new Set<string>();
  const conversions = uniqueById(
    (Array.isArray(raw['conversions']) ? raw['conversions'] : [])
      .filter(isConversion)
      .filter((conversion) => {
        const pair = `${conversion.fromMetricId}\u0000${conversion.toMetricId}`;

        if (
          !activeIds.has(conversion.fromMetricId) ||
          !activeIds.has(conversion.toMetricId) ||
          seenPairs.has(pair)
        ) {
          return false;
        }

        seenPairs.add(pair);
        return true;
      }),
  );
  const conversionIds = new Set(conversions.map((item) => item.id));

  const config = isRecord(raw['dashboardConfig']) ? raw['dashboardConfig'] : {};

  const metricOrder = [...new Set(stringArray(config['metricOrder']))].filter((id) =>
    activeIds.has(id),
  );
  const conversionOrder = [...new Set(stringArray(config['conversionOrder']))].filter((id) =>
    conversionIds.has(id),
  );

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    metrics,
    events,
    chartMarkers,
    conversions,
    dashboardConfig: {
      metricOrder: [...metricOrder, ...[...activeIds].filter((id) => !metricOrder.includes(id))],
      chartMetricIds: [...new Set(stringArray(config['chartMetricIds']))].filter((id) =>
        activeIds.has(id),
      ),
      conversionOrder: [
        ...conversionOrder,
        ...[...conversionIds].filter((id) => !conversionOrder.includes(id)),
      ],
      period: isDashboardPeriod(config['period'])
        ? config['period']
        : defaults.dashboardConfig.period,
      metricsPeriod: isDashboardPeriod(config['metricsPeriod'])
        ? config['metricsPeriod']
        : defaults.dashboardConfig.metricsPeriod,
      conversionPeriod: isDashboardPeriod(config['conversionPeriod'])
        ? config['conversionPeriod']
        : defaults.dashboardConfig.conversionPeriod,
      chartScale: isChartScale(config['chartScale'])
        ? config['chartScale']
        : defaults.dashboardConfig.chartScale,
    },
  };
}

/**
 * Strictly validates a backup file. Returns a human-readable reason when the
 * file is rejected, or the normalized state when it is accepted.
 */
export function parseBackup(
  value: unknown,
): { ok: true; state: PersistedAppState } | { ok: false; error: string } {
  const fail = (error: string) => ({ ok: false as const, error });

  if (!isRecord(value)) {
    return fail('The file does not contain an ApplyMeter backup.');
  }

  if (value['schemaVersion'] !== CURRENT_SCHEMA_VERSION) {
    return fail('This backup version is not supported.');
  }

  const { metrics, events, chartMarkers, conversions, dashboardConfig } = value as UnknownRecord &
    Record<string, unknown>;

  if (
    !Array.isArray(metrics) ||
    !Array.isArray(events) ||
    !Array.isArray(conversions) ||
    (chartMarkers !== undefined && !Array.isArray(chartMarkers)) ||
    !isRecord(dashboardConfig)
  ) {
    return fail('The backup file is incomplete.');
  }

  if (!metrics.every(isMetric) || hasDuplicateIds(metrics)) {
    return fail('The backup contains invalid metrics.');
  }

  const metricIds = new Set(metrics.map((metric) => metric.id));
  const activeIds = new Set(
    metrics.filter((metric) => !metric.archived).map((metric) => metric.id),
  );

  if (
    !events.every((event) => isMetricEvent(event) && metricIds.has(event.metricId)) ||
    hasDuplicateIds(events as MetricEvent[])
  ) {
    return fail('The backup contains invalid activity history.');
  }

  const markers = (chartMarkers ?? []) as unknown[];

  if (!markers.every(isChartMarker) || hasDuplicateIds(markers as ChartMarker[])) {
    return fail('The backup contains invalid chart notes.');
  }

  const pairs = new Set<string>();

  if (
    !conversions.every((conversion) => {
      if (
        !isConversion(conversion) ||
        !activeIds.has(conversion.fromMetricId) ||
        !activeIds.has(conversion.toMetricId)
      ) {
        return false;
      }

      const pair = `${conversion.fromMetricId}\u0000${conversion.toMetricId}`;
      const isNew = !pairs.has(pair);
      pairs.add(pair);
      return isNew;
    }) ||
    hasDuplicateIds(conversions as Conversion[])
  ) {
    return fail('The backup contains invalid conversions.');
  }

  const conversionIds = new Set((conversions as Conversion[]).map((conversion) => conversion.id));
  const {
    metricOrder,
    chartMetricIds,
    conversionOrder,
    period,
    metricsPeriod,
    conversionPeriod,
    chartScale,
  } = dashboardConfig;

  if (
    !isUniqueStringArray(metricOrder) ||
    !isUniqueStringArray(chartMetricIds) ||
    !isUniqueStringArray(conversionOrder) ||
    !isDashboardPeriod(period) ||
    (metricsPeriod !== undefined && !isDashboardPeriod(metricsPeriod)) ||
    (conversionPeriod !== undefined && !isDashboardPeriod(conversionPeriod)) ||
    (chartScale !== undefined && !isChartScale(chartScale)) ||
    !metricOrder.every((id) => metricIds.has(id)) ||
    ![...activeIds].every((id) => metricOrder.includes(id)) ||
    !chartMetricIds.every((id) => activeIds.has(id)) ||
    conversionOrder.length !== conversionIds.size ||
    !conversionOrder.every((id) => conversionIds.has(id))
  ) {
    return fail('The backup contains invalid dashboard settings.');
  }

  return { ok: true, state: normalizeState(value) };
}

/**
 * Earlier versions recorded "minus" as a -1 event, which showed up as
 * negative days on the chart. Each negative event now cancels the latest
 * positive events of the same metric before it (as the minus button does
 * today); a negative with nothing left to cancel is dropped. Events keep
 * their order, and data without negative events is returned unchanged.
 */
export function foldNegativeEvents(events: MetricEvent[]): MetricEvent[] {
  if (!events.some((event) => event.delta < 0)) {
    return events;
  }

  const remaining = new Map(events.map((event) => [event.id, event.delta]));
  const positivesByMetric = new Map<string, MetricEvent[]>();
  const chronological = events
    .map((event, index) => ({ event, index }))
    .sort((a, b) => a.event.createdAt.localeCompare(b.event.createdAt) || a.index - b.index);

  for (const { event } of chronological) {
    const stack = positivesByMetric.get(event.metricId) ?? [];
    positivesByMetric.set(event.metricId, stack);

    if (event.delta > 0) {
      stack.push(event);
      continue;
    }

    let debt = -event.delta;
    remaining.set(event.id, 0);

    while (debt > 0 && stack.length) {
      const top = stack[stack.length - 1];
      const take = Math.min(debt, remaining.get(top.id)!);
      remaining.set(top.id, remaining.get(top.id)! - take);
      debt -= take;

      if (remaining.get(top.id) === 0) {
        stack.pop();
      }
    }
  }

  return events
    .filter((event) => remaining.get(event.id)! > 0)
    .map((event) =>
      remaining.get(event.id) === event.delta
        ? event
        : { ...event, delta: remaining.get(event.id)! },
    );
}

function hasDuplicateIds(items: readonly { id: string }[]): boolean {
  return new Set(items.map((item) => item.id)).size !== items.length;
}

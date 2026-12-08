import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';

import {
  buildActivityChartData,
  buildDailySeries,
  buildConversionRows,
  buildMetricTotals,
  moveItem,
  sortByOrder,
} from './dashboard.aggregations';
import {
  COLOR_PATTERN,
  createDefaultAppState,
  MARKER_DESCRIPTION_MAX_LENGTH,
  METRIC_NAME_MAX_LENGTH,
} from './dashboard.defaults';
import {
  isChartScale,
  isDashboardPeriod,
  type ChartMarker,
  type ChartScale,
  type ChartMarkerData,
  type Conversion,
  type ConversionData,
  type ConversionId,
  type DashboardConfig,
  type DashboardPeriod,
  type Metric,
  type MetricData,
  type MetricEvent,
  type MetricId,
  type PersistedAppState,
} from './dashboard.models';
import { getLocalDateString, parseLocalDate } from './date-utils';
import { planTemplate, type MetricTemplate, type TemplatePlan } from './metric-templates';
import { ChromeStorage } from '../persistence/chrome-storage';

const SPARKLINE_DAYS = 14;

/** A pure state transition; returns null when it does not apply. */
type Mutation = (state: PersistedAppState) => PersistedAppState | null;

/** The most recent event that added to a metric. */
export function latestPositiveEvent(
  events: readonly MetricEvent[],
  metricId: MetricId,
): MetricEvent | undefined {
  let latest: MetricEvent | undefined;

  for (const event of events) {
    if (
      event.metricId === metricId &&
      event.delta > 0 &&
      (!latest || event.createdAt >= latest.createdAt)
    ) {
      latest = event;
    }
  }

  return latest;
}

function withoutArchivedAt(metric: Metric): Metric {
  const { archivedAt: _, ...rest } = metric;
  return rest;
}

@Injectable({
  providedIn: 'root',
})
export class DashboardStore {
  private readonly storage = inject(ChromeStorage);

  private readonly state = signal<PersistedAppState>(createDefaultAppState());

  /** Mutations applied locally but not yet written to storage. */
  private pending: Mutation[] = [];
  private saveQueue: Promise<void> = Promise.resolve();

  readonly isLoading = signal(true);
  readonly loadError = signal(false);
  readonly saveError = signal(false);
  readonly isReady = computed(() => !this.isLoading() && !this.loadError());

  private readonly config = computed(() => this.state().dashboardConfig);

  readonly activeMetrics = computed(() =>
    this.state().metrics.filter((metric) => !metric.archived),
  );

  /** Active metrics in dashboard order. */
  readonly metrics = computed(() => sortByOrder(this.activeMetrics(), this.config().metricOrder));

  readonly allTimeMetricTotals = computed(() => {
    const { metrics, events } = this.state();

    return buildMetricTotals(metrics, events);
  });

  readonly metricTotals = computed(() => {
    const period = this.metricsPeriod();

    if (period === 'all') {
      return this.allTimeMetricTotals();
    }

    const { metrics, events } = this.state();

    return buildMetricTotals(metrics, events, period);
  });

  readonly chartMetricIds = computed(() => this.config().chartMetricIds);
  readonly chartPeriod = computed(() => this.config().period);
  readonly chartScale = computed(() => this.config().chartScale);
  readonly metricsPeriod = computed(() => this.config().metricsPeriod);
  readonly conversionPeriod = computed(() => this.config().conversionPeriod);

  /** Metric totals for the conversion period. */
  private readonly conversionTotals = computed(() => {
    const period = this.conversionPeriod();

    if (period === 'all') {
      return this.allTimeMetricTotals();
    }

    const { metrics, events } = this.state();
    return buildMetricTotals(metrics, events, period);
  });
  readonly chartMarkers = computed(() => this.state().chartMarkers);
  readonly conversions = computed(() => this.state().conversions);

  /** Deleted metrics, most recently deleted first (undated ones last). */
  readonly archivedMetrics = computed(() =>
    this.state()
      .metrics.filter((metric) => metric.archived)
      .reverse()
      .sort((a, b) => (b.archivedAt ?? '').localeCompare(a.archivedAt ?? '')),
  );

  /** Daily net changes over the last two weeks, for card sparklines. */
  readonly sparklines = computed(() => {
    const { events } = this.state();

    return buildDailySeries(this.activeMetrics(), events, SPARKLINE_DAYS);
  });

  readonly chartData = computed(() => {
    const { metrics, events, chartMarkers, dashboardConfig } = this.state();

    return buildActivityChartData(
      metrics,
      events,
      dashboardConfig.chartMetricIds,
      chartMarkers,
      dashboardConfig.period,
      'auto',
    );
  });

  readonly conversionRows = computed(() => {
    const { conversions, events, dashboardConfig } = this.state();

    return buildConversionRows(
      conversions,
      this.activeMetrics(),
      events,
      this.conversionTotals(),
      dashboardConfig.conversionOrder,
    );
  });

  constructor() {
    void this.load();

    const unwatch = this.storage.watchState((state) => {
      if (this.isReady()) {
        this.state.set(applyAll(state, this.pending));
      }
    });

    inject(DestroyRef).onDestroy(unwatch);
  }

  private async load(): Promise<void> {
    try {
      this.state.set(await this.storage.load());
    } catch (error) {
      console.error('ApplyMeter could not load data.', error);
      this.loadError.set(true);
    } finally {
      this.isLoading.set(false);
    }
  }

  // ---------------------------------------------------------------- metrics

  incrementMetric(metricId: MetricId): void {
    this.changeMetric(metricId, 1);
  }

  /**
   * Undoes the latest "+1": removes the most recent positive event (or
   * lowers it by one if it was larger). Recording a -1 instead would show
   * negative values on the chart and in period totals.
   */
  decrementMetric(metricId: MetricId): void {
    const target = latestPositiveEvent(this.state().events, metricId);

    if (!target) {
      return;
    }

    const { id, delta } = target;

    this.mutate((state) => {
      const event = state.events.find((item) => item.id === id);
      const total = state.events.reduce(
        (sum, item) => (item.metricId === metricId ? sum + item.delta : sum),
        0,
      );

      // Already undone (e.g. re-applied after an external change).
      if (!event || event.delta !== delta || total <= 0) {
        return null;
      }

      return {
        ...state,
        events:
          delta > 1
            ? state.events.map((item) => (item.id === id ? { ...item, delta: delta - 1 } : item))
            : state.events.filter((item) => item.id !== id),
      };
    });
  }

  private changeMetric(metricId: MetricId, delta: number): void {
    const event = {
      id: crypto.randomUUID(),
      metricId,
      delta,
      createdAt: new Date().toISOString(),
    };

    this.mutate((state) => {
      if (!hasActiveMetric(state, metricId) || state.events.some((item) => item.id === event.id)) {
        return null;
      }

      const current = state.events.reduce(
        (sum, item) => (item.metricId === metricId ? sum + item.delta : sum),
        0,
      );

      return current + delta < 0 ? null : { ...state, events: [...state.events, event] };
    });
  }

  addMetric(data: MetricData): void {
    const metricData = sanitizeMetric(data);

    if (!metricData) {
      return;
    }

    const id = crypto.randomUUID();

    this.mutate((state) =>
      state.metrics.some((metric) => metric.id === id)
        ? null
        : {
            ...state,
            metrics: [...state.metrics, { id, archived: false, ...metricData }],
            dashboardConfig: {
              ...state.dashboardConfig,
              metricOrder: [...state.dashboardConfig.metricOrder, id],
            },
          },
    );
  }

  updateMetric(metricId: MetricId, data: MetricData): void {
    const metricData = sanitizeMetric(data);

    if (!metricData) {
      return;
    }

    this.mutate((state) =>
      hasActiveMetric(state, metricId)
        ? {
            ...state,
            metrics: state.metrics.map((metric) =>
              metric.id === metricId ? { ...metric, ...metricData } : metric,
            ),
          }
        : null,
    );
  }

  /** Hides a metric; its history is kept, related conversions are removed. */
  archiveMetric(metricId: MetricId): void {
    const deletedAt = new Date().toISOString();

    this.mutate((state) => {
      if (!hasActiveMetric(state, metricId)) {
        return null;
      }

      const conversions = state.conversions.filter(
        (conversion) => conversion.fromMetricId !== metricId && conversion.toMetricId !== metricId,
      );
      const conversionIds = new Set(conversions.map((item) => item.id));
      const config = state.dashboardConfig;

      return {
        ...state,
        metrics: state.metrics.map((metric) =>
          metric.id === metricId ? { ...metric, archived: true, archivedAt: deletedAt } : metric,
        ),
        conversions,
        dashboardConfig: {
          ...config,
          metricOrder: config.metricOrder.filter((id) => id !== metricId),
          chartMetricIds: config.chartMetricIds.filter((id) => id !== metricId),
          conversionOrder: config.conversionOrder.filter((id) => conversionIds.has(id)),
        },
      };
    });
  }

  /** Brings an archived metric back to the end of the dashboard. */
  restoreMetric(metricId: MetricId): void {
    this.mutate((state) =>
      state.metrics.some((metric) => metric.id === metricId && metric.archived)
        ? {
            ...state,
            metrics: state.metrics.map((metric) =>
              metric.id === metricId ? withoutArchivedAt({ ...metric, archived: false }) : metric,
            ),
            dashboardConfig: {
              ...state.dashboardConfig,
              metricOrder: [
                ...state.dashboardConfig.metricOrder.filter((id) => id !== metricId),
                metricId,
              ],
            },
          }
        : null,
    );
  }

  /**
   * Adds a template's metrics and conversions (see `planTemplate`).
   * Returns what was added, for undo, or null if nothing was new.
   */
  applyTemplate(template: MetricTemplate): TemplatePlan | null {
    if (!this.isReady()) {
      return null;
    }

    const plan = planTemplate(this.state(), template);

    if (!plan.metrics.length && !plan.conversions.length) {
      return null;
    }

    this.mutate((state) => {
      const known = new Set(state.metrics.map((metric) => metric.id));
      const metrics = [...state.metrics, ...plan.metrics.filter((metric) => !known.has(metric.id))];
      const next = { ...state, metrics };
      const conversions = plan.conversions.filter(
        (conversion) =>
          !state.conversions.some((item) => item.id === conversion.id) &&
          isValidConversion(next, conversion),
      );
      const activeIds = new Set(
        metrics.filter((metric) => !metric.archived).map((metric) => metric.id),
      );
      const config = state.dashboardConfig;

      return {
        ...next,
        conversions: [...state.conversions, ...conversions],
        dashboardConfig: {
          ...config,
          metricOrder: [
            ...config.metricOrder,
            ...plan.metrics
              .map((metric) => metric.id)
              .filter((id) => !config.metricOrder.includes(id)),
          ],
          chartMetricIds: [
            ...new Set([
              ...config.chartMetricIds,
              ...plan.chartMetricIds.filter((id) => activeIds.has(id)),
            ]),
          ],
          conversionOrder: [...config.conversionOrder, ...conversions.map((item) => item.id)],
        },
      };
    });

    return plan;
  }

  /** Undoes `applyTemplate`; metrics that already have history are kept. */
  revertTemplate(plan: TemplatePlan): void {
    this.mutate((state) => {
      const used = new Set(state.events.map((event) => event.metricId));
      const removedMetrics = new Set(
        plan.metrics.map((metric) => metric.id).filter((id) => !used.has(id)),
      );
      const removedConversions = new Set(plan.conversions.map((item) => item.id));
      const conversions = state.conversions.filter(
        (item) =>
          !removedConversions.has(item.id) &&
          !removedMetrics.has(item.fromMetricId) &&
          !removedMetrics.has(item.toMetricId),
      );
      const keptConversions = new Set(conversions.map((item) => item.id));
      const config = state.dashboardConfig;

      return {
        ...state,
        metrics: state.metrics.filter((metric) => !removedMetrics.has(metric.id)),
        conversions,
        dashboardConfig: {
          ...config,
          metricOrder: config.metricOrder.filter((id) => !removedMetrics.has(id)),
          chartMetricIds: config.chartMetricIds.filter((id) => !removedMetrics.has(id)),
          conversionOrder: config.conversionOrder.filter((id) => keptConversions.has(id)),
        },
      };
    });
  }

  reorderMetrics(previousIndex: number, currentIndex: number): void {
    const ids = moveItem(
      this.metrics().map((metric) => metric.id),
      previousIndex,
      currentIndex,
    );

    if (ids) {
      const visible = new Set(ids);

      this.updateConfig((config) => ({
        metricOrder: [...ids, ...config.metricOrder.filter((id) => !visible.has(id))],
      }));
    }
  }

  setMetricsPeriod(period: DashboardPeriod): void {
    if (isDashboardPeriod(period)) {
      this.updateConfig(() => ({ metricsPeriod: period }));
    }
  }

  setConversionPeriod(period: DashboardPeriod): void {
    if (isDashboardPeriod(period)) {
      this.updateConfig(() => ({ conversionPeriod: period }));
    }
  }

  // ------------------------------------------------------------ conversions

  addConversion(data: ConversionData): void {
    const conversion = { id: crypto.randomUUID(), ...data };

    this.mutate((state) =>
      isValidConversion(state, data) && !state.conversions.some((item) => item.id === conversion.id)
        ? {
            ...state,
            conversions: [...state.conversions, conversion],
            dashboardConfig: {
              ...state.dashboardConfig,
              conversionOrder: [...state.dashboardConfig.conversionOrder, conversion.id],
            },
          }
        : null,
    );
  }

  updateConversion(conversionId: ConversionId, data: ConversionData): void {
    this.mutate((state) =>
      state.conversions.some((item) => item.id === conversionId) &&
      isValidConversion(state, data, conversionId)
        ? {
            ...state,
            conversions: state.conversions.map((item) =>
              item.id === conversionId ? { ...item, ...data } : item,
            ),
          }
        : null,
    );
  }

  /** Re-inserts a deleted conversion (undo). */
  restoreConversion(conversion: Conversion, index: number): void {
    this.mutate((state) => {
      if (
        state.conversions.some((item) => item.id === conversion.id) ||
        !isValidConversion(state, conversion)
      ) {
        return null;
      }

      const order = [...state.dashboardConfig.conversionOrder];
      order.splice(Math.min(index, order.length), 0, conversion.id);

      return {
        ...state,
        conversions: [...state.conversions, conversion],
        dashboardConfig: { ...state.dashboardConfig, conversionOrder: order },
      };
    });
  }

  deleteConversion(conversionId: ConversionId): void {
    this.mutate((state) =>
      state.conversions.some((item) => item.id === conversionId)
        ? {
            ...state,
            conversions: state.conversions.filter((item) => item.id !== conversionId),
            dashboardConfig: {
              ...state.dashboardConfig,
              conversionOrder: state.dashboardConfig.conversionOrder.filter(
                (id) => id !== conversionId,
              ),
            },
          }
        : null,
    );
  }

  reorderConversions(previousIndex: number, currentIndex: number): void {
    const ids = moveItem(
      this.conversionRows().map((conversion) => conversion.id),
      previousIndex,
      currentIndex,
    );

    if (ids) {
      this.updateConfig(() => ({ conversionOrder: ids }));
    }
  }

  // ------------------------------------------------------------------ chart

  setChartMetrics(metricIds: MetricId[]): void {
    this.mutate((state) => {
      const activeIds = new Set(
        state.metrics.filter((item) => !item.archived).map((item) => item.id),
      );

      return {
        ...state,
        dashboardConfig: {
          ...state.dashboardConfig,
          chartMetricIds: [...new Set(metricIds)].filter((id) => activeIds.has(id)),
        },
      };
    });
  }

  setChartScale(scale: ChartScale): void {
    if (isChartScale(scale)) {
      this.updateConfig(() => ({ chartScale: scale }));
    }
  }

  setChartPeriod(period: DashboardPeriod): void {
    if (isDashboardPeriod(period)) {
      this.updateConfig(() => ({ period }));
    }
  }

  addChartMarker(data: ChartMarkerData): void {
    const markerData = sanitizeMarker(data);

    if (!markerData) {
      return;
    }

    const marker: ChartMarker = { id: crypto.randomUUID(), ...markerData };

    this.mutate((state) =>
      state.chartMarkers.some((item) => item.id === marker.id)
        ? null
        : { ...state, chartMarkers: [...state.chartMarkers, marker] },
    );
  }

  updateChartMarker(markerId: ChartMarker['id'], data: ChartMarkerData): void {
    const markerData = sanitizeMarker(data);

    if (!markerData) {
      return;
    }

    this.mutate((state) =>
      state.chartMarkers.some((marker) => marker.id === markerId)
        ? {
            ...state,
            chartMarkers: state.chartMarkers.map((marker) =>
              marker.id === markerId ? { ...marker, ...markerData } : marker,
            ),
          }
        : null,
    );
  }

  /** Re-inserts a deleted chart note (undo). */
  restoreChartMarker(marker: ChartMarker): void {
    this.mutate((state) =>
      state.chartMarkers.some((item) => item.id === marker.id)
        ? null
        : { ...state, chartMarkers: [...state.chartMarkers, marker] },
    );
  }

  deleteChartMarker(markerId: ChartMarker['id']): void {
    this.mutate((state) =>
      state.chartMarkers.some((marker) => marker.id === markerId)
        ? {
            ...state,
            chartMarkers: state.chartMarkers.filter((marker) => marker.id !== markerId),
          }
        : null,
    );
  }

  // ----------------------------------------------------------------- backup

  exportData(): PersistedAppState {
    if (!this.isReady()) {
      throw new Error('Dashboard is not ready.');
    }

    return structuredClone(this.state());
  }

  /** Replaces all data; `state` must already be validated. */
  async importData(state: PersistedAppState): Promise<void> {
    if (!this.isReady()) {
      throw new Error('Dashboard is not ready.');
    }

    this.mutate(() => state);
    await this.saveQueue;

    if (this.saveError()) {
      throw new Error('Failed to save imported data.');
    }
  }

  // --------------------------------------------------------------- internal

  private updateConfig(patch: (config: DashboardConfig) => Partial<DashboardConfig>): void {
    this.mutate((state) => ({
      ...state,
      dashboardConfig: {
        ...state.dashboardConfig,
        ...patch(state.dashboardConfig),
      },
    }));
  }

  /**
   * Applies a mutation optimistically and persists it by re-applying it to
   * the latest stored state, so writes made by other extension contexts
   * (e.g. the keyboard shortcut handled by the background worker) are kept.
   */
  private mutate(mutation: Mutation): void {
    if (!this.isReady()) {
      return;
    }

    const next = mutation(this.state());

    if (!next) {
      return;
    }

    this.state.set(next);
    this.pending.push(mutation);

    this.saveQueue = this.saveQueue
      .then(async () => {
        const latest = await this.storage.load();
        const merged = mutation(latest) ?? latest;

        // Drop it before writing: the change notification for this write
        // must not re-apply the mutation on top of its own result.
        this.pending = this.pending.filter((item) => item !== mutation);
        await this.storage.save(merged);
        this.saveError.set(false);
      })
      .catch((error: unknown) => {
        this.pending = this.pending.filter((item) => item !== mutation);
        console.error('ApplyMeter could not save changes.', error);
        this.saveError.set(true);
      });
  }
}

function applyAll(state: PersistedAppState, mutations: readonly Mutation[]): PersistedAppState {
  return mutations.reduce((current, mutation) => mutation(current) ?? current, state);
}

function hasActiveMetric(state: PersistedAppState, metricId: MetricId): boolean {
  return state.metrics.some((metric) => metric.id === metricId && !metric.archived);
}

function isValidConversion(
  state: PersistedAppState,
  data: ConversionData,
  excludedId?: ConversionId,
): boolean {
  return (
    data.fromMetricId !== data.toMetricId &&
    hasActiveMetric(state, data.fromMetricId) &&
    hasActiveMetric(state, data.toMetricId) &&
    !state.conversions.some(
      (conversion) =>
        conversion.id !== excludedId &&
        conversion.fromMetricId === data.fromMetricId &&
        conversion.toMetricId === data.toMetricId,
    )
  );
}

function sanitizeMetric(data: MetricData): MetricData | null {
  const name = data.name.trim();

  return name &&
    name.length <= METRIC_NAME_MAX_LENGTH &&
    data.icon &&
    COLOR_PATTERN.test(data.color)
    ? { name, icon: data.icon, color: data.color }
    : null;
}

function sanitizeMarker(data: ChartMarkerData): ChartMarkerData | null {
  const date = data.date.trim();
  const description = data.description.trim();

  return parseLocalDate(date) &&
    date <= getLocalDateString(new Date()) &&
    description &&
    description.length <= MARKER_DESCRIPTION_MAX_LENGTH &&
    COLOR_PATTERN.test(data.color)
    ? { date, description, color: data.color }
    : null;
}

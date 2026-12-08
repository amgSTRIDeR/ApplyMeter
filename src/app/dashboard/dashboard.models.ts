export type MetricId = string;
export type MetricEventId = string;
export type ConversionId = string;

export interface Metric {
  id: MetricId;
  name: string;
  icon: string;
  color: string;
  archived: boolean;
  /** When the metric was deleted (ISO); absent for active or older data. */
  archivedAt?: string;
}

export type MetricData = Pick<Metric, 'name' | 'icon' | 'color'>;

export interface MetricEvent {
  id: MetricEventId;
  metricId: MetricId;
  delta: number;
  createdAt: string;
}

export interface ChartMarker {
  id: string;
  date: string;
  description: string;
  color: string;
}

export type ChartMarkerData = Pick<ChartMarker, 'date' | 'description' | 'color'>;

export interface Conversion {
  id: ConversionId;
  fromMetricId: MetricId;
  toMetricId: MetricId;
}

export type ConversionData = Pick<Conversion, 'fromMetricId' | 'toMetricId'>;

export type DashboardPeriod = '7d' | '30d' | '90d' | 'all';

/** `count`: real values; `relative`: each line scaled to its own peak. */
export type ChartScale = 'count' | 'relative';

export function isChartScale(value: unknown): value is ChartScale {
  return value === 'count' || value === 'relative';
}
export type BadgePeriod = 'today' | DashboardPeriod;

export const DASHBOARD_PERIODS: readonly DashboardPeriod[] = ['7d', '30d', '90d', 'all'];

export const BADGE_PERIODS: readonly BadgePeriod[] = ['today', ...DASHBOARD_PERIODS];

export const PERIOD_LABELS: Record<BadgePeriod, string> = {
  today: 'Today',
  '7d': 'Last 7 days',
  '30d': 'Last 30 days',
  '90d': 'Last 90 days',
  all: 'All time',
};

export function isDashboardPeriod(value: unknown): value is DashboardPeriod {
  return DASHBOARD_PERIODS.includes(value as DashboardPeriod);
}

export function isBadgePeriod(value: unknown): value is BadgePeriod {
  return BADGE_PERIODS.includes(value as BadgePeriod);
}

export interface DashboardConfig {
  metricOrder: MetricId[];
  chartMetricIds: MetricId[];
  conversionOrder: ConversionId[];
  period: DashboardPeriod;
  metricsPeriod: DashboardPeriod;
  /** Period for conversion rates; 7D is not offered (results lag behind). */
  conversionPeriod: DashboardPeriod;
  chartScale: ChartScale;
}

export interface PersistedAppState {
  schemaVersion: number;
  metrics: Metric[];
  events: MetricEvent[];
  chartMarkers: ChartMarker[];
  conversions: Conversion[];
  dashboardConfig: DashboardConfig;
}

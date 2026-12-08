import type { SegmentedOption } from '../ui/segmented/segmented';
import { DASHBOARD_PERIODS, PERIOD_LABELS, type DashboardPeriod } from './dashboard.models';

const SHORT_LABELS: Record<DashboardPeriod, string> = {
  '7d': '7D',
  '30d': '30D',
  '90d': '90D',
  all: 'All',
};

export const PERIOD_OPTIONS: SegmentedOption<DashboardPeriod>[] = DASHBOARD_PERIODS.map(
  (value) => ({
    value,
    label: SHORT_LABELS[value],
    title: PERIOD_LABELS[value],
  }),
);

/** Conversions lag behind their source, so a week is too short to be useful. */
export const CONVERSION_PERIOD_OPTIONS = PERIOD_OPTIONS.filter((option) => option.value !== '7d');

/**
 * Storage layout and quick-action helpers shared by the popup UI and the
 * background service worker. Keep this file free of Angular imports.
 */
import type { BadgePeriod, Metric, MetricId } from '../dashboard/dashboard.models';
import { isBadgePeriod } from '../dashboard/dashboard.models';

export const STORAGE_KEYS = {
  state: 'applymeter.state',
  toolbarAction: 'applymeter.toolbarAction',
  hotkeyMetricId: 'applymeter.hotkeyMetricId',
  badgeMetricId: 'applymeter.badgeMetricId',
  badgePeriod: 'applymeter.badgePeriod',
} as const;

/** Name of the keyboard command declared in manifest.json. */
export const HOTKEY_COMMAND = 'increment-applications';

export const POPUP_PAGE = 'index.html';

export const BADGE_HIDDEN = 'none';

/** Stored quick metric id meaning "no quick metric" (the shortcut opens the dashboard). */
export const QUICK_NONE = 'none';

export type ToolbarAction = 'open-widget' | 'increment-metric';

export interface QuickActionSettings {
  toolbarAction: ToolbarAction;
  /** Configured metric id; may point to a metric that no longer exists. */
  hotkeyMetricId: MetricId | null;
  /** Configured metric id, `BADGE_HIDDEN`, or null when never set. */
  badgeMetricId: MetricId | null;
  badgePeriod: BadgePeriod;
}

export const QUICK_ACTION_STORAGE_KEYS = [
  STORAGE_KEYS.toolbarAction,
  STORAGE_KEYS.hotkeyMetricId,
  STORAGE_KEYS.badgeMetricId,
  STORAGE_KEYS.badgePeriod,
];

export function parseQuickActionSettings(stored: Record<string, unknown>): QuickActionSettings {
  const hotkey = stored[STORAGE_KEYS.hotkeyMetricId];
  const badge = stored[STORAGE_KEYS.badgeMetricId];
  const period = stored[STORAGE_KEYS.badgePeriod];

  return {
    toolbarAction:
      stored[STORAGE_KEYS.toolbarAction] === 'increment-metric'
        ? 'increment-metric'
        : 'open-widget',
    hotkeyMetricId: typeof hotkey === 'string' && hotkey ? hotkey : null,
    badgeMetricId: typeof badge === 'string' && badge ? badge : null,
    badgePeriod: isBadgePeriod(period) ? period : 'today',
  };
}

/**
 * Resolves the metric used by quick increments: the configured one if it is
 * still active, otherwise "applications" or the first active metric; null
 * when the user turned the quick metric off (`QUICK_NONE`).
 */
export function resolveQuickMetric(
  configuredId: MetricId | null,
  activeMetrics: readonly Metric[],
): Metric | null {
  if (configuredId === QUICK_NONE) {
    return null;
  }

  return (
    activeMetrics.find((metric) => metric.id === configuredId) ??
    activeMetrics.find((metric) => metric.id === 'applications') ??
    activeMetrics[0] ??
    null
  );
}

/**
 * Resolves the badge metric; null means the badge is hidden. Until a badge
 * metric is chosen (or if it was deleted) the badge follows the quick metric.
 */
export function resolveBadgeMetric(
  configuredId: MetricId | null,
  activeMetrics: readonly Metric[],
  quickMetricId: MetricId | null = null,
): Metric | null {
  if (configuredId === BADGE_HIDDEN) {
    return null;
  }

  return (
    activeMetrics.find((metric) => metric.id === configuredId) ??
    resolveQuickMetric(quickMetricId, activeMetrics)
  );
}

export function formatBadgeText(total: number): string {
  return total > 999 ? '999+' : String(Math.max(total, 0));
}

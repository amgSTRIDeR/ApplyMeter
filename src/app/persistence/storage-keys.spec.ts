import { DEFAULT_METRICS } from '../dashboard/dashboard.defaults';
import {
  formatBadgeText,
  parseQuickActionSettings,
  resolveBadgeMetric,
  resolveQuickMetric,
  QUICK_NONE,
  STORAGE_KEYS,
} from './storage-keys';

describe('quick action settings', () => {
  it('falls back to defaults for unknown values', () => {
    expect(parseQuickActionSettings({})).toEqual({
      toolbarAction: 'open-widget',
      hotkeyMetricId: null,
      badgeMetricId: null,
      badgePeriod: 'today',
    });

    expect(
      parseQuickActionSettings({
        [STORAGE_KEYS.toolbarAction]: 'increment-metric',
        [STORAGE_KEYS.badgePeriod]: 'forever',
      }),
    ).toMatchObject({ toolbarAction: 'increment-metric', badgePeriod: 'today' });
  });

  it('resolves archived or missing metrics to a fallback', () => {
    const [applications, interviews] = DEFAULT_METRICS;

    expect(resolveQuickMetric('interviews', DEFAULT_METRICS)).toBe(interviews);
    expect(resolveQuickMetric('deleted', DEFAULT_METRICS)).toBe(applications);
    expect(resolveQuickMetric(QUICK_NONE, DEFAULT_METRICS)).toBeNull();
    // A badge that follows the quick metric hides when there is none.
    expect(resolveBadgeMetric(null, DEFAULT_METRICS, QUICK_NONE)).toBeNull();
    expect(resolveQuickMetric(null, [interviews])).toBe(interviews);
    expect(resolveQuickMetric(null, [])).toBeNull();
  });

  it('hides the badge only when explicitly disabled', () => {
    expect(resolveBadgeMetric('none', DEFAULT_METRICS)).toBeNull();
    expect(resolveBadgeMetric(null, DEFAULT_METRICS)?.id).toBe('applications');
    // Follows the quick metric until a badge metric is chosen.
    expect(resolveBadgeMetric(null, DEFAULT_METRICS, 'offers')?.id).toBe('offers');
    expect(resolveBadgeMetric('interviews', DEFAULT_METRICS, 'offers')?.id).toBe('interviews');
    expect(resolveBadgeMetric('deleted', DEFAULT_METRICS, 'offers')?.id).toBe('offers');
  });

  it('formats badge text', () => {
    expect(formatBadgeText(-2)).toBe('0');
    expect(formatBadgeText(42)).toBe('42');
    expect(formatBadgeText(1000)).toBe('999+');
  });
});

import { createDefaultAppState } from './dashboard.defaults';
import { METRIC_TEMPLATES, planTemplate } from './metric-templates';
import { ICONS, resolveIcon } from '../ui/icon/icons';

let counter = 0;
const createId = () => `id-${counter++}`;
const template = (id: string) => METRIC_TEMPLATES.find((item) => item.id === id)!;

describe('metric templates', () => {
  it('use known icons and consistent keys', () => {
    for (const item of METRIC_TEMPLATES) {
      const keys = new Set(item.metrics.map((metric) => metric.key));

      for (const metric of item.metrics) {
        expect(
          resolveIcon(metric.icon) === ICONS.chart && metric.icon !== 'chart',
          metric.icon,
        ).toBe(false);
      }
      for (const key of [...item.conversions.flat(), ...item.chart]) {
        expect(keys.has(key), `${item.id}: ${key}`).toBe(true);
      }
    }
  });

  it('reuses existing metrics by name and skips existing conversions', () => {
    const plan = planTemplate(createDefaultAppState(), template('job-search'), createId);

    expect(plan.metrics).toEqual([]);
    expect(plan.conversions).toEqual([]);
    expect(plan.existingCount).toBe(4);
  });

  it('creates new metrics and links conversions to existing ones', () => {
    const state = createDefaultAppState();
    state.metrics.push({
      id: 'my-calls',
      name: ' calls ',
      icon: 'phone',
      color: '#000000',
      archived: false,
    });

    const plan = planTemplate(state, template('sales'), createId);

    expect(plan.existingCount).toBe(1);
    expect(plan.metrics.map((metric) => metric.name)).toEqual([
      'Meetings',
      'Proposals',
      'Deals won',
    ]);
    expect(plan.conversions[0].fromMetricId).toBe('my-calls');
    expect(plan.chartMetricIds[0]).toBe('my-calls');
  });
});

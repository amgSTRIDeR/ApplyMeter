import type { Conversion, Metric, PersistedAppState } from './dashboard.models';

export interface TemplateMetric {
  key: string;
  name: string;
  icon: string;
  color: string;
}

export interface MetricTemplate {
  id: string;
  name: string;
  description: string;
  icon: string;
  metrics: TemplateMetric[];
  /** Pairs of metric keys: [from, to]. */
  conversions: [string, string][];
  /** Metric keys drawn on the activity chart. */
  chart: string[];
}

export const METRIC_TEMPLATES: MetricTemplate[] = [
  {
    id: 'job-search',
    name: 'Job search',
    description: 'From application to offer.',
    icon: 'send',
    metrics: [
      { key: 'applications', name: 'Applications', icon: 'send', color: '#7657e8' },
      { key: 'interviews', name: 'Interviews', icon: 'groups', color: '#4f7cff' },
      { key: 'offers', name: 'Offers', icon: 'work', color: '#27a36a' },
      { key: 'rejections', name: 'Rejections', icon: 'close', color: '#dc5a5a' },
    ],
    conversions: [
      ['applications', 'interviews'],
      ['interviews', 'offers'],
    ],
    chart: ['applications', 'interviews'],
  },
  {
    id: 'sales',
    name: 'Sales',
    description: 'Outreach that turns into closed deals.',
    icon: 'phone',
    metrics: [
      { key: 'calls', name: 'Calls', icon: 'phone', color: '#4f7cff' },
      { key: 'meetings', name: 'Meetings', icon: 'video', color: '#0ea5b7' },
      { key: 'proposals', name: 'Proposals', icon: 'presentation', color: '#d49b28' },
      { key: 'deals', name: 'Deals won', icon: 'dollar', color: '#27a36a' },
    ],
    conversions: [
      ['calls', 'meetings'],
      ['meetings', 'proposals'],
      ['proposals', 'deals'],
    ],
    chart: ['calls', 'meetings'],
  },
  {
    id: 'freelance',
    name: 'Freelance',
    description: 'Bids, replies and signed contracts.',
    icon: 'code',
    metrics: [
      { key: 'bids', name: 'Proposals sent', icon: 'send', color: '#7657e8' },
      { key: 'replies', name: 'Client replies', icon: 'inbox', color: '#4f7cff' },
      { key: 'contracts', name: 'Contracts', icon: 'work', color: '#27a36a' },
    ],
    conversions: [
      ['bids', 'replies'],
      ['replies', 'contracts'],
    ],
    chart: ['bids', 'replies'],
  },
  {
    id: 'content',
    name: 'Content',
    description: 'Publishing and the audience it brings.',
    icon: 'megaphone',
    metrics: [
      { key: 'posts', name: 'Posts published', icon: 'megaphone', color: '#de4f97' },
      { key: 'followers', name: 'New followers', icon: 'user-plus', color: '#4f7cff' },
      { key: 'leads', name: 'Leads', icon: 'target', color: '#27a36a' },
    ],
    conversions: [
      ['posts', 'followers'],
      ['followers', 'leads'],
    ],
    chart: ['posts', 'followers'],
  },
  {
    id: 'habits',
    name: 'Habits & learning',
    description: 'Small daily wins that add up.',
    icon: 'flame',
    metrics: [
      { key: 'workouts', name: 'Workouts', icon: 'dumbbell', color: '#ea7a2e' },
      { key: 'lessons', name: 'Lessons', icon: 'graduation', color: '#7657e8' },
      { key: 'reading', name: 'Pages read', icon: 'book', color: '#0ea5b7' },
      { key: 'meditation', name: 'Meditation', icon: 'heart', color: '#de4f97' },
    ],
    conversions: [],
    chart: ['workouts', 'lessons', 'reading'],
  },
];

/** What applying a template would add to the current state. */
export interface TemplatePlan {
  metrics: Metric[];
  conversions: Conversion[];
  chartMetricIds: string[];
  /** Template metrics that already exist (matched by name). */
  existingCount: number;
}

const normalizeName = (name: string) => name.trim().toLocaleLowerCase();

/**
 * Plans adding a template: metrics that already exist (same name, active)
 * are reused, the rest are created; conversions are added between them
 * unless an identical one exists.
 */
export function planTemplate(
  state: PersistedAppState,
  template: MetricTemplate,
  createId: () => string = () => crypto.randomUUID(),
): TemplatePlan {
  const activeByName = new Map(
    state.metrics
      .filter((metric) => !metric.archived)
      .map((metric) => [normalizeName(metric.name), metric.id] as const),
  );
  const idByKey = new Map<string, string>();
  const metrics: Metric[] = [];

  for (const item of template.metrics) {
    const existingId = activeByName.get(normalizeName(item.name));

    if (existingId) {
      idByKey.set(item.key, existingId);
    } else {
      const id = createId();
      idByKey.set(item.key, id);
      metrics.push({ id, name: item.name, icon: item.icon, color: item.color, archived: false });
    }
  }

  const pairs = new Set(state.conversions.map((item) => `${item.fromMetricId}>${item.toMetricId}`));
  const conversions: Conversion[] = [];

  for (const [fromKey, toKey] of template.conversions) {
    const fromMetricId = idByKey.get(fromKey)!;
    const toMetricId = idByKey.get(toKey)!;
    const pair = `${fromMetricId}>${toMetricId}`;

    if (!pairs.has(pair)) {
      pairs.add(pair);
      conversions.push({ id: createId(), fromMetricId, toMetricId });
    }
  }

  return {
    metrics,
    conversions,
    chartMetricIds: template.chart.map((key) => idByKey.get(key)!),
    existingCount: template.metrics.length - metrics.length,
  };
}

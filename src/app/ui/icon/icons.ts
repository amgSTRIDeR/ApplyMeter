/**
 * ApplyMeter icon set.
 *
 * Every icon is drawn on a 24×24 grid as a list of SVG path strings that are
 * stroked (never filled) with round caps and joins, so they share one visual
 * weight. Dots are tiny circles; a couple of icons are generated from
 * geometry to keep them perfectly symmetric.
 */

const r2 = (value: number) => Math.round(value * 100) / 100;

/** Circle as a path: centre (cx, cy), radius r. */
function circle(cx: number, cy: number, r: number): string {
  return `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0`;
}

/** Small solid-looking dot (a stroked circle of radius 0.9). */
function dot(cx: number, cy: number): string {
  return circle(cx, cy, 0.9);
}

function rect(x: number, y: number, w: number, h: number, r: number): string {
  return (
    `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}` +
    `a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}` +
    `v${-(h - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}z`
  );
}

function polygon(points: [number, number][]): string {
  return `M${points.map(([x, y]) => `${r2(x)} ${r2(y)}`).join('L')}z`;
}

function polar(cx: number, cy: number, radius: number, degrees: number): [number, number] {
  const angle = ((degrees - 90) * Math.PI) / 180;
  return [cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)];
}

/** Eight-tooth gear with a hub. */
function gear(): string[] {
  const points: [number, number][] = [];

  for (let tooth = 0; tooth < 8; tooth++) {
    const a = tooth * 45;
    points.push(
      polar(12, 12, 6.9, a - 15),
      polar(12, 12, 9.4, a - 8),
      polar(12, 12, 9.4, a + 8),
      polar(12, 12, 6.9, a + 15),
    );
  }

  return [polygon(points), circle(12, 12, 2.8)];
}

function star(): string[] {
  const points: [number, number][] = [];

  for (let i = 0; i < 10; i++) {
    points.push(polar(12, 12.8, i % 2 ? 4.1 : 9.2, i * 36));
  }

  return [polygon(points)];
}

export const ICONS = {
  // -------------------------------------------------------------- interface
  plus: ['M12 5v14', 'M5 12h14'],
  minus: ['M5 12h14'],
  more: [dot(5.5, 12), dot(12, 12), dot(18.5, 12)],
  settings: gear(),
  'chevron-down': ['M7 10l5 5 5-5'],
  'arrow-left': ['M19 12H5', 'M11 6l-6 6 6 6'],
  'arrow-right': ['M5 12h14', 'M13 6l6 6-6 6'],
  grip: [dot(9, 6), dot(15, 6), dot(9, 12), dot(15, 12), dot(9, 18), dot(15, 18)],
  edit: ['M4 20h4L19.2 8.8a2.3 2.3 0 0 0-4-4L4 16z', 'M13.5 6.5l4 4'],
  trash: [
    'M4 7h16',
    'M9.5 3.5h5',
    'M6 7l.9 12.2A2 2 0 0 0 8.9 21h6.2a2 2 0 0 0 2-1.8L18 7',
    'M10 11v6',
    'M14 11v6',
  ],
  check: ['M5 12.5l4.5 4.5L19 7'],
  x: ['M6.5 6.5l11 11', 'M17.5 6.5l-11 11'],
  download: ['M12 4v11', 'M7 10.5l5 5 5-5', 'M5 20h14'],
  upload: ['M12 16V5', 'M7 9.5l5-5 5 5', 'M5 20h14'],
  external: [
    'M14 4h6v6',
    'M20 4l-8.5 8.5',
    'M18 13.5V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4.5',
  ],
  keyboard: [
    rect(2.5, 6, 19, 12, 2.5),
    dot(7, 10),
    dot(10.3, 10),
    dot(13.7, 10),
    dot(17, 10),
    'M8.5 14h7',
  ],
  flag: ['M5.5 21V4', 'M5.5 4.5h11.5l-2.5 4 2.5 4H5.5'],
  alert: [
    'M10.3 4.2a2 2 0 0 1 3.4 0l7.6 13.3A2 2 0 0 1 19.6 20.5H4.4a2 2 0 0 1-1.7-3z',
    'M12 9.5v4.5',
    dot(12, 17),
  ],
  info: [circle(12, 12, 9), 'M12 11v5.5', dot(12, 7.8)],
  sliders: ['M4 8h8', 'M18 8h2', circle(15, 8, 2.4), 'M4 16h2', 'M12 16h8', circle(9, 16, 2.4)],
  restore: ['M4 12a8 8 0 1 0 2.4-5.7', 'M4 4.5v4.5h4.5'],
  sun: [
    circle(12, 12, 4),
    'M12 2.5v2',
    'M12 19.5v2',
    'M2.5 12h2',
    'M19.5 12h2',
    'M5.3 5.3l1.4 1.4',
    'M17.3 17.3l1.4 1.4',
    'M5.3 18.7l1.4-1.4',
    'M17.3 6.7l1.4-1.4',
  ],
  moon: ['M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z'],
  monitor: [rect(3, 4, 18, 12.5, 2), 'M8.5 20.5h7', 'M12 16.5v4'],
  archive: [rect(3, 4, 18, 5, 1.5), 'M5 9v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9', 'M10 13h4'],
  lock: [rect(4.5, 10.5, 15, 10.5, 2.5), 'M8 10.5V7.5a4 4 0 0 1 8 0v3'],

  // ---------------------------------------------------------------- metrics
  send: ['M21 3L3 10.5l7.5 3L14 21z', 'M10.5 13.5L21 3'],
  groups: [
    circle(9, 8, 3.5),
    'M2.5 20a6.5 6.5 0 0 1 13 0',
    'M15.5 4.6a3.5 3.5 0 0 1 0 6.8',
    'M18 14.3a6.5 6.5 0 0 1 3.5 5.7',
  ],
  work: [
    rect(3, 7, 18, 13, 2.5),
    'M9 7V5.5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 5.5V7',
    'M3 12.5h18',
    'M11 12.5h2',
  ],
  close_circle: [circle(12, 12, 9), 'M9.2 9.2l5.6 5.6', 'M14.8 9.2l-5.6 5.6'],
  chart: ['M4 4v16h16', 'M8 15l3.5-4.5 3 2.5L19 7'],
  phone: [
    'M6 3.5h3l1.8 4.6-2.3 1.4a11 11 0 0 0 6 6l1.4-2.3 4.6 1.8v3a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4 5.7a2 2 0 0 1 2-2.2z',
  ],
  mail: [rect(3, 5, 18, 14, 2.5), 'M4 7.5l8 5.5 8-5.5'],
  message: [
    'M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v8a2.5 2.5 0 0 1-2.5 2.5H9.5L5 20.5V17h-.5A.5.5 0 0 1 4 16.5z',
    'M8.5 10.5h7',
  ],
  calendar: [
    rect(3.5, 5, 17, 15.5, 2.5),
    'M3.5 10h17',
    'M8 3v4',
    'M16 3v4',
    dot(8.5, 14.5),
    dot(12, 14.5),
  ],
  code: ['M8 7.5L3.5 12 8 16.5', 'M16 7.5l4.5 4.5-4.5 4.5', 'M13.5 5l-3 14'],
  document: [
    'M6 3h8l4.5 4.5V19a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z',
    'M14 3v4.5h4.5',
    'M8 12.5h8',
    'M8 16.5h5',
  ],
  eye: ['M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z', circle(12, 12, 3)],
  target: [circle(12, 12, 9), circle(12, 12, 5), dot(12, 12)],
  star: star(),
  trophy: [
    'M7.5 4h9v5.5a4.5 4.5 0 0 1-9 0z',
    'M7.5 6H4.5v1a3.5 3.5 0 0 0 3.3 3.5',
    'M16.5 6h3v1a3.5 3.5 0 0 1-3.3 3.5',
    'M12 14v3.5',
    'M8 20.5h8',
    'M9.5 17.5h5',
  ],
  heart: [
    'M12 20s-7.5-4.6-7.5-10.4A4.1 4.1 0 0 1 12 7.2a4.1 4.1 0 0 1 7.5 2.4C19.5 15.4 12 20 12 20z',
  ],
  bolt: ['M13.5 2.5L5 13.5h6.5l-1 8 8.5-11h-6.5z'],
  coffee: [
    'M4.5 9h12v5a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5z',
    'M16.5 10.5h1.5a2.5 2.5 0 0 1 0 5h-1.8',
    'M8.5 3v3',
    'M12.5 3v3',
  ],
  clock: [circle(12, 12, 9), 'M12 7v5l3.5 2'],
  bookmark: ['M6.5 3.5h11V21L12 17l-5.5 4z'],
} satisfies Record<string, string[]>;

export type IconName = keyof typeof ICONS;

/** Icons the user can pick for a metric (stored by name). */
export const METRIC_ICONS: { name: IconName | 'close'; label: string }[] = [
  { name: 'send', label: 'Application' },
  { name: 'groups', label: 'Interview' },
  { name: 'work', label: 'Offer' },
  { name: 'close', label: 'Rejection' },
  { name: 'phone', label: 'Call' },
  { name: 'mail', label: 'Email' },
  { name: 'message', label: 'Message' },
  { name: 'calendar', label: 'Meeting' },
  { name: 'code', label: 'Test task' },
  { name: 'document', label: 'Document' },
  { name: 'eye', label: 'Profile view' },
  { name: 'bookmark', label: 'Saved job' },
  { name: 'target', label: 'Goal' },
  { name: 'star', label: 'Favourite' },
  { name: 'trophy', label: 'Achievement' },
  { name: 'heart', label: 'Like' },
  { name: 'bolt', label: 'Quick win' },
  { name: 'coffee', label: 'Networking' },
  { name: 'clock', label: 'Follow-up' },
  { name: 'chart', label: 'Other' },
];

/** Stored metric icon names that differ from the icon set. */
const ICON_ALIASES: Record<string, IconName> = {
  close: 'close_circle',
};

export function resolveIcon(name: string): string[] {
  const key = (ICON_ALIASES[name] ?? name) as IconName;
  return ICONS[key] ?? ICONS.chart;
}

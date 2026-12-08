import { ICONS, METRIC_ICONS, resolveIcon } from './icons';

describe('icon set', () => {
  it('draws every icon on the 24×24 grid', () => {
    for (const [name, paths] of Object.entries(ICONS)) {
      expect(paths.length, name).toBeGreaterThan(0);

      for (const path of paths) {
        expect(path, name).toMatch(/^M/);
        // Absolute coordinates must stay inside the grid.
        const absolute = [...path.matchAll(/[ML](-?[\d.]+)[ ,](-?[\d.]+)/g)];
        for (const [, x, y] of absolute) {
          expect(Number(x), `${name} x`).toBeGreaterThanOrEqual(0);
          expect(Number(x), `${name} x`).toBeLessThanOrEqual(24);
          expect(Number(y), `${name} y`).toBeGreaterThanOrEqual(0);
          expect(Number(y), `${name} y`).toBeLessThanOrEqual(24);
        }
      }
    }
  });

  it('resolves every selectable metric icon and legacy names', () => {
    for (const { name } of METRIC_ICONS) {
      if (name !== 'chart') {
        expect(resolveIcon(name), name).not.toBe(ICONS.chart);
      }
    }
    expect(resolveIcon('close')).toBe(ICONS.close_circle);
    expect(resolveIcon('unknown-icon')).toBe(ICONS.chart);
  });
});

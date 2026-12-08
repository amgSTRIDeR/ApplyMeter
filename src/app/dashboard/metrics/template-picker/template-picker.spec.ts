import { TestBed } from '@angular/core/testing';

import { DashboardStore } from '../../dashboard.store';
import { DialogRef } from '../../../ui/dialog/dialog';
import { TemplatePicker } from './template-picker';

const settle = async () => {
  for (let i = 0; i < 10; i++) await new Promise((resolve) => setTimeout(resolve));
};

describe('TemplatePicker', () => {
  it('marks existing metrics and adds the chosen template', async () => {
    const close = vi.fn();
    TestBed.configureTestingModule({
      imports: [TemplatePicker],
      providers: [{ provide: DialogRef, useValue: { close } }],
    });
    const store = TestBed.inject(DashboardStore);
    await settle();

    const fixture = TestBed.createComponent(TemplatePicker);
    await fixture.whenStable();
    const picker = fixture.componentInstance;

    // Default data already contains the job search metrics.
    expect(picker.countNew(picker.templates[0])).toBe(0);

    picker.selectedId.set('habits');
    expect(picker.newCount()).toBe(4);

    picker.apply();

    expect(close).toHaveBeenCalled();
    expect(store.metrics().map((metric) => metric.name)).toContain('Workouts');
  });
});

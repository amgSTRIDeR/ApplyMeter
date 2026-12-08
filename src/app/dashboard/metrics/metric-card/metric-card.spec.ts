import { TestBed } from '@angular/core/testing';

import { DEFAULT_METRICS } from '../../dashboard.defaults';
import { MetricCard } from './metric-card';

describe('MetricCard', () => {
  it('renders the value and emits increments', async () => {
    const fixture = TestBed.createComponent(MetricCard);
    fixture.componentRef.setInput('metric', DEFAULT_METRICS[0]);
    fixture.componentRef.setInput('value', 7);
    fixture.componentRef.setInput('trend', [0, 1, 3]);
    await fixture.whenStable();

    const element = fixture.nativeElement as HTMLElement;
    const increments: string[] = [];
    fixture.componentInstance.increment.subscribe((id) => increments.push(id));

    element.querySelector<HTMLButtonElement>('.card__plus')!.click();

    expect(element.querySelector('.card__value')?.textContent).toContain('7');
    expect(element.querySelector('.card__spark-line')).not.toBeNull();
    expect(increments).toEqual(['applications']);
  });
});

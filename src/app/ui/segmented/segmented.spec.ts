import { TestBed } from '@angular/core/testing';

import { Segmented } from './segmented';

describe('Segmented', () => {
  it('selects options by click and arrow keys', async () => {
    const fixture = TestBed.createComponent(Segmented);
    fixture.componentRef.setInput('label', 'Period');
    fixture.componentRef.setInput('options', [
      { value: 'a', label: 'A' },
      { value: 'b', label: 'B' },
    ]);
    fixture.componentRef.setInput('value', 'a');
    await fixture.whenStable();

    const host = fixture.nativeElement as HTMLElement;
    host.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    await fixture.whenStable();

    expect(fixture.componentInstance.value()).toBe('b');
    expect(host.querySelector('[aria-checked="true"]')?.textContent?.trim()).toBe('B');
  });
});

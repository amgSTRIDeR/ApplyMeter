import { Component, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { Dialog, DIALOG_DATA, DialogRef } from './dialog';

@Component({
  template: `<button class="answer" (click)="ref.close(data * 2)">answer</button>`,
})
class Doubler {
  readonly data = inject<number>(DIALOG_DATA);
  readonly ref = inject<DialogRef<number>>(DialogRef);
}

describe('Dialog', () => {
  it('renders content in a <dialog> and resolves with the result', async () => {
    const ref = TestBed.inject(Dialog).open<Doubler, number, number>(Doubler, { data: 21 });
    await new Promise((resolve) => setTimeout(resolve));

    const host = document.querySelector('dialog.dialog');
    expect(host).not.toBeNull();

    host!.querySelector<HTMLButtonElement>('.answer')!.click();

    expect(await ref.closed).toBe(42);
    expect(document.querySelector('dialog.dialog')).toBeNull();
  });
});

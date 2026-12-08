import { TestBed } from '@angular/core/testing';

import { DIALOG_DATA, DialogRef } from '../../../ui/dialog/dialog';
import { MetricEditor } from './metric-editor';

describe('MetricEditor', () => {
  function setup(close = vi.fn()) {
    TestBed.configureTestingModule({
      imports: [MetricEditor],
      providers: [
        { provide: DIALOG_DATA, useValue: { metric: null } },
        { provide: DialogRef, useValue: { close } },
      ],
    });

    return TestBed.createComponent(MetricEditor).componentInstance;
  }

  it('requires a name', () => {
    const close = vi.fn();
    const editor = setup(close);

    editor.name.set('   ');
    editor.save();

    expect(close).not.toHaveBeenCalled();
    expect(editor.showError()).toBe(true);
  });

  it('returns trimmed data', () => {
    const close = vi.fn();
    const editor = setup(close);

    editor.name.set('  Calls ');
    editor.icon.set('phone');
    editor.save();

    expect(close).toHaveBeenCalledWith({ name: 'Calls', icon: 'phone', color: '#7657e8' });
  });
});

import { TestBed } from '@angular/core/testing';

import { createDefaultAppState } from '../../dashboard.defaults';
import { DIALOG_DATA, DialogRef } from '../../../ui/dialog/dialog';
import { ConversionEditor } from './conversion-editor';

describe('ConversionEditor', () => {
  it('rejects same-metric and duplicate conversions', () => {
    const state = createDefaultAppState();
    TestBed.configureTestingModule({
      imports: [ConversionEditor],
      providers: [
        {
          provide: DIALOG_DATA,
          useValue: {
            conversion: null,
            metrics: state.metrics,
            existingConversions: state.conversions,
          },
        },
        { provide: DialogRef, useValue: { close: vi.fn() } },
      ],
    });
    const editor = TestBed.createComponent(ConversionEditor).componentInstance;

    // Defaults to applications → interviews, which already exists.
    expect(editor.error()).toBe('This conversion already exists.');

    editor.to.set('applications');
    expect(editor.error()).toBe('Choose two different metrics.');

    editor.to.set('offers');
    expect(editor.canSave()).toBe(true);
  });
});

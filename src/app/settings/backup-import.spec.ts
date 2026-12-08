import { TestBed } from '@angular/core/testing';

import { BackupImport } from './backup-import';

describe('BackupImport', () => {
  it('refuses files over 10 MB without reading them', async () => {
    const text = vi.fn(async () => '{}');
    const file = { name: 'huge.json', size: 11 * 1024 * 1024, text } as unknown as File;

    const result = await TestBed.inject(BackupImport).importFile(file);

    expect(result).toBe('failed');
    expect(text).not.toHaveBeenCalled();
  });

  it('rejects a file that is not JSON', async () => {
    const file = new File(['not json'], 'notes.txt');

    expect(await TestBed.inject(BackupImport).importFile(file)).toBe('failed');
  });
});

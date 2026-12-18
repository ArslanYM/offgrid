import { describe, expect, it } from 'vitest';
import { catalog, defaultFile, fitFor, formatBytes, modelForFile, safeModelFilename } from './index';

describe('model catalog', () => {
  it('has unique ids', () => {
    const ids = catalog.models.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each(catalog.models.map((m) => [m.id, m] as const))('%s is fully specified', (_id, model) => {
    expect(model.license.spdx).not.toBe('');
    expect(model.license.url).toMatch(/^https:\/\//);
    expect(model.source.url).toMatch(/^https:\/\//);
    expect(model.files.length).toBeGreaterThan(0);
    for (const file of model.files) {
      expect(file.filename).toMatch(/\.gguf$/);
      expect(file.sha256).toMatch(/^[0-9a-f]{64}$/);
      expect(file.sizeBytes).toBeGreaterThan(1e6);
      // Downloads must be pinned to a commit so the checksum cannot drift.
      expect(file.url).toMatch(/\/resolve\/[0-9a-f]{40}\//);
      expect(file.url.endsWith(file.filename)).toBe(true);
    }
  });
});

describe('helpers', () => {
  it('formats sizes in decimal units', () => {
    expect(formatBytes(639446688)).toBe('639 MB');
    expect(formatBytes(2497280256)).toBe('2.50 GB');
  });

  it('picks the smallest file by default', () => {
    for (const model of catalog.models) {
      const min = Math.min(...model.files.map((f) => f.sizeBytes));
      expect(defaultFile(model).sizeBytes).toBe(min);
    }
  });

  it('finds the catalogue entry for a file on the device', () => {
    expect(modelForFile('Qwen3-1.7B-Q8_0.gguf')?.id).toBe('qwen3-1.7b');
    expect(modelForFile('Qwen3-1.7B-Q4_K_M.gguf')?.id).toBe('qwen3-1.7b-q4');
    expect(modelForFile('something-else.gguf')).toBeUndefined();
  });

  it('warns that the full 1.7B file is too large for a 4 GB phone but offers the compact one', () => {
    // A phone sold as 4 GB reports about 3.4 GiB.
    const ram = 3562856 * 1024;
    expect(fitFor(modelForFile('Qwen3-1.7B-Q8_0.gguf')!, ram)).toBe('too-large');
    expect(fitFor(modelForFile('Qwen3-1.7B-Q4_K_M.gguf')!, ram)).toBe('tight');
  });

  it('names imported files safely and refuses files that are not GGUF', () => {
    expect(safeModelFilename('Qwen3-0.6B-Q8_0.gguf')).toBe('Qwen3-0.6B-Q8_0.gguf');
    expect(safeModelFilename('my model (1).GGUF')).toBe('my-model-1.gguf');
    expect(safeModelFilename('/storage/emulated/0/Download/tiny.gguf')).toBe('tiny.gguf');
    expect(safeModelFilename('..hidden.gguf')).toBe('hidden.gguf');
    expect(safeModelFilename('notes.pdf')).toBeNull();
    expect(safeModelFilename('.gguf')).toBeNull();
    expect(safeModelFilename('model.gguf.zip')).toBeNull();
  });

  it('rates fit against device memory', () => {
    const small = catalog.models.find((m) => m.id === 'qwen3-0.6b')!;
    const large = catalog.models.find((m) => m.id === 'qwen3-4b')!;
    expect(fitFor(small, 3.7 * 2 ** 30)).toBe('tight');
    expect(fitFor(small, 7.4 * 2 ** 30)).toBe('comfortable');
    expect(fitFor(large, 5.6 * 2 ** 30)).toBe('too-large');
  });
});

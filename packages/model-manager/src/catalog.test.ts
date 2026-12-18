import { describe, expect, it } from 'vitest';
import { catalog, defaultFile, fitFor, formatBytes } from './index';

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

  it('rates fit against device memory', () => {
    const small = catalog.models.find((m) => m.id === 'qwen3-0.6b')!;
    const large = catalog.models.find((m) => m.id === 'qwen3-4b')!;
    expect(fitFor(small, 3.7 * 2 ** 30)).toBe('tight');
    expect(fitFor(small, 7.4 * 2 ** 30)).toBe('comfortable');
    expect(fitFor(large, 5.6 * 2 ** 30)).toBe('too-large');
  });
});

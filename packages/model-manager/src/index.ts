import type { CatalogModel, ModelCatalog, ModelFile } from '@offgrid/shared-types';
import rawCatalog from '../../../models/model-catalog.json';

export const catalog = rawCatalog as ModelCatalog;

export const findModel = (id: string): CatalogModel | undefined => catalog.models.find((m) => m.id === id);

/** The catalogue entry a file on the device belongs to, if it came from the catalogue. */
export const modelForFile = (filename: string): CatalogModel | undefined =>
  catalog.models.find((m) => m.files.some((f) => f.filename === filename));

/** The file OFFGRID downloads by default for a model: the smallest one listed. */
export const defaultFile = (model: CatalogModel): ModelFile => {
  const [first, ...rest] = model.files;
  if (!first) throw new Error(`Model ${model.id} lists no files`);
  return rest.reduce((smallest, f) => (f.sizeBytes < smallest.sizeBytes ? f : smallest), first);
};

/** Decimal units, matching how app stores and file managers report storage. */
export function formatBytes(bytes: number): string {
  if (bytes < 1e6) return `${Math.round(bytes / 1e3)} KB`;
  if (bytes < 1e9) return `${Math.round(bytes / 1e6)} MB`;
  return `${(bytes / 1e9).toFixed(bytes < 1e10 ? 2 : 1)} GB`;
}

export type Fit = 'comfortable' | 'tight' | 'too-large';

/**
 * Rough guide to whether a model will run on a device with the given total RAM.
 * `minDeviceRamGb` is a maintainer estimate, not a guarantee: the OS and other
 * apps share that memory, so "tight" models may still be killed under pressure.
 */
export function fitFor(model: CatalogModel, deviceRamBytes: number): Fit {
  // Devices report slightly less than their nominal RAM (a "4 GB" phone reports ~3.7).
  const ramGb = Math.ceil(deviceRamBytes / 2 ** 30);
  if (ramGb < model.minDeviceRamGb) return 'too-large';
  return ramGb >= model.minDeviceRamGb + 2 ? 'comfortable' : 'tight';
}

/**
 * The name a model file picked by the user is saved under, or null if the
 * file is not a GGUF model. File pickers return names with spaces, brackets
 * and other characters; the models folder only holds plain names, so anything
 * else becomes a hyphen.
 */
export function safeModelFilename(name: string): string | null {
  const base = name.trim().split(/[\\/]/).pop() ?? '';
  if (!/\.gguf$/i.test(base)) return null;
  const stem = base
    .slice(0, -'.gguf'.length)
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/^[^A-Za-z0-9]+/, '')
    .replace(/-+$/, '')
    .slice(0, 150);
  return stem ? `${stem}.gguf` : null;
}

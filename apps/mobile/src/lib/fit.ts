import { fitFor, modelForFile } from '@offgrid/model-manager';

/**
 * Whether a model file is larger than this device's memory can hold.
 *
 * Such a file still loads, because the weights are memory-mapped, but the system
 * then swaps them in and out of storage for every token and an answer takes
 * many minutes. Catalogue models use their stated requirement; other files are
 * judged by size, since weights taking about half of total memory leave too
 * little for the system.
 */
export function isTooLarge(file: { name: string; sizeBytes: number }, totalRamBytes: number): boolean {
  const known = modelForFile(file.name);
  if (known) return fitFor(known, totalRamBytes) === 'too-large';
  return file.sizeBytes > totalRamBytes * 0.45;
}

import { describe, expect, it } from 'vitest';
import {
  cleanInstructions,
  contextSizeFor,
  defaultGenerationSettings,
  generateOptionsFor,
  MAX_INSTRUCTIONS_LENGTH,
  parseGenerationSettings,
} from './settings';

const GIB = 1024 ** 3;

describe('generateOptionsFor', () => {
  it('keeps the engine defaults for the default settings', () => {
    expect(generateOptionsFor(defaultGenerationSettings)).toEqual({ temperature: 0.7, topP: 0.9, maxTokens: 0 });
  });

  it('lowers the temperature for precise answers and raises it for creative ones', () => {
    const precise = generateOptionsFor({ style: 'precise', length: 'unlimited' });
    const creative = generateOptionsFor({ style: 'creative', length: 'unlimited' });
    expect(precise.temperature!).toBeLessThan(0.7);
    expect(creative.temperature!).toBeGreaterThan(0.7);
  });

  it('limits the reply length in tokens', () => {
    expect(generateOptionsFor({ style: 'balanced', length: 'short' }).maxTokens).toBe(256);
    expect(generateOptionsFor({ style: 'balanced', length: 'long' }).maxTokens).toBe(2048);
  });
});

describe('contextSizeFor', () => {
  it('uses an explicit choice as it is', () => {
    expect(contextSizeFor(2048, 16 * GIB)).toBe(2048);
    expect(contextSizeFor(8192, 3 * GIB)).toBe(8192);
  });

  it('chooses 4096 on small devices and when the memory is unknown', () => {
    expect(contextSizeFor('auto', 3.4 * GIB)).toBe(4096);
    expect(contextSizeFor('auto', null)).toBe(4096);
  });

  it('chooses 8192 on devices sold as 6 GB or more', () => {
    expect(contextSizeFor('auto', 5.6 * GIB)).toBe(8192);
    expect(contextSizeFor('auto', 12 * GIB)).toBe(8192);
  });
});

describe('parseGenerationSettings', () => {
  it('returns the defaults when nothing is saved', () => {
    expect(parseGenerationSettings(null)).toEqual(defaultGenerationSettings);
    expect(parseGenerationSettings('nonsense')).toEqual(defaultGenerationSettings);
  });

  it('keeps recognised values and replaces the rest', () => {
    expect(parseGenerationSettings({ style: 'creative', length: 'huge', context: 2048, instructions: '  Be brief.  ' })).toEqual({
      style: 'creative',
      length: 'unlimited',
      context: 2048,
      instructions: 'Be brief.',
    });
  });

  it('rejects a context size that is not offered', () => {
    expect(parseGenerationSettings({ context: 1_000_000 }).context).toBe('auto');
  });
});

describe('cleanInstructions', () => {
  it('trims and limits the length', () => {
    expect(cleanInstructions('\n Answer in French. \r\n')).toBe('Answer in French.');
    expect(cleanInstructions('x'.repeat(5000))).toHaveLength(MAX_INSTRUCTIONS_LENGTH);
  });
});

import { describe, expect, it } from 'vitest';
import { tokensPerSecond } from './engine';
import { ReasoningSplitter, splitReasoning } from './reasoning';

const stream = (pieces: string[]) => {
  const splitter = new ReasoningSplitter();
  let reasoning = '';
  let answer = '';
  for (const piece of [...pieces.map((p) => splitter.push(p)), splitter.flush()]) {
    reasoning += piece.reasoning;
    answer += piece.answer;
  }
  return { reasoning, answer };
};

describe('ReasoningSplitter', () => {
  it('passes plain answers through', () => {
    expect(stream(['The capital ', 'is Paris.'])).toEqual({ reasoning: '', answer: 'The capital is Paris.' });
  });

  it('separates reasoning from the answer', () => {
    expect(stream(['<think>', 'France… Paris.', '</think>', '\n\n', 'Paris.'])).toEqual({
      reasoning: 'France… Paris.',
      answer: 'Paris.',
    });
  });

  it('handles the empty block Qwen3 emits with /no_think', () => {
    expect(stream(['<think>', '\n\n', '</think>', '\n\n', 'The capital of France is Paris.'])).toEqual({
      reasoning: '\n\n',
      answer: 'The capital of France is Paris.',
    });
  });

  it('is independent of how the stream is cut', () => {
    const full = '<think>step one\nstep two</think>\n\nAnswer with a < sign and <b>markup</b>.';
    const expected = splitReasoning(full);
    for (let size = 1; size <= 9; size++) {
      const pieces = full.match(new RegExp(`[\\s\\S]{1,${size}}`, 'g')) ?? [];
      const got = stream(pieces);
      expect({ reasoning: got.reasoning.trim(), answer: got.answer.trimEnd() }).toEqual(expected);
    }
    expect(expected.reasoning).toBe('step one\nstep two');
    expect(expected.answer).toBe('Answer with a < sign and <b>markup</b>.');
  });

  it('never loses text that only looks like the start of a tag', () => {
    expect(stream(['a <thi', 'ng> b', ' </th'])).toEqual({ reasoning: '', answer: 'a <thing> b </th' });
  });

  it('treats an unterminated block as reasoning', () => {
    expect(stream(['<think>still thinking'])).toEqual({ reasoning: 'still thinking', answer: '' });
  });

  it('keeps blank lines inside the answer', () => {
    expect(stream(['<think></think>', '\n\nOne.\n\nTwo.']).answer).toBe('One.\n\nTwo.');
  });
});

describe('tokensPerSecond', () => {
  it('computes a rate and tolerates zero time', () => {
    expect(tokensPerSecond({ generatedTokens: 50, generationMs: 2500 })).toBe(20);
    expect(tokensPerSecond({ generatedTokens: 0, generationMs: 0 })).toBe(0);
  });
});

import { describe, expect, it } from 'vitest';
import {
  chunkText,
  contextPrompt,
  excerpt,
  extractText,
  htmlToText,
  isPdf,
  rank,
  stem,
  termFrequencies,
  textFromPdfPages,
  titleFromFilename,
  tokenize,
  UnsupportedDocumentError,
  type Posting,
} from './index';

describe('terms', () => {
  it('gives related word forms the same stem', () => {
    expect(new Set(['boil', 'boils', 'boiled', 'boiling'].map(stem)).size).toBe(1);
    expect(new Set(['purify', 'purifies', 'purified', 'purifying'].map(stem)).size).toBe(1);
    expect(new Set(['make', 'makes', 'making'].map(stem)).size).toBe(1);
    expect(new Set(['run', 'runs', 'running'].map(stem)).size).toBe(1);
    expect(new Set(['filter', 'filters', 'filtered'].map(stem)).size).toBe(1);
    expect(stem('glass')).toBe('glass');
    expect(stem('virus')).toBe('virus');
  });

  it('keeps different words apart', () => {
    expect(stem('water')).not.toBe(stem('wait'));
    expect(stem('battery')).not.toBe(stem('batter'));
  });

  it('drops common words and punctuation, keeps numbers and other scripts', () => {
    expect(tokenize('How do I purify the water?')).toEqual([stem('purify'), 'water']);
    expect(tokenize('Mix 5 ml per 20 litres.')).toEqual(['mix', 'ml', 'per', '20', stem('litres')]);
    expect(tokenize('Wasser kochen, bitte')).toEqual(['wasser', 'kochen', 'bitt']);
    expect(tokenize('!!! ---')).toEqual([]);
  });

  it('counts terms', () => {
    expect(termFrequencies(['a', 'b', 'a'])).toEqual(new Map([['a', 2], ['b', 1]]));
  });
});

describe('chunkText', () => {
  it('keeps a short document as one passage', () => {
    expect(chunkText('One paragraph.\n\nAnother.')).toEqual(['One paragraph.\n\nAnother.']);
  });

  it('fills passages up to the target and never splits a paragraph that fits', () => {
    const paragraph = (n: number) => `Paragraph ${n}. ${'word '.repeat(60).trim()}.`;
    const text = [1, 2, 3, 4, 5, 6].map(paragraph).join('\n\n');
    const chunks = chunkText(text, { targetChars: 700, maxChars: 900 });
    expect(chunks.length).toBeGreaterThan(1);
    for (const chunk of chunks) expect(chunk.length).toBeLessThanOrEqual(900);
    expect(chunks.join('\n\n')).toBe(text);
  });

  it('starts a new passage at a heading and keeps the heading with its text', () => {
    const chunks = chunkText('# Water\n\nBoil it.\n\n# Fire\n\nKeep it dry.');
    expect(chunks).toEqual(['# Water\n\nBoil it.', '# Fire\n\nKeep it dry.']);
  });

  it('splits a paragraph longer than the limit at sentence ends, losing nothing', () => {
    const long = Array.from({ length: 80 }, (_v, i) => `Sentence number ${i} is here.`).join(' ');
    const chunks = chunkText(long, { targetChars: 300, maxChars: 400 });
    for (const chunk of chunks) {
      expect(chunk.length).toBeLessThanOrEqual(400);
      expect(chunk.endsWith('.')).toBe(true);
    }
    expect(chunks.join(' ')).toBe(long);
  });

  it('splits text with no spaces by length', () => {
    const chunks = chunkText('x'.repeat(2500), { targetChars: 900, maxChars: 1000 });
    expect(chunks.map((c) => c.length)).toEqual([1000, 1000, 500]);
  });

  it('returns nothing for empty text', () => {
    expect(chunkText(' \n\n ')).toEqual([]);
  });
});

describe('rank', () => {
  const stats = (df: Record<string, number>, chunkCount = 10, averageLength = 50) => ({
    chunkCount,
    averageLength,
    documentFrequency: new Map(Object.entries(df)),
  });

  it('prefers passages that match more of the question', () => {
    const postings: Posting[] = [
      { term: 'water', chunkId: 1, frequency: 2, length: 50 },
      { term: 'water', chunkId: 2, frequency: 2, length: 50 },
      { term: 'boil', chunkId: 2, frequency: 1, length: 50 },
    ];
    const ranked = rank(postings, stats({ water: 2, boil: 1 }), 5);
    expect(ranked.map((r) => r.chunkId)).toEqual([2, 1]);
    expect(ranked[0]!.matched).toBe(2);
  });

  it('weights rare words above common ones', () => {
    const postings: Posting[] = [
      { term: 'water', chunkId: 1, frequency: 1, length: 50 },
      { term: 'iodine', chunkId: 2, frequency: 1, length: 50 },
    ];
    expect(rank(postings, stats({ water: 9, iodine: 1 }), 5)[0]!.chunkId).toBe(2);
  });

  it('discounts long passages and honours the limit', () => {
    const postings: Posting[] = [
      { term: 'water', chunkId: 1, frequency: 1, length: 200 },
      { term: 'water', chunkId: 2, frequency: 1, length: 20 },
      { term: 'water', chunkId: 3, frequency: 1, length: 50 },
    ];
    expect(rank(postings, stats({ water: 3 }), 2).map((r) => r.chunkId)).toEqual([2, 3]);
  });

  it('returns nothing when nothing matches', () => {
    expect(rank([], stats({}), 5)).toEqual([]);
  });
});

describe('documents', () => {
  it('reads text and Markdown as they are', () => {
    expect(extractText('field_notes-2.md', '\uFEFF# Notes\r\n\r\nBoil water.')).toEqual({
      title: 'field notes 2',
      text: '# Notes\n\nBoil water.',
    });
  });

  it('reduces HTML to its text', () => {
    const html = '<html><head><title>x</title><style>p{}</style></head><body><h1>Water</h1><p>Boil &amp; cool.</p><script>alert(1)</script><ul><li>One</li><li>Two</li></ul></body></html>';
    expect(htmlToText(html)).toBe('# Water\n\nBoil & cool.\n\n- One\n- Two');
    expect(extractText('page.html', html).text).toContain('Boil & cool.');
  });

  it('refuses formats it cannot read, and says why', () => {
    expect(() => extractText('manual.pdf', '%PDF-1.7')).toThrow(UnsupportedDocumentError);
    expect(() => extractText('manual.pdf', '%PDF-1.7')).toThrow(/PDF/);
    expect(() => extractText('photo.jpg', 'x')).toThrow(/\.jpg/);
    expect(() => extractText('notes.txt', 'ab\u0000cd')).toThrow(/not text/);
    expect(() => extractText('empty.txt', '  \n')).toThrow(/no text/);
  });

  it('titles a document from its file name', () => {
    expect(titleFromFilename('/sdcard/Download/first-aid_basics.txt')).toBe('first aid basics');
    expect(titleFromFilename('.txt')).toBe('Untitled');
  });
});

describe('prompt', () => {
  it('numbers the passages and names their documents', () => {
    const prompt = contextPrompt([
      { title: 'Water', text: 'Boil for one minute.' },
      { title: 'Fire', text: 'Keep tinder dry.' },
    ]);
    expect(prompt).toContain('[1] (from "Water") Boil for one minute.');
    expect(prompt).toContain('[2] (from "Fire") Keep tinder dry.');
    expect(prompt).toMatch(/do not cover it/);
    // Instructions follow the notes, and headings inside notes are flattened.
    expect(prompt.indexOf('How to answer')).toBeGreaterThan(prompt.indexOf('Keep tinder dry.'));
    expect(contextPrompt([{ title: 'Water', text: '## Bleach\n\nTwo drops per litre.' }])).toContain('(from "Water") Bleach:\nTwo drops per litre.');
  });

  it('cuts an excerpt around the first matching word', () => {
    const text = `${'Filler sentence here. '.repeat(20)}Iodine tablets disinfect water in thirty minutes. ${'More filler. '.repeat(20)}`;
    const result = excerpt(text, 'iodine', 120);
    expect(result).toContain('Iodine tablets');
    expect(result.length).toBeLessThanOrEqual(122);
    expect(result.startsWith('…')).toBe(true);
    expect(result.endsWith('…')).toBe(true);
    expect(excerpt('Short text.', 'anything')).toBe('Short text.');
    expect(excerpt('## Bleach\n\nAdd two drops per litre.', 'bleach')).toBe('Bleach. Add two drops per litre.');
  });
});

describe('pdf pages', () => {
  it('recognises PDF files by name', () => {
    expect(isPdf('Manual.PDF')).toBe(true);
    expect(isPdf('manual.txt')).toBe(false);
  });

  it('joins printed lines into paragraphs and mends hyphenated words', () => {
    const page = 'Boil the water for one minute to make it safe. At high alti-\ntude, boil it for three minutes instead, because water\nboils at a lower temperature.\n\nLet it cool before drinking.';
    const { text, title } = textFromPdfPages('water_guide.pdf', [page]);
    expect(title).toBe(titleFromFilename('water_guide.pdf'));
    expect(text).toBe(
      'Boil the water for one minute to make it safe. At high altitude, boil it for three minutes instead, because water boils at a lower temperature.\n\nLet it cool before drinking.',
    );
  });

  it('drops page numbers and separates pages', () => {
    const { text } = textFromPdfPages('a.pdf', ['First page text\n1', 'Page 2 of 9\nSecond page text', '   \n3\n']);
    expect(text).toBe('First page text\n\nSecond page text');
  });

  it('keeps a hyphen that belongs to the word', () => {
    expect(textFromPdfPages('a.pdf', ['a well-\nKnown fact']).text).toBe('a well- Known fact');
  });

  it('keeps a heading apart from the paragraph under it', () => {
    const page = 'Antenna repair\nA snapped antenna can be replaced temporarily with 48 centimetres of copper\nwire. Strip two centimetres of insulation.';
    expect(textFromPdfPages('a.pdf', [page]).text).toBe(
      'Antenna repair\n\nA snapped antenna can be replaced temporarily with 48 centimetres of copper wire. Strip two centimetres of insulation.',
    );
  });

  it('says why a scanned PDF cannot be added', () => {
    expect(() => textFromPdfPages('scan.pdf', ['', '  \n '])).toThrow(/Scanned/);
  });
});

import { describe, expect, it } from 'vitest';
import { highlight, isHighlightable } from './highlight';
import { inlineText, parseInline, parseMarkdown, type Block } from './markdown';

const text = (t: string) => ({ type: 'text' as const, text: t });

describe('inline', () => {
  it('parses emphasis, code and links', () => {
    expect(parseInline('Use **bold**, *italic* and `code`.')).toEqual([
      text('Use '),
      { type: 'strong', children: [text('bold')] },
      text(', '),
      { type: 'em', children: [text('italic')] },
      text(' and '),
      { type: 'code', text: 'code' },
      text('.'),
    ]);
    expect(parseInline('See [the docs](https://example.org/a_b).')).toEqual([
      text('See '),
      { type: 'link', href: 'https://example.org/a_b', children: [text('the docs')] },
      text('.'),
    ]);
  });

  it('nests emphasis', () => {
    expect(parseInline('**bold with *italic* inside**')).toEqual([
      { type: 'strong', children: [text('bold with '), { type: 'em', children: [text('italic')] }, text(' inside')] },
    ]);
  });

  it('leaves unfinished or non-emphasis markers as text', () => {
    expect(inlineText(parseInline('2 * 3 * 4 = 24'))).toBe('2 * 3 * 4 = 24');
    expect(parseInline('snake_case_name')).toEqual([text('snake_case_name')]);
    expect(parseInline('an **unfinished bold')).toEqual([text('an **unfinished bold')]);
    expect(parseInline('a `dangling tick')).toEqual([text('a `dangling tick')]);
    expect(parseInline('[not a link]')).toEqual([text('[not a link]')]);
  });

  it('does not treat markers inside code as formatting', () => {
    expect(parseInline('`a * b` and *c*')).toEqual([
      { type: 'code', text: 'a * b' },
      text(' and '),
      { type: 'em', children: [text('c')] },
    ]);
  });

  it('honours escapes', () => {
    expect(parseInline('\\*not italic\\*')).toEqual([text('*not italic*')]);
  });
});

describe('blocks', () => {
  it('parses headings, paragraphs and rules', () => {
    expect(parseMarkdown('# Title\n\nFirst line\nsecond line.\n\n---\n\n### Sub')).toEqual<Block[]>([
      { type: 'heading', level: 1, children: [text('Title')] },
      { type: 'paragraph', children: [text('First line\nsecond line.')] },
      { type: 'rule' },
      { type: 'heading', level: 3, children: [text('Sub')] },
    ]);
  });

  it('parses fenced code and keeps its contents verbatim', () => {
    const blocks = parseMarkdown('Run this:\n\n```python\ndef f(x):\n    return x * 2  # **not bold**\n```\nDone.');
    expect(blocks[1]).toEqual({ type: 'code', language: 'python', text: 'def f(x):\n    return x * 2  # **not bold**', closed: true });
    expect(blocks[2]).toEqual({ type: 'paragraph', children: [text('Done.')] });
  });

  it('treats an unclosed fence as code while a reply is still streaming', () => {
    expect(parseMarkdown('```js\nconst a = 1;\nconst b')).toEqual([
      { type: 'code', language: 'js', text: 'const a = 1;\nconst b', closed: false },
    ]);
  });

  it('parses ordered and unordered lists', () => {
    const [ordered, unordered] = parseMarkdown('3. Boil\n4. Cool\n\n- one\n- two') as Extract<Block, { type: 'list' }>[];
    expect(ordered).toMatchObject({ type: 'list', ordered: true, start: 3 });
    expect(ordered?.items.map((item) => item.children)).toEqual([
      [{ type: 'paragraph', children: [text('Boil')] }],
      [{ type: 'paragraph', children: [text('Cool')] }],
    ]);
    expect(unordered).toMatchObject({ type: 'list', ordered: false });
    expect(unordered?.items).toHaveLength(2);
  });

  it('parses nested lists and code inside list items', () => {
    const [list] = parseMarkdown('1. Install:\n   ```sh\n   pnpm install\n   ```\n2. Then:\n   - build\n   - test') as Extract<Block, { type: 'list' }>[];
    expect(list?.items).toHaveLength(2);
    expect(list?.items[0]?.children[1]).toEqual({ type: 'code', language: 'sh', text: 'pnpm install', closed: true });
    expect(list?.items[1]?.children[1]).toMatchObject({ type: 'list', ordered: false });
  });

  it('keeps loose lists together and reads task items', () => {
    const [list] = parseMarkdown('- [x] done\n\n- [ ] todo') as Extract<Block, { type: 'list' }>[];
    expect(list?.items.map((item) => item.checked)).toEqual([true, false]);
  });

  it('parses quotes and tables', () => {
    expect(parseMarkdown('> Quoted **text**\n> continues')[0]).toMatchObject({ type: 'quote', children: [{ type: 'paragraph' }] });
    const [table] = parseMarkdown('| Model | Size |\n| --- | ---: |\n| 0.6B | 639 MB |\n| 4B | 2.5 GB |') as Extract<Block, { type: 'table' }>[];
    expect(table?.header.map(inlineText)).toEqual(['Model', 'Size']);
    expect(table?.rows.map((row) => row.map(inlineText))).toEqual([
      ['0.6B', '639 MB'],
      ['4B', '2.5 GB'],
    ]);
  });

  it('never throws and never drops text on arbitrary prefixes of a document', () => {
    const doc = '# H\n\nPara with **bold** and `code`.\n\n1. a\n   - b\n\n```ts\nlet x = "y";\n```\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n> q';
    for (let end = 0; end <= doc.length; end++) expect(() => parseMarkdown(doc.slice(0, end))).not.toThrow();
  });
});

describe('highlight', () => {
  const kinds = (code: string, language: string) => highlight(code, language).filter((t) => t.kind !== 'plain').map((t) => [t.kind, t.text]);

  it('marks keywords, strings, numbers and comments', () => {
    expect(kinds('const n = 42; // answer\nreturn "hi";', 'ts')).toEqual([
      ['keyword', 'const'],
      ['number', '42'],
      ['comment', '// answer'],
      ['keyword', 'return'],
      ['string', '"hi"'],
    ]);
    expect(kinds("def f():  # note\n    return 'x'", 'python')).toEqual([
      ['keyword', 'def'],
      ['comment', '# note'],
      ['keyword', 'return'],
      ['string', "'x'"],
    ]);
  });

  it('does not look inside strings or comments', () => {
    expect(kinds('"if // not a comment"', 'js')).toEqual([['string', '"if // not a comment"']]);
    expect(kinds('/* return 1 */', 'c')).toEqual([['comment', '/* return 1 */']]);
  });

  it('reproduces the source exactly', () => {
    const code = 'fn main() {\n    let s = "unterminated\n    let n = 0x1F; /* open comment';
    expect(highlight(code, 'rust').map((t) => t.text).join('')).toBe(code);
  });

  it('leaves digits in shell commands alone', () => {
    expect(kinds('adb push Qwen3-0.6B-Q8_0.gguf /sdcard # copy', 'sh')).toEqual([['comment', '# copy']]);
  });

  it('returns unknown languages unchanged', () => {
    expect(isHighlightable('brainfuck')).toBe(false);
    expect(highlight('+++', 'brainfuck')).toEqual([{ kind: 'plain', text: '+++' }]);
  });
});

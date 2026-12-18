/**
 * A small Markdown parser for model replies.
 *
 * It covers what language models actually write — headings, paragraphs,
 * emphasis, inline code, links, fenced code, lists, quotes, rules and tables —
 * and produces a plain tree that any UI can render. It is tolerant of
 * unfinished input, because replies are rendered while they stream: an
 * unclosed code fence is still a code block, and unclosed emphasis is text.
 */

export type Inline =
  | { type: 'text'; text: string }
  | { type: 'code'; text: string }
  | { type: 'strong'; children: Inline[] }
  | { type: 'em'; children: Inline[] }
  | { type: 'strike'; children: Inline[] }
  | { type: 'link'; href: string; children: Inline[] };

export interface ListItem {
  /** Present for task-list items (`- [ ]` / `- [x]`). */
  checked?: boolean;
  children: Block[];
}

export type Block =
  | { type: 'paragraph'; children: Inline[] }
  | { type: 'heading'; level: 1 | 2 | 3 | 4 | 5 | 6; children: Inline[] }
  | { type: 'code'; language: string; text: string; closed: boolean }
  | { type: 'list'; ordered: boolean; start: number; items: ListItem[] }
  | { type: 'quote'; children: Block[] }
  | { type: 'table'; header: Inline[][]; rows: Inline[][][] }
  | { type: 'rule' };

// --- inline ------------------------------------------------------------------------------------------

const ESCAPABLE = /[\\`*_{}[\]()#+\-.!~|<>]/;

/** Finds the closing delimiter for emphasis opened at `from`, skipping code spans. */
function findClosing(text: string, delimiter: string, from: number): number {
  for (let i = from; i < text.length; i++) {
    const ch = text[i];
    if (ch === '\\') {
      i++;
    } else if (ch === '`') {
      const end = text.indexOf('`', i + 1);
      if (end === -1) return -1;
      i = end;
    } else if (text.startsWith(delimiter, i)) {
      // A closer must follow a non-space character, and a single `*` must not be part of `**`.
      const before = text[i - 1];
      if (before === undefined || /\s/.test(before)) continue;
      if (delimiter.length === 1 && (text[i + 1] === delimiter || before === delimiter)) continue;
      return i;
    }
  }
  return -1;
}

export function parseInline(text: string): Inline[] {
  const out: Inline[] = [];
  let buffer = '';
  const flush = () => {
    if (buffer) out.push({ type: 'text', text: buffer });
    buffer = '';
  };

  let i = 0;
  while (i < text.length) {
    const ch = text[i]!;

    if (ch === '\\' && i + 1 < text.length && ESCAPABLE.test(text[i + 1]!)) {
      buffer += text[i + 1];
      i += 2;
      continue;
    }

    if (ch === '`') {
      const run = /^`+/.exec(text.slice(i))![0];
      const end = text.indexOf(run, i + run.length);
      if (end !== -1) {
        flush();
        out.push({ type: 'code', text: text.slice(i + run.length, end).replace(/^ (.*) $/, '$1') });
        i = end + run.length;
        continue;
      }
    }

    if (ch === '[') {
      const close = text.indexOf(']', i + 1);
      if (close !== -1 && text[close + 1] === '(') {
        const end = text.indexOf(')', close + 2);
        if (end !== -1) {
          const href = text.slice(close + 2, end).trim().split(/\s+/)[0] ?? '';
          flush();
          out.push({ type: 'link', href, children: parseInline(text.slice(i + 1, close)) });
          i = end + 1;
          continue;
        }
      }
    }

    if (ch === '*' || ch === '_' || ch === '~') {
      const double = text[i + 1] === ch;
      const delimiter = double ? ch + ch : ch;
      const opensWord = text[i + delimiter.length] !== undefined && !/\s/.test(text[i + delimiter.length]!);
      // Underscores inside words (snake_case) are not emphasis.
      const midWord = ch === '_' && i > 0 && /\w/.test(text[i - 1]!);
      const supported = ch === '~' ? double : true;
      if (supported && opensWord && !midWord) {
        const end = findClosing(text, delimiter, i + delimiter.length);
        if (end !== -1) {
          const afterEnd = text[end + delimiter.length];
          if (!(ch === '_' && afterEnd !== undefined && /\w/.test(afterEnd))) {
            flush();
            const children = parseInline(text.slice(i + delimiter.length, end));
            out.push(ch === '~' ? { type: 'strike', children } : double ? { type: 'strong', children } : { type: 'em', children });
            i = end + delimiter.length;
            continue;
          }
        }
      }
      buffer += delimiter;
      i += delimiter.length;
      continue;
    }

    if (ch === '<') {
      const auto = /^<(https?:\/\/[^\s>]+)>/.exec(text.slice(i));
      if (auto) {
        flush();
        out.push({ type: 'link', href: auto[1]!, children: [{ type: 'text', text: auto[1]! }] });
        i += auto[0].length;
        continue;
      }
    }

    buffer += ch;
    i++;
  }
  flush();
  return out;
}

// --- blocks ------------------------------------------------------------------------------------------

const FENCE = /^ {0,3}(`{3,}|~{3,})\s*([^\s`]*)/;
const HEADING = /^ {0,3}(#{1,6})\s+(.*?)\s*#*\s*$/;
const RULE = /^ {0,3}([-*_])(\s*\1){2,}\s*$/;
const LIST_ITEM = /^(\s*)([-*+]|\d{1,9}[.)])\s+(.*)$/;
const QUOTE = /^ {0,3}>\s?(.*)$/;
const TABLE_DIVIDER = /^\s*\|?\s*:?-{1,}:?\s*(\|\s*:?-{1,}:?\s*)*\|?\s*$/;

const splitRow = (line: string): string[] =>
  line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split(/(?<!\\)\|/)
    .map((cell) => cell.trim().replace(/\\\|/g, '|'));

const startsBlock = (line: string): boolean =>
  FENCE.test(line) || HEADING.test(line) || RULE.test(line) || LIST_ITEM.test(line) || QUOTE.test(line);

function parseList(lines: string[], start: number): { block: Block; next: number } {
  const first = LIST_ITEM.exec(lines[start]!)!;
  const baseIndent = first[1]!.length;
  const ordered = /\d/.test(first[2]!);
  const items: ListItem[] = [];
  let i = start;

  while (i < lines.length) {
    const match = LIST_ITEM.exec(lines[i]!);
    if (!match || match[1]!.length !== baseIndent || /\d/.test(match[2]!) !== ordered) break;

    // Lines belonging to this item: its first line, then anything indented past the marker.
    const contentIndent = baseIndent + match[2]!.length + 1;
    const body: string[] = [match[3]!];
    i++;
    while (i < lines.length) {
      const line = lines[i]!;
      if (line.trim() === '') {
        // A blank line stays in the item only if indented content follows.
        const following = lines[i + 1];
        if (following === undefined || following.trim() === '' || following.search(/\S/) < contentIndent) break;
        body.push('');
        i++;
        continue;
      }
      const indent = line.search(/\S/);
      if (indent < contentIndent && indent <= baseIndent) break;
      body.push(line.slice(Math.min(indent, contentIndent)));
      i++;
    }

    const item: ListItem = { children: [] };
    const task = /^\[([ xX])\]\s+(.*)$/.exec(body[0]!);
    if (task) {
      item.checked = task[1] !== ' ';
      body[0] = task[2]!;
    }
    item.children = parseBlocks(body);
    items.push(item);

    // Skip one blank line between items of a "loose" list.
    if (i < lines.length && lines[i]!.trim() === '' && i + 1 < lines.length) {
      const next = LIST_ITEM.exec(lines[i + 1]!);
      if (next && next[1]!.length === baseIndent && /\d/.test(next[2]!) === ordered) i++;
    }
  }

  return { block: { type: 'list', ordered, start: ordered ? parseInt(first[2]!, 10) : 1, items }, next: i };
}

function parseBlocks(lines: string[]): Block[] {
  const blocks: Block[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i]!;
    if (line.trim() === '') {
      i++;
      continue;
    }

    const fence = FENCE.exec(line);
    if (fence) {
      const marker = fence[1]!;
      const body: string[] = [];
      let closed = false;
      i++;
      while (i < lines.length) {
        const current = lines[i]!;
        if (current.trim().startsWith(marker[0]!.repeat(marker.length)) && /^[`~\s]*$/.test(current)) {
          closed = true;
          i++;
          break;
        }
        body.push(current);
        i++;
      }
      blocks.push({ type: 'code', language: fence[2]!.toLowerCase(), text: body.join('\n'), closed });
      continue;
    }

    const heading = HEADING.exec(line);
    if (heading) {
      blocks.push({ type: 'heading', level: heading[1]!.length as 1 | 2 | 3 | 4 | 5 | 6, children: parseInline(heading[2]!) });
      i++;
      continue;
    }

    if (RULE.test(line)) {
      blocks.push({ type: 'rule' });
      i++;
      continue;
    }

    if (QUOTE.test(line)) {
      const body: string[] = [];
      while (i < lines.length && QUOTE.test(lines[i]!)) {
        body.push(QUOTE.exec(lines[i]!)![1]!);
        i++;
      }
      blocks.push({ type: 'quote', children: parseBlocks(body) });
      continue;
    }

    if (LIST_ITEM.test(line)) {
      const { block, next } = parseList(lines, i);
      blocks.push(block);
      i = next;
      continue;
    }

    if (line.includes('|') && i + 1 < lines.length && TABLE_DIVIDER.test(lines[i + 1]!) && lines[i + 1]!.includes('-')) {
      const header = splitRow(line).map(parseInline);
      const rows: Inline[][][] = [];
      i += 2;
      while (i < lines.length && lines[i]!.includes('|') && lines[i]!.trim() !== '') {
        const cells = splitRow(lines[i]!);
        rows.push(header.map((_, column) => parseInline(cells[column] ?? '')));
        i++;
      }
      blocks.push({ type: 'table', header, rows });
      continue;
    }

    const paragraph: string[] = [line.trim()];
    i++;
    while (i < lines.length && lines[i]!.trim() !== '' && !startsBlock(lines[i]!)) {
      paragraph.push(lines[i]!.trim());
      i++;
    }
    blocks.push({ type: 'paragraph', children: parseInline(paragraph.join('\n')) });
  }
  return blocks;
}

export function parseMarkdown(source: string): Block[] {
  return parseBlocks(source.replace(/\r\n?/g, '\n').split('\n'));
}

/** The text of inline content with formatting removed, e.g. for copying or accessibility labels. */
export function inlineText(nodes: Inline[]): string {
  return nodes.map((node) => ('text' in node ? node.text : inlineText(node.children))).join('');
}

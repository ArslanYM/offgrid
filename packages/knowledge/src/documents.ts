export class UnsupportedDocumentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UnsupportedDocumentError';
  }
}

const TEXT_EXTENSIONS = new Set(['txt', 'text', 'md', 'markdown', 'csv', 'tsv', 'json', 'log', 'rst', 'org']);
const HTML_EXTENSIONS = new Set(['html', 'htm']);

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

/** The readable text of an HTML page: tags, scripts and styles removed, block elements kept as paragraphs. */
export function htmlToText(html: string): string {
  return html
    .replace(/<(script|style|noscript|svg|head)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<h([1-6])\b[^>]*>/gi, (_m, level: string) => `\n\n${'#'.repeat(Number(level))} `)
    .replace(/<li\b[^>]*>/gi, '\n- ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|section|article|h[1-6]|ul|ol|table|tr|blockquote|pre)>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&#(\d+);/g, (_m, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_m, code: string) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&([a-z]+);/gi, (m, name: string) => ENTITIES[name.toLowerCase()] ?? m)
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const extensionOf = (name: string) => (name.includes('.') ? name.split('.').pop()!.toLowerCase() : '');

/** Whether a file of this name can be added to the library. */
export const isSupportedDocument = (name: string): boolean => {
  const extension = extensionOf(name);
  return TEXT_EXTENSIONS.has(extension) || HTML_EXTENSIONS.has(extension);
};

/** A document's title: its file name without the extension, with separators read as spaces. */
export function titleFromFilename(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? name;
  const stem = base.includes('.') ? base.slice(0, base.lastIndexOf('.')) : base;
  return stem.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim() || 'Untitled';
}

/**
 * Reads the text out of an imported file. Plain text, Markdown, CSV, JSON and
 * HTML are understood. Anything else is refused with a reason, since guessing
 * at a binary format would index garbage.
 */
export function extractText(name: string, content: string): { title: string; text: string } {
  const extension = extensionOf(name);
  if (extension === 'pdf') {
    // A PDF is not text: its pages are read by the platform and passed to textFromPdfPages.
    throw new UnsupportedDocumentError('This PDF could not be read as text.');
  }
  if (!isSupportedDocument(name)) {
    throw new UnsupportedDocumentError(
      `${extension ? `.${extension} files` : 'Files of this kind'} cannot be read yet. The library takes PDF, text, Markdown, HTML, CSV and JSON files.`,
    );
  }
  // A text file with NUL bytes is a binary file with the wrong name.
  if (content.includes('\u0000')) throw new UnsupportedDocumentError('This file is not text and cannot be read.');
  const text = (HTML_EXTENSIONS.has(extension) ? htmlToText(content) : content.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')).trim();
  if (!text) throw new UnsupportedDocumentError('This file has no text in it.');
  return { title: titleFromFilename(name), text };
}

/** True for files whose text has to be extracted by the platform's PDF reader. */
export function isPdf(name: string): boolean {
  return extensionOf(name) === 'pdf';
}

/**
 * Turns the text of a PDF's pages, as a PDF reader reports it, into text that
 * reads as paragraphs. PDF text comes as one line per printed line, with words
 * hyphenated at line ends and page numbers standing alone, none of which
 * should end up in a passage.
 */
export function textFromPdfPages(name: string, pages: string[]): { title: string; text: string } {
  const cleaned = pages.map(cleanPdfPage).filter((page) => page.length > 0);
  const text = cleaned.join('\n\n');
  if (!text) {
    throw new UnsupportedDocumentError(
      'This PDF has no text in it. Scanned documents are pictures of pages, which cannot be read yet.',
    );
  }
  return { title: titleFromFilename(name), text };
}

function cleanPdfPage(page: string): string {
  const lines = page
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000\u00ad]/g, '')
    .replace(/\u00a0/g, ' ')
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim());
  const paragraphs: string[] = [];
  let current = '';
  const flush = () => {
    if (current) paragraphs.push(current);
    current = '';
  };
  let linesInCurrent = 0;
  for (const line of lines) {
    // A blank line ends a paragraph. A line holding only a page number is dropped.
    if (!line) {
      flush();
      linesInCurrent = 0;
      continue;
    }
    if (/^(page\s+)?\d{1,4}(\s*(of|\/)\s*\d{1,4})?$/i.test(line)) continue;
    // A single short line with no closing punctuation, followed by a line that starts with a capital, is a heading.
    if (linesInCurrent === 1 && current.length < 60 && !/[.!?:,;-]$/.test(current) && /^[A-Z0-9]/.test(line)) {
      flush();
      linesInCurrent = 0;
    }
    if (!current) current = line;
    // "infor-" + "mation" is one word broken across lines.
    else if (/[A-Za-z]-$/.test(current) && /^[a-z]/.test(line)) current = current.slice(0, -1) + line;
    else current += ' ' + line;
    linesInCurrent += 1;
    // A short line that ends a sentence is the end of a paragraph, even with no blank line after it.
    if (line.length < 50 && /[.!?:]$/.test(line)) {
      flush();
      linesInCurrent = 0;
    }
  }
  flush();
  return paragraphs.join('\n\n');
}

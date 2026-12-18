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
    throw new UnsupportedDocumentError('PDF files cannot be read yet. Save the document as text or Markdown and add that.');
  }
  if (!isSupportedDocument(name)) {
    throw new UnsupportedDocumentError(
      `${extension ? `.${extension} files` : 'Files of this kind'} cannot be read yet. The library takes text, Markdown, HTML, CSV and JSON files.`,
    );
  }
  // A text file with NUL bytes is a binary file with the wrong name.
  if (content.includes('\u0000')) throw new UnsupportedDocumentError('This file is not text and cannot be read.');
  const text = (HTML_EXTENSIONS.has(extension) ? htmlToText(content) : content.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')).trim();
  if (!text) throw new UnsupportedDocumentError('This file has no text in it.');
  return { title: titleFromFilename(name), text };
}

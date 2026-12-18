export interface ChunkOptions {
  /** Passages are filled up to about this many characters. */
  targetChars?: number;
  /** No passage is longer than this. */
  maxChars?: number;
}

const splitLong = (text: string, maxChars: number): string[] => {
  // Prefer sentence ends, then any space, then a hard cut.
  const pieces: string[] = [];
  let rest = text;
  while (rest.length > maxChars) {
    const window = rest.slice(0, maxChars);
    let cut = Math.max(window.lastIndexOf('. '), window.lastIndexOf('? '), window.lastIndexOf('! '), window.lastIndexOf('\n'));
    if (cut < maxChars * 0.4) cut = window.lastIndexOf(' ');
    if (cut < maxChars * 0.4) cut = maxChars - 1;
    pieces.push(rest.slice(0, cut + 1).trim());
    rest = rest.slice(cut + 1).trim();
  }
  if (rest) pieces.push(rest);
  return pieces;
};

/**
 * Splits a document into passages small enough to hand to a model.
 *
 * Paragraphs are kept whole where possible and a heading stays with the text
 * under it, so each passage reads sensibly on its own.
 */
export function chunkText(text: string, options: ChunkOptions = {}): string[] {
  const targetChars = options.targetChars ?? 900;
  const maxChars = Math.max(options.maxChars ?? 1200, targetChars);
  const paragraphs = text
    .replace(/\r\n?/g, '\n')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .flatMap((p) => (p.length > maxChars ? splitLong(p, maxChars) : [p]));

  const chunks: string[] = [];
  let current = '';
  const flush = () => {
    if (current) chunks.push(current);
    current = '';
  };
  for (const paragraph of paragraphs) {
    const isHeading = /^#{1,6}\s/.test(paragraph);
    // A heading opens a new passage unless the current one is only a heading itself.
    if (isHeading && current && !/^#{1,6}\s[^\n]*$/.test(current)) flush();
    if (current && current.length + paragraph.length + 2 > targetChars && !/^#{1,6}\s[^\n]*$/.test(current)) flush();
    if (current && current.length + paragraph.length + 2 > maxChars) flush();
    current = current ? `${current}\n\n${paragraph}` : paragraph;
  }
  flush();
  return chunks;
}

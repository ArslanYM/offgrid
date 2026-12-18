import { tokenize } from './terms';

export interface Passage {
  title: string;
  text: string;
}

/**
 * The instruction given to the model when the library is used: the passages
 * found for the question, numbered, then what to do with them. The
 * instructions come last because small models follow what they read most
 * recently, and without them tend to recite the notes instead of answering.
 */
export function contextPrompt(passages: Passage[]): string {
  // Headings are flattened so the model does not mistake the notes for a layout to copy.
  const plain = (text: string) => text.replace(/^#{1,6}\s+(.*?)[.:]?\s*$/gm, '$1:').replace(/\n{2,}/g, '\n');
  const notes = passages.map((p, i) => `[${i + 1}] (from "${p.title}") ${plain(p.text)}`).join('\n\n');
  return [
    "These notes come from documents saved on the user's device:",
    '',
    notes,
    '',
    'How to answer:',
    "- Answer the user's question directly, in your own words and in a few sentences. Do not copy the notes out.",
    '- After a fact taken from a note, put its number, like [1].',
    '- If the notes do not contain the answer, say that the saved documents do not cover it, then answer from general knowledge if you can.',
  ].join('\n');
}

/** A short piece of `text` around the first place it uses one of the question's words. */
export function excerpt(text: string, query: string, maxChars = 160): string {
  // A Markdown heading reads as a short sentence of its own.
  const flat = text
    .replace(/^#{1,6}\s+(.*?)[.:]?\s*$/gm, '$1.')
    .replace(/\s+/g, ' ')
    .trim();
  if (flat.length <= maxChars) return flat;
  const wanted = new Set(tokenize(query));
  let at = 0;
  for (const match of flat.matchAll(/[\p{L}\p{N}]+/gu)) {
    const [term] = tokenize(match[0]);
    if (term && wanted.has(term)) {
      at = match.index;
      break;
    }
  }
  let start = Math.max(0, at - Math.floor(maxChars / 4));
  if (start > 0) {
    const space = flat.indexOf(' ', start);
    if (space !== -1 && space < at) start = space + 1;
  }
  let end = Math.min(flat.length, start + maxChars);
  if (end < flat.length) {
    const space = flat.lastIndexOf(' ', end);
    if (space > start + maxChars / 2) end = space;
  }
  return `${start > 0 ? '…' : ''}${flat.slice(start, end)}${end < flat.length ? '…' : ''}`;
}

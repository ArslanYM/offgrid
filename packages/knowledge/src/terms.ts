/**
 * Turning text into search terms.
 *
 * The library finds passages by the words they share with a question. Words
 * are lower-cased, very common ones are dropped, and endings are trimmed so
 * that "boiling", "boiled" and "boils" all count as "boil". The trimming is a
 * small set of English rules; text in other languages is still indexed, word
 * for word, without it. Scripts written without spaces (Chinese, Japanese,
 * Thai) are not split into words and will not search well yet.
 */

const STOPWORDS = new Set(
  `a about above after again all also am an and any are as at be because been before being below between both but by can
   could did do does doing down during each few for from further had has have having he her here hers him his how i if in
   into is it its just me more most my no nor not now of off on once only or other our out over own same she should so
   some such than that the their them then there these they this those through to too under until up very was we were
   what when where which while who whom why will with would you your`.split(/\s+/),
);

const undouble = (word: string) => (/([bdfgmnprt])\1$/.test(word) ? word.slice(0, -1) : word);

/** Reduces an English word to a rough stem. Not linguistically exact; it only has to be consistent. */
export function stem(word: string): string {
  let w = word;
  if (w.length > 4) {
    if (w.endsWith('ies')) w = `${w.slice(0, -3)}y`;
    else if (w.endsWith('sses')) w = w.slice(0, -2);
    else if (/(s|x|z|ch|sh)es$/.test(w)) w = w.slice(0, -2);
    else if (w.endsWith('s') && !/(ss|us|is)$/.test(w)) w = w.slice(0, -1);
  } else if (w.length === 4 && w.endsWith('s') && !/(ss|us|is)$/.test(w)) {
    w = w.slice(0, -1);
  }
  if (w.length > 5 && w.endsWith('ing')) w = undouble(w.slice(0, -3));
  else if (w.length > 4 && w.endsWith('ied')) w = `${w.slice(0, -3)}y`;
  else if (w.length > 4 && w.endsWith('ed')) w = undouble(w.slice(0, -2));
  else if (w.length > 5 && w.endsWith('ly')) w = w.slice(0, -2);
  if (w.length > 3 && w.endsWith('e')) w = w.slice(0, -1);
  if (w.length > 3 && w.endsWith('y')) w = `${w.slice(0, -1)}i`;
  return w;
}

/** Every search term in `text`, in order, with repeats. */
export function tokenize(text: string): string[] {
  const words = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  const terms: string[] = [];
  for (const word of words) {
    if (word.length < 2 || word.length > 40 || STOPWORDS.has(word)) continue;
    terms.push(stem(word));
  }
  return terms;
}

/** How many times each term occurs. */
export function termFrequencies(terms: string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const term of terms) counts.set(term, (counts.get(term) ?? 0) + 1);
  return counts;
}

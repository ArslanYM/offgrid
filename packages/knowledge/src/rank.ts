export interface Posting {
  term: string;
  chunkId: number;
  /** Times the term occurs in the passage. */
  frequency: number;
  /** Number of terms in the passage. */
  length: number;
}

export interface CorpusStats {
  /** Passages in the whole library. */
  chunkCount: number;
  averageLength: number;
  /** For each query term, how many passages contain it. */
  documentFrequency: Map<string, number>;
}

export interface Ranked {
  chunkId: number;
  score: number;
  /** How many distinct query terms the passage contains. */
  matched: number;
}

const K1 = 1.2;
const B = 0.75;

/**
 * Orders passages by BM25, the standard keyword-relevance score: a passage
 * scores higher the more often it uses the question's words, more for rare
 * words than common ones, with long passages discounted.
 */
export function rank(postings: Posting[], stats: CorpusStats, limit: number): Ranked[] {
  const scores = new Map<number, Ranked>();
  const averageLength = stats.averageLength > 0 ? stats.averageLength : 1;
  for (const posting of postings) {
    const df = stats.documentFrequency.get(posting.term) ?? 0;
    if (df === 0) continue;
    const idf = Math.log(1 + (stats.chunkCount - df + 0.5) / (df + 0.5));
    const tf = posting.frequency;
    const score = (idf * (tf * (K1 + 1))) / (tf + K1 * (1 - B + (B * posting.length) / averageLength));
    const entry = scores.get(posting.chunkId) ?? { chunkId: posting.chunkId, score: 0, matched: 0 };
    entry.score += score;
    entry.matched += 1;
    scores.set(posting.chunkId, entry);
  }
  return [...scores.values()].sort((a, b) => b.score - a.score || a.chunkId - b.chunkId).slice(0, limit);
}

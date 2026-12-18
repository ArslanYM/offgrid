import { chunkText, rank, termFrequencies, tokenize, type Posting } from '@offgrid/knowledge';
import type { SqlDriver, SqlValue } from './driver';
import { migrate } from './migrations';

export interface Conversation {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
}

export interface ConversationSummary extends Conversation {
  messageCount: number;
}

/** A library passage a reply was given to answer from. */
export interface MessageSource {
  documentId: string;
  title: string;
  /** Which passage of the document, counting from 0. */
  position: number;
}

export interface StoredMessage<Stats = unknown> {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  reasoning: string;
  /** Description of the model that wrote an assistant message. */
  model: string | null;
  stats: Stats | null;
  error: string | null;
  /** Library passages the reply was given. Empty when the library was not used. */
  sources: MessageSource[];
  createdAt: number;
}

export type NewMessage<Stats = unknown> = Omit<StoredMessage<Stats>, 'conversationId' | 'sources'> & { sources?: MessageSource[] };

export interface LibraryDocument {
  id: string;
  title: string;
  /** The file the document was read from, if it came from one. */
  sourceName: string | null;
  charCount: number;
  chunkCount: number;
  createdAt: number;
}

export interface NewDocument {
  id: string;
  title: string;
  sourceName: string | null;
  text: string;
  createdAt: number;
}

export interface LibraryHit {
  documentId: string;
  title: string;
  position: number;
  text: string;
  score: number;
  /** How many distinct words of the question the passage contains. */
  matched: number;
}

interface ConversationRow {
  id: string;
  title: string;
  created_at: number;
  updated_at: number;
  message_count?: number;
}

interface MessageRow {
  id: string;
  conversation_id: string;
  role: 'user' | 'assistant';
  content: string;
  reasoning: string;
  model: string | null;
  stats: string | null;
  error: string | null;
  sources: string | null;
  created_at: number;
}

interface DocumentRow {
  id: string;
  title: string;
  source_name: string | null;
  char_count: number;
  chunk_count: number;
  created_at: number;
}

const toDocument = (row: DocumentRow): LibraryDocument => ({
  id: row.id,
  title: row.title,
  sourceName: row.source_name,
  charCount: row.char_count,
  chunkCount: row.chunk_count,
  createdAt: row.created_at,
});

/** Rows per INSERT. SQLite allows 999 parameters in one statement by default. */
const BATCH = 200;

const parseSources = (json: string | null): MessageSource[] => {
  if (!json) return [];
  try {
    const value: unknown = JSON.parse(json);
    return Array.isArray(value) ? (value as MessageSource[]) : [];
  } catch {
    return [];
  }
};

const TITLE_LENGTH = 60;

/** A conversation's title is its first message, shortened to one line. */
export function titleFrom(text: string): string {
  const line = text.trim().split(/\s*\n\s*/)[0]?.replace(/\s+/g, ' ') ?? '';
  if (!line) return 'New conversation';
  if (line.length <= TITLE_LENGTH) return line;
  const cut = line.slice(0, TITLE_LENGTH);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > TITLE_LENGTH / 2 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

const toConversation = (row: ConversationRow): Conversation => ({
  id: row.id,
  title: row.title,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

function toMessage<Stats>(row: MessageRow): StoredMessage<Stats> {
  let stats: Stats | null = null;
  if (row.stats) {
    try {
      stats = JSON.parse(row.stats) as Stats;
    } catch {
      // Unreadable stats are not worth losing the message over.
    }
  }
  return {
    id: row.id,
    conversationId: row.conversation_id,
    role: row.role,
    content: row.content,
    reasoning: row.reasoning,
    model: row.model,
    stats,
    error: row.error,
    sources: parseSources(row.sources),
    createdAt: row.created_at,
  };
}

/** Everything OFFGRID keeps on the device, behind one object. */
export class Store {
  private constructor(private readonly db: SqlDriver) {}

  /** Opens the store, creating or upgrading the schema as needed. */
  static async open(db: SqlDriver): Promise<Store> {
    await migrate(db);
    return new Store(db);
  }

  // --- conversations ----------------------------------------------------------------------------

  async createConversation(id: string, firstMessage: string, now: number): Promise<Conversation> {
    const conversation: Conversation = { id, title: titleFrom(firstMessage), createdAt: now, updatedAt: now };
    await this.db.run('INSERT INTO conversations (id, title, created_at, updated_at) VALUES (?, ?, ?, ?)', [
      id,
      conversation.title,
      now,
      now,
    ]);
    return conversation;
  }

  /** Most recently active first. */
  async listConversations(): Promise<ConversationSummary[]> {
    const rows = await this.db.all<ConversationRow>(
      `SELECT c.*, (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id) AS message_count
         FROM conversations c ORDER BY c.updated_at DESC, c.created_at DESC`,
    );
    return rows.map((row) => ({ ...toConversation(row), messageCount: row.message_count ?? 0 }));
  }

  async getConversation(id: string): Promise<Conversation | null> {
    const [row] = await this.db.all<ConversationRow>('SELECT * FROM conversations WHERE id = ?', [id]);
    return row ? toConversation(row) : null;
  }

  async renameConversation(id: string, title: string): Promise<void> {
    await this.db.run('UPDATE conversations SET title = ? WHERE id = ?', [title.trim() || 'New conversation', id]);
  }

  /** Deletes a conversation and all of its messages. */
  async deleteConversation(id: string): Promise<void> {
    await this.db.run('DELETE FROM conversations WHERE id = ?', [id]);
  }

  async deleteAllConversations(): Promise<void> {
    await this.db.run('DELETE FROM conversations');
  }

  // --- messages -----------------------------------------------------------------------------------

  async getMessages<Stats = unknown>(conversationId: string): Promise<StoredMessage<Stats>[]> {
    const rows = await this.db.all<MessageRow>('SELECT * FROM messages WHERE conversation_id = ? ORDER BY position', [
      conversationId,
    ]);
    return rows.map((row) => toMessage<Stats>(row));
  }

  /** Adds a message to the end of a conversation and marks the conversation as active. */
  async appendMessage<Stats>(conversationId: string, message: NewMessage<Stats>): Promise<void> {
    await this.db.transaction(async () => {
      await this.db.run(
        `INSERT INTO messages (id, conversation_id, role, content, reasoning, model, stats, error, sources, created_at, position)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
                 (SELECT COALESCE(MAX(position), -1) + 1 FROM messages WHERE conversation_id = ?))`,
        [
          message.id,
          conversationId,
          message.role,
          message.content,
          message.reasoning,
          message.model,
          message.stats == null ? null : JSON.stringify(message.stats),
          message.error,
          message.sources?.length ? JSON.stringify(message.sources) : null,
          message.createdAt,
          conversationId,
        ],
      );
      await this.db.run('UPDATE conversations SET updated_at = MAX(updated_at, ?) WHERE id = ?', [
        message.createdAt,
        conversationId,
      ]);
    });
  }

  /** Replaces the mutable parts of a message, e.g. when a reply finishes generating. */
  async updateMessage<Stats>(
    id: string,
    change: Pick<StoredMessage<Stats>, 'content' | 'reasoning' | 'stats' | 'error'>,
  ): Promise<void> {
    await this.db.run('UPDATE messages SET content = ?, reasoning = ?, stats = ?, error = ? WHERE id = ?', [
      change.content,
      change.reasoning,
      change.stats == null ? null : JSON.stringify(change.stats),
      change.error,
      id,
    ]);
  }

  /** Removes a message and everything after it, used when regenerating a reply. */
  async deleteMessagesFrom(conversationId: string, messageId: string): Promise<void> {
    await this.db.run(
      `DELETE FROM messages WHERE conversation_id = ?
         AND position >= (SELECT position FROM messages WHERE id = ? AND conversation_id = ?)`,
      [conversationId, messageId, conversationId],
    );
  }

  // --- library ------------------------------------------------------------------------------------

  /**
   * Adds a document: splits it into passages and indexes every word, in one
   * transaction, so a document is either fully searchable or absent.
   */
  async addDocument(document: NewDocument): Promise<LibraryDocument> {
    const chunks = chunkText(document.text);
    if (chunks.length === 0) throw new Error('This document has no text in it.');
    const summary: LibraryDocument = {
      id: document.id,
      title: document.title.trim() || 'Untitled',
      sourceName: document.sourceName,
      charCount: document.text.length,
      chunkCount: chunks.length,
      createdAt: document.createdAt,
    };
    await this.db.transaction(async () => {
      await this.db.run(
        'INSERT INTO documents (id, title, source_name, char_count, chunk_count, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        [summary.id, summary.title, summary.sourceName, summary.charCount, summary.chunkCount, summary.createdAt],
      );
      const [last] = await this.db.all<{ id: number }>('SELECT COALESCE(MAX(id), 0) AS id FROM chunks');
      const firstId = (last?.id ?? 0) + 1;

      const chunkRows: SqlValue[][] = [];
      const postingRows: SqlValue[][] = [];
      chunks.forEach((text, position) => {
        const terms = tokenize(text);
        chunkRows.push([firstId + position, summary.id, position, text, terms.length]);
        for (const [term, frequency] of termFrequencies(terms)) postingRows.push([term, firstId + position, frequency]);
      });
      await this.insertRows('chunks (id, document_id, position, text, term_count)', chunkRows);
      await this.insertRows('postings (term, chunk_id, frequency)', postingRows);
    });
    return summary;
  }

  private async insertRows(target: string, rows: SqlValue[][]): Promise<void> {
    const width = rows[0]?.length ?? 0;
    if (width === 0) return;
    const row = `(${Array(width).fill('?').join(', ')})`;
    for (let i = 0; i < rows.length; i += BATCH) {
      const batch = rows.slice(i, i + BATCH);
      await this.db.run(`INSERT INTO ${target} VALUES ${Array(batch.length).fill(row).join(', ')}`, batch.flat());
    }
  }

  /** Newest first. */
  async listDocuments(): Promise<LibraryDocument[]> {
    const rows = await this.db.all<DocumentRow>('SELECT * FROM documents ORDER BY created_at DESC, title');
    return rows.map(toDocument);
  }

  /** The document's passages in order. */
  async getDocumentPassages(id: string): Promise<string[]> {
    const rows = await this.db.all<{ text: string }>('SELECT text FROM chunks WHERE document_id = ? ORDER BY position', [id]);
    return rows.map((row) => row.text);
  }

  /** Removes a document, its passages and its index entries. */
  async deleteDocument(id: string): Promise<void> {
    await this.db.run('DELETE FROM documents WHERE id = ?', [id]);
  }

  /**
   * The passages that best match the words of `query`, best first. This is
   * keyword search: a passage has to share at least one word with the query.
   */
  async searchLibrary(query: string, limit = 5): Promise<LibraryHit[]> {
    const terms = [...new Set(tokenize(query))].slice(0, 32);
    if (terms.length === 0) return [];
    const marks = Array(terms.length).fill('?').join(', ');

    const [corpus] = await this.db.all<{ n: number; average: number | null }>(
      'SELECT COUNT(*) AS n, AVG(term_count) AS average FROM chunks',
    );
    if (!corpus || corpus.n === 0) return [];
    const frequencies = await this.db.all<{ term: string; n: number }>(
      `SELECT term, COUNT(*) AS n FROM postings WHERE term IN (${marks}) GROUP BY term`,
      terms,
    );
    const postings = await this.db.all<Posting>(
      `SELECT p.term AS term, p.chunk_id AS chunkId, p.frequency AS frequency, c.term_count AS length
         FROM postings p JOIN chunks c ON c.id = p.chunk_id WHERE p.term IN (${marks})`,
      terms,
    );
    const ranked = rank(
      postings,
      { chunkCount: corpus.n, averageLength: corpus.average ?? 1, documentFrequency: new Map(frequencies.map((f) => [f.term, f.n])) },
      limit,
    );
    if (ranked.length === 0) return [];

    const rows = await this.db.all<{ id: number; document_id: string; title: string; position: number; text: string }>(
      `SELECT c.id, c.document_id, d.title, c.position, c.text FROM chunks c JOIN documents d ON d.id = c.document_id
        WHERE c.id IN (${Array(ranked.length).fill('?').join(', ')})`,
      ranked.map((r) => r.chunkId),
    );
    const byId = new Map(rows.map((row) => [row.id, row]));
    return ranked.flatMap((r) => {
      const row = byId.get(r.chunkId);
      return row ? [{ documentId: row.document_id, title: row.title, position: row.position, text: row.text, score: r.score, matched: r.matched }] : [];
    });
  }

  // --- settings -----------------------------------------------------------------------------------

  async getSetting<T>(key: string): Promise<T | undefined> {
    const [row] = await this.db.all<{ value: string }>('SELECT value FROM settings WHERE key = ?', [key]);
    if (!row) return undefined;
    try {
      return JSON.parse(row.value) as T;
    } catch {
      return undefined;
    }
  }

  async setSetting<T>(key: string, value: T): Promise<void> {
    await this.db.run('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', [
      key,
      JSON.stringify(value),
    ]);
  }

  async removeSetting(key: string): Promise<void> {
    await this.db.run('DELETE FROM settings WHERE key = ?', [key]);
  }
}

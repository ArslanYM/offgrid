import type { SqlDriver } from './driver';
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
  createdAt: number;
}

export type NewMessage<Stats = unknown> = Omit<StoredMessage<Stats>, 'conversationId'>;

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
  created_at: number;
}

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
        `INSERT INTO messages (id, conversation_id, role, content, reasoning, model, stats, error, created_at, position)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?,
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

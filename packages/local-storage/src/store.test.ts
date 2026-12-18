import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import type { SqlDriver, SqlValue } from './driver';
import { migrate, migrations } from './migrations';
import { Store, titleFrom, type NewMessage } from './store';

/** A real SQLite database in memory, so the SQL itself is tested. */
function nodeDriver(db = new DatabaseSync(':memory:')): SqlDriver {
  return {
    async exec(sql) {
      db.exec(sql);
    },
    async run(sql, params: SqlValue[] = []) {
      db.prepare(sql).run(...params);
    },
    async all<T>(sql: string, params: SqlValue[] = []) {
      return db.prepare(sql).all(...params) as T[];
    },
    async transaction(work) {
      db.exec('BEGIN');
      try {
        const result = await work();
        db.exec('COMMIT');
        return result;
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
  };
}

const message = (id: string, role: 'user' | 'assistant', content: string, createdAt: number): NewMessage => ({
  id,
  role,
  content,
  reasoning: '',
  model: role === 'assistant' ? 'qwen3 0.6B Q8_0' : null,
  stats: null,
  error: null,
  createdAt,
});

describe('migrations', () => {
  it('creates the schema once and is safe to run again', async () => {
    const db = nodeDriver();
    expect(await migrate(db)).toBe(migrations.length);
    expect(await migrate(db)).toBe(migrations.length);
    const tables = await db.all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name");
    expect(tables.map((t) => t.name)).toEqual(['conversations', 'messages', 'settings']);
  });

  it('refuses data from a newer version instead of corrupting it', async () => {
    const db = nodeDriver();
    await db.exec(`PRAGMA user_version = ${migrations.length + 1}`);
    await expect(migrate(db)).rejects.toThrow(/newer version/);
  });
});

describe('Store', () => {
  let store: Store;
  let db: SqlDriver;
  beforeEach(async () => {
    db = nodeDriver();
    store = await Store.open(db);
  });

  it('stores a conversation and returns its messages in order', async () => {
    await store.createConversation('c1', 'What is the capital of France?', 1000);
    await store.appendMessage('c1', message('m1', 'user', 'What is the capital of France?', 1000));
    await store.appendMessage('c1', { ...message('m2', 'assistant', 'Paris.', 1001), reasoning: 'Easy.', stats: { generatedTokens: 3 } });
    await store.appendMessage('c1', message('m3', 'user', 'And of Spain?', 1001)); // same millisecond as m2

    const messages = await store.getMessages<{ generatedTokens: number }>('c1');
    expect(messages.map((m) => m.id)).toEqual(['m1', 'm2', 'm3']);
    expect(messages[1]).toMatchObject({ role: 'assistant', content: 'Paris.', reasoning: 'Easy.', model: 'qwen3 0.6B Q8_0' });
    expect(messages[1]?.stats?.generatedTokens).toBe(3);
  });

  it('lists conversations by most recent activity', async () => {
    await store.createConversation('old', 'First', 1000);
    await store.createConversation('new', 'Second', 2000);
    expect((await store.listConversations()).map((c) => c.id)).toEqual(['new', 'old']);

    await store.appendMessage('old', message('m1', 'user', 'First', 3000));
    const list = await store.listConversations();
    expect(list.map((c) => c.id)).toEqual(['old', 'new']);
    expect(list[0]).toMatchObject({ messageCount: 1, updatedAt: 3000, title: 'First' });
  });

  it('updates a reply when generation finishes', async () => {
    await store.createConversation('c1', 'Hi', 1);
    await store.appendMessage('c1', message('m1', 'assistant', '', 1));
    await store.updateMessage('m1', { content: 'Hello.', reasoning: '', stats: { stopReason: 'end' }, error: null });
    const [saved] = await store.getMessages<{ stopReason: string }>('c1');
    expect(saved).toMatchObject({ content: 'Hello.', stats: { stopReason: 'end' } });
  });

  it('removes a message and everything after it', async () => {
    await store.createConversation('c1', 'q', 1);
    for (const [i, role] of (['user', 'assistant', 'user', 'assistant'] as const).entries()) {
      await store.appendMessage('c1', message(`m${i}`, role, `text ${i}`, i));
    }
    await store.deleteMessagesFrom('c1', 'm1');
    expect((await store.getMessages('c1')).map((m) => m.id)).toEqual(['m0']);
    // New messages continue the sequence.
    await store.appendMessage('c1', message('m9', 'assistant', 'again', 9));
    expect((await store.getMessages('c1')).map((m) => m.id)).toEqual(['m0', 'm9']);
  });

  it('deletes a conversation together with its messages', async () => {
    await store.createConversation('c1', 'q', 1);
    await store.createConversation('c2', 'q', 2);
    await store.appendMessage('c1', message('m1', 'user', 'q', 1));
    await store.appendMessage('c2', message('m2', 'user', 'q', 2));
    await store.deleteConversation('c1');
    expect(await store.getConversation('c1')).toBeNull();
    expect(await store.getMessages('c1')).toEqual([]);
    expect(await db.all('SELECT id FROM messages')).toEqual([{ id: 'm2' }]);
  });

  it('rejects a message for a conversation that does not exist', async () => {
    await expect(store.appendMessage('missing', message('m1', 'user', 'q', 1))).rejects.toThrow();
    expect(await db.all('SELECT id FROM messages')).toEqual([]);
  });

  it('keeps text exactly, including emoji and newlines', async () => {
    const text = 'Line one\n\n```ts\nconst x = "😀";\n```\n— 你好';
    await store.createConversation('c1', text, 1);
    await store.appendMessage('c1', message('m1', 'user', text, 1));
    expect((await store.getMessages('c1'))[0]?.content).toBe(text);
  });

  it('stores settings as typed values', async () => {
    expect(await store.getSetting('generation')).toBeUndefined();
    await store.setSetting('generation', { temperature: 0.7 });
    await store.setSetting('generation', { temperature: 0.2 });
    expect(await store.getSetting<{ temperature: number }>('generation')).toEqual({ temperature: 0.2 });
    await store.removeSetting('generation');
    expect(await store.getSetting('generation')).toBeUndefined();
  });

  it('survives closing and reopening the database', async () => {
    const raw = new DatabaseSync(':memory:');
    const first = await Store.open(nodeDriver(raw));
    await first.createConversation('c1', 'Persistent', 1);
    const second = await Store.open(nodeDriver(raw));
    expect((await second.listConversations())[0]?.title).toBe('Persistent');
  });
});

describe('titleFrom', () => {
  it('uses the first line, shortened at a word boundary', () => {
    expect(titleFrom('  How do I purify water?\nMore detail here.')).toBe('How do I purify water?');
    const long = titleFrom('Explain how a transformer language model predicts the next token in a sequence of text');
    expect(long.length).toBeLessThanOrEqual(61);
    expect(long.endsWith('…')).toBe(true);
    expect(long).not.toMatch(/\s…$/);
    expect(titleFrom('   ')).toBe('New conversation');
  });
});

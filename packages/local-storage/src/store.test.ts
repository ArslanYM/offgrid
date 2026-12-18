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
    expect(tables.map((t) => t.name)).toEqual(['chunks', 'conversations', 'documents', 'messages', 'postings', 'settings']);
  });

  it('upgrades a database written by the first release without losing its conversations', async () => {
    const db = nodeDriver();
    await db.exec(migrations[0]!);
    await db.exec('PRAGMA user_version = 1');
    await db.run("INSERT INTO conversations (id, title, created_at, updated_at) VALUES ('c1', 'Old chat', 1, 1)");
    await db.run(
      "INSERT INTO messages (id, conversation_id, role, content, created_at, position) VALUES ('m1', 'c1', 'user', 'Hello', 1, 0)",
    );
    const store = await Store.open(db);
    expect((await store.listConversations())[0]?.title).toBe('Old chat');
    const [message] = await store.getMessages('c1');
    expect(message?.content).toBe('Hello');
    expect(message?.sources).toEqual([]);
    expect(await store.listDocuments()).toEqual([]);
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

describe('library', () => {
  let store: Store;
  beforeEach(async () => {
    store = await Store.open(nodeDriver());
  });

  const water = [
    '# Boiling',
    'Bring water to a rolling boil for one minute. Boiling kills bacteria, viruses and parasites.',
    '# Chemical treatment',
    'Iodine tablets disinfect clear water in thirty minutes. Chlorine bleach also works: two drops per litre.',
    '# Filtering',
    'A cloth filter removes sediment but not germs. Filter cloudy water before treating it.',
  ].join('\n\n');
  const fire = '# Tinder\n\nKeep tinder dry. Birch bark lights even when damp.\n\n# Safety\n\nClear the ground around a fire.';

  const add = (id: string, title: string, text: string, createdAt: number) =>
    store.addDocument({ id, title, sourceName: `${id}.md`, text, createdAt });

  it('stores a document as passages and lists it', async () => {
    const document = await add('d1', 'Water', water, 10);
    expect(document.chunkCount).toBe(3);
    expect(document.charCount).toBe(water.length);
    await add('d2', 'Fire', fire, 20);
    expect((await store.listDocuments()).map((d) => d.title)).toEqual(['Fire', 'Water']);
    const passages = await store.getDocumentPassages('d1');
    expect(passages).toHaveLength(3);
    expect(passages[0]).toMatch(/^# Boiling/);
  });

  it('finds the passage that answers a question, across word forms', async () => {
    await add('d1', 'Water', water, 10);
    await add('d2', 'Fire', fire, 20);
    const [best] = await store.searchLibrary('How long should I boil water?');
    expect(best?.title).toBe('Water');
    expect(best?.text).toMatch(/rolling boil for one minute/);

    const [iodine] = await store.searchLibrary('iodine tablet');
    expect(iodine?.text).toMatch(/Iodine tablets/);
    expect(iodine?.position).toBe(1);

    const [tinder] = await store.searchLibrary('what lights when damp');
    expect(tinder?.title).toBe('Fire');
  });

  it('returns nothing when no word matches, or the question has no searchable words', async () => {
    await add('d1', 'Water', water, 10);
    expect(await store.searchLibrary('quantum chromodynamics')).toEqual([]);
    expect(await store.searchLibrary('how do I')).toEqual([]);
    expect(await store.searchLibrary('')).toEqual([]);
  });

  it('honours the limit and orders by relevance', async () => {
    await add('d1', 'Water', water, 10);
    const hits = await store.searchLibrary('water', 2);
    expect(hits).toHaveLength(2);
    expect(hits[0]!.score).toBeGreaterThanOrEqual(hits[1]!.score);
  });

  it('removes every trace of a deleted document', async () => {
    await add('d1', 'Water', water, 10);
    await add('d2', 'Fire', fire, 20);
    await store.deleteDocument('d1');
    expect((await store.listDocuments()).map((d) => d.id)).toEqual(['d2']);
    expect(await store.searchLibrary('iodine')).toEqual([]);
    expect((await store.searchLibrary('tinder'))[0]?.title).toBe('Fire');
    expect(await store.getDocumentPassages('d1')).toEqual([]);
  });

  it('indexes a large document in batches', async () => {
    const big = Array.from({ length: 400 }, (_v, i) => `Section ${i}. Entry number${i} describes item${i} in detail with unique token${i}.`).join('\n\n');
    const document = await add('big', 'Big', big, 1);
    expect(document.chunkCount).toBeGreaterThan(10);
    const [hit] = await store.searchLibrary('token377');
    expect(hit?.text).toContain('token377');
  });

  it('refuses a document with no text and stores nothing', async () => {
    await expect(add('empty', 'Empty', '  \n ', 1)).rejects.toThrow(/no text/);
    expect(await store.listDocuments()).toEqual([]);
  });

  it('keeps the sources a reply was given', async () => {
    await store.createConversation('c1', 'Question', 1);
    await store.appendMessage('c1', {
      ...message('m1', 'assistant', 'Boil it [1].', 2),
      sources: [{ documentId: 'd1', title: 'Water', position: 0 }],
    });
    await store.appendMessage('c1', message('m2', 'user', 'Thanks', 3));
    const [first, second] = await store.getMessages('c1');
    expect(first?.sources).toEqual([{ documentId: 'd1', title: 'Water', position: 0 }]);
    expect(second?.sources).toEqual([]);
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

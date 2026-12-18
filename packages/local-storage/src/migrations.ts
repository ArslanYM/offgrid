import type { SqlDriver } from './driver';

/**
 * Schema migrations, applied in order. Never edit a migration that has
 * shipped; add a new one. The database records how many have run in
 * SQLite's `user_version`.
 */
export const migrations: string[] = [
  // 1 — conversations, messages, settings
  `
  CREATE TABLE conversations (
    id          TEXT PRIMARY KEY,
    title       TEXT NOT NULL,
    created_at  INTEGER NOT NULL,
    updated_at  INTEGER NOT NULL
  );
  CREATE INDEX conversations_updated ON conversations (updated_at DESC);

  CREATE TABLE messages (
    id               TEXT PRIMARY KEY,
    conversation_id  TEXT NOT NULL REFERENCES conversations (id) ON DELETE CASCADE,
    role             TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
    content          TEXT NOT NULL,
    reasoning        TEXT NOT NULL DEFAULT '',
    model            TEXT,
    stats            TEXT,
    error            TEXT,
    created_at       INTEGER NOT NULL,
    position         INTEGER NOT NULL
  );
  CREATE UNIQUE INDEX messages_order ON messages (conversation_id, position);

  CREATE TABLE settings (
    key    TEXT PRIMARY KEY,
    value  TEXT NOT NULL
  );
  `,
];

export async function migrate(db: SqlDriver): Promise<number> {
  await db.exec('PRAGMA foreign_keys = ON;');
  const [row] = await db.all<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;
  if (current > migrations.length) {
    throw new Error(
      `This data was written by a newer version of OFFGRID (schema ${current}, this build understands ${migrations.length}).`,
    );
  }
  for (let version = current; version < migrations.length; version++) {
    await db.transaction(async () => {
      await db.exec(migrations[version]!);
      await db.exec(`PRAGMA user_version = ${version + 1}`);
    });
  }
  return migrations.length;
}

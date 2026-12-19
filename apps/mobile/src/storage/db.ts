import { Store, type SqlDriver, type SqlValue } from '@offgrid/local-storage';
import { Directory, Paths } from 'expo-file-system';
import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import { Platform } from 'react-native';

const driver = (db: SQLiteDatabase): SqlDriver => ({
  exec: (sql) => db.execAsync(sql),
  async run(sql, params: SqlValue[] = []) {
    await db.runAsync(sql, params);
  },
  all: <T,>(sql: string, params: SqlValue[] = []) => db.getAllAsync<T>(sql, params),
  async transaction<T>(work: () => Promise<T>) {
    let result: T | undefined;
    await db.withTransactionAsync(async () => {
      result = await work();
    });
    return result as T;
  },
});

/**
 * Where the database file lives. On iOS the Documents folder is shown in the
 * Files app so that models can be put there by hand, so the database is kept
 * in the app's private Library folder instead, where it cannot be moved or
 * deleted by accident. Elsewhere the default location is already private.
 */
function databaseDirectory(): string | undefined {
  if (Platform.OS !== 'ios') return undefined;
  const directory = new Directory(Paths.document.parentDirectory, 'Library', 'Application Support', 'offgrid');
  directory.create({ intermediates: true, idempotent: true });
  return decodeURIComponent(directory.uri.replace(/^file:\/\//, '').replace(/\/$/, ''));
}

let opening: Promise<Store> | null = null;

/** The app's single on-device database. Opened on first use. */
export function getStore(): Promise<Store> {
  opening ??= openDatabaseAsync('offgrid.db', undefined, databaseDirectory()).then((db) => Store.open(driver(db)));
  return opening;
}

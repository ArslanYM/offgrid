import { Store, type SqlDriver, type SqlValue } from '@offgrid/local-storage';
import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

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

let opening: Promise<Store> | null = null;

/** The app's single on-device database. Opened on first use. */
export function getStore(): Promise<Store> {
  opening ??= openDatabaseAsync('offgrid.db').then((db) => Store.open(driver(db)));
  return opening;
}

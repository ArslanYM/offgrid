export type SqlValue = string | number | null;

/**
 * The few SQLite operations OFFGRID needs. The mobile app implements this
 * over expo-sqlite; tests implement it over Node's built-in SQLite. Keeping
 * the storage logic behind it means the same code is exercised in both.
 */
export interface SqlDriver {
  /** Runs one or more statements with no parameters. */
  exec(sql: string): Promise<void>;
  run(sql: string, params?: SqlValue[]): Promise<void>;
  all<T>(sql: string, params?: SqlValue[]): Promise<T[]>;
  /** Runs `work` atomically: all of its writes are kept, or none. */
  transaction<T>(work: () => Promise<T>): Promise<T>;
}

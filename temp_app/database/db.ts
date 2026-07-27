import * as SQLite from 'expo-sqlite';

/**
 * Returns a shared SQLiteDatabase instance.
 * 
 * NOTE: The database is initialized and seeded by <SQLiteProvider> in app/_layout.tsx
 * via the `onInit` callback — which runs before any child component mounts.
 * This singleton getter is only used by Zustand stores for read/write queries AFTER init.
 */
let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

export const getDb = async (): Promise<SQLite.SQLiteDatabase> => {
  if (!dbPromise) {
    dbPromise = SQLite.openDatabaseAsync('inventory.db');
  }
  return await dbPromise;
};

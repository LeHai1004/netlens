import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

export type NetLensDb = PostgresJsDatabase<typeof schema>;

const globalForDb = globalThis as unknown as {
  netlensSql?: ReturnType<typeof postgres>;
  netlensDb?: NetLensDb;
};

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}

export function getDb(): NetLensDb {
  if (globalForDb.netlensDb) {
    return globalForDb.netlensDb;
  }

  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error('DATABASE_URL is not configured.');
  }

  // `prepare: false` keeps compatibility with serverless connection poolers (Neon/Supabase/PgBouncer).
  // Cache singleton on globalThis in both dev (HMR) and production (warm serverless instances)
  // so repeated requests do not leak PostgreSQL connection pools.
  const maxConnections = process.env.NODE_ENV === 'production' ? 3 : 5;
  const sql =
    globalForDb.netlensSql ??
    postgres(connectionString, {
      prepare: false,
      max: maxConnections,
    });

  const db = drizzle(sql, { schema });

  globalForDb.netlensSql = sql;
  globalForDb.netlensDb = db;

  return db;
}

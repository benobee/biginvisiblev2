import { neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';
import { requireServerEnv } from '../env.ts';
import * as schema from './schema.ts';

export type Database = ReturnType<typeof createDb>;

function createDb() {
  // DATABASE_URL is set by the Neon integration on Vercel.
  return drizzle(neon(requireServerEnv('DATABASE_URL')), { schema });
}

let db: Database | undefined;

/**
 * The portal's database. Created on first use, so pages that never touch the
 * portal (the marketing site) don't need DATABASE_URL to be set.
 */
export function getDb(): Database {
  db ??= createDb();
  return db;
}

export { schema };

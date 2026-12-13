import { defineConfig } from 'drizzle-kit';

// Load .env when present (e.g. after `vercel env pull .env`).
try {
  process.loadEnvFile();
} catch {
  // No .env file; DATABASE_URL may already be in the environment.
}

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/lib/server/db/schema.ts',
  out: './drizzle',
  dbCredentials: {
    url: process.env.DATABASE_URL ?? '',
  },
});

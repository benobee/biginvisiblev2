/**
 * Reads a server-side environment variable.
 *
 * On Vercel the value comes from process.env at request time. Under `astro dev`
 * Vite exposes `.env` through import.meta.env instead, so both are checked.
 * Scripts run with `node --env-file=.env` only have process.env.
 */
export function serverEnv(name: string): string | undefined {
  const fromProcess = typeof process !== 'undefined' ? process.env[name] : undefined;
  if (fromProcess) return fromProcess;
  const viteEnv = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env;
  return viteEnv?.[name] || undefined;
}

export function requireServerEnv(name: string): string {
  const value = serverEnv(name);
  if (!value) {
    throw new Error(`Missing environment variable ${name}. See docs/client-portal.md.`);
  }
  return value;
}

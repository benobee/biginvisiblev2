import type { APIRoute } from 'astro';
import { getAuth } from '../../../lib/server/auth.ts';

export const prerender = false;

/** Better Auth's endpoints: sign-in codes, sessions, sign-out. */
export const ALL: APIRoute = async (ctx) => {
  // Better Auth's rate limiter keys on the caller's IP. Vercel sets this
  // header already; `astro dev` doesn't.
  if (!ctx.request.headers.get('x-forwarded-for')) {
    try {
      ctx.request.headers.set('x-forwarded-for', ctx.clientAddress);
    } catch {
      // No client address available; the limiter falls back to its default.
    }
  }
  return getAuth().handler(ctx.request);
};

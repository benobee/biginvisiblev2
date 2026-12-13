import { defineMiddleware } from 'astro:middleware';

const PROTECTED = /^\/(portal|admin)(\/|$)/;
const ADMIN_ONLY = /^\/admin(\/|$)/;
const LOGIN = /^\/login\/?$/;

/** Only allow redirects back into the portal, never to another site. */
function safeNext(value: string | null): string {
  if (value && PROTECTED.test(value) && !value.startsWith('//')) return value;
  return '/portal';
}

/**
 * Signs people into the portal pages. Every other page on the site skips
 * this entirely, so the marketing site never touches the database.
 *
 * This only redirects. Each portal page and API route still checks access
 * itself before it shows or returns anything.
 */
export const onRequest = defineMiddleware(async (ctx, next) => {
  const path = ctx.url.pathname;
  const isProtected = PROTECTED.test(path);
  const isLogin = LOGIN.test(path);

  if (!isProtected && !isLogin) return next();

  const { getAuth } = await import('./lib/server/auth.ts');
  const result = await getAuth().api.getSession({ headers: ctx.request.headers });
  ctx.locals.user = result?.user ?? null;
  ctx.locals.session = result?.session ?? null;

  if (isProtected && !result) {
    const target = encodeURIComponent(path + ctx.url.search);
    return ctx.redirect(`/login?next=${target}`);
  }

  if (ADMIN_ONLY.test(path) && result?.user.role !== 'admin') {
    return ctx.redirect('/portal');
  }

  // Already signed in: skip the sign-in form, unless an emailed link carries
  // a code (which may be for a different person on a shared computer).
  if (isLogin && result && !ctx.url.searchParams.has('code')) {
    return ctx.redirect(safeNext(ctx.url.searchParams.get('next')));
  }

  const response = await next();
  response.headers.set('Cache-Control', 'private, no-store');
  response.headers.set('X-Robots-Tag', 'noindex, nofollow');
  return response;
});

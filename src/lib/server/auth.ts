import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { admin, emailOTP, organization } from 'better-auth/plugins';
import { getDb, schema } from './db/index.ts';
import { sendSignInEmail } from './email.ts';
import { requireServerEnv, serverEnv } from './env.ts';

/** How long a sign-in code stays valid. */
export const SIGN_IN_CODE_MINUTES = 10;

/** The portal's public origin, e.g. https://biginvisible.com. */
export function portalBaseURL(): string {
  const explicit = serverEnv('BETTER_AUTH_URL');
  if (explicit) return explicit.replace(/\/$/, '');
  const vercelUrl = serverEnv('VERCEL_BRANCH_URL') || serverEnv('VERCEL_URL');
  if (vercelUrl) return `https://${vercelUrl}`;
  return 'http://localhost:4321';
}

function trustedOrigins(baseURL: string): string[] {
  const origins = new Set<string>([baseURL]);
  for (const name of ['VERCEL_URL', 'VERCEL_BRANCH_URL', 'VERCEL_PROJECT_PRODUCTION_URL']) {
    const host = serverEnv(name);
    if (host) origins.add(`https://${host}`);
  }
  return [...origins];
}

export function createAuth() {
  const baseURL = portalBaseURL();

  return betterAuth({
    appName: 'Big Invisible client portal',
    baseURL,
    basePath: '/api/auth',
    secret: requireServerEnv('BETTER_AUTH_SECRET'),
    trustedOrigins: trustedOrigins(baseURL),
    database: drizzleAdapter(getDb(), { provider: 'pg', schema }),

    // No passwords and no self sign-up: people get in with an emailed code,
    // and only after you've added them (see scripts/portal.ts).
    emailAndPassword: { enabled: false },

    session: {
      expiresIn: 60 * 60 * 24 * 7, // 7 days
      updateAge: 60 * 60 * 24, // refreshed at most once a day while in use
    },

    rateLimit: {
      enabled: true,
      // Vercel runs many function instances, so keep counts in Postgres.
      storage: 'database',
      customRules: {
        '/email-otp/send-verification-otp': { window: 60, max: 3 },
        '/sign-in/email-otp': { window: 60, max: 10 },
      },
    },

    plugins: [
      emailOTP({
        otpLength: 6,
        expiresIn: SIGN_IN_CODE_MINUTES * 60,
        allowedAttempts: 5,
        // Unknown emails get the same "check your inbox" answer but no email.
        disableSignUp: true,
        storeOTP: 'hashed',
        async sendVerificationOTP({ email, otp, type }) {
          if (type !== 'sign-in') return;
          const link = new URL('/login', baseURL);
          link.searchParams.set('email', email);
          link.searchParams.set('code', otp);
          await sendSignInEmail({
            to: email,
            code: otp,
            link: link.toString(),
            minutes: SIGN_IN_CODE_MINUTES,
          });
        },
      }),
      // Each client company is an organization; its people are members.
      organization({
        allowUserToCreateOrganization: (user) => (user as { role?: string | null }).role === 'admin',
      }),
      admin({
        defaultRole: 'user',
        adminRoles: ['admin'],
      }),
    ],
  });
}

export type Auth = ReturnType<typeof createAuth>;
export type PortalSession = Auth['$Infer']['Session'];

let auth: Auth | undefined;

/** The Better Auth instance, created on first use. */
export function getAuth(): Auth {
  auth ??= createAuth();
  return auth;
}

/**
 * Client portal admin commands, until the /admin screens arrive in phase 2.
 *
 *   yarn portal check
 *   yarn portal add-admin  --email you@biginvisible.com --name "Your Name"
 *   yarn portal add-client --name "Acme Co"
 *   yarn portal invite     --client acme-co --email jane@acme.com --name "Jane Doe" [--role owner]
 *   yarn portal list
 *
 * Reads DATABASE_URL, BETTER_AUTH_SECRET and the rest from .env
 * (`vercel env pull .env` writes it). Needs Node 22.18 or later.
 */
import { parseArgs } from 'node:util';
import { and, asc, eq, sql } from 'drizzle-orm';
import { getAuth, portalBaseURL } from '../src/lib/server/auth.ts';
import { getDb, schema } from '../src/lib/server/db/index.ts';
import { serverEnv } from '../src/lib/server/env.ts';
import { checkPrivateStore } from '../src/lib/server/storage.ts';

const MEMBER_ROLES = ['member', 'owner'] as const;

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    email: { type: 'string' },
    name: { type: 'string' },
    client: { type: 'string' },
    slug: { type: 'string' },
    role: { type: 'string', default: 'member' },
  },
});

function fail(message: string): never {
  console.error(`✗ ${message}`);
  process.exit(1);
}

function need(value: string | undefined, flag: string): string {
  if (!value?.trim()) fail(`Missing --${flag}.`);
  return value.trim();
}

function slugify(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function normalEmail(raw: string): string {
  const email = raw.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(`"${raw}" doesn't look like an email address.`);
  return email;
}

async function findUserByEmail(email: string) {
  const [found] = await getDb().select().from(schema.user).where(eq(schema.user.email, email));
  return found;
}

/** Creates a person (or returns the existing one) through Better Auth's adapter. */
async function ensureUser(email: string, name: string, role: 'admin' | 'user') {
  const existing = await findUserByEmail(email);
  if (existing) return { user: existing, created: false };
  const ctx = await getAuth().$context;
  const user = await ctx.internalAdapter.createUser({ email, name, emailVerified: false, role });
  return { user, created: true };
}

async function check() {
  let ok = true;
  const line = (good: boolean, label: string, detail = '') => {
    if (!good) ok = false;
    console.log(`${good ? '✓' : '✗'} ${label}${detail ? `: ${detail}` : ''}`);
  };

  for (const name of ['DATABASE_URL', 'BETTER_AUTH_SECRET']) {
    line(Boolean(serverEnv(name)), name, serverEnv(name) ? 'set' : 'missing');
  }
  line(true, 'BETTER_AUTH_URL', portalBaseURL());
  line(Boolean(serverEnv('RESEND_API_KEY')), 'RESEND_API_KEY', serverEnv('RESEND_API_KEY') ? 'set' : 'missing (codes print to the terminal in `yarn dev` only)');

  try {
    const result = await getDb().execute(
      sql`select count(*)::int as tables from information_schema.tables where table_schema = 'public' and table_name in ('user','session','account','verification','organization','member','invitation','rate_limit')`,
    );
    const tables = Number((result as unknown as { rows: { tables: number }[] }).rows[0]?.tables ?? 0);
    line(tables === 8, 'Database tables', tables === 8 ? 'all 8 present' : `${tables} of 8 present, run \`yarn db:migrate\``);
  } catch (error) {
    line(false, 'Database', (error as Error).message);
  }

  try {
    await checkPrivateStore();
    line(true, 'Private Blob store', 'wrote, read and deleted a test file');
  } catch (error) {
    line(false, 'Private Blob store', (error as Error).message);
  }

  if (!ok) process.exit(1);
}

async function addAdmin() {
  const email = normalEmail(need(values.email, 'email'));
  const name = values.name?.trim() || email.split('@')[0];
  const { user, created } = await ensureUser(email, name, 'admin');
  if (!created && user.role !== 'admin') {
    await getDb().update(schema.user).set({ role: 'admin' }).where(eq(schema.user.id, user.id));
  }
  console.log(`✓ ${email} is an admin. Sign in at ${portalBaseURL()}/login`);
}

async function addClient() {
  const name = need(values.name, 'name');
  const slug = values.slug?.trim() || slugify(name);
  if (!slug) fail('Could not make a short name from --name; pass --slug.');
  const [existing] = await getDb().select().from(schema.organization).where(eq(schema.organization.slug, slug));
  if (existing) {
    console.log(`✓ Client "${existing.name}" already exists (--client ${slug}).`);
    return;
  }
  const ctx = await getAuth().$context;
  await ctx.adapter.create({
    model: 'organization',
    data: { name, slug, createdAt: new Date() },
  });
  console.log(`✓ Added client "${name}". Invite people with --client ${slug}.`);
}

async function invite() {
  const slug = need(values.client, 'client');
  const email = normalEmail(need(values.email, 'email'));
  const name = values.name?.trim() || email.split('@')[0];
  const role = values.role ?? 'member';
  if (!(MEMBER_ROLES as readonly string[]).includes(role)) fail(`--role must be one of: ${MEMBER_ROLES.join(', ')}.`);

  const [client] = await getDb().select().from(schema.organization).where(eq(schema.organization.slug, slug));
  if (!client) fail(`No client with --client ${slug}. Add it first with add-client.`);

  const { user, created } = await ensureUser(email, name, 'user');
  const [membership] = await getDb()
    .select()
    .from(schema.member)
    .where(and(eq(schema.member.userId, user.id), eq(schema.member.organizationId, client.id)));

  if (!membership) {
    const ctx = await getAuth().$context;
    await ctx.adapter.create({
      model: 'member',
      data: { organizationId: client.id, userId: user.id, role, createdAt: new Date() },
    });
  }

  if (membership) console.log(`✓ ${email} is already in ${client.name}.`);
  else console.log(`✓ ${email} ${created ? 'was added' : 'already had an account and was added'} to ${client.name}.`);
  console.log(`  They can sign in at ${portalBaseURL()}/login with a code sent to that address.`);
}

async function list() {
  const rows = await getDb()
    .select({
      client: schema.organization.name,
      slug: schema.organization.slug,
      email: schema.user.email,
      role: schema.member.role,
    })
    .from(schema.organization)
    .leftJoin(schema.member, eq(schema.member.organizationId, schema.organization.id))
    .leftJoin(schema.user, eq(schema.member.userId, schema.user.id))
    .orderBy(asc(schema.organization.name), asc(schema.user.email));

  const admins = await getDb().select({ email: schema.user.email }).from(schema.user).where(eq(schema.user.role, 'admin'));
  console.log(`Admins: ${admins.map((a) => a.email).join(', ') || 'none yet'}`);

  let current = '';
  for (const row of rows) {
    if (row.slug !== current) {
      current = row.slug;
      console.log(`\n${row.client} (--client ${row.slug})`);
    }
    if (row.email) console.log(`  ${row.email}${row.role === 'owner' ? ' (owner)' : ''}`);
  }
  if (rows.length === 0) console.log('No clients yet.');
}

const commands: Record<string, () => Promise<void>> = {
  check,
  'add-admin': addAdmin,
  'add-client': addClient,
  invite,
  list,
};

const command = commands[positionals[0] ?? ''];
if (!command) fail(`Usage: yarn portal <${Object.keys(commands).join('|')}> [options]. See scripts/portal.ts.`);
await command();

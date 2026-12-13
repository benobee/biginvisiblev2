# Client portal

Clients sign in at `/login` with a 6-digit code we email them, and land on
`/portal`. Nobody can sign up on their own: you add each person first.

This is phase 1 (foundation) of the portal design: database, private file
storage, sign-in and the first portal page. Files, view tracking and the admin
screens come in phase 2.

## What's where

| Path | What it does |
| --- | --- |
| `src/lib/server/auth.ts` | Better Auth setup: email codes, clients (organizations), admin role, rate limits |
| `src/lib/server/db/` | Drizzle schema and the Neon connection |
| `src/lib/server/storage.ts` | Private Vercel Blob helpers |
| `src/lib/server/email.ts` | The sign-in email (sent with Resend) |
| `src/middleware.ts` | Sends signed-out visitors from `/portal` and `/admin` to `/login`. Every other page skips it |
| `src/pages/api/auth/[...all].ts` | Better Auth's endpoints |
| `src/pages/login.astro`, `src/pages/portal/` | The sign-in page and the portal home |
| `scripts/portal.ts` | Add admins, clients and people until the admin screens exist |
| `drizzle/` | SQL migrations |

The marketing pages don't touch any of this. The portal code only loads on
`/login`, `/portal`, `/admin` and `/api/auth`, so the site keeps working even
before the database is set up.

## Environment variables

| Name | Where it comes from | Environments |
| --- | --- | --- |
| `DATABASE_URL` | Added by the Neon integration when you connect the database to the project | All |
| `BLOB_READ_WRITE_TOKEN` (and any other `BLOB_*`) | Added when you connect the Blob store to the project | All |
| `BETTER_AUTH_SECRET` | You: run `openssl rand -base64 32` and paste the result | All |
| `BETTER_AUTH_URL` | You: `https://biginvisible.com` | **Production only.** Previews use their own address automatically |
| `RESEND_API_KEY` | Already used by the contact form | All (make sure Preview is ticked) |
| `PORTAL_EMAIL_FROM` | Optional sender for sign-in emails. Falls back to `EMAIL_FROM` | Optional |

## One-time setup in Vercel

1. **Database:** Vercel dashboard › Storage › Create Database › Neon (Postgres). Connect it to this project for all environments.
2. **File storage:** Storage › Create › Blob. Set access to **Private**. Connect it to this project for all environments.
3. **Secrets:** Settings › Environment Variables. Add `BETTER_AUTH_SECRET` (all environments) and `BETTER_AUTH_URL` (Production only), as in the table above.
4. **Redeploy** the branch, since new variables only apply to new deployments.

## Create the tables and your first people

From your machine, in this repo (Node 22.18 or later):

```bash
vercel env pull .env          # copies the variables above into .env
yarn install
yarn db:migrate               # creates the tables in Neon
yarn portal check             # checks the database, Blob store and email settings
yarn portal add-admin  --email you@biginvisible.com --name "Your Name"
yarn portal add-client --name "Test Client"
yarn portal invite     --client test-client --email someone@example.com --name "Test Person"
yarn portal list
```

`--role owner` on `invite` marks a client contact who may later invite
colleagues. When the schema changes, run `yarn db:generate` to write a new
migration and `yarn db:migrate` to apply it.

## Testing sign-in

**On a Vercel preview:** open `<preview address>/login`, enter an email you
added with `yarn portal invite`, and type the code from the email (or click
its button). You should land on `/portal` and see the client's name. An email
you haven't added gets the same "check your email" message, but no email.

**Locally:** `yarn dev`, then open http://localhost:4321/login. Without
`RESEND_API_KEY` in `.env`, the code prints in the terminal instead of being
emailed.

## How sign-in works

- The email holds the code in large type and a button. The button opens
  `/login` with the code filled in, and one click signs in. The same code works
  typed by hand, which matters when an AI app opens the sign-in window (phase 4).
- Codes last 10 minutes and allow 5 tries. They're stored hashed.
- Sessions last 7 days and renew while in use.
- Sending codes is limited to 3 a minute from one IP address, checking codes to
  10 a minute. Counts are kept in Postgres so they hold across Vercel functions.
- Portal responses are sent with `Cache-Control: private, no-store` and
  `X-Robots-Tag: noindex`, and the portal pages are left out of the sitemap.

# Voting Desk

Voting Desk is a multilingual community comparison and voting platform. The
[implementation blueprint](plan/newplan.txt) defines the architecture and
phase order. Phase 1 provides a read-only matchup preview, verified accounts,
and server-side admin access.

## Run locally

You need Node.js 24 or later, pnpm 10, and Docker Compose.

```bash
pnpm install --frozen-lockfile
cp .env.example .env
```

Fill in `.env` before starting the stack. Generate different random values for
`POSTGRES_PASSWORD`, `MINIO_ROOT_PASSWORD`, `AUTH_SECRET`, and
`BOOTSTRAP_ADMIN_PASSWORD`. For example, run `openssl rand -hex 32` for each
value. Set `DATABASE_URL` to
`postgresql://voting:<POSTGRES_PASSWORD>@127.0.0.1:55432/voting`, replacing
the placeholder with your PostgreSQL password. Change the bootstrap email and
name as needed. The seed creates a verified super admin on a new database and
preserves existing credentials when re-run.

```bash
docker compose up -d --build --wait
pnpm db:migrate
pnpm db:seed
pnpm dev
```

- Open [Voting Desk](http://localhost:3000) for the seeded
  Narendra Modi vs Rahul Gandhi preview or to register an account.
- Check [Mailpit](http://127.0.0.1:58025) for the verification link. The
  separate BullMQ worker sends the email over SMTP.
- Sign in with the bootstrap credentials to open
  [the admin area](http://localhost:3000/admin).
- Check the separate [realtime health endpoint](http://127.0.0.1:4000/healthz)
  and the [local MinIO console](http://127.0.0.1:59001).

PostgreSQL owns durable data. Redis provides the queue and short-lived auth
rate limits. The Compose ports bind to loopback for local use. MinIO builds
from the pinned upstream source, so the first startup can take several minutes.
Use `docker compose stop` to stop the local services and retain their data.

## Verify changes

```bash
pnpm typecheck
pnpm build
pnpm test
pnpm test:integration
pnpm exec playwright install chromium
pnpm test:e2e
```

Start and seed the local Compose stack before integration and browser tests.
Stop `pnpm dev` before running the browser suite. Playwright starts the built
web app, the verification worker, and the realtime health service on their
local ports. Run `pnpm db:generate` after changing the Drizzle schema and
commit the generated migration with the schema changes.

## Manage the public desk

Use the admin area to publish categories, contestants, and matchups. Upload a
JPG, PNG, or WebP up to 5 MB when editing a contestant. The development
server uses the local MinIO bucket by default. Set the optional S3 variables
for an existing private bucket outside development. For direct uploads,
allow the web origin to send PUT requests with a Content-Type header.

Seeded candidate biographies and term counts come from the Digital Sansad
profiles for [Narendra Modi](https://sansad.in/ls/members/biographyM/4589)
and [Rahul Gandhi](https://sansad.in/ls/members/biographyM/4074).

## Languages and search

Public matchup URLs include the language, category, and localized matchup slug.
Open **Admin → Languages** to enable a language and set the default and fallback.
Use **Admin → Translations** to translate categories, profiles, and matchups.
English and Hindi interface copy ships with the application. New languages use
English interface labels until their dictionaries are added, and use the configured
fallback for missing content. The sitemap indexes published localized URLs.

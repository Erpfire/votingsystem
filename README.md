# Voting Desk

Voting Desk is a multilingual community polling platform for Indian politics and elections. The
[implementation blueprint](plan/newplan.txt) defines the architecture and
phase order. Visitors can browse published matchups, cast votes, and see vote
totals by Indian state or union territory.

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
  Narendra Modi vs Rahul Gandhi poll or to register an account.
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
The public polling interface and seeded content ship in English, Hindi, Bengali,
Tamil, Telugu, Marathi, Gujarati, Kannada, Malayalam, and Arabic. Each version
uses the same vote ledger. Arabic displays right to left. Additional languages
use English interface labels until their dictionaries are added, and the
configured fallback supplies missing content. The sitemap indexes published
localized URLs. Indian subdivision labels come from
[Unicode CLDR 48](https://github.com/unicode-org/cldr/tree/release-48/common/subdivisions).

The public catalog contains Politics and its published subcategories. The
public builder uses contestants from published political matchups. The former
transport, payments, and books demo records are archived with their history
retained.

## Cast a vote

Pick a contestant and select an Indian state or union territory. Guests on the
local preview complete a small arithmetic check. Configure `TURNSTILE_SITE_KEY`
and `TURNSTILE_SECRET_KEY` on public deployments for guest CAPTCHA. A verified
account can save a state on its account page for one-click voting.

Accepted votes update the public totals and state results immediately.
The results endpoint and the separate Socket.IO relay read committed
PostgreSQL totals. Open browsers receive updates for the matchup they are
viewing. Set `REALTIME_URL` to the public HTTPS relay URL when deploying.

## Editorial artwork

The homepage and matchup illustrations were created with the built-in image
generator and saved in `apps/web/public/editorial/`.

- `india-election-desk.webp` — Generate a wide landscape 3:2 homepage editorial
  photo for an independent Indian election-themed community polling site.
  Photoreal editorial photograph in early warm daylight of a civic polling day
  in India: an anonymous hand in the foreground holding up one ink-marked index
  finger, and an authentic Indian flag (horizontal saffron, white with navy
  Ashoka Chakra, green) waving outside an Indian sandstone civic building,
  with soft out-of-focus foliage and street in the background. Calm, dignified,
  journalistic and patriotic visual. Milk-ivory stone and soft green with
  restrained saffron, neutral white, deep navy. Keep the hand and flag clearly
  legible in both panoramic and 4:3 crops, compose key elements in central 65%.
  Natural anatomy; no politicians, no party branding, no signage, no words,
  no typography, no watermarks. One coherent photo suitable for the lead
  visual beside poll text.
- `india-polling-day.webp` — Generate a 3:2 horizontal photorealistic editorial
  illustration for an Indian civic community polling site. Side view of a
  small, orderly line of adult residents outside a modest Indian public polling
  hall, a mix of ages and ordinary clothes, faces turned away and individually
  unidentifiable. Sun-warmed ivory plaster, muted green trees, a small Indian
  tricolor in the courtyard, respectful everyday election-day atmosphere.
  Compose as a calm mid-distance editorial photo with enough definition at
  thumbnail size. No political politicians, party branding, text, signage,
  logos, or watermarks.

- `parliament-tricolor.webp` — Create a dignified panoramic 3:2 editorial illustration for the heading of an independent Indian political matchup website. Side-lit sandstone exterior of India's new triangular Parliament building in New Delhi, a clearly legible Indian tricolor on a foreground flagpole, faint silhouettes of trees, warm morning light. A wide, calm, true-to-life architectural composition with the flag and central facade inside the middle 65% so it crops well for a 2:1 web card. Newsroom photographic treatment with subtle ivory, saffron, navy and green tones. The flag has exactly three horizontal stripes in saffron, white and green, with a navy Ashoka Chakra centered in the white band. No people, candidates, party branding, text, lettering, signage, logos or watermarks. Treat this as an editorial illustration, with natural textures and credible architecture.

## Release collected offline votes

Open **Admin → Offline vote batches** to enter a collected total and choose a
release window and optional state. Uniform and randomized schedules divide the
total into release steps. A custom schedule takes one UTC timestamp and vote
count per line. The counts must add up to the collected total.

The schedule is saved in PostgreSQL before the worker receives jobs. The public
results count only releases that have been published. Each release also updates
the state totals and sends a committed outbox event.

The batch detail page can pause, resume, accelerate, or cancel pending releases.
Resuming uses the remaining persisted milestones. Cancellation retains the
published history. On startup and every minute, the worker recovers pending
jobs from PostgreSQL. **Admin → Vote reconciliation** shows ledger differences
and can queue a fresh check.

## Discussion, voting history, and prizes

Verified accounts can post or reply in a matchup discussion. Moderators can
review flagged comments, resolve reports, and suspend voter accounts. Voters
can see their history and closed-matchup accuracy under **My account**, where
they can also opt in to daily email reminders.

At the deadline, the worker closes the poll and draws from verified active
users who voted for the contestant with the highest total. An equal vote
count uses the published contestant order as the tiebreaker. A poll with no
votes awards no prizes. Pending collected releases settle before the draw.
The app issues claim codes, sends email notifications through the worker,
and records manual payout status under **Admin → Prize payouts**.

## Production with Docker and Caddy

Point the web domain and its `ws` subdomain at the VPS. Copy
`Caddyfile.example` into the shared Caddy configuration with your real
domains. Connect Caddy to the external `proxy` network and publish HTTPS
and HTTP only from Caddy. PostgreSQL, Redis, MinIO, and the app processes
exchange traffic over the project network. The worker can reach your SMTP
provider, and the browser uploads images through the web service.

On a VPS with 8 GB RAM, add a 4 GB swap file if the host needs more headroom
for the image build. On Ubuntu with no existing `/swapfile`:

```bash
sudo fallocate -l 4G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
```

Add `/swapfile none swap sw 0 0` to `/etc/fstab` if it should persist.

```bash
ssh deploy@your-vps
git clone https://github.com/Erpfire/votingsystem.git
cd votingsystem
install -m 600 .env.production.example .env.production
docker network inspect proxy >/dev/null 2>&1 || docker network create proxy
```

Fill in `.env.production` with fresh secrets, your SMTP credentials, public
URLs and Turnstile keys. Use URL-safe passwords or percent-encode them in
`DATABASE_URL=postgresql://voting:<password>@postgres:5432/voting` and
`REDIS_URL=redis://:<password>@redis:6379/0`. The database initializer runs
migrations before the app processes start.

```bash
docker compose --env-file .env.production -f compose.production.yml up -d --build --wait
docker compose --env-file .env.production -f compose.production.yml ps
```

On subsequent deployments, run `git pull --ff-only` followed by the same
Compose command. Back up the PostgreSQL and MinIO volumes before updates.
The production health endpoints are `/api/healthz` on the web app and
`/healthz` on the websocket host.

## Build a matchup and follow the daily lineup

Open **Build a matchup** to choose two published contestants or generate a
random pair. The builder opens a matching published poll in either selection
order. Verified voters can propose new pairs and follow the review status on
the builder page. **Admin → Matchup suggestions** approves or declines requests.
An approval publishes a 30-day guest-CAPTCHA poll with prizes disabled and shows
the submitter’s public handle. Set a different deadline or prize policy in the
matchup editor when needed.

The daily lineup rotates among open matchups using the Kolkata calendar date.
Visitors can keep track of their picks on the same browser. Registered voters
can also track their account picks across devices. Prediction accuracy uses
final results, and the daily reminder is sent by email after opt-in.

Browser reminders are optional and recur at 9 a.m. IST when polls are open.
Generate a stable key pair with
`pnpm --filter @voting/worker exec web-push generate-vapid-keys`.
Put the keys in `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` and set
`VAPID_CONTACT` to a `mailto:` or HTTPS contact. Restart the web app and
worker after configuring them. Browser reminders require HTTPS or localhost.
On iPhone, open Voting Desk from its Home Screen icon first.
To unsubscribe, use **Turn off browser reminders** under **My picks**.

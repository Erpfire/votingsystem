# Repository Guidelines

## Project Structure

The repository is in the planning stage. Use [plan/newplan.txt](plan/newplan.txt) as the implementation blueprint and [plan/myplan.txt](plan/myplan.txt) for background. Follow the blueprint’s phased implementation order and check each phase’s exit criteria.

- `apps/web/src/` will contain Next.js locale routes, the admin dashboard, and the `/api/v1` handlers.
- `apps/worker/src/` will run BullMQ jobs. `apps/realtime/src/` will relay committed PostgreSQL outbox events to Socket.IO clients.
- `packages/database` will hold Drizzle schemas and migrations. Use `packages/validation`, `packages/shared`, and `packages/i18n` for Zod schemas, shared domain logic, and locale handling. Store uploaded contestant and category images in S3-compatible storage.

## Build, Test, and Development Commands

The application and workspace scripts are pending. Once scaffolded, check the root `package.json` for script names. The planned workflow uses `pnpm install` to install workspace dependencies and Docker Compose to run PostgreSQL, Redis, and MinIO locally. Example root scripts are `pnpm dev` for local development, `pnpm build` for production builds, and `pnpm test` for automated checks. Keep local credentials out of commits and document required variables in `.env.example`.

## Coding Style & Naming

Use strict TypeScript and match adjacent code as modules are added. Use two-space indentation and descriptive kebab-case module names such as `outbox-relay.ts` as starting conventions. Use snake_case for PostgreSQL identifiers and camelCase for TypeScript identifiers. Validate API inputs with shared Zod schemas. PostgreSQL owns vote totals and release schedules. Apply online votes immediately and process scheduled releases idempotently in the worker.

## Testing

Use Vitest for unit tests, Supertest for API integration tests, and Playwright for end-to-end flows. Use descriptive names such as `vote-release.test.ts` and `locale-switch.spec.ts`. The blueprint’s verification matrix covers concurrent votes, duplicate jobs, restart recovery, batch cancellation, and locale switching. The blueprint specifies behavioral checks without a numeric coverage threshold.

## Commits & Pull Requests

Git history is unavailable in this workspace. Use short, imperative commit subjects such as `Add vote release recovery`. In pull requests, summarize the change, list verification steps, link any related issue, and include screenshots for visible UI changes.

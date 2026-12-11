# What Needs Doing

A map of the world's important problems: how they break down into
sub-problems, how important each is, and (soon) who is working on them.
Design: [docs/superpowers/specs/2026-12-10-what-needs-doing-design.md](docs/superpowers/specs/2026-12-10-what-needs-doing-design.md).

## Run locally

```bash
pnpm install
pnpm dev            # http://localhost:3000
```

With no `DATABASE_URL`, each server process loads the seed graph
(`seed/graph.ts`) into its own in-memory Postgres (PGlite), so nothing else
needs setting up.

## Tests

```bash
pnpm test           # unit tests (Vitest, in-memory Postgres)
pnpm e2e            # browser tests (Playwright; builds and starts the app)
```

## Deploy with Neon

The build reads the database, so migrate and seed before building:

```bash
export DATABASE_URL=postgres://...   # Neon connection string
pnpm db:migrate
pnpm seed           # bootstrap only: resets seeded content to seed/graph.ts
pnpm build
```

In production (`VERCEL_ENV=production`) the app refuses to start without
`DATABASE_URL`.

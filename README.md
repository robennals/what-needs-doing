# What Needs Doing

A map of the world's important problems: how they break down into
sub-problems, how important each is, who is working on them, and which get
far less money or people than their importance suggests.
Design: [docs/superpowers/specs/2026-12-10-what-needs-doing-design.md](docs/superpowers/specs/2026-12-10-what-needs-doing-design.md),
then [the third level, organizations and effort](docs/superpowers/specs/2026-12-11-third-level-orgs-and-effort-design.md).

## Run locally

```bash
pnpm install
pnpm dev            # http://localhost:3000
```

With no `DATABASE_URL`, each server process loads the seed graph
(`seed/graph.ts`) into its own in-memory Postgres (PGlite), so nothing else
needs setting up.

## Seed content

The initial map lives in `seed/areas/`, one file per goal (plus
`meta.ts`): its problems, links with their stars, the organizations working
on each problem, and rough effort estimates. It was drafted by Claude and
needs checking before launch.

```bash
pnpm check-links    # request every source and organization URL; lists broken ones
```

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

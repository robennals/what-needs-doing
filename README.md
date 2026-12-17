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
needs setting up. This is **local mode**, and it also gives you:

- **One-click test accounts** on the sign-in page (`seed/demo/accounts.ts`), plus "Someone new", a fresh account each click that goes through choosing a name and photo.
- **Demo comment threads** on a few pages (`seed/demo/comments.ts`).
- **The sign-in PIN on screen** instead of in an email.
- **Emails printed to the server log** instead of sent.
- **A stand-in abuse check** that passes everything, unless a comment
  contains `[[test:mild]]` (hidden) or `[[test:severe]]` (refused).

Everything you add locally disappears when the server restarts.

## Seed content

The initial map lives in `seed/areas/`, one file per topic area
(`meta.ts` holds the Improve How We Solve Problems goal): its problems, links with their stars, the organizations working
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

### Environment variables

With `DATABASE_URL` set, the app needs these too, and fails loudly where
one is missing:

| Variable | What for |
| --- | --- |
| `BETTER_AUTH_SECRET` | Signs sessions and unsubscribe links. A long random string. |
| `BETTER_AUTH_URL` | The site's address, e.g. `https://whatneedsdoing.org`, for sign-in and links in emails. Optional on Vercel: production uses the project's production domain, previews their own URL. |
| `RESEND_API_KEY`, `EMAIL_FROM` | Sending PINs, reply emails and the daily email. `EMAIL_FROM` is e.g. `What Needs Doing <hello@whatneedsdoing.org>` on a domain verified in Resend. |
| `ANTHROPIC_API_KEY` | The abuse check on comments, names and photos (Claude Haiku). Its wording is in `src/moderation/policy.ts`. |
| `BLOB_READ_WRITE_TOKEN` | Profile photos (Vercel Blob; set automatically when a Blob store is connected). |
| `CRON_SECRET` | Protects `/api/digest`, which the `daily-digest` schedule in `vercel.json` calls at 16:00 UTC. |

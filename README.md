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
- **Demo suggestions** on the loneliness page (`seed/demo/suggestions.ts`).
- **Demo notifications** in the bell, one for each demo reply to someone else's comment.
- **The sign-in PIN on screen** instead of in an email.
- **Emails printed to the server log** instead of sent.
- **A stand-in abuse check** that passes everything, unless a comment
  contains `[[test:mild]]` (hidden) or `[[test:severe]]` (refused).

Everything you add locally disappears when the server restarts.

## Seed content

The initial map lives in `seed/areas/`, one file per topic area
(`meta.ts` holds the Improve How We Solve Problems goal): its problems, links with their stars, the organizations working
on each problem, rough effort estimates, and links to other people's
analyses of particular problems. It was drafted by Claude and
needs checking before launch.

```bash
pnpm check-links    # request every source, organization and analysis URL; lists broken ones
```

Members can suggest missing sub-problems and organizations on any problem
page. You review them from the command line (`pnpm suggestions`), add the
good ones to `seed/areas/`, and reply to every one, accepted or not, in
`seed/resolutions.ts`; the replies show on the page and are emailed with
`pnpm suggestions notify`: see
[docs/reviewing-suggestions.md](docs/reviewing-suggestions.md).

### Fix causes, not just symptoms

Every problem's sub-problems (shown as "What would help") must include ways
to fix **why** the problem exists, not only ways to relieve it for the people
it hurts now. Relief matters, but on its own it never ends a problem.

- **Ask why the problem persists**, then link the sub-problems that change
  that. End extreme poverty lists economic growth, good governance and ending
  war, not only cash transfers and aid programmes; ending factory farming
  lists cheaper alternatives to meat, not only welfare reforms.
- **Link existing problems** where the cause is already on the map (growth,
  governance, cooperation), rather than adding a near-duplicate.
- **Rate them honestly.** Where fixing the cause would do more than relieving
  the symptom, give it more stars, and say so in the explanation.
- **Watch the limit**: second-level problems take at most 7 sub-problems
  (`seed/graph.test.ts`), so a cause may need to replace a weaker item.

## Notifications

Signed-in members have a bell in the header that opens their notifications.
**Everything the site emails a member about also becomes a notification**,
so people who miss an email (or turned it off) still see the news when they
come back. Each email in `src/email/templates.ts` has a matching notification
in `src/notifications/messages.ts`; new emails need one too.

- **Turning an email off doesn't stop its notification**: a reply, the
  editors' reply, or new comments on a followed page still show in the bell.
- **Followed pages notify once a day**, with the daily email: one
  notification per page with new comments.
- **The editor (`ADMIN_EMAIL`)** gets notifications about new comments and
  suggestions if they have an account with that address.
- **The sign-in PIN** is the one email with no notification.

## Tests

```bash
pnpm test           # unit tests (Vitest, in-memory Postgres)
pnpm e2e            # browser tests (Playwright; builds and starts the app)
```

## Deploy with Neon

Merging to `main` publishes content changes as well as code. On a production
build, Vercel runs `pnpm vercel-build`, which, before `next build`:

1. **Applies new migrations** (`pnpm db:migrate`).
2. **Syncs the content to the seed files** (`seed/sync.ts`): adds and updates
   problems, links, organizations and effort estimates in place, and removes
   the ones the seed files dropped. Pages keep their ids, so comments and
   follows stay attached. Preview builds skip both steps.

The sync refuses, and the build fails before anything is written, if it would
delete a problem or organization that has comments or follows. Production
keeps serving the previous deployment until that's fixed:

- **Renamed a slug?** Add `old: "new"` to `seed/renames.ts`, so the sync renames
  the existing page instead of deleting it.
- **Really removing it?** Decide what happens to its discussion first; the sync
  won't delete it for you.

To see what the next deploy would change, without changing anything:

```bash
DATABASE_URL=postgres://... pnpm content:sync          # prints the plan
DATABASE_URL=postgres://... pnpm content:sync --yes    # applies it by hand
```

The sync only touches official content. Once people can edit the map on the
site, the seed files stop being the whole truth, and structural changes
should become one-off data migrations instead.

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
| `ADMIN_EMAIL` | Optional. The site emails this address about every new comment and suggestion (except ones from that address), and puts the same news in the notifications of the account with that address, if there is one. Unset, it sends none. Works in local mode too, printing them to the log. |
| `CRON_SECRET` | Protects `/api/digest`, which the `daily-digest` schedule in `vercel.json` calls at 16:00 UTC. |

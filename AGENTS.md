## Writing map content

When adding or changing a problem's sub-problems (the "What would help" list,
in `seed/areas/`), follow the rules in the README's
[Seed content](README.md#seed-content) section. Above all: every list must
include sub-problems that fix the **cause** of the problem, not only ones that
relieve its symptoms.

## Replying to members

Every suggestion (or comment that amounts to one) you deal with gets a public
reply in `seed/resolutions.ts`, in the same change as the content: see
[docs/reviewing-suggestions.md](docs/reviewing-suggestions.md). When a merged
change added replies, once its production deploy is live, suggest running
`pnpm suggestions notify` (a dry run), then `pnpm suggestions notify --send`
to email and notify the members.

## Emails and notifications

Anything that emails a member must also add a notification for their bell:
see the README's [Notifications](README.md#notifications) section.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

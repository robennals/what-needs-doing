# Replying to members' suggestions and comments

**Summary.** When an editor acts on a member's suggestion (or a comment that
amounts to one), the member gets a public reply saying what we did and why,
with a link to the page it became. The reply is written in the content files,
next to the map change it describes, ships with the same deploy, and is
emailed to the member when an editor runs the notify command after that
deploy is live. Accepted and rejected
suggestions both stay on their page, in full, under "Resolved", so anyone can
see what we took and what we turned down.

## Why

- **Members deserve an answer.** Today a reviewed suggestion silently
  disappears from its page; the editor's note is stored but never shown.
- **Transparency.** The map makes judgement calls. Showing rejected
  suggestions in full, with the reason, lets people see and challenge those
  calls, rather than wondering what got filtered out.
- **The reply and the content should arrive together.** A reply saying
  "added as /p/x" must not go out before /p/x exists.

## Goals, non-goals, anti-goals

- **Goals**
  - A public reply on each resolved suggestion: outcome (added / not added),
    the reply text, and optionally a link to a problem or organization page.
  - The same for a comment, when the editor treats it as a suggestion
    (first case: Silas Brown's comment asking where disability access fits).
  - One email to the author, sent by an editor-run command
    (`pnpm suggestions notify`) once the deploy carrying the reply is live.
  - Resolutions reviewed in pull requests, like the map content.
- **Non-goals**
  - No editing or resolving on the website. There is no admin screen.
  - No conversation: the member can't reply to the reply (they can still
    comment on the page as usual).
  - Resolutions going live without a deploy. A deploy is acceptable.
- **Anti-goals**
  - Hiding or softening rejected suggestions. A rejected suggestion shows
    its full text, exactly like an accepted one.
  - An email that points at a page that isn't live yet.
  - A second email when a reply's wording is later corrected.

## Approaches considered

- **A. Resolutions in the seed files (chosen).** A new `seed/resolutions.ts`
  lists each resolution by the suggestion's or comment's database id. The
  production deploy's content sync writes them to the database; pages built
  by that deploy show them; an editor then runs `pnpm suggestions notify`
  to email the authors. The reply ships atomically with the content and is reviewed in
  the same pull request.
- **B. Command line plus deploy-time emails (rejected).** Keep
  `pnpm suggestions approve/reject`, add a link option, email at deploy.
  Smaller, but replies skip review, resolving is a separate step to remember,
  and a resolution could go live on a deploy that doesn't carry its content.

Rob chose A.

## What members see

### Problem pages

Under "What would help" and "Who's working on this", the existing fold-out
link becomes "Show N suggestions from members", where N counts open **and**
resolved suggestions. Opened, it lists:

1. **Open suggestions first**, as today: dashed card, "suggested" badge,
   "Suggested by members and not yet reviewed."
2. **Resolved suggestions after them**, under a small "Resolved" heading.
   Each shows the member's full text and author, as before, plus a reply
   block:

```
┌ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ┐
  Cut off the money that funds armed groups   [Added]
  Most of present wars are waged in places…
  (ilse) · 2 days ago
  ┌──────────────────────────────────────────┐
  │ Reply from the editors · 20 Dec          │
  │ Added as a sub-problem, focused on the   │
  │ trade in conflict minerals …             │
  │ → Cut off the money that funds armed …   │
  └──────────────────────────────────────────┘
└ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ┘
```

The badge reads **Added** or **Not added**. The link, when present, uses the
target page's current title. Resolved suggestions are ordered newest
resolution first.

The abuse check still decides visibility: suggestions folded away
(`collapsed`) or `refused` never show, resolved or not. (They can still be
resolved, so the author gets the email.)

### Comments

A resolved comment shows the same reply block beneath its text, before its
replies, in the discussion and in the comment preview on the page. It does
not count as a reply in reply counts, and it isn't a comment: it can't be
replied to, hearted or deleted.

### Email

One email to the author per resolution, from the site's normal sender:

- **Subject:** "Your suggestion on Reduce war and violent conflict" (or "Your
  comment on …").
- **Body:** their suggestion's title (or the comment's first 200
  characters), the outcome, the reply, the link, and a link back to the
  page.
- **Unsubscribe:** it honours the existing "email me about replies"
  preference (Rob's decision): someone who has turned that off is not
  emailed, and the footer's unsubscribe link is the replies one.

## How it works

### The seed file

`seed/resolutions.ts` exports a list:

```ts
resolution({
  suggestion: "730cd15c-1221-4c08-9e6c-e5b63db4620e", // or comment: "…"
  outcome: "added", // or "not_added"
  reply: "Added as a sub-problem, focused on …",
  links: [problemLink("cut-off-war-financing")], // optional; problemLink or orgLink, any number
}),
```

- Links name problems or organizations by slug, as a list shown under the
  reply (no links inside the reply text: it stays plain). Links are `seed/graph.test.ts`-style
  validation fails the tests if the slug isn't in the seed graph. Rendering
  resolves the slug to the page's current title and URL, so renames (via
  `seed/renames.ts`) keep working.
- Each entry is keyed by the production row's id. An unknown id is a
  mistake (mistyped or stale) and **blocks the sync**, failing the deploy
  like other blocked changes; otherwise the member would silently never get
  a reply. This is safe everywhere: only production builds and `pnpm
  content:sync` (against `DATABASE_URL`) run the sync; local mode loads the
  seed graph without it, and gets demo resolutions from `seed/demo/`
  instead. *(Builder-check call.)* In local mode the demo data
  (`seed/demo/suggestions.ts`) gets a demo resolution or two so the UI can
  be seen and tested.

### Storage

A new `resolutions` table, one row per resolved suggestion or comment:

- `suggestion_id` or `comment_id` (exactly one; unique; cascade on delete)
- `outcome` (`added` | `not_added`), `reply`, `links` (jsonb list of
  `{ kind: "problem" | "organization", slug }`)
- `resolved_at` — when the sync first created it; shown as the reply's date
- `deployment_id` — the Vercel deployment whose build synced it
- `emailed_at` — null until the author has been emailed
- `published_at` — null until a later production deploy has synced (see
  below)

**Not shown before it's live.** The sync writes to the database while the
previous deployment is still serving, and the discussion reads the database
live. So a resolution shows only when `published_at` is set **or**
`deployment_id` equals the running deployment's `VERCEL_DEPLOYMENT_ID`
(which is also set during that deployment's build, so its pages include
it). The old deployment shows nothing new; the new one shows everything.
Every production sync, even one with no other changes, sets
`published_at` on every row from an earlier deployment (they were live on it, or, if its build failed, this deploy
carries them anyway), so they stay visible on every later deployment.
*(Builder-check call.)*

A suggestion is open if it has no resolution. The suggestions table's old
`status`, `review_note` and `reviewed_at` columns are no longer used, but
are dropped in a later deploy: the deployment still serving during this
one's build, and any rollback target, still read them. All three production
suggestions are `pending` with no notes, so nothing is lost.

### The sync

`seed/sync.ts` gains resolutions:

- **New entry** → insert, with `resolved_at = now` and `deployment_id =
  VERCEL_DEPLOYMENT_ID`.
- **Changed reply, outcome or link** → update in place; keeps `resolved_at`
  and `emailed_at`, so a wording fix doesn't send a second email.
- **Removed entry** → delete the row: the suggestion is open again. (If it
  is added back later, the member is emailed again; accepted, as it's rare.)
- **Unknown id** → blocks the sync (see above).

It shows in `pnpm content:sync`'s dry run like other changes.

### Sending the emails

There is no scheduled job (Rob's decision). An editor sends them by hand:

```bash
pnpm suggestions notify            # lists who would be emailed, sends nothing
pnpm suggestions notify --send     # sends them
```

- **Where it runs:** on the live site, at `POST /api/admin/notify`, which
  checks `Authorization: Bearer <ADMIN_API_SECRET>`. The local command only
  calls it, so sending needs one secret in `.env` rather than the email keys.
- **What it sends:** one email per member, covering every resolution of
  theirs with `emailed_at` null, then sets `emailed_at` on all of them.
- **Turned-off reply emails:** those authors are skipped, and their row is
  marked handled (`emailed_at` set) so they don't get an old email if they
  turn reply emails back on later. The dry run lists them separately.
- **When to run it:** after a deploy that added replies is live. Running it
  earlier would send emails pointing at pages that aren't live yet; that's
  the editor's job to avoid, and `docs/reviewing-suggestions.md` and
  `AGENTS.md` tell the agent to suggest running it once the deploy is live.
- **What it needs:** like `list`, it runs against the production database
  (`DATABASE_URL`), and it also needs the email settings
  (`RESEND_API_KEY`, `EMAIL_FROM`) and the site's address for links.

### The command line

`pnpm suggestions list` stays, showing each suggestion's resolution if it
has one (`--status open|resolved|all`). `notify` is new (above). `approve`, `reject` and `reopen`
go: resolving now happens in `seed/resolutions.ts`.
`docs/reviewing-suggestions.md` is rewritten for the new flow: the agent
drafts content and resolutions in one change; Rob reviews and merges; the
deploy publishes them; then the agent suggests `pnpm suggestions notify`.

## The first batch of content (same pull request)

- **War page** (`war-and-violent-conflict`), two new sub-problems, each
  sourced, 3 stars, with organizations:
  - *Cut the flow of weapons to wars* — Arms Trade Treaty enforcement,
    illicit transfers. Control Arms, Conflict Armament Research, Small Arms
    Survey.
  - *Cut off the money that funds armed groups* — conflict minerals and
    other resource revenue. Global Witness, The Sentry, IPIS.
  - The page then has 7 sub-problems, the limit.
- **Expand opportunity** (`expand-opportunity`): a new sub-problem on making
  the world accessible to disabled people, sourced, for Silas's comment.
- **Resolutions:**
  - ilse's "profit incentive" → added, linking the weapons sub-problem.
  - ilse's "political economy" → added, linking the financing sub-problem.
  - ilse's "enforce international law" → not added: the map stays neutral on
    disputed political questions (which courts' rulings to treat as
    authoritative, which states to hold to account for particular wars);
    points to the weapons sub-problem and to
    `strengthen-institutions-and-governance`.
  - Silas's comment → added, linking the accessibility sub-problem.
  - Reply wording to be drafted with the content and approved by Rob before
    merge.

## Left to the builder

- Exact component structure and styling, within the sketch above.
- Email copy beyond the outline above.
- Migration details, including dropping the old suggestion columns.
- Test coverage: sync (insert / update without re-email / delete / unknown
  id, `published_at` on the next sync), the notify command (dry run, send,
skipping turned-off authors, never sending twice), page rendering of open and resolved
  together, the comment reply block, and an end-to-end check in local mode.

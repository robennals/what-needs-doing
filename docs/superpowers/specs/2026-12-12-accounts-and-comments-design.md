# Accounts, Comments and Follows — Design

**Summary.** People sign in with an email and a PIN, then choose a name and,
if they like, a profile photo. Signed-in people can comment on any problem
page or organization page, in nested Reddit-style threads. Claude Haiku
checks each comment before it shows: severe abuse is refused, mild abuse is
folded away behind a "show hidden comment" line. People get an email when
someone replies to them, and can follow (heart) a problem or organization to
get at most one email a day about new comments there.

This is part of v1 (see the [main design](2026-12-10-what-needs-doing-design.md)),
and it creates the first accounts. Later work on member-made content
(suggestions, "I'm working on this", the review queue) builds on these
accounts.

Items marked **[builder's call]** were decided by Claude and are open to
Rob's correction; everything else Rob decided.

## Intent

The main design always had a discussion section on each problem. Comments
only work if people find out someone answered them; otherwise they post once
and never come back. Reply emails and the daily follow email are what make
the comments section a conversation. This replaces the main design's
non-goal "notifications, email digests".

## Goals

- Sign in with an email and a 6-digit PIN sent through Resend. In local
  development, the PIN is shown on screen instead of emailed.
- First sign-in asks for a display name (required) and a profile photo
  (optional). Both can be changed later.
- A comments section on every problem page and every organization page:
  fully nested; at every level (top-level comments, and the replies under any
  one comment), siblings are shown newest first.
- Every new comment is checked by Claude Haiku before it is saved as visible:
  - **Severe** (threats, slurs, harassment, spam, illegal content…):
    refused. The poster sees why and the comment is not shown to anyone.
  - **Mild** (rude, insulting, off-topic flame…): saved but collapsed. Other
    readers see a line "Show hidden comment" (or "Show N hidden comments"
    when several hidden siblings are next to each other); clicking expands
    them. Replies to a hidden comment are hidden along with it.
  - **Fine:** shown normally.
- An email to a comment's author whenever someone else replies to it,
  unless the reply was refused.
- A heart on every problem and organization page. Following sends at most
  one email a day listing new comments on everything followed. Later, that
  same email will also report new sub-problems and organizations; the design
  should leave room for other kinds of item in it.
- Anyone can read comments without signing in.

## Non-goals (this round)

- Google sign-in (the main design's other sign-in method). Better Auth makes
  it a small later addition.
- Profile pages, "I'm working on this" / "Interested", suggestions, the
  editor review queue, editors hiding comments by hand.
- Comment voting or sorting by anything other than time.
- Rich text. Comments are plain text; line breaks are kept and URLs become
  links. [builder's call]
- Place-tagged comments (places don't exist yet).

## Anti-goals

- Making the static problem pages slow. Pages stay pre-built; comment data
  loads separately.
- Emailing people things they didn't ask for, or without a way to stop it.
  Every email has a one-click unsubscribe link.
- Showing abusive text to anyone except its author, in the page or in an
  email.

## Approaches (decided)

How sign-in is built:

- **A. Better Auth with its email-OTP plugin and Drizzle adapter. Chosen.**
  The library generates and checks PINs, limits attempts, keeps sessions in
  a cookie and stores users in our Postgres. We supply only the function
  that sends the PIN. Google sign-in can be added later.
- B. Hand-written PIN and session tables. Exactly fitted, but it is security
  code we would own, and the kind of bespoke code Rob pushes back on.
- C. A hosted service (Clerk). Users would live outside our database, it
  sends its own emails rather than Resend's, and its screens are harder to
  match to the site.

Other choices [builder's calls, accepted by Rob without objection]:

- Comments and the heart are loaded by client components after the
  pre-built page renders (the pages use `revalidate = 60`).
- The abuse check runs inline when posting (about a second's wait), so a
  refusal is reported at once.
- The daily email is a Vercel Schedule calling a protected route.
- Profile photos are stored in Vercel Blob.

## Accounts

- **Library:** Better Auth, `emailOTP` plugin, `drizzleAdapter` with
  `provider: "pg"` over our existing Drizzle `Db`. Its tables (`user`,
  `session`, `account`, `verification`) live in `src/db/schema.ts` and come
  in through a normal Drizzle migration, so PGlite and Neon both get them.
- **Neon over HTTP has no interactive transactions.** The builder must check
  that Better Auth works without them (its Drizzle adapter has a
  `transaction` option) and cover sign-in with a test against PGlite.
- **PIN:** 6 digits, expires after 10 minutes, 5 wrong tries then a new PIN
  is needed. [builder's call; Better Auth's defaults are fine if close]
- **Local mode:** all the no-keys shortcuts in this doc (PIN on screen,
  stubbed abuse check, photos as data URLs, emails logged to the console)
  switch on only when there is **no `DATABASE_URL`**, i.e. when the app is
  running on its own throwaway in-memory database. Keying them to the
  database rather than to `VERCEL_ENV` means a preview deployment pointed at
  real data can never show a real member's PIN on screen or let comments
  skip the check. With `DATABASE_URL` set, a missing key is an error at the
  point it's needed (requesting a PIN, posting, uploading). [builder's call]
- **Local PIN display:** in local mode, requesting a PIN returns it to the
  browser, which shows it on the PIN screen ("Development: your PIN is
  123456").
- **Preview deployments:** sign-in must work on preview URLs. Better Auth's
  base URL comes from `BETTER_AUTH_URL` when set, otherwise from Vercel's
  deployment URL, and the trusted origins include the current deployment.
  [builder's call]
- **New users:** Better Auth requires `user.name`; new users start with an
  empty name. While the name is empty, the account is incomplete: after
  signing in, the person is sent to a "Choose your name" step (name, optional
  photo) and can't comment until it's done.
- **Account settings page** (`/account`): change name and photo, turn reply
  emails and the daily email on or off, sign out.
- **Header:** "Sign in" link when signed out; the person's photo (or
  initial) linking to `/account` when signed in. Signing in returns you to
  the page you started from.
- **Names and photos are checked too.** A new or changed name goes through
  the same Haiku check as comments; a new photo goes through it as an image
  (Haiku reads images). Anything not `fine` is refused with the reason, since
  a name or photo shows beside every comment and in other people's emails
  and can't be collapsed. Same fail-closed and local-stub behaviour as
  comments. [builder's call]
- **Photos:** JPEG/PNG/WebP up to 2 MB, uploaded through a server action to
  Vercel Blob; the URL goes in `user.image`. Locally, without
  `BLOB_READ_WRITE_TOKEN`, the photo is stored as a data URL in `user.image`
  instead. [builder's call] Shown as a small circle; resizing is not needed
  (rendered with a fixed size; `next/image` if the Blob host is allowed).
- **Local data is temporary:** locally the database is in-memory PGlite, so
  accounts and comments vanish when the dev server restarts. That's
  acceptable.
- **One-click test accounts (local mode only):** the in-memory database is
  seeded with about four demo accounts (name + generated avatar). The sign-in
  screen lists them; one click signs you in, no PIN. Email-and-PIN still
  works on the same screen (PIN shown on screen) so that flow can be tested.
  The one-click endpoint refuses to run when `DATABASE_URL` is set.
- **Demo comments (local mode only):** the in-memory database also gets a
  set of demo comment threads, from the demo accounts, on a handful of
  topics (a few problems and one organization), including nesting deep
  enough to show "Continue thread", an edited comment, a collapsed comment
  and a deleted-with-replies comment. Lives in seed files next to the graph,
  loaded only by the in-memory database, never by `pnpm seed`.

## Comments

### Data

`comments` table [builder's call on exact columns]:

- `id`, `createdAt`
- target: `problemId` or `organizationId` (exactly one set; check
  constraint), both `on delete cascade`
- `parentId` (null for top level), referencing `comments.id`
- `authorId` → `user.id`
- `body` text, 1–5,000 characters
- `moderation`: enum `visible` | `collapsed` | `refused`
- `moderationReason`: short text from the check, shown only to the author
- `deletedAt`: set when the author deletes it
- `editedAt`: set when the author edits it

Refused comments are stored (with their reason) for tuning the check later
but are never returned to anyone except in an admin query.
[builder's call: storing them rather than discarding]

Seeding upserts problems and organizations by slug, so re-running `pnpm
seed` keeps comments.

### Reading

- `GET` route (or server action) returns all non-refused comments for a
  target with author name and photo; the client builds the tree. At this
  scale there's no paging. [builder's call]
- Each level sorted newest first.
- A deleted comment with no visible replies disappears; one with replies
  shows as "[deleted]" with no author, keeping its replies.
- Collapsed comments are returned with a flag; the client renders runs of
  adjacent collapsed siblings as one "Show N hidden comments" line. The
  author of a collapsed comment sees it open, with the note "Only you can
  see this — it was hidden because: <reason>".
- After posting, the new comment appears immediately in place (no full
  reload).

### What people see (Substack-like)

Comments should broadly feel like Substack's, in this site's existing
card-and-pill look (stone palette, the topic's theme colour for accents).

- **On the topic page: a comment preview.** A "Discussion" section shows the
  comment count, a "Write a comment…" box (clicking it opens the full
  discussion with the box focused), and the 2–3 newest top-level comments
  cut to about two lines each, with their reply counts, then "See all N
  comments →". Clicking anywhere in a preview opens the full discussion.
  With no comments: "Start the discussion". [builder's call on counts]
- **Full discussion page:** `/p/[slug]/comments` and `/o/[slug]/comments`.
  Topic title (linking back to the topic) and heart at the top, the comment
  box, then the full nested threads, each level newest first.
- **Comment style:** avatar and name on one line with a relative time
  ("2h") and "edited" if edited; the text below; a quiet row of actions
  (Reply, Edit and Delete on your own, Share copies a link to the comment).
  Thin thread lines on the left for nesting, not boxes.
- **Deep threads move to a sub-screen.** After 3 levels of indentation, a
  "Continue thread →" link replaces the deeper replies and opens
  `/p/[slug]/comments/[commentId]`, which shows that comment as the root
  with its replies, and a link back up the thread. [builder's call on 3]
- Reply emails and "Share" links go to the comment on the full page
  (or its sub-screen when it is that deep), scrolled to and highlighted.

### Posting

1. Signed out? Clicking "Add a comment" or "Reply" goes to sign-in and comes
   back.
2. The server action checks: signed in, name set, body length, target and
   parent exist (and the parent is on the same target), and a rate limit
   (e.g. 10 comments per 10 minutes per person). [builder's call on numbers]
3. The abuse check (below) returns `fine`, `mild` or `severe` with a reason.
4. Save with `moderation` = `visible` / `collapsed` / `refused`.
5. Refused: the form keeps the text and shows "This comment wasn't posted:
   <reason>". Collapsed: posted, and the author sees the note above.
6. If visible and it's a reply to someone else's comment, send the reply
   email (below). The email is sent after the response, using Next's
   `after()`, so posting doesn't wait on Resend.

### Editing and deleting

- Authors can edit their own comments. The new text goes through the abuse
  check again: `severe` refuses the edit and keeps the old text; `mild`
  collapses the comment; `fine` makes it visible. Edited comments show
  "edited". No reply email for edits.
- Authors can delete their own comments (with a confirm).

## Abuse check

- Model: Claude Haiku (`claude-haiku-5-5`) through the Anthropic API with
  structured output: `{ verdict: "fine" | "mild" | "severe", reason: string }`.
  The reason is one short sentence written to the poster.
- The prompt gets the comment, the topic title, and the text of the comment
  being replied to (for context), with a short written policy defining
  mild and severe. Disagreement, strong opinions and criticism of
  organizations are fine; the check is for abuse, not viewpoint. The policy
  lives in one file so Rob can tune it.
- If the API call fails or times out (after one retry), the comment is not
  posted and the person is asked to try again. [builder's call: fail closed]
- In local mode (no `DATABASE_URL`), every comment is `fine`,
  so local development works with no keys. A comment body containing
  `[[test:mild]]` or `[[test:severe]]` forces that verdict when the check is
  stubbed, so tests and local runs can exercise all three paths.
  [builder's call]

## Following

- `follows` table: `userId`, `problemId` or `organizationId` (exactly one),
  `createdAt`; unique per user and target.
- Heart button beside the page title on problem and organization pages:
  outline when not following, filled when following, with a tooltip/label
  "Follow — get a daily email about new comments". Signed out, clicking it
  goes to sign-in and comes back. It does not show a follower count.
  [builder's call]
- Posting a comment does not auto-follow. [builder's call]

## Emails

All sent through Resend from one sender address (env var), plain and short,
with a link to the page and a one-click unsubscribe link (a signed token,
no sign-in needed) that turns off that kind of email. Settings on `/account`
turn them back on. Email bodies are rendered from simple templates
in our code. [builder's call: no email template library]

### Reply email

- Sent when a `visible` comment replies to a comment by someone else, if the
  parent author has reply emails on.
- Collapsed replies don't send an email, so hidden text never reaches an
  inbox. [builder's call: reading "non-rejected" as "shown normally"]
- Contents: who replied, on which page, the parent comment (short excerpt),
  the reply, a link straight to the reply on the page.

### Daily email

- A Vercel Schedule runs once a day (about 16:00 UTC), in production only,
  and calls a route protected by a shared secret (`CRON_SECRET`-style).
  [builder's call on time]
- For each person with the daily email on and at least one follow: gather
  visible comments on followed pages created since the last daily email sent
  to them (or since they followed, if later), excluding their own. Skip
  people with nothing new.
- Group by page: page title, number of new comments, up to three short
  excerpts with author names, and a link.
- Record the time sent per person (`user.digestSentAt`) so a re-run or
  retry doesn't send twice, and so each email covers exactly the period
  since the last one.
- Structure the gathering step as a list of "sections" per page, so new
  sub-problems and new organizations can be added as more section kinds
  later.

## Configuration

New environment variables, documented in the README:

- `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`
- `RESEND_API_KEY`, `EMAIL_FROM`
- `ANTHROPIC_API_KEY`
- `BLOB_READ_WRITE_TOKEN`
- `CRON_SECRET`

With none of them set and no `DATABASE_URL`, `pnpm dev` still works end to end (PIN on screen,
every comment fine unless forced, photos as data URLs, emails logged to
the server console instead of sent).

## Testing

- Unit (Vitest, PGlite): sign-in with PIN; comment tree building and
  sibling ordering; collapsed runs; deleted-with-replies; who receives a
  reply email; digest gathering (since-last-sent, excludes own, skips empty);
  unsubscribe tokens.
- E2E (Playwright): sign in with the on-screen PIN, set a name, post a
  comment, reply, see a forced-mild comment collapsed for another user and
  open for its author, see a forced-severe comment refused, heart a page.

## Left to the builder

- Exact schema details, route and component names.
- Rate-limit numbers, PIN rules within the ranges above.
- The moderation prompt wording (Rob reviews it).
- Visual details within the site's existing card-and-pill look.

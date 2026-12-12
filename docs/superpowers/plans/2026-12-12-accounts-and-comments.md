# Accounts, Comments and Follows Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Email-and-PIN accounts, Substack-style nested comments with Haiku abuse checks, reply emails, and hearts with a daily email, on problem and organization pages.

**Architecture:** Better Auth (email-OTP plugin, Drizzle adapter) owns users and sessions in our Postgres. Comments and follows are our own Drizzle tables. Topic pages stay pre-built; the comment preview, heart and header account chip are client components that fetch `/api/discussion`. The full discussion pages are dynamic server pages with client interactivity through server actions. Moderation, email and photo storage each sit behind one module that switches to a local stub when there is no `DATABASE_URL`.

**Tech Stack:** Next.js 16 App Router, Drizzle (PGlite locally / Neon), better-auth 1.7, @anthropic-ai/sdk 1.20 (`claude-haiku-5-5`, structured output via `zodOutputFormat`), resend 6, @vercel/blob 2, zod 4, Vitest, Playwright.

**Spec:** [docs/superpowers/specs/2026-12-12-accounts-and-comments-design.md](../specs/2026-12-12-accounts-and-comments-design.md)

## Global Constraints

- Local mode = `!process.env.DATABASE_URL`. Every stub (PIN on screen, test accounts, demo comments, moderation stub, console email, data-URL photos) is gated on local mode only, never on `VERCEL_ENV`.
- With `DATABASE_URL` set, a missing key throws where it's needed (PIN request, posting, upload, sending email).
- Model id: `claude-haiku-5-5`.
- PIN: 6 digits, 10-minute expiry (`expiresIn: 600`), 5 attempts (`allowedAttempts: 5`).
- Comment body: 1–5,000 characters after trimming. Rate limit: 10 comments per 10 minutes per user.
- Display name: 1–50 characters after trimming. Photo: JPEG/PNG/WebP, ≤ 2 MB.
- Nesting on a discussion page: 3 levels of indentation below the page's root, then "Continue thread →".
- Sibling order everywhere: newest first.
- Copy fixed by the spec: "Show hidden comment" / "Show N hidden comments"; "Only you can see this — it was hidden because: <reason>"; "This comment wasn't posted: <reason>"; "[deleted]"; "edited"; "Continue thread →"; "See all N comments →"; "Start the discussion".
- Run tests and builds through `heavy run --`.

## Review Focus

1. **A signed-in person with no name yet** opens a discussion and tries to reply — expect to be sent to `/welcome` and returned, not a server error. (Test in Task 6.)
2. **Reply to a comment that was deleted or collapsed meanwhile** — replying to a deleted comment is refused with a clear message; replying under a collapsed one is allowed but sends no email. (Test in Task 6.)
3. **Editing a comment into something severe** — old text stays, edit refused, `editedAt` unchanged. (Test in Task 6.)
4. **Daily email run twice the same day** (retry or duplicate delivery) — second run sends nothing. (Test in Task 8.)
5. **Unsubscribe link with a tampered token** — rejected, preference unchanged. (Test in Task 7.)

---

### Task 1: Schema, local mode, and migration

**Files:**
- Modify: `src/db/schema.ts`
- Create: `src/env.ts`, `drizzle/0002_*.sql` (generated)
- Test: `src/db/schema.test.ts` (extend)

**Interfaces:**
- Produces: tables `user`, `session`, `account`, `verification`, `rateLimit` (Better Auth shapes, text ids, camelCase column names as Better Auth expects); `user` extra columns `replyEmails boolean default true`, `digestEmails boolean default true`, `digestSentAt timestamptz null`.
- Produces: enum `comment_moderation` = `visible | collapsed | refused`; table `comments { id uuid, problemId uuid?, organizationId uuid?, parentId uuid?, authorId text, body text, moderation, moderationReason text?, createdAt, editedAt?, deletedAt? }` with check exactly one target set, FK cascades, index on (problemId), (organizationId), (parentId), (authorId, createdAt).
- Produces: table `follows { id uuid, userId text, problemId uuid?, organizationId uuid?, createdAt }`, check exactly one target, unique (userId, problemId), unique (userId, organizationId).
- Produces: `isLocalMode(): boolean` and `requireEnv(name: string): string` (throws `${name} must be set`) in `src/env.ts`.

- [ ] Step 1: Failing tests: inserting a comment with both or neither target fails; inserting two follows for the same user+problem fails; `isLocalMode()` true without `DATABASE_URL`.
- [ ] Step 2: Run `heavy run -- pnpm test src/db` → FAIL.
- [ ] Step 3: Add tables; `pnpm db:generate`.
- [ ] Step 4: Run tests → PASS.
- [ ] Step 5: Commit.

### Task 2: Better Auth server and client, PIN sign-in

**Files:**
- Create: `src/auth/auth.ts`, `src/auth/client.ts`, `src/auth/session.ts`, `src/auth/devPins.ts`, `app/api/auth/[...all]/route.ts`
- Create: `src/email/send.ts`
- Test: `src/auth/auth.test.ts`

**Interfaces:**
- Produces: `createAuth(db: Db)` → Better Auth instance (emailOTP + `nextCookies()`; `rateLimit.storage: "database"`; `user.additionalFields` for the three columns with `input: false`); `getAuth(): Promise<Auth>` memoised over `getDb()`.
- Produces: `sendEmail(msg: { to: string; subject: string; text: string; html: string; headers?: Record<string,string> }): Promise<void>` — Resend when local mode is off (requires `RESEND_API_KEY`, `EMAIL_FROM`), else `console.info` of subject/to/text.
- Produces: `takeDevPin(email: string): string | undefined` — the PIN callback stores PINs in a module map in local mode.
- Produces: `getCurrentUser(): Promise<CurrentUser | null>` where `CurrentUser = { id: string; name: string; email: string; image: string | null; replyEmails: boolean; digestEmails: boolean }`.

- [ ] Step 1: Failing test against PGlite: `auth.api.sendVerificationOTP({ body: { email, type: "sign-in" } })` then `auth.api.signInEmailOTP({ body: { email, otp: takeDevPin(email) } })` returns a user with `name === ""`; a wrong PIN throws.
- [ ] Step 2: Run → FAIL. Step 3: Implement. Step 4: Run → PASS. Step 5: Commit.

### Task 3: Moderation

**Files:**
- Create: `src/moderation/policy.ts`, `src/moderation/check.ts`
- Test: `src/moderation/check.test.ts`

**Interfaces:**
- Produces: `type Verdict = { verdict: "fine" | "mild" | "severe"; reason: string }`.
- Produces: `checkComment(input: { body: string; topicTitle: string; replyingTo?: string }): Promise<Verdict>`; `checkName(name: string): Promise<Verdict>`; `checkPhoto(bytes: Buffer, mediaType: "image/jpeg" | "image/png" | "image/webp"): Promise<Verdict>`.
- Local mode: returns `fine` unless the text contains `[[test:mild]]` / `[[test:severe]]`. Otherwise `client.messages.parse` with `zodOutputFormat`, `max_tokens: 1024`, one retry, then throws `ModerationUnavailableError`.

- [ ] Steps: tests for the stub verdicts and for the policy prompt including the topic and replied-to text (prompt builder `buildCommentPrompt` is a pure function); implement; commit.

### Task 4: Comment tree and queries

**Files:**
- Create: `src/comments/tree.ts`, `src/comments/queries.ts`, `src/comments/target.ts`
- Test: `src/comments/tree.test.ts`, `src/comments/queries.test.ts`

**Interfaces:**
- Produces: `type TargetRef = { kind: "problem" | "organization"; slug: string }`; `resolveTarget(db, ref): Promise<{ kind; id: string; slug: string; title: string; href: string } | null>`.
- Produces: `type CommentView = { id; parentId: string | null; author: { id; name; image } | null /* null when deleted */; body: string /* "" when deleted */; createdAt: string; editedAt: string | null; hidden: boolean /* collapsed and viewer isn't author */; hiddenReason: string | null /* only for author */; mine: boolean; replyCount: number /* all visible descendants */ ; children: CommentView[] }`.
- Produces: `buildTree(rows: CommentRow[], viewerId: string | null): CommentView[]` — newest first per level; drops deleted leaves recursively; marks hidden; hides descendants of hidden (they stay as children so they expand with it).
- Produces: `groupHidden(nodes: CommentView[]): Array<{ type: "comment"; node } | { type: "hidden"; nodes: CommentView[] }>` — runs of adjacent hidden siblings.
- Produces: `getDiscussion(db, targetId: { problemId?: string; organizationId?: string }, viewerId): Promise<CommentView[]>`; `getSubtree(tree, commentId): { node: CommentView; ancestors: CommentView[] } | null`; `getPreview(db, target, viewerId): Promise<{ count: number; latest: CommentView[] /* ≤3 top-level, not hidden */ }>`.

- [ ] Steps: tests for ordering, deleted leaf vs deleted with replies, refused never returned, hidden-for-others/open-for-author, grouping runs, preview count excludes refused/hidden/deleted; implement; commit.

### Task 5: Demo accounts and demo comments (local only)

**Files:**
- Create: `seed/demo/accounts.ts`, `seed/demo/comments.ts`, `seed/demo/seedDemo.ts`
- Modify: `src/db/client.ts` (`openSeededMemoryDb` calls `seedDemo`)
- Test: `seed/demo/seedDemo.test.ts`

**Interfaces:**
- Produces: `DEMO_ACCOUNTS: { email: string; name: string }[]` (4 accounts, `@example.com`); `seedDemo(db, graph)` inserting users and threads on 3 problems + 1 organization, including depth ≥ 5, one edited, one `[[test:mild]]`-style collapsed (stored directly as collapsed), one deleted with replies.
- [ ] Steps: test that seeding works on a fresh seeded db and every demo comment's target exists; implement; commit.

### Task 6: Comment, follow and profile server actions

**Files:**
- Create: `src/comments/actions.ts`, `src/follows/actions.ts`, `src/follows/queries.ts`, `src/auth/actions.ts`, `src/photos/store.ts`, `src/comments/notify.ts`
- Test: `src/comments/service.test.ts` (tests the db-level service functions the actions wrap)

**Interfaces:**
- Produces (pure-ish services taking `db` and `user`, so they're testable): `postCommentFor(db, user, input: { target: TargetRef; parentId?: string; body: string }): Promise<PostResult>`; `editCommentFor(db, user, id, body)`; `deleteCommentFor(db, user, id)`; `PostResult = { ok: true; comment: CommentView; notify?: ReplyNotice } | { ok: false; error: string; needs?: "sign-in" | "name" }`.
- Produces server actions wrapping them with `getCurrentUser()` and `after(() => sendReplyEmail(...))`: `postComment`, `editComment`, `deleteComment`, `toggleFollow(target): Promise<{ following: boolean } | { needs: "sign-in" }>`, `requestPin(email)`, `verifyPin(email, pin)`, `signInAsDemo(email)`, `saveProfile(formData)`, `saveEmailPrefs(prefs)`, `signOut()`.
- Produces: `storePhoto(file: File): Promise<string>` (Blob `put` with `access: "public"`, or data URL in local mode).
- Produces: `replyNoticeFor(db, comment): Promise<ReplyNotice | null>` — parent author, not self, `replyEmails` on, reply visible.
- [ ] Steps: tests for Review Focus 1–3, rate limit, severe refused stored as refused, mild stored collapsed, reply notice rules; implement; commit.

### Task 7: Emails, unsubscribe

**Files:**
- Create: `src/email/templates.ts`, `src/email/unsubscribe.ts`, `app/unsubscribe/route.ts`
- Test: `src/email/email.test.ts`

**Interfaces:**
- Produces: `unsubscribeToken(userId, kind: "reply" | "digest"): string` (HMAC-SHA256 with `BETTER_AUTH_SECRET`, base64url `userId.kind.sig`); `readUnsubscribeToken(token): { userId; kind } | null`.
- Produces: `replyEmail(notice, baseUrl): EmailMessage`; `digestEmail(digest, baseUrl): EmailMessage`. Both include `List-Unsubscribe` and `List-Unsubscribe-Post` headers.
- [ ] Steps: tests for token round trip and Review Focus 5; template contains link to `#c-<id>`; implement; commit.

### Task 8: Daily digest

**Files:**
- Create: `src/digest/gather.ts`, `app/api/digest/route.ts`, `vercel.json`
- Test: `src/digest/gather.test.ts`

**Interfaces:**
- Produces: `gatherDigests(db, now: Date): Promise<Digest[]>` where `Digest = { user; sections: DigestSection[] }`, `DigestSection = { kind: "comments"; target: { title; href }; count: number; excerpts: { author: string; text: string }[] }`; `sendDigests(db, now)` sends and sets `digestSentAt = now` per user.
- Since = max(`digestSentAt`, follow.createdAt), excludes own comments and non-visible/deleted.
- Route: `GET /api/digest` requires `Authorization: Bearer ${CRON_SECRET}`; `vercel.json` `schedules.daily-digest = { schedule: "0 16 * * *", path: "/api/digest", requestMethod: "GET" }`.
- [ ] Steps: tests for since-window, excludes own, skips empty, Review Focus 4; implement; commit.

### Task 9: Sign-in, welcome and account pages, header chip

**Files:**
- Create: `app/sign-in/page.tsx`, `src/ui/auth/SignInForm.tsx`, `app/welcome/page.tsx`, `app/account/page.tsx`, `src/ui/auth/ProfileForm.tsx`, `src/ui/auth/AccountChip.tsx`, `src/ui/Avatar.tsx`
- Modify: `app/layout.tsx`
- Behaviour: `?next=` return path (must start with `/`). Sign-in screen: demo-account buttons (local mode only), email → PIN steps, dev PIN banner. After PIN: no name → `/welcome?next=…`. Avatar shows image or coloured initial.
- [ ] Steps: implement; verified by the E2E in Task 11; commit.

### Task 10: Comment preview, heart, discussion pages

**Files:**
- Create: `app/api/discussion/route.ts` (GET `kind`, `slug` → `{ preview, viewer, following }`, `cache: no-store`)
- Create: `src/ui/comments/CommentPreview.tsx`, `HeartButton.tsx`, `Discussion.tsx`, `CommentNode.tsx`, `CommentForm.tsx`, `CommentBody.tsx` (linkify + line breaks), `RelativeTime.tsx`, `DiscussionPage.tsx` (server)
- Create: `app/p/[slug]/comments/page.tsx`, `app/p/[slug]/comments/[commentId]/page.tsx`, `app/o/[slug]/comments/page.tsx`, `app/o/[slug]/comments/[commentId]/page.tsx`
- Modify: `app/p/[slug]/page.tsx`, `app/o/[slug]/page.tsx` (heart beside title, preview section at bottom)
- Behaviour: as in the spec's "What people see". Optimistic insert of the returned comment; `#c-<id>` scroll and highlight; share copies the URL.
- [ ] Steps: implement; commit.

### Task 11: E2E, README, final checks

**Files:**
- Create: `e2e/comments.spec.ts`
- Modify: `README.md`
- E2E: demo sign-in; post; reply; forced-mild collapsed for another user, open for its author; forced-severe refused; edit shows "edited"; heart toggles; continue-thread link on a demo deep thread; PIN flow with on-screen PIN.
- [ ] Steps: `heavy run -- pnpm test`, `heavy run -- pnpm e2e`, `heavy run -- npx tsc --noEmit`; commit.

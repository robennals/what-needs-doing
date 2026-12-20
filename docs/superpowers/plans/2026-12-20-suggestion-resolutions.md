# Suggestion Resolutions Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Editors answer members' suggestions (and comments) with a public reply written in `seed/resolutions.ts`, shipped by the deploy, shown on the page, and emailed by `pnpm suggestions notify --send`.

**Architecture:** A new `resolutions` table, filled by the deploy's content sync from `seed/resolutions.ts`. Reads attach a resolution to suggestions and comments only once it is live (`published_at` set, or synced by the running deployment). A CLI command emails unemailed resolutions. The existing suggestion review columns and `approve`/`reject`/`reopen` commands go.

**Tech Stack:** Next.js 16 App Router, Drizzle ORM (Neon / PGlite), Vitest, Playwright, Resend.

**Spec:** `docs/superpowers/specs/2026-12-20-suggestion-resolutions-design.md`

## Global Constraints

- Rejected ("not added") suggestions show their full text, exactly like added ones.
- Fold-out label: "Show N suggestions from members", N = open + resolved; open listed first, resolved after under a "Resolved" heading, newest resolution first.
- Badges: **Added** / **Not added**. Reply block heading: "Reply from the editors · <date>".
- Collapsed or refused suggestions never show, resolved or not.
- Emails honour `user.replyEmails`; skipped authors are marked handled (`emailed_at` set), never emailed later.
- A reply wording change never triggers a second email.
- An unknown suggestion/comment id in `seed/resolutions.ts` blocks the sync.
- Every expensive command runs through `heavy run --` (tests, typecheck, build, e2e).
- No scheduled job; no admin UI.

## Review Focus

1. **Resolution synced but deploy not yet live** — old deployment and the per-visitor discussion API must not show it. Test in Task 3 (`isLive` false for another deployment's unpublished row).
2. **Resolution link to a page later renamed or removed** — must render the current title, and silently drop a link whose page is gone rather than crash. Test in Task 3.
3. **Resolution on a collapsed suggestion** — still not shown on the page, but still emailed. Tests in Tasks 3 and 4.
4. **Running `notify --send` twice** — second run sends nothing. Test in Task 4.
5. **Resolution on a deleted comment** — the comment shows "[deleted]" only while it has replies; the reply block must not resurrect its text. Test in Task 3.

---

### Task 1: The `resolutions` table

**Files:**
- Modify: `src/db/schema.ts` (add enum + table after `suggestions`; drop `status`, `reviewNote`, `reviewedAt`, `suggestionStatus` enum, `SuggestionStatus` type, `suggestions_status` index)
- Create: `drizzle/0008_resolutions.sql` (via `pnpm db:generate`)
- Test: `src/db/schema.test.ts`

**Interfaces:**
- Produces:
  - `resolutionOutcome = pgEnum("resolution_outcome", ["added", "not_added"])`, `type ResolutionOutcome`
  - `type ResolutionLink = { kind: "problem" | "organization"; slug: string }`
  - `resolutions` table: `id uuid pk`, `suggestionId uuid → suggestions.id (cascade, unique, nullable)`, `commentId uuid → comments.id (cascade, unique, nullable)`, `outcome`, `reply text not null`, `links jsonb $type<ResolutionLink[]> not null default []`, `resolvedAt timestamptz not null default now`, `deploymentId text nullable`, `publishedAt timestamptz nullable`, `emailedAt timestamptz nullable`; check `resolutions_one_target`: `num_nonnulls(suggestion_id, comment_id) = 1`.

- [ ] **Step 1:** Run `pnpm install` (outside the sandbox if it fails with EPERM under `node_modules/`).
- [ ] **Step 2: Failing test** `it("stores one resolution per suggestion or comment")`: insert a resolution for a suggestion; expect a second for the same suggestion to reject; expect one with both `suggestionId` and `commentId` to reject; expect one with neither to reject.
- [ ] **Step 3:** `heavy run -- pnpm vitest run src/db/schema.test.ts` → FAIL (`resolutions` not exported).
- [ ] **Step 4:** Edit the schema; run `pnpm db:generate --name resolutions`; check the SQL creates the table and drops the three suggestion columns, the index and the enum.
- [ ] **Step 5:** Fix compile errors from the dropped columns only by deleting `reviewSuggestion`, `reopenSuggestion` and their tests, and replacing `status` filters in `getPageSuggestions` / `listForReview` with no filter for now (Task 3 rewrites them). `heavy run -- pnpm vitest run src/db src/suggestions` → PASS.
- [ ] **Step 6: Commit** "Add the resolutions table and drop suggestion review columns".

### Task 2: `seed/resolutions.ts` and its validation

**Files:**
- Create: `seed/resolutions.ts`, `seed/resolutions.test.ts`

**Interfaces:**
- Produces (in `seed/resolutions.ts`):
  - `type SeedResolution = { suggestion?: string; comment?: string; outcome: ResolutionOutcome; reply: string; links?: ResolutionLink[] }`
  - `resolution(r: SeedResolution): SeedResolution` (identity, for typing)
  - `problemLink(slug: string): ResolutionLink`, `orgLink(slug: string): ResolutionLink`
  - `validateResolutions(list: SeedResolution[], graph: SeedGraph): string[]` — error lines
  - `export const resolutions: SeedResolution[] = []` (filled in Task 7)

- [ ] **Step 1: Failing tests** in `seed/resolutions.test.ts`:
  - `validateResolutions` returns an error for: neither or both of `suggestion`/`comment`; an id that isn't a UUID; the same id twice; an empty reply; a problem link slug not in the graph; an org link slug not in the graph.
  - `it("the real resolutions are valid")`: `expect(validateResolutions(resolutions, seedGraph)).toEqual([])`.
- [ ] **Step 2:** `heavy run -- pnpm vitest run seed/resolutions.test.ts` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Same command → PASS.
- [ ] **Step 5: Commit** "Add seed/resolutions.ts with validation".

### Task 3: Sync and live reads

**Files:**
- Create: `seed/syncResolutions.ts`, `seed/syncResolutions.test.ts`, `src/resolutions/queries.ts`, `src/resolutions/queries.test.ts`
- Modify: `seed/syncCli.ts` (`runContentSync`), `seed/deployBuild.ts`, `src/suggestions/service.ts`, `src/comments/tree.ts`, `src/comments/queries.ts`, their tests

**Interfaces:**
- Consumes: Task 1 table, Task 2 `SeedResolution`, `validateResolutions`.
- Produces:
  - `planResolutionSync(db: Db, list: SeedResolution[]): Promise<ResolutionPlan>` where `ResolutionPlan = { added: string[]; changed: string[]; removed: string[]; blocked: string[] }` (lines like `resolution for suggestion <id>`; unknown id → `blocked`).
  - `syncResolutions(db: Db, list: SeedResolution[], deploymentId: string | null, now?: Date): Promise<ResolutionPlan>` — throws if blocked; inserts new (`deploymentId`, `resolvedAt = now`); updates outcome/reply/links in place (keeps `resolvedAt`, `emailedAt`, `deploymentId`); deletes removed; then sets `publishedAt = now` on every row with `publishedAt` null and `deploymentId IS DISTINCT FROM` the given id.
  - `runContentSync(db, apply, log?, graph?, renames?, list = resolutions, deploymentId = process.env.VERCEL_DEPLOYMENT_ID ?? null)` — prints both plans; any blocked line from either refuses before writing; applies both.
  - In `src/resolutions/queries.ts`:
    - `type ResolutionView = { outcome: ResolutionOutcome; reply: string; resolvedAt: string; links: { href: string; title: string }[] }`
    - `isLive(deploymentId = process.env.VERCEL_DEPLOYMENT_ID ?? null): SQL` — `published_at IS NOT NULL OR deployment_id = <id>` (just the first part when id is null)
    - `liveResolutions(db: Db, by: { suggestionIds?: string[]; commentIds?: string[] }): Promise<Map<string, ResolutionView>>` keyed by suggestion or comment id; links resolved to `/p/<slug>` or `/o/<slug>` with the page's current title, dropping links whose page is gone.
  - `SuggestionView` gains `resolution: ResolutionView | null`. `getPageSuggestions` returns open (oldest first) then resolved (newest `resolvedAt` first), visible moderation only.
  - `CommentView` gains `resolution: ResolutionView | null`; `buildTree(rows, viewerId, resolutions = new Map())` sets it, and `null` on deleted comments. `getDiscussion`/`getPreview` load it.
  - `SuggestionForReview` loses `status`/`reviewNote`/`reviewedAt`, gains `resolution: ResolutionView | null` (any, live or not, for the CLI: use a non-live variant `allResolutions`). `listForReview(db, which: "open" | "resolved" | "all" = "open")`.

- [ ] **Step 1: Failing sync tests** (`seed/syncResolutions.test.ts`, using `createTestDb`, `addProblem`, `addUser`):
  - a new entry inserts with the deployment id; an unknown suggestion id blocks and writes nothing; a changed reply updates without touching `emailedAt`/`resolvedAt`; a removed entry deletes the row; a second sync with deployment `d2` sets `publishedAt` on `d1`'s rows but not its own.
- [ ] **Step 2: Failing read tests** (`src/resolutions/queries.test.ts` and existing service/tree tests):
  - unpublished row from deployment `d1` is invisible when running as `d2` and visible as `d1`; visible to anyone once published.
  - a link to a renamed problem shows its current title; a link to a deleted problem is dropped.
  - `getPageSuggestions` orders open then resolved; a resolved collapsed suggestion is not returned.
  - `buildTree` attaches a resolution to a comment and gives `null` for a deleted one.
- [ ] **Step 3:** `heavy run -- pnpm vitest run seed src/resolutions src/suggestions src/comments` → new tests FAIL.
- [ ] **Step 4:** Implement; `seed/deployBuild.ts` needs no change beyond `runContentSync` reading `VERCEL_DEPLOYMENT_ID` by default.
- [ ] **Step 5:** Same command → PASS; then `heavy run -- pnpm test` → PASS.
- [ ] **Step 6: Commit** "Sync resolutions at deploy and show them once live".

### Task 4: `pnpm suggestions` list and notify

**Files:**
- Create: `src/resolutions/notify.ts`, `src/resolutions/notify.test.ts`
- Modify: `src/suggestions/cli.ts`, `src/suggestions/cli.test.ts`, `src/email/templates.ts`, `src/email/email.test.ts`, `src/email/admin.ts` (the "Review it with" line → "Reply in seed/resolutions.ts: see docs/reviewing-suggestions.md.")

**Interfaces:**
- Produces:
  - `type PendingNotice = { resolutionId: string; to: { id: string; email: string; name: string; replyEmails: boolean }; about: { kind: "suggestion"; title: string } | { kind: "comment"; excerpt: string }; page: { title: string; href: string }; resolution: ResolutionView }`
  - `pendingNotices(db: Db): Promise<PendingNotice[]>` — every resolution with `emailedAt` null (live or not), including collapsed suggestions.
  - `sendNotices(db: Db, baseUrl: string, send = sendEmail, now = new Date()): Promise<{ sent: string[]; skipped: string[] }>` — emails those with `replyEmails`, marks every one `emailedAt = now`.
  - `resolutionEmail(n: PendingNotice, baseUrl: string): EmailMessage` — subject `Your suggestion on <page title>` / `Your comment on <page title>`; body: what they wrote (title or 200-char excerpt), "Added"/"Not added", the reply, each link as absolute URL, button "See the page"; footer `footer(baseUrl, to.id, "reply")`.
  - CLI usage:
    ```
    pnpm suggestions list [--status open|resolved|all] [--json]
    pnpm suggestions notify [--send]   email members about new replies (after the deploy is live)
    ```
    `notify` without `--send` prints "Would email N:" and "Would skip M (reply emails turned off):" lines (`name <email> — page`), sends nothing.

- [ ] **Step 1: Failing tests:** `notify.test.ts` — sends to an author with reply emails on and marks them; skips and marks one with them off; a second `sendNotices` sends nothing; a collapsed suggestion's author is still emailed; a comment's author gets "Your comment on …". `email.test.ts` — `resolutionEmail` subject and that the body contains the reply, "Not added", and the absolute link. `cli.test.ts` — `notify` dry run prints both lists and sends nothing; `approve` now prints usage and exits 1; `list --status resolved` shows the reply.
- [ ] **Step 2:** `heavy run -- pnpm vitest run src/resolutions src/suggestions src/email` → FAIL.
- [ ] **Step 3:** Implement. `scripts/suggestions.ts` passes `siteUrl()` and real `sendEmail` through `runSuggestionsCommand(db, args, print, { baseUrl, send })`.
- [ ] **Step 4:** Same command → PASS.
- [ ] **Step 5: Commit** "Add pnpm suggestions notify".

### Task 5: Page and comment UI, demo data, e2e

**Files:**
- Create: `src/ui/resolutions/ResolutionReply.tsx`
- Modify: `src/ui/suggestions/Suggestions.tsx`, `src/ui/comments/CommentNode.tsx`, `src/ui/comments/CommentPreview.tsx` (if it renders comment bodies itself), `seed/demo/suggestions.ts`, `seed/demo/seedDemo.ts`, `seed/demo/comments.ts`, `e2e/suggestions.spec.ts`, `e2e/comments.spec.ts`

**Interfaces:**
- Consumes: `ResolutionView`, `SuggestionView.resolution`, `CommentView.resolution`.
- Produces: `ResolutionReply({ resolution }: { resolution: ResolutionView })` — bordered solid box, heading "Reply from the editors · <date>", reply text (`whitespace-pre-line`), links as `→ <title>` with Next `Link`; `data-testid="resolution-reply"`.
- Demo data: `DemoSuggestion` gains `resolved?: { outcome: ResolutionOutcome; reply: string; links?: ResolutionLink[]; ago: number }`; add one resolved "added" and one "not_added" suggestion on `loneliness`, and a resolved comment in an existing demo thread. `seedDemo` inserts them with `publishedAt` set.

- [ ] **Step 1: Failing e2e** (`e2e/suggestions.spec.ts`): on `/p/loneliness`, the toggle reads "Show 4 suggestions from members"; after opening, open cards come before the "Resolved" heading; a resolved card shows "Not added", its full body, and a `resolution-reply`. `e2e/comments.spec.ts`: the resolved demo comment shows a `resolution-reply` whose link navigates to its page.
- [ ] **Step 2:** `heavy run -- pnpm e2e e2e/suggestions.spec.ts e2e/comments.spec.ts` → FAIL.
- [ ] **Step 3:** Implement. Resolved cards keep the dashed style of suggestions, badge "Added" (emerald) / "Not added" (stone); the "Yours, waiting for review" label only on open cards; the "not yet reviewed" line only above the open list. In `CommentNode`, the reply block goes after the body, before the action row; it isn't counted in `replyCount`.
- [ ] **Step 4:** Same command → PASS; `heavy run -- pnpm e2e e2e/accessibility.spec.ts` → PASS (badge contrast).
- [ ] **Step 5: Commit** "Show resolved suggestions and editor replies".

### Task 6: Docs

**Files:** Modify `docs/reviewing-suggestions.md`, `AGENTS.md`, `README.md` (the "You review them from the command line" sentence).

- [ ] **Step 1:** Rewrite `docs/reviewing-suggestions.md` around the new flow: list → check against map → draft content **and** a `resolution(...)` per suggestion or comment in one change → Rob approves the reply wording and merges → deploy → `pnpm suggestions notify` (dry run) then `--send`. Say what notify needs: `DATABASE_URL`, `RESEND_API_KEY`, `EMAIL_FROM`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` (pull with `vercel env pull`). Rejections: write why, in the map's neutral voice, as if to the member; they're public.
- [ ] **Step 2:** Add to `AGENTS.md` under "Writing map content": "When a merged change adds entries to `seed/resolutions.ts`, once its production deploy is live, suggest running `pnpm suggestions notify` (then `--send`) to email the members."
- [ ] **Step 3: Commit** "Document replying to suggestions".

### Task 7: The first batch of content and replies

**Files:** Modify `seed/areas/human-suffering.ts`, `seed/areas/opportunity.ts`, `seed/resolutions.ts`.

- [ ] **Step 1:** Add, following the README's Seed content rules and the existing `problem`/`link`/`score`/`nonprofit`/`works` patterns, with sources checked to say what they're cited for:
  - `cut-the-flow-of-weapons-to-wars` under `war-and-violent-conflict`, 3 stars; organizations Control Arms, Conflict Armament Research, Small Arms Survey.
  - `cut-off-war-financing` ("Cut off the money that funds armed groups") under `war-and-violent-conflict`, 3 stars; Global Witness, The Sentry, IPIS.
  - An accessibility sub-problem under `expand-opportunity` (title chosen once sources are read), with organizations.
- [ ] **Step 2:** Add four resolutions: ilse `7433ed11-…` → added, link weapons; `730cd15c-…` → added, link financing; `39b1287a-…` → not added, links weapons + `strengthen-institutions-and-governance`; Silas's comment (look up its id read-only in production) → added, link the accessibility page.
- [ ] **Step 3:** `heavy run -- pnpm test` → PASS (graph limits: both parents end at 7 sub-problems). `pnpm check-links` on the new URLs → none broken.
- [ ] **Step 4:** Dry-run the sync against production read-only is not possible (`content:sync` without `--yes` only reads): run `pnpm content:sync` with production `DATABASE_URL` and check the plan shows the 3 problems, links, orgs and 4 resolutions, and nothing blocked.
- [ ] **Step 5: Commit** "Add war-financing, arms-flow and accessibility problems with replies". Show Rob the four replies' wording before the PR is marked ready.

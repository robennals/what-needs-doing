# First Cut: Top Two Levels Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A browsable website showing the top-level goals and their direct sub-problems, with severity and priority scores, smooth animated navigation between problem pages.

**Architecture:** Next.js App Router renders a home page (unranked goal grid) and one page per problem at `/p/[slug]`. Data lives in Postgres via Drizzle ORM: Neon when `DATABASE_URL` is set, otherwise an embedded PGlite database (local dev and tests), so the app runs before a Neon database exists. Problem pages are statically generated and prefetched by `next/link`, and a View Transition morphs the clicked pill into the next page's title.

**Tech Stack:** Next.js 16, React 19, TypeScript, Tailwind CSS 4, Drizzle ORM + drizzle-kit, `@neondatabase/serverless`, `@electric-sql/pglite`, Vitest, Playwright, pnpm.

**Spec:** `docs/superpowers/specs/2026-12-10-what-needs-doing-design.md`

## Global Constraints

- Scores are whole numbers 1–5 (severity on problems, priority on links).
- Generic labels where a problem has no key: 1 minor, 2 modest, 3 significant, 4 major, 5 critical.
- Top-level goals are shown with no implied ranking (alphabetical grid, no numbers).
- Links are global and always visible; sub-problems ranked by priority (desc), suggested items after official ones.
- Suggested items: dashed border, muted color, "suggested" label.
- Every expensive local command (install excluded) runs through `heavy run --` / `heavy serve --`.
- Out of scope for this cut: places, sign-in, people/organizations, comments, suggestion UI, editor queue. The schema must not block adding places later (score tables get a nullable `place_id` when places arrive; nothing assumes one score per link forever).

## Review Focus

- **Unknown slug** → `/p/does-not-exist` shows a 404 page, not a crash. (Task 4 e2e)
- **Problem with several parents** (a meta problem such as Better human cooperation) → its page lists every parent with that link's own priority. (Task 2 query test, Task 4 e2e)
- **Problem with no score yet** → page renders with "not yet rated" instead of a blank or NaN badge. (Task 2 test)
- **Goal with no sub-problems** → shows an empty-state line, not an empty box. (Task 4 render)
- **Reduced-motion users** → transitions are disabled under `prefers-reduced-motion`. (Task 4 CSS)

---

### Task 1: Scaffold app, database layer, schema

**Files:**
- Create: Next.js app at repo root (`app/`, `package.json`, `tsconfig.json`, Tailwind config via `app/globals.css`), `vitest.config.ts`
- Create: `src/db/schema.ts`, `src/db/client.ts`, `drizzle.config.ts`, `drizzle/` (generated migrations)
- Test: `src/db/schema.test.ts`

**Interfaces:**
- Produces:
  - Tables: `problems(id uuid pk, slug text unique, title text, summary text, description text, is_goal bool, is_meta bool, status 'official'|'suggested'|'rejected', priority_key jsonb null /* {1..5: string} */, created_at)`;
    `links(id uuid pk, parent_id → problems, child_id → problems, status, unique(parent_id, child_id))`;
    `severity_scores(id, problem_id, score int check 1..5, justification text, sources jsonb /* {title,url}[] */, status, created_at)`;
    `priority_scores(id, link_id, score int check 1..5, justification, sources, status, created_at)`.
  - `type Db` and `getDb(): Promise<Db>` in `src/db/client.ts` — Neon HTTP driver if `process.env.DATABASE_URL`, else PGlite at `.pglite/` (gitignored), migrations applied on first PGlite open.
  - `createTestDb(): Promise<Db>` — fresh in-memory PGlite with migrations applied.

- [ ] **Step 1:** Scaffold with `pnpm create next-app` (TypeScript, Tailwind, App Router, no src-dir for `app/`, ESLint), add deps listed in Tech Stack, add `.pglite/` to `.gitignore`.
- [ ] **Step 2: Failing test** `schema.test.ts`: `createTestDb()` then insert a problem and a link; inserting a severity score of 6 throws; inserting a duplicate (parent, child) link throws.
- [ ] **Step 3:** Run `heavy run -- pnpm vitest run` → FAIL (module missing).
- [ ] **Step 4:** Implement schema, client, `drizzle-kit generate`.
- [ ] **Step 5:** Run tests → PASS; `heavy run -- pnpm build` → succeeds.
- [ ] **Step 6:** Commit.

### Task 2: Graph queries

**Files:**
- Create: `src/graph/queries.ts`, `src/graph/scores.ts`
- Test: `src/graph/queries.test.ts`, `src/graph/scores.test.ts`

**Interfaces:**
- Consumes: `Db`, tables from Task 1.
- Produces:
  - `type ProblemCard = { slug; title; summary; isGoal; isMeta; status; severity: number | null }`
  - `type LinkedCard = ProblemCard & { priority: number | null; linkStatus }`
  - `getGoals(db): Promise<ProblemCard[]>` — official goals, alphabetical.
  - `getProblemPage(db, slug): Promise<null | { problem: ProblemCard & { description; priorityKey }; parents: LinkedCard[]; children: LinkedCard[]; severityJustification; severitySources }>` — rejected items excluded; children sorted official-first, then priority desc (null last), then title.
  - `getAllSlugs(db): Promise<string[]>` (non-rejected).
  - `scoreLabel(score: number, key?: Record<number,string> | null): string` — key text if present, else generic label.
- Current score = latest official score row (by `created_at`) for that problem/link.

- [ ] **Step 1: Failing tests:** goals alphabetical and exclude non-goals; children ordering (official 4, official 2, suggested 5 → [4, 2, suggested 5]); meta problem with two parents returns both with their own priorities; newer official score wins over older; problem with no score → `severity: null`; unknown slug → `null`; `scoreLabel(3)` → "significant", `scoreLabel(5, {5: "removes an extinction pathway"})` → that text.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run → PASS. Commit.

### Task 3: Seed content (two levels)

**Files:**
- Create: `seed/graph.ts` (data), `seed/run.ts` (script, `pnpm seed`), `src/graph/validate.ts`
- Test: `seed/graph.test.ts`

**Interfaces:**
- Produces: `type SeedProblem = { slug; title; summary; description; isGoal?; isMeta?; severity?: { score; justification; sources } ; priorityKey? }`, `type SeedLink = { parent; child; priority: { score; justification; sources } }`, `seedGraph: { problems: SeedProblem[]; links: SeedLink[] }`, `validateGraph(g): string[]` (errors), `seedDb(db, g)` (idempotent upsert by slug), and `pnpm seed` running it on `getDb()`.
- Content: 8 goals — Reduce Existential Risk, Prevent Human Suffering, Improve Human Flourishing, Protect the Natural World, Reduce Animal Suffering, Advance Knowledge, Strengthen Institutions & Governance, Expand Opportunity. Each with 4–7 sub-problems with real severity/priority justifications and sources. At least two meta problems (Better human cooperation, Better collective decision-making) linked to ≥3 goals each. Goals don't get priority (no parent). All official.

- [ ] **Step 1: Failing test:** `validateGraph(seedGraph)` returns `[]`; validation catches: unknown slug in a link, duplicate slug, score outside 1–5, a cycle; `seedDb` twice on a test db yields the same row counts.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement + write content. **Step 4:** PASS. Commit.

### Task 4: Pages, look, and transitions

**Files:**
- Create: `app/page.tsx` (home), `app/p/[slug]/page.tsx`, `app/p/[slug]/not-found.tsx`, `src/ui/ProblemPill.tsx`, `src/ui/ScoreBadge.tsx`, `src/ui/SubProblemCard.tsx`, `src/ui/colors.ts`
- Test: `e2e/browse.spec.ts`, `playwright.config.ts`

**Interfaces:**
- Consumes: `getGoals`, `getProblemPage`, `getAllSlugs`, `scoreLabel`.
- Each goal gets a fixed color in `colors.ts` (`goalColor(slug)`); sub-problems inherit the color of their first parent goal; meta problems use a distinct purple.
- Problem page sections: "Helps solve" pills (with this problem's priority for each parent), title + severity badge, summary/description, ranked sub-problem cards (priority badge, severity), severity justification + sources.
- Transitions: enable `experimental.viewTransition` and React `<ViewTransition name={`problem-${slug}`}>` around pill/card titles and the page title, so the clicked element morphs into the heading; respect `prefers-reduced-motion`.
- Pages statically generated (`generateStaticParams` from `getAllSlugs`, `dynamicParams = true`, `revalidate = 60`) so `next/link` prefetch makes navigation instant.

- [ ] **Step 1: Failing e2e test:** home shows 8 goal cards; clicking "Reduce Existential Risk" goes to `/p/reduce-existential-risk` with sub-problems in priority order; clicking "Better human cooperation" shows ≥3 "Helps solve" pills; `/p/nope` returns 404 text.
- [ ] **Step 2:** Run `heavy run -- pnpm playwright test` → FAIL.
- [ ] **Step 3:** Implement pages and components.
- [ ] **Step 4:** Run → PASS; `heavy run -- pnpm build` clean; screenshot home + a problem page for review. Commit.

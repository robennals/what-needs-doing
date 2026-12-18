# What Needs Doing — Design

**Summary.** A public website that maps the world's important problems as a
graph. It runs from a few top-level goals ("Reduce Existential Risk",
"Prevent Human Suffering") down through sub-problems that would help solve
them. Each problem shows how big it is, which sub-problems matter most, who
(people and organizations) is working on it, and a public discussion. Anyone
can propose additions; an editor (Rob, later a pool) approves them before
they look official. Problems can be viewed through a place ("in San
Francisco"), which surfaces place-specific estimates, sources and comments.

Items marked **[builder's call]** were decided by Claude during design and are
open to Rob's correction; everything else Rob decided.

## Intent

People who aren't sure what to do with their lives want to know which
problems are worth working on and who else is on them. 80,000 Hours does this
for a small set of priority causes; this does it broadly, so that *any*
worthwhile piece of work — including small or local work — can be traced up
the graph to the bigger thing it serves. The feeling to create: "what I do is
linked into the broader meaning."

## Goals

- Browse from top-level goals down to concrete problems, and from any problem
  up to the goals it serves.
- See, for each problem: how important each sub-problem is to it, ranked, people and
  organizations working on it, sources, and discussion.
- Let anyone sign in, tag themselves as *working on* or *interested in* a
  problem, add organizations, comment, and propose new content.
- Keep the map trustworthy: proposals are visible but visually secondary until
  an editor approves them.
- View everything through a geographic scope.
- Navigation feels very fast and smooth.

## Non-goals (v1)

- A zoomable visual graph map of the whole network. Rob finds these hard to
  use even when pretty. (Not ruled out forever, but not planned.)
- Organization logins or organization-managed pages.
- Messaging between users, notifications, email digests.
- Voting/averaging on estimates — estimates are human judgments approved by
  editors, not crowd aggregates.

## Anti-goals

- Narrowing to a few "approved causes" the way 80k does. Breadth is the point.
- Making unapproved content look as authoritative as approved content.
- Pages that feel slow or janky to move between.

## Core concepts

### Problems and links

- A **problem** has a title, short summary, longer description, and sources.
- A **link** says "child problem would significantly contribute to solving
  parent problem". The graph is a DAG: a problem can have many parents
  (cycles are rejected).
- **Top-level goals** are problems with no parents, flagged as goals. Initial
  set ~8, e.g. Reduce Existential Risk, Prevent Human Suffering, Improve Human
  Flourishing, Protect the Natural World, Advance Knowledge, Strengthen
  Institutions & Governance, Reduce Animal Suffering, Expand Opportunity.
  [builder's call on exact list; Rob reviews the seed]
- **Meta problems** (e.g. "Better human cooperation") are ordinary problems
  that link into many parents. An editor-set `is_meta` flag gives them a
  distinct color and a "helps many problems" badge. [builder's call]

### Priority and evidence

- **Priority** (on a link) is the only score: "how much would solving this
  sub-problem help solve this particular parent?" Whole numbers 1–5, with a
  written explanation and sources. It ranks sub-problems. A problem with
  several parents has one priority per parent — "Better human cooperation"
  can be 4 for Reduce Existential Risk and 3 for Prevent Human Suffering.
  Can have place overrides.
- Problems have **no score of their own**. How bad a problem is shows up in
  its description and evidence, and in the priority its parents give it.
- Each problem can have a **magnitude**: one factual line on how big it is
  ("~600,000 deaths a year"), shown as a tag on its cards and, with a link to
  its source when it has one, on its own page. It is a figure in the
  problem's own units, not a score, so it is never compared across problems.
- Shown as **stars with the explanation beside them**, never labelled
  "priority".
- It is a human judgment that converts across incomparable units.
- **Evidence** (on a problem): real-unit stats (value + unit + source, e.g.
  "1.3M deaths/yr", "~8k unhoused people in San Francisco"), optionally
  place-tagged. A problem can have **any number** of evidence items active
  at once; they support priorities but rank nothing.
- **Top-level goals** have no priority (no parent) and are shown **without
  any implied ranking** — people will disagree about which matters most.
- What a number means depends on the parent problem, so there is no single
  global key. A problem can **optionally** carry a key saying what each
  level means for its sub-problems (e.g. for Reduce Existential Risk,
  "5 = could remove a major extinction pathway"); it shows when hovering
  the stars. Without one, the levels read as generic labels: 1 minor,
  2 modest, 3 significant, 4 major, 5 critical. [builder's call on the
  generic labels]
- Approving a new priority for the same link and place **replaces** the old
  official one, which is kept as viewable history. Proposed alternatives
  show side by side. (Evidence items don't replace each other.)

### Places

- Places form a tree: World → country → region/state → city. Seeded from a
  public gazetteer (all countries, first-level regions, cities over ~500k);
  editors can add more. [builder's call on dataset/depth]
- A place is a **scope applied to a problem**, not a separate problem.
  "Homelessness in San Francisco" is the Homelessness page with scope = San
  Francisco. URL: `/p/homelessness?in=san-francisco` (or `/p/homelessness/in/san-francisco`
  — builder's call).
- **Links are always global and always visible**, in every scope — so people
  don't ask for a sub-problem to be added when it's already there. What
  varies by place is the link's **priority**: "Reform building permits" can
  be 8 under Homelessness globally and 1 in Africa.
- These can be tagged with a place: priority, evidence,
  sources, comments, and involvements (working/interested).
- **Resolution rule:** in scope X, the headline priority is the
  official score for the most specific place that is X or an ancestor of X. More
  specific overrides less specific.
- **The UI always lets you see all scores**: the headline shows the winning
  one with its place ("★ in Africa"), and an expander lists every score
  (all places, official and proposed).
- Sub-problem ranking uses the resolved priority for the current scope, so
  low-priority links sink to the bottom but never disappear.
- Content lists (comments, sources, evidence, people) in scope X show items
  tagged X or a descendant of X first, then ancestors, then global — closest
  first. [builder's call on exact ordering]
- With no scope selected, the view is World.

### People and organizations

- **Users** sign in with Google or email magic link. Profile: name, optional
  bio, optional avatar.
- **Involvement**: a user marks themselves *working on* or *interested in* a
  problem, with an optional place and an optional free-text note on what they
  are doing. Doesn't need approval.
- **Organizations**: name, website, short description. Any signed-in user can
  add an organization and tag it as working on a problem (with place and
  note). Organizations have no logins. We seed some ourselves.
- A user can say which organization they're with on an involvement.
  [builder's call]
- **People counts roll up**: cards show people directly on a problem and,
  separately, everyone on it or any problem below it, each person counted
  once ("214 directly · 3.1k across sub-problems"). Only official links
  count. [builder's call]

### Proposals and editors

- Roles: `member` (default) and `editor`. Rob is the only editor at launch;
  adding editors = granting the role.
- **Members can only comment, suggest problems, and suggest links.**
  They cannot edit anything. (They can also tag themselves as working on or
  interested in a problem, and add an organization as working on one, as
  described above.)
- When suggesting a link, a member can include a suggested priority and
  reason; it shows as proposed alongside the link. Otherwise priority,
  evidence and descriptions are set by editors; members argue for
  changes in comments. [builder's call]
- Suggested problems, links, and new organizations are **visible to everyone
  immediately** but visually secondary: dashed border, muted color,
  "suggested" label, ranked after official items.
- Editors approve or reject from a **review queue**. Rejected items are hidden
  from normal views but kept (with reason) for history.
- Editors' own additions and edits are official immediately.
- **Merging and deleting are editor-only.** Members point out duplicates in
  comments. A merge moves involvements, comments, scores and evidence onto
  the surviving problem and redirects the old URL. [builder's call]
- Comments, involvements, and source attachments on comments don't need
  approval; editors can hide abusive content. [builder's call]

## What people see

Clean, colorful, card-and-pill style (from the mockup "C" look), page-based
navigation (mockup "A" structure).

- **Home:** top-level goals as large colored cards in an unranked grid with counts of people
  working; a place picker ("Show me what needs doing in…"); search.
- **Problem page** (top to bottom):
  - "Helps solve" row: parent problems as colored pills, each with stars
    for this problem's priority for that parent.
  - Title, key evidence figure (if any), scope selector, *I'm working on
    this* / *Interested* buttons.
  - Sub-problems: ranked by priority in current scope (cards show stars and
    the explanation, and a count of people), proposed ones dashed at the end; "Propose a sub-problem".
  - Who's working on it: people and organizations with their notes, filterable
    by place.
  - Why it matters: for each parent, the stars, explanation and sources —
    all places, official and proposed.
  - Discussion: threaded comments, optionally place-tagged.
- **Organization page:** description, website, problems it works on.
- **Profile page:** what the person is working on / interested in.
- **Editor review queue.**
- Mobile-friendly throughout.

### Navigation feel

- Moving between problems is client-side with an animated transition: the
  clicked pill/card morphs into the new page's heading.
- Neighboring problems (parents and children of the current page) are
  preloaded so the next page renders immediately; remaining detail (comments
  etc.) streams in after.
- Every page is also server-rendered at a stable URL so links share and
  search engines index.

## Approaches (decided)

Considered:

- **A. Next.js (App Router) on Vercel, Postgres on Neon.** Server rendering
  for shareable/indexable pages, client transitions + prefetch for the smooth
  feel. **Chosen.**
- B. Single-page React app + Supabase. Slightly easier transitions but pages
  invisible to search and link previews — bad for a site meant to be found and
  shared.
- C. React Router framework mode. Roughly equivalent to A, smaller ecosystem.

Database: **Neon** (Rob's standard). Sign-in: Google + email magic link.
[builder's call on auth library, ORM, animation library]

## Seed content

An initial map drafted with AI and reviewed by Rob before launch: ~8 goals,
~150 problems, ~50 real organizations, with priorities, evidence, explanations and
sources, all official. Stored as version-controlled seed files so it can be
reviewed as a diff. [builder's call on format]

## Left to the builder

- Library choices (auth, ORM, animation, testing).
- Exact schema, URL scheme for scope, slug rules.
- Place dataset and depth.
- Comment threading depth and formatting (plain text or light markdown).
- Search implementation (Postgres full-text is fine at this size).
- Visual design details within the "clean, colorful, pills and cards" brief.

# Third level, organizations and current effort — Design

**Summary.** Make the site useful to a first round of visitors before logins
exist. The changes, in order:
- **A third level of problems**, so each problem shows concrete things that would help.
- **Real organizations working on each problem**, which we pick ourselves and link to.
- **A rough figure for the money and people already going into each problem**,
  so the site can point out problems that get far less than their importance deserves.

Builds on the first cut (top two levels); the main design is
[2026-12-10-what-needs-doing-design.md](2026-12-10-what-needs-doing-design.md).

## Why

The site is for people deciding what to work on. Two levels are too abstract
to act on: "Make advanced AI safe" doesn't tell you what to do on Monday. To
act, a visitor needs:
- **something concrete enough to work on**: the third level;
- **someone already doing it** whom they could join, fund or learn from: organizations;
- **a sense of where an extra person or dollar counts most**: under-served problems.

## Goals

- **Third level.** Every second-level problem, including the two meta
  problems, gets 2–4 sub-problems of its own, each with stars, an explanation
  and sources, like the level above. Where one sub-problem clearly helps
  several parents, it is linked to all of them rather than duplicated.
- **Organizations.** Each problem below the goals lists the organizations
  doing significant work on it, nonprofits and companies alike, each with a
  one-line note on what they do there. Each organization has its own page on
  the site.
- **Current effort.** Each problem below the goals has, where we can estimate
  it, money spent per year and full-time people working on it, with the year,
  an explanation of what was counted, and sources.
- **Under-served highlighting.** A problem is marked under-served for a
  parent when its stars are high but its funding is small compared with a
  less important sibling (rule below). It shows on the card, on the
  problem's own page, and on a new page listing every under-served problem.

## Non-goals (this round)

- User-submitted organizations or estimates, logins, comments, places,
  deployment. All still in the main design.
- Precise figures. Estimates are order-of-magnitude, shown rounded and marked
  as rough.

## Anti-goals

- **Made-up precision or invented sources.** A rough figure with a real
  source beats a precise one without. Every URL must resolve.
- **Comparing unrelated things.** "AI safety gets less money than housing"
  says nothing, because the stars on different parents use different scales.

## Current effort

- **What counts:** money spent each year, and people working full-time,
  *aimed directly at this problem*, from all sources (governments,
  philanthropy, companies). Climate change counts clean-energy investment
  aimed at cutting emissions. AI safety counts safety research and
  governance work, not AI development.
- **Stored per problem,** not per link: the effort is the same whichever
  parent you reach it from. The newest official estimate is current, as with
  priority scores, so revisions keep their history.
- Money and people are each optional; an estimate needs at least one.
- **Shown plainly** as `$200M a year · 1,000 people`, rounded to 1–2
  significant figures, with no "≈" or "currently".
- **Every figure is marked cited or a rough guess.**
  - Cited means its sources contain the figure, or the parts it's added up
    from. Its mark is a solid "cited" label.
  - A rough guess has no source. Its mark is a dashed "rough guess" label,
    and the page says there's no source yet.
  - A source that doesn't contain the number is never cited.

## The under-served rule

Stars only compare sub-problems **of the same parent**, so the comparison
stays among siblings.

- Under parent P, sub-problem C is **under-served** when some sibling S has
  **fewer stars than C** but **at least 10× C's money per year**. If either
  lacks a money figure, people are compared instead. With neither, no
  comparison is made.
- The explanation names the starkest such sibling. For example: "Gets about
  1/1,000 of the money going to *Limit climate change*, which matters less
  for *Reduce Existential Risk*."
- The ratio is rounded to one significant figure.
- **Where it shows:**
  - an "Under-served" badge on the sub-problem card on P's page;
  - the same explanation in C's "Why it matters" card for P;
  - a page at `/under-served`, linked from the header, listing every
    (parent, sub-problem) pair, starkest ratio first.

Approaches considered for "under-served given magnitude":

- **A. Compare siblings (chosen).** Stars are only meaningful within one
  parent, and the explanation it produces is concrete and checkable.
- **B. Global money tiers against stars** (for example, 5 stars but under
  $10M counts as under-served). It's simpler, but it compares across
  parents whose stars mean different things. Every AI-safety sub-problem
  would look under-served next to anything in global health.
- **C. A hand-set "neglectedness" score.** It's more judgment to maintain,
  it ignores the estimates you asked for, and it's a second score when the
  design deliberately has one.

## Organizations

- **The problem must not be broader than the organization's work on it.**
  List an organization on the most specific problem that matches what it
  does. In practice that means problems with no sub-problems of their own:
  Habitat for Humanity belongs on "Upgrade informal settlements", the
  specific approach it takes, not on the broad "Make housing affordable".
- **The organization may be broader than the problem,** as long as it puts
  significant effort into it. Tesla counts on electric vehicles and SpaceX on
  getting people to other planets, though both do much else. A minor side
  line doesn't count: J-PAL's work touches collective decision-making only as
  a small detail of its work on poverty.
- **A problem that is only an organization's method doesn't count.** J-PAL
  evaluates programmes in order to reduce poverty, so it belongs on "Find out
  which anti-poverty programmes work", not on "Base policy on evidence of
  what works".
- **A broad problem's page shows the organizations working on each of its
  sub-problems,** grouped under each one.
- **A specific problem may list no organizations.** Its page then says that we haven't
  found an organization working on it yet, which is useful to know too.
- **Stored:** name, kind, website and a one-line summary of the organization. Per
  problem, a one-line note on what it does for that problem.
- **Each organization is a non-profit, a for-profit, a funder or government,**
  shown as a tag on its card and above its name on its page.
  - **Government** is any government agency or intergovernmental body: UN
    agencies, development banks, and public funders such as the NIH.
  - **Funder** goes by what it does, not its legal form: its main way of
    working on the problem is paying others to. Foundations and pooled funds
    such as the Global Fund are funders.
  - **For-profit** is any company, including public benefit companies and
    social enterprises that sell things.
  - **Non-profit** is everything else, including charities, universities and
    research institutes.
- **On a problem page,** a "Who's working on this" section sits under the
  effort figure.
- **Organization cards look deliberately unlike problem cards:** a grey tile
  with an initials badge. A card opens the organization's page on this site
  and morphs into its header, which shares that grey style.
- **Organization page** (`/o/<slug>`):
  - its name and summary;
  - a clearly marked "Visit <domain> ↗" button that says it opens their own
    website in a new tab, which is the only way off the site;
  - "What they work on": the problems it is listed on, each with its note,
    linking to those problem pages.
- Seeded as official. There's a `status` column so suggestions can be added
  later, as for problems.

## Colours below the second level

A problem takes the colour of the goal it serves most strongly: follow its
highest-starred parent upward until you reach a goal. Ties are broken by
title. Meta problems stay purple.

## Seed content

- Drafted by Claude from general knowledge, for Rob to check before launch
  (as with the first cut).
- One seed file per goal area, so each can be reviewed as a diff.
- A link checker (`pnpm check-links`) requests every source and organization
  URL and reports the ones that fail.

## Left to the builder

- Exact table and column names, rounding helpers, section layout.
- How many organizations per problem (aim for 2–5 where they exist).

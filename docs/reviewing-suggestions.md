# Reviewing suggestions

Members can suggest, on any problem page, **something that would help**
(a missing sub-problem) or **an organization working on it**. There is no
review screen on the site. An editor reviews suggestions from the command
line, usually with an AI agent doing the legwork, and adds the good ones to
the map in `seed/areas/`.

## What members see

- **Folded away by default.** Under "What would help" and "Who's working on
  this", a page shows "Show 2 suggestions from members". Opening it lists
  each suggestion in a dashed, muted card marked "suggested".
- **Only pending, unflagged ones.** Approved and rejected suggestions stop
  showing. So do ones the abuse check folds away (`collapsed`). Their author
  is told it won't be shown to others, and they still reach the review queue.
  Refused ones are never shown, but are kept.
- **They keep their page.** The deploy's content sync refuses to delete a
  problem that has suggestions, as it does for comments and follows.
- **Same rules as comments.** You need an account and a name. The abuse
  check is the comment check (`src/moderation/`). The limit is 10
  suggestions an hour.

## The commands

They work on the real database, so set `DATABASE_URL` to the Neon
connection string first.

```bash
pnpm suggestions list                      # pending, newest first
pnpm suggestions list --status all --json  # everything, as JSON, for an agent
pnpm suggestions approve <id> "Added as /p/cohousing"
pnpm suggestions reject <id> "Already covered by /p/organise-communities"
pnpm suggestions reopen <id>               # undo an approve or reject
```

## Reviewing a batch with an agent

1. **List the queue.** Run `pnpm suggestions list --json`.
2. **Check each one against the map.** Search `seed/areas/` for the
   problem or organization. It may already be there under another name, or
   be linked under a different parent.
3. **Decide.**
   - *Approve* when it's a real, distinct gap. Write it up properly. For
     something that would help, that's a `problem(...)` and a
     `link(parent, child, score(n, why, ...sources))`, or just a `link` if the
     problem exists already elsewhere in the map. For an organization,
     that's a `nonprofit(...)` (or `forProfit`, `funder`, `government`) and a
     `works(...)` entry. Use the member's text as a lead, not as copy: find
     sources and write in the map's own voice. Then run `pnpm test`, which
     validates the graph, and `pnpm check-links`.
   - *Reject* duplicates, things too vague to act on, and anything off-topic.
     Write a short reason, as if to the member.
4. **Ship the content.** Merge the change. The production deploy syncs the
   seed files into the database, so the new content goes live with it.
5. **Mark them reviewed.** Only once that deploy is live, run `approve` for
   each one, noting the page it became. Approving takes the suggestion off
   its page, so doing it earlier would make it vanish with nothing in its
   place. `reject` can be run at any time.

The agent can do steps 1–3 and draft the content change. Approving and
rejecting are your calls: have it propose a list ("approve 1 and 3 as …,
reject 2 because …") and run the commands once you agree.

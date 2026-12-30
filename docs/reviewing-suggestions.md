# Reviewing suggestions

Members can suggest, on any problem page, **something that would help**
(a missing sub-problem) or **an organization working on it**. There is no
review screen on the site. An editor reviews suggestions from the command
line, usually with an AI agent doing the legwork. Every suggestion gets a
public reply, written in `seed/resolutions.ts` next to the map change it
describes, which goes live with the deploy and is then emailed to the member.

## What members see

- **Folded away by default.** Under "What would help" and "Who's working on
  this", a page shows "Show 3 suggestions from members". Opening it lists
  open suggestions first, in dashed cards marked "suggested", then a
  "Resolved" list.
- **Resolved suggestions stay, in full.** Each shows the member's text, an
  **Added** or **Not added** badge, and the editors' reply with links to the
  pages it points to. Rejected suggestions are shown exactly like accepted
  ones, so anyone can see what we turned down and why.
- **Only unflagged ones.** Suggestions the abuse check folds away
  (`collapsed`) never show, resolved or not. Their author is told it won't be
  shown to others; they still reach the review queue and still get a reply
  by email. Refused ones are never shown, but are kept.
- **Comments can be answered too.** When a comment amounts to a suggestion
  ("where would X fit?"), its reply shows beneath it in the discussion.
- **They keep their page.** The deploy's content sync refuses to delete a
  problem that has suggestions, as it does for comments and follows.
- **Same rules as comments.** You need an account and a name. The abuse
  check is the comment check (`src/moderation/`). The limit is 10
  suggestions an hour.

## The commands

Both read `.env` in the folder you run them from.

```bash
pnpm suggestions list                          # open ones, newest first
pnpm suggestions list --status resolved        # or: all
pnpm suggestions list --status all --json      # everything, as JSON, for an agent
pnpm suggestions notify                        # who would be told about new replies
pnpm suggestions notify --send                 # email and notify them
```

- **`list` reads the real database**, so it needs `DATABASE_URL`, the Neon
  connection string.
- **`notify` asks the live site to do the work.** It calls
  `/api/admin/notify` on needs.robennals.org, which uses the site's own
  email keys and address. It needs only `ADMIN_API_SECRET`, the same value
  as in the Vercel project. Set `SITE_URL` to point it at another copy of
  the site, such as a local dev server.

## Reviewing a batch with an agent

1. **List the queue.** Run `pnpm suggestions list --json`. For comments that
   amount to suggestions, read the recent discussions.
2. **Check each one against the map.** Search `seed/areas/` for the
   problem or organization. It may already be there under another name, or
   be linked under a different parent.
3. **Draft the change.** In one pull request:
   - *For something worth adding*, write it up properly. For something that
     would help, that's a `problem(...)` and a
     `link(parent, child, score(n, why, ...sources))`, or just a `link` if the
     problem exists already elsewhere in the map. For an organization, that's
     a `nonprofit(...)` (or `forProfit`, `funder`, `government`) and a
     `works(...)` entry. Use the member's text as a lead, not as copy: find
     sources and write in the map's own voice.
   - *For every suggestion or comment dealt with*, add a `resolution(...)`
     to `seed/resolutions.ts`: its id, `added` or `not_added`, a reply to the
     member, and `problemLink(...)` / `orgLink(...)` for the pages it points
     to. Replies are public: say what we did and why, plainly and in the
     map's neutral voice. A rejection explains itself (duplicate, too vague,
     off-topic, or not something the map can say neutrally) and points to
     what the map does cover.
   - Run `pnpm test` (it validates the graph and the resolutions) and
     `pnpm check-links`.
4. **Rob approves and merges.** Approving and rejecting are his calls: the
   agent proposes the content and the reply wording; Rob reviews it in the
   pull request.
5. **The deploy publishes it.** The production build syncs the content and
   the replies to the database. A reply naming an id the database doesn't
   have stops the deploy, so a typo can't silently lose one.
6. **Email the members.** Once the deploy is live, run `pnpm suggestions
   notify` to check who will be emailed, then `pnpm suggestions notify
   --send`. Each member gets a notification on the site for each reply, and
   one email covering them all, unless they turned off reply emails. Nobody
   is told twice: correcting a reply's wording later doesn't tell them again.

To reopen a suggestion, delete its entry from `seed/resolutions.ts`; the next
deploy removes the reply.

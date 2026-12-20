import type { TargetRef } from "@/src/comments/target";
import type { DemoAccountId } from "./accounts";
import type { DemoResolution } from "./suggestions";

/** A demo comment; `ago` is minutes before the server started. Replies must be newer than their parent. */
export type DemoComment = {
  by: DemoAccountId;
  ago: number;
  body: string;
  edited?: boolean;
  /** Stored as folded away by the abuse check, with this reason. */
  collapsed?: string;
  deleted?: boolean;
  /** The editors treated it as a suggestion and replied. */
  resolved?: DemoResolution;
  replies?: DemoComment[];
};

const HOUR = 60;
const DAY = 24 * HOUR;

/** Demo threads on a few pages, covering every way a comment can look. */
export const DEMO_THREADS: { target: TargetRef; comments: DemoComment[] }[] = [
  {
    target: { kind: "problem", slug: "loneliness" },
    comments: [
      {
        by: "demo-maya",
        ago: 3 * DAY,
        body: "The UK's Minister for Loneliness was widely mocked in 2018, but the social prescribing work that came out of it looks genuinely promising. Has anyone seen good follow-up data?",
        replies: [
          {
            by: "demo-tom",
            ago: 3 * DAY - 5 * HOUR,
            body: "The NHS evaluations I've read are mostly before/after surveys without control groups, so it's hard to tell how much is regression to the mean.\n\nStill, the cost per person is low enough that even a small effect would be worth it.",
            replies: [
              {
                by: "demo-maya",
                ago: 2 * DAY,
                body: "Fair. Do you know if anyone is running a proper trial?",
                replies: [
                  {
                    by: "demo-priya",
                    ago: 2 * DAY - 2 * HOUR,
                    body: "There's a randomised trial of link workers in the north of England. Results were due last year.",
                    replies: [
                      {
                        by: "demo-tom",
                        ago: 2 * DAY - 3 * HOUR,
                        body: "Found it — the headline was a modest drop in loneliness scores, and no change in GP visits.",
                        replies: [
                          {
                            by: "demo-sam",
                            ago: DAY,
                            body: "No change in GP visits is interesting. Part of the pitch was that it would take pressure off doctors.",
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
          {
            by: "demo-sam",
            ago: 2 * DAY + 6 * HOUR,
            body: "Honestly this whole page is people who've never been lonely theorising about it.",
            collapsed: "This comment attacks other commenters rather than their points.",
          },
        ],
      },
      {
        by: "demo-priya",
        ago: 20 * HOUR,
        edited: true,
        body: "Something I don't see here: moving house. People who move cities lose most of their friendships within two years. Making it easier to stay put (or to rebuild quickly) seems under-rated.",
        replies: [
          { by: "demo-maya", ago: 18 * HOUR, body: "Agree. That's partly a housing problem then, which links into the cost-of-living pages." },
        ],
      },
      {
        by: "demo-tom",
        ago: 4 * HOUR,
        deleted: true,
        body: "(deleted)",
        replies: [{ by: "demo-sam", ago: 3 * HOUR, body: "I think the point stands even though the comment's gone: clubs need cheap places to meet." }],
      },
      { by: "demo-sam", ago: 25, body: "Just followed this page. Running clubs did more for me than any app." },
    ],
  },
  {
    target: { kind: "problem", slug: "eradicate-malaria" },
    comments: [
      {
        by: "demo-tom",
        ago: 5 * DAY,
        body: "The R21 vaccine rollout is the most exciting thing here in years. Cheap, made at scale in India, and about 75% effective in the first year.",
        replies: [
          {
            by: "demo-priya",
            ago: 4 * DAY,
            body: "It needs four doses though, and the fourth is a year later. Getting kids back for that is the hard part.",
            replies: [{ by: "demo-tom", ago: 4 * DAY - HOUR, body: "True. Bed nets are still the workhorse." }],
          },
        ],
      },
      {
        by: "demo-maya",
        ago: 6 * HOUR,
        body: "Gene drives seem like the only path to actual eradication rather than control. How close are the field trials?",
      },
    ],
  },
  {
    target: { kind: "problem", slug: "prevent-human-suffering" },
    comments: [
      {
        by: "demo-priya",
        ago: 2 * DAY,
        body: "I'd love to see mental illness ranked higher here. By years lived with disability it's one of the largest burdens there is.",
        resolved: {
          outcome: "not_added",
          reply: "We've kept it at four stars: it is one of the largest burdens, but treatments that work at scale are still scarce. If that changes, it should rise.",
          links: [{ kind: "problem", slug: "mental-illness" }],
          ago: DAY,
        },
        replies: [
          {
            by: "demo-sam",
            ago: DAY + 2 * HOUR,
            body: "The ranking is about how much solving it would help, not just size, so tractability matters too. But I take the point.",
          },
        ],
      },
    ],
  },
  {
    target: { kind: "organization", slug: "givedirectly" },
    comments: [
      {
        by: "demo-sam",
        ago: 30 * HOUR,
        body: "Their research on local spillovers changed my mind: cash to the poorest households seems to boost the local economy rather than just raising prices.",
        replies: [{ by: "demo-maya", ago: 28 * HOUR, body: "Yes, the Kenya study. The multiplier was around 2.5 if I remember right." }],
      },
    ],
  },
];

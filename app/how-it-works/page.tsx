import type { Metadata } from "next";
import Link from "next/link";
import { scoreLabel } from "@/src/graph/scores";
import { InfoPage } from "@/src/ui/InfoPage";
import { Stars } from "@/src/ui/Stars";

export const metadata: Metadata = {
  title: "How the map works",
  description: "How problems are organized, what the stars mean, how effort is estimated, and how under-served problems are found.",
};

/** Highest first, as a key reads. */
const LEVELS = [5, 4, 3, 2, 1];

export default function HowItWorksPage() {
  return (
    <InfoPage
      title="How the map works"
      intro="What the map is made of, what the numbers on it mean, and how much to trust them."
    >
      <h2>Goals and problems</h2>
      <p>
        The map starts from a handful of <strong>goals</strong> — broad outcomes almost everyone would agree are worth pursuing. Each goal
        breaks down into <strong>problems</strong> whose solution would significantly help achieve it, and each problem breaks down again
        into more concrete ones.
      </p>
      <p>
        Each problem&apos;s sub-problems include ways to fix <strong>why it happens</strong>, not only ways to relieve it for the people it
        hurts today. Ending extreme poverty, for example, depends more on economic growth, good government and peace than on any outside
        programme, so those are listed alongside cash transfers and aid.
      </p>
      <p>
        A problem can sit under more than one parent. Some problems, such as better human cooperation, help with many goals at once; these
        are marked <strong>&ldquo;Helps many problems&rdquo;</strong> and shown in their own color.
      </p>

      <h2>Stars</h2>
      <p>
        Each link from a problem to the one above it carries one to five stars. They answer a single question:{" "}
        <em>how much would solving this help solve the problem above it?</em> They are a considered judgment, always shown with a written
        reason and sources.
      </p>
      <ul className="list-none! pl-0!">
        {LEVELS.map((score) => (
          <li key={score} className="flex items-center gap-3 pl-0!">
            <span className="w-20 text-amber-600">
              <Stars score={score} />
            </span>
            <span className="capitalize">{scoreLabel(score)}</span>
          </li>
        ))}
      </ul>
      <p>
        Stars only compare problems that share the same parent. Four stars under one goal and four stars under another are not on the
        same scale, so the map never ranks problems across different parents. Some problems spell out what each level means for their own
        sub-problems; hover over the stars to see it.
      </p>
      <p>
        The goals themselves have no stars and appear in no particular order. People disagree about which matters most, and the map
        doesn&apos;t try to settle that.
      </p>

      <h2>Effort figures</h2>
      <p>
        Where it can be estimated, each problem shows how much <strong>money per year</strong> and how many{" "}
        <strong>full-time people</strong> are already going into it, from all sources — governments, philanthropy and companies. Only work
        aimed directly at the problem counts: for AI safety, that means safety research and governance, not AI development in general.
      </p>
      <p>
        These are order-of-magnitude estimates, rounded and given with the year and an explanation of what was counted. Every figure is
        marked one of two ways:
      </p>
      <ul>
        <li>
          <strong>Cited</strong> — based on one or more published sources, which are linked.
        </li>
        <li>
          <strong>Rough guess</strong> — our own estimate where no good source exists yet. Treat these with extra caution, and share a
          better source if you know one.
        </li>
      </ul>

      <h2>Under-served problems</h2>
      <p>
        A problem is marked <strong>under-served</strong> when it has more stars than a sibling under the same parent, yet gets{" "}
        <strong>at least ten times less</strong> money (or, where money figures are missing, people) than that less important sibling.
        The ten-fold gap is deliberately large, so that rough estimates can&apos;t create the result by themselves.
      </p>
      <p>
        An under-served problem is a place where an extra person or dollar may go further. It is a prompt to look closer, not a verdict.
        Every one is listed on the <Link href="/under-served">under-served problems</Link> page.
      </p>

      <h2>Organizations</h2>
      <p>
        Each problem lists organizations — nonprofits and companies alike — doing significant work on it, with a note on what they do
        there. Being listed is not an endorsement, and the lists are not complete.
      </p>

      <h2>Sources and corrections</h2>
      <p>
        Stars, explanations and figures link to their sources wherever possible. The map was first drafted with the help of AI and is being
        reviewed by hand, so mistakes are likely. If you spot one, the quickest way to get it fixed is to explain it in the discussion on
        that page.
      </p>
    </InfoPage>
  );
}

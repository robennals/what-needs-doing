import Link from "next/link";
import { getDb } from "@/src/db/client";
import { getGoals } from "@/src/graph/queries";
import { themeFor } from "@/src/ui/colors";
import { MagnitudeTag } from "@/src/ui/ProblemSize";
import { MorphBox, MorphLink, MorphSource, MorphTitle } from "@/src/ui/morph";
import { problemKey } from "@/src/ui/morphKeys";

/** Cached until the next deploy (map content only changes then). Comments load separately, per visitor. */
export const revalidate = false;

export default async function Home() {
  const goals = await getGoals(await getDb());
  return (
    <>
      <section className="vt-arrive py-10">
        <h1 className="max-w-2xl text-4xl font-bold tracking-tight sm:text-5xl">What needs doing?</h1>
        <p className="mt-4 max-w-2xl text-lg text-stone-600">
          A map of the world&apos;s important problems — how they break down, how they connect, and who is working on them.
          Pick a goal you care about and follow it down to something you could work on, or someone you could fund.
        </p>
      </section>
      {/* Goals are deliberately unranked: people disagree about which matters most. */}
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {goals.map((goal) => {
          const theme = themeFor(goal.colorKey);
          return (
            <li key={goal.slug}>
              <MorphSource id={`goal-${goal.slug}`} morphKey={problemKey(goal.slug)} isDefault>
                <MorphLink
                  href={`/p/${goal.slug}`}
                  data-testid="goal-card"
                  className={`relative flex h-full flex-col p-6 transition hover:-translate-y-1 motion-reduce:hover:translate-y-0 ${theme.onFill}`}
                >
                  <MorphBox morphKey={problemKey(goal.slug)} className={`rounded-3xl shadow-sm ${theme.fill}`} />
                  <h2 className="relative text-xl font-semibold">
                    <MorphTitle morphKey={problemKey(goal.slug)}>{goal.title}</MorphTitle>
                  </h2>
                  <p className="vt-arrive relative mt-2 text-sm">{goal.summary}</p>
                  {goal.magnitude && <MagnitudeTag magnitude={goal.magnitude} onFill className="vt-arrive relative mt-3 self-start text-xs" />}
                </MorphLink>
              </MorphSource>
            </li>
          );
        })}
      </ul>
      <section className="vt-arrive mt-16 border-t border-stone-200 pt-10">
        <h2 className="text-sm font-semibold tracking-wider text-stone-500 uppercase">Reading the map</h2>
        <ul className="mt-5 grid gap-8 sm:grid-cols-3">
          {READING_TIPS.map((tip) => (
            <li key={tip.title}>
              <h3 className="font-semibold">{tip.title}</h3>
              <p className="mt-1 text-sm text-stone-600">{tip.body}</p>
            </li>
          ))}
        </ul>
        <p className="mt-8 text-sm">
          <Link href="/how-it-works" className="font-medium underline decoration-stone-300 underline-offset-2 hover:decoration-stone-900">
            How the map works
          </Link>
          <span className="text-stone-400"> · </span>
          <Link href="/about" className="font-medium underline decoration-stone-300 underline-offset-2 hover:decoration-stone-900">
            About the project
          </Link>
        </p>
      </section>
    </>
  );
}

const READING_TIPS = [
  {
    title: "Follow a goal down",
    body: "Each goal breaks into problems that would help achieve it, and those into concrete things someone could work on.",
  },
  {
    title: "Stars show what helps most",
    body: "One to five stars say how much solving a problem would help the one above it, always with a reason and sources.",
  },
  {
    title: "See who's on it, and where effort is thin",
    body: "Each problem lists organizations working on it, and flags problems that get far less money or people than they deserve.",
  },
];

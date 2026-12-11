import Link from "next/link";
import { getDb } from "@/src/db/client";
import { getGoals, getUnderServed } from "@/src/graph/queries";
import { themeFor } from "@/src/ui/colors";
import { MorphBox, MorphLink, MorphSource, MorphTitle } from "@/src/ui/morph";
import { problemKey } from "@/src/ui/morphKeys";

export const revalidate = 60;

export default async function Home() {
  const db = await getDb();
  const [goals, underServed] = await Promise.all([getGoals(db), getUnderServed(db)]);
  return (
    <>
      <section className="vt-arrive py-10">
        <h1 className="max-w-2xl text-4xl font-bold tracking-tight sm:text-5xl">What needs doing?</h1>
        <p className="mt-4 max-w-2xl text-lg text-stone-600">
          A map of the world&apos;s important problems — how they break down, how they connect, and who is working on them.
          Pick a goal you care about and follow it down to something you could do.
        </p>
      </section>
      {/* Goals are deliberately unranked: people disagree about which matters most. */}
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
                  <p className="vt-arrive relative mt-2 text-sm opacity-90">{goal.summary}</p>
                </MorphLink>
              </MorphSource>
            </li>
          );
        })}
      </ul>
      {underServed.length > 0 && (
        <Link
          href="/under-served"
          data-testid="under-served-teaser"
          className="vt-arrive mt-8 block rounded-3xl bg-amber-50 p-6 ring-1 ring-amber-200 transition hover:-translate-y-0.5 hover:shadow-sm motion-reduce:hover:translate-y-0"
        >
          <span className="text-lg font-semibold text-amber-900">
            {underServed.length} under-served problems <span aria-hidden>→</span>
          </span>
          <span className="mt-1 block text-amber-900/80">
            Each matters more to its goal than a neighbouring problem that gets at least ten times as much money or as many people.
          </span>
        </Link>
      )}
    </>
  );
}

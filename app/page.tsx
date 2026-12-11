import { getDb } from "@/src/db/client";
import { getGoals } from "@/src/graph/queries";
import { goalTheme } from "@/src/ui/colors";
import { MorphLink, MorphSource, ProblemBackdrop, ProblemTitle } from "@/src/ui/morph";

export const revalidate = 60;

export default async function Home() {
  const goals = await getGoals(await getDb());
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
          const theme = goalTheme(goal.slug);
          return (
            <li key={goal.slug}>
              <MorphSource id={`goal-${goal.slug}`} slug={goal.slug} isDefault>
                <MorphLink
                  href={`/p/${goal.slug}`}
                  data-testid="goal-card"
                  className={`relative flex h-full flex-col p-6 transition hover:-translate-y-1 motion-reduce:hover:translate-y-0 ${theme.onFill}`}
                >
                  <ProblemBackdrop slug={goal.slug} className={`rounded-3xl shadow-sm ${theme.fill}`} />
                  <h2 className="relative text-xl font-semibold">
                    <ProblemTitle slug={goal.slug}>{goal.title}</ProblemTitle>
                  </h2>
                  <p className="vt-arrive relative mt-2 text-sm opacity-90">{goal.summary}</p>
                </MorphLink>
              </MorphSource>
            </li>
          );
        })}
      </ul>
    </>
  );
}

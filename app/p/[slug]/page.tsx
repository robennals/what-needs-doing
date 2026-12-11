import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDb } from "@/src/db/client";
import { getAllSlugs, getProblemPage } from "@/src/graph/queries";
import { goalTheme, META_THEME, problemTheme } from "@/src/ui/colors";
import { ProblemTitle } from "@/src/ui/ProblemTitle";
import { ScoreBadge } from "@/src/ui/ScoreBadge";
import { SubProblemCard } from "@/src/ui/SubProblemCard";

export const revalidate = 60;
export const dynamicParams = true;

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  return (await getAllSlugs(await getDb())).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = await getProblemPage(await getDb(), (await params).slug);
  return page ? { title: page.problem.title, description: page.problem.summary } : {};
}

export default async function ProblemPage({ params }: Props) {
  const page = await getProblemPage(await getDb(), (await params).slug);
  if (!page) notFound();
  const { problem, parents, children } = page;
  const theme = problemTheme(problem, parents);

  return (
    <article className="space-y-10">
      {parents.length > 0 && (
        <nav aria-label="Helps solve" className="flex flex-wrap items-center gap-2 pt-4">
          <span className="text-sm text-stone-500">Helps solve</span>
          {parents.map((parent) => (
            <Link
              key={parent.slug}
              href={`/p/${parent.slug}`}
              data-testid="parent-pill"
              className={`rounded-full px-3 py-1 text-sm font-medium shadow-sm transition hover:shadow-md ${
                parent.isGoal ? goalTheme(parent.slug).solid : parent.isMeta ? META_THEME.solid : "bg-stone-600 text-white"
              }`}
            >
              <ProblemTitle slug={parent.slug}>{parent.title}</ProblemTitle>
              {parent.priority !== null && <span className="ml-2 opacity-80">· priority {parent.priority}</span>}
            </Link>
          ))}
        </nav>
      )}

      <header className={`rounded-3xl p-8 ${theme.soft} ring-1 ${theme.ring}`}>
        <div className="flex flex-wrap items-center gap-2">
          {problem.isGoal && <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${theme.solid}`}>Goal</span>}
          {problem.isMeta && (
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${META_THEME.solid}`}>Helps many problems</span>
          )}
        </div>
        <h1 className={`mt-3 text-3xl font-bold tracking-tight sm:text-4xl ${theme.text}`}>
          <ProblemTitle slug={problem.slug}>{problem.title}</ProblemTitle>
        </h1>
        <p className="mt-3 text-lg text-stone-700">{problem.summary}</p>
        {!problem.isGoal && (
          <div data-testid="severity" className={`mt-4 ${theme.text}`}>
            <ScoreBadge kind="Severity" score={problem.severity} />
          </div>
        )}
        <p className="mt-4 max-w-3xl text-stone-600">{problem.description}</p>
      </header>

      <section>
        <h2 className="text-xl font-semibold">What would help</h2>
        <p className="mt-1 text-sm text-stone-500">Ranked by how much each would contribute to solving this.</p>
        {children.length === 0 ? (
          <p className="mt-4 rounded-2xl border-2 border-dashed border-stone-200 p-6 text-stone-500">
            No sub-problems mapped yet.
          </p>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {children.map((card) => (
              <SubProblemCard key={card.slug} card={card} theme={theme} priorityKey={problem.priorityKey} />
            ))}
          </div>
        )}
      </section>

      {!problem.isGoal && (
        <section>
          <h2 className="text-xl font-semibold">Why this severity</h2>
          {page.severityJustification === null ? (
            <p className="mt-2 text-stone-500">Not yet rated.</p>
          ) : (
            <>
              <p className="mt-2 max-w-3xl text-stone-700">{page.severityJustification}</p>
              <ul className="mt-3 space-y-1 text-sm">
                {page.severitySources.map((s) => (
                  <li key={s.url}>
                    <a href={s.url} target="_blank" rel="noreferrer" className={`underline underline-offset-2 ${theme.text}`}>
                      {s.title}
                    </a>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}
    </article>
  );
}

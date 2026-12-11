import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDb } from "@/src/db/client";
import { getAllSlugs, getProblemPage } from "@/src/graph/queries";
import { META_THEME, problemTheme } from "@/src/ui/colors";
import { MorphLink, MorphSource, ProblemBackdrop, ProblemTitle } from "@/src/ui/morph";
import { Stars } from "@/src/ui/Stars";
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
          <span className="vt-arrive text-sm text-stone-500">Helps solve</span>
          {parents.map((parent) => (
            <MorphSource key={parent.slug} id={`pill-${parent.slug}`} slug={parent.slug} isDefault>
              <MorphLink
                href={`/p/${parent.slug}`}
                data-testid="parent-pill"
                className={`relative px-3 py-1 text-sm font-medium ${problemTheme(parent, []).onFill}`}
              >
                <ProblemBackdrop slug={parent.slug} className={`rounded-full shadow-sm ${problemTheme(parent, []).fill}`} />
                <span className="relative">
                  <ProblemTitle slug={parent.slug}>{parent.title}</ProblemTitle>
                </span>
                {parent.priority && (
                  <span className="vt-arrive relative ml-2 opacity-90">
                    <Stars score={parent.priority.score} />
                  </span>
                )}
              </MorphLink>
            </MorphSource>
          ))}
        </nav>
      )}

      <header className="relative p-8">
        <ProblemBackdrop slug={problem.slug} className={`rounded-3xl ring-1 ${theme.soft} ${theme.ring}`} />
        <div className="relative">
          <div className="vt-arrive flex flex-wrap items-center gap-2">
            {problem.isGoal && <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${theme.solid}`}>Goal</span>}
            {problem.isMeta && (
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${META_THEME.solid}`}>Helps many problems</span>
            )}
          </div>
          <h1 className={`mt-3 text-3xl font-bold tracking-tight sm:text-4xl ${theme.text}`}>
            <ProblemTitle slug={problem.slug}>{problem.title}</ProblemTitle>
          </h1>
          <div className="vt-arrive">
            <p className="mt-3 text-lg text-stone-700">{problem.summary}</p>
            <p className="mt-4 max-w-3xl text-stone-600">{problem.description}</p>
          </div>
        </div>
      </header>

      <div className="space-y-10">
        <section>
          <div className="vt-arrive">
            <h2 className="text-xl font-semibold">What would help</h2>
            <p className="mt-1 text-sm text-stone-500">Ranked by how much each would contribute to solving this.</p>
          </div>
          {children.length === 0 ? (
            <p className="vt-arrive mt-4 rounded-2xl border-2 border-dashed border-stone-200 p-6 text-stone-500">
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

        {parents.length > 0 && (
          <section data-testid="why-it-matters">
            <h2 className="vt-arrive text-xl font-semibold">Why it matters</h2>
            <ul className="mt-3 space-y-4">
              {parents.map((parent) => (
                <MorphSource key={parent.slug} id={`why-${parent.slug}`} slug={parent.slug} isDefault={false}>
                  <li
                    data-testid="why-card"
                    className="relative isolate p-4 transition hover:-translate-y-0.5 motion-reduce:hover:translate-y-0"
                  >
                    {/* Behind the content, so the link's ::after can cover the whole card. */}
                    <ProblemBackdrop slug={parent.slug} className="-z-10 rounded-2xl bg-white ring-1 ring-stone-200" />
                    <div className="vt-arrive flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      {/* The ::after layer stretches this link over the whole card; source links sit above it. */}
                      <MorphLink
                        href={`/p/${parent.slug}`}
                        className={`font-semibold after:absolute after:inset-0 after:rounded-2xl ${problemTheme(parent, []).text}`}
                      >
                        For <ProblemTitle slug={parent.slug}>{parent.title}</ProblemTitle>
                      </MorphLink>
                      <span className={problemTheme(parent, []).text}>
                        <Stars score={parent.priority?.score ?? null} />
                      </span>
                    </div>
                    {parent.priority && (
                      <>
                        <p className="vt-arrive mt-1 text-stone-700">{parent.priority.justification}</p>
                        <ul className="vt-arrive relative mt-2 space-y-0.5 text-sm">
                          {parent.priority.sources.map((source) => (
                            <li key={source.url}>
                              <a href={source.url} target="_blank" rel="noreferrer" className="text-stone-500 underline underline-offset-2">
                                {source.title}
                              </a>
                            </li>
                          ))}
                        </ul>
                      </>
                    )}
                  </li>
                </MorphSource>
              ))}
            </ul>
          </section>
        )}
      </div>
    </article>
  );
}

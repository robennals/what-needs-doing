import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDb } from "@/src/db/client";
import { getAllSlugs, getProblemPage } from "@/src/graph/queries";
import { AnalysisLink } from "@/src/ui/AnalysisLink";
import { getPageSuggestions } from "@/src/suggestions/service";
import { META_THEME, themeFor } from "@/src/ui/colors";
import { CitedMark, effortSummary, isCited, underServedSentence } from "@/src/ui/EffortText";
import { ExternalLink } from "@/src/ui/ExternalLink";
import { MorphBox, MorphLink, MorphSource, MorphTitle } from "@/src/ui/morph";
import { problemKey } from "@/src/ui/morphKeys";
import { OrganizationCard } from "@/src/ui/OrganizationCard";
import { Stars } from "@/src/ui/Stars";
import { SubProblemCard } from "@/src/ui/SubProblemCard";
import { CommentPreview } from "@/src/ui/comments/CommentPreview";
import { TopicHeartButton } from "@/src/ui/comments/HeartButton";
import { Suggestions } from "@/src/ui/suggestions/Suggestions";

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
  const db = await getDb();
  const { slug } = await params;
  const [page, suggestions] = await Promise.all([getProblemPage(db, slug), getPageSuggestions(db, slug)]);
  if (!page) notFound();
  const { problem, parents, children, organizations, subProblemOrganizations, analyses } = page;
  // With no sub-problems of our own but analysis elsewhere, the empty breakdown is left out so the page doesn't read as unfinished.
  const showBreakdown = children.length > 0 || analyses.length === 0;
  // An organization can be listed more than once; only its first card morphs by default.
  const firstCard = new Set<string>();
  const isFirstCard = (slug: string) => {
    if (firstCard.has(slug)) return false;
    firstCard.add(slug);
    return true;
  };
  const theme = themeFor(problem.colorKey);

  return (
    <article className="space-y-10">
      {parents.length > 0 && (
        <nav aria-label="Helps solve" className="flex flex-wrap items-center gap-2 pt-4">
          <span className="vt-arrive text-sm text-stone-500">Helps solve</span>
          {parents.map((parent) => (
            <MorphSource key={parent.slug} id={`pill-${parent.slug}`} morphKey={problemKey(parent.slug)} isDefault>
              <MorphLink
                href={`/p/${parent.slug}`}
                data-testid="parent-pill"
                className={`relative px-3 py-1 text-sm font-medium ${themeFor(parent.colorKey).onFill}`}
              >
                <MorphBox morphKey={problemKey(parent.slug)} className={`rounded-full shadow-sm ${themeFor(parent.colorKey).fill}`} />
                <span className="relative">
                  <MorphTitle morphKey={problemKey(parent.slug)}>{parent.title}</MorphTitle>
                </span>
                {parent.priority && (
                  <span className="vt-arrive relative ml-2">
                    <Stars score={parent.priority.score} />
                  </span>
                )}
              </MorphLink>
            </MorphSource>
          ))}
        </nav>
      )}

      <header className="relative p-8">
        <MorphBox morphKey={problemKey(problem.slug)} className={`rounded-3xl ring-1 ${theme.soft} ${theme.ring}`} />
        <div className="relative">
          <div className="vt-arrive flex flex-wrap items-center gap-2">
            {problem.isGoal && <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${theme.solid}`}>Goal</span>}
            {problem.isMeta && (
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${META_THEME.solid}`}>Helps many problems</span>
            )}
            <TopicHeartButton target={{ kind: "problem", slug: problem.slug }} title={problem.title} className="ml-auto" />
          </div>
          <h1 className={`mt-3 text-3xl font-bold tracking-tight sm:text-4xl ${theme.text}`}>
            <MorphTitle morphKey={problemKey(problem.slug)}>{problem.title}</MorphTitle>
          </h1>
          <div className="vt-arrive">
            <p className="mt-3 text-lg text-stone-700">{problem.summary}</p>
            <p className="mt-4 max-w-3xl text-stone-600">{problem.description}</p>
            {problem.effort && (
              // A fact about the problem, so it's a line in the problem's own box rather than a card of its own.
              <details data-testid="current-effort" data-cited={isCited(problem.effort)} className="group mt-5 max-w-3xl text-sm text-stone-600">
                <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-2 gap-y-1">
                  <span>
                    Going into this: <span className={`font-semibold ${theme.text}`}>{effortSummary(problem.effort)}</span>
                  </span>
                  <CitedMark effort={problem.effort} />
                  <span className="underline underline-offset-2 group-open:hidden">How we know</span>
                </summary>
                <p className="mt-2">
                  {problem.effort.justification} Figures for {problem.effort.year}.
                </p>
                {isCited(problem.effort) ? (
                  <ul className="mt-1 space-y-1">
                    {problem.effort.sources.map((source) => (
                      <li key={source.url}>
                        <ExternalLink href={source.url} className="text-stone-700 underline underline-offset-2">
                          {source.title}
                        </ExternalLink>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1">No source yet: this is our rough guess.</p>
                )}
              </details>
            )}
          </div>
        </div>
      </header>

      <div className="space-y-10">
        {showBreakdown && (
          <section>
            <div className="vt-arrive">
              <h2 className="text-xl font-semibold">What would help</h2>
              <p className="mt-1 text-sm text-stone-600">Ranked by how much each would contribute to solving this.</p>
            </div>
            {children.length === 0 ? (
              <p className="vt-arrive mt-4 rounded-2xl border-2 border-dashed border-stone-200 p-6 text-stone-500">
                No sub-problems mapped yet.
              </p>
            ) : (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {children.map((card) => (
                  <SubProblemCard key={card.slug} card={card} theme={theme} parentTitle={problem.title} priorityKey={problem.priorityKey} />
                ))}
              </div>
            )}
            <Suggestions problemSlug={problem.slug} kind="sub_problem" initial={suggestions.filter((s) => s.kind === "sub_problem")} />
          </section>
        )}

        {analyses.length > 0 && (
          <section data-testid="analysis-elsewhere" className="vt-arrive max-w-3xl rounded-2xl border border-stone-300 p-5">
            {/* Outline only: links that leave the site, not part of our map. */}
            <h2 className="font-semibold">Analysis elsewhere</h2>
            <ul className="mt-2 space-y-1.5 text-sm">
              {analyses.map((analysis) => (
                <AnalysisLink key={analysis.url} analysis={analysis} />
              ))}
            </ul>
            <p className="mt-3 text-xs text-stone-500">Each opens the publisher&apos;s own website in a new tab.</p>
          </section>
        )}

        {!problem.isGoal && (
          <section data-testid="who">
            <h2 className="vt-arrive text-xl font-semibold">Who&apos;s working on this</h2>
            {organizations.length > 0 && (
              <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                {organizations.map((org) => (
                  <OrganizationCard key={org.slug} org={org} sourceId={`org-${org.slug}`} isDefault={isFirstCard(org.slug)} />
                ))}
              </ul>
            )}
            {subProblemOrganizations.map(({ problem: sub, organizations: subOrgs }) => (
              <div key={sub.slug} data-testid="sub-problem-organizations" className="mt-5">
                <h3 className="vt-arrive text-sm font-medium text-stone-500">
                  On <span className="text-stone-800">{sub.title}</span>
                </h3>
                <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                  {subOrgs.map((org) => (
                    <OrganizationCard
                      key={org.slug}
                      org={org}
                      sourceId={`org-${sub.slug}-${org.slug}`}
                      isDefault={isFirstCard(org.slug)}
                    />
                  ))}
                </ul>
              </div>
            ))}
            {organizations.length === 0 && subProblemOrganizations.length === 0 && (
              <p className="vt-arrive mt-3 rounded-2xl border-2 border-dashed border-stone-200 p-4 text-stone-500">
                We haven&apos;t found an organization doing significant work on this yet.
              </p>
            )}
            <Suggestions problemSlug={problem.slug} kind="organization" initial={suggestions.filter((s) => s.kind === "organization")} />
          </section>
        )}

        {parents.length > 0 && (
          <section data-testid="why-it-matters">
            <h2 className="vt-arrive text-xl font-semibold">Why it matters</h2>
            <ul className="mt-3 space-y-4">
              {parents.map((parent) => (
                <MorphSource key={parent.slug} id={`why-${parent.slug}`} morphKey={problemKey(parent.slug)} isDefault={false}>
                  <li
                    data-testid="why-card"
                    className="relative isolate p-4 transition hover:-translate-y-0.5 motion-reduce:hover:translate-y-0"
                  >
                    {/* Behind the content, so the link's ::after can cover the whole card. */}
                    <MorphBox morphKey={problemKey(parent.slug)} className="-z-10 rounded-2xl bg-white ring-1 ring-stone-200" />
                    <div className="vt-arrive flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      {/* The ::after layer stretches this link over the whole card; source links sit above it. */}
                      <MorphLink
                        href={`/p/${parent.slug}`}
                        className={`font-semibold after:absolute after:inset-0 after:rounded-2xl ${themeFor(parent.colorKey).text}`}
                      >
                        For <MorphTitle morphKey={problemKey(parent.slug)}>{parent.title}</MorphTitle>
                      </MorphLink>
                      <span className={themeFor(parent.colorKey).text}>
                        <Stars score={parent.priority?.score ?? null} />
                      </span>
                    </div>
                    {parent.underServed && (
                      <p className="vt-arrive mt-1 text-sm font-medium text-amber-800">
                        Under-served: {underServedSentence(parent.underServed, parent.title)}
                      </p>
                    )}
                    {parent.priority && (
                      <>
                        <p className="vt-arrive mt-1 text-stone-700">{parent.priority.justification}</p>
                        <ul className="vt-arrive relative mt-2 space-y-1 text-sm">
                          {parent.priority.sources.map((source) => (
                            <li key={source.url}>
                              <ExternalLink href={source.url} className="text-stone-600 underline underline-offset-2">
                                {source.title}
                              </ExternalLink>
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

        <CommentPreview target={{ kind: "problem", slug: problem.slug }} />
      </div>
    </article>
  );
}

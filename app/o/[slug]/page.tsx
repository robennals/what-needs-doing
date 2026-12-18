import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import { getDb } from "@/src/db/client";
import { getAllOrganizationSlugs, getOrganizationPage } from "@/src/graph/queries";
import { themeFor } from "@/src/ui/colors";
import { MorphBox, MorphLink, MorphSource, MorphTitle } from "@/src/ui/morph";
import { organizationKey, problemKey } from "@/src/ui/morphKeys";
import { kindLabel, OrganizationBadge } from "@/src/ui/OrganizationCard";
import { CommentPreview } from "@/src/ui/comments/CommentPreview";
import { TopicHeartButton } from "@/src/ui/comments/HeartButton";

/** Cached until the next deploy (map content only changes then). Comments load separately, per visitor. */
export const revalidate = false;
export const dynamicParams = true;

type Props = { params: Promise<{ slug: string }> };

/** Every page is built at deploy time, for the same reason as problem pages (see app/p/[slug]/page.tsx). */
export async function generateStaticParams() {
  return (await getAllOrganizationSlugs(await getDb())).map((slug) => ({ slug }));
}

/** One database read per render, shared by the page and its metadata. */
const loadPage = cache(async (slug: string) => getOrganizationPage(await getDb(), slug));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = await loadPage((await params).slug);
  return page ? { title: page.organization.name, description: page.organization.summary } : {};
}

export default async function OrganizationPage({ params }: Props) {
  const page = await loadPage((await params).slug);
  if (!page) notFound();
  const { organization, problems } = page;
  const key = organizationKey(organization.slug);
  const host = new URL(organization.url).hostname.replace(/^www\./, "");

  return (
    <article className="space-y-10 pt-4">
      <header className="relative p-8">
        <MorphBox morphKey={key} className="rounded-3xl bg-stone-100" />
        <div className="relative">
          <div className="flex items-center gap-4">
            <OrganizationBadge name={organization.name} className="vt-arrive size-14 text-xl" />
            <div>
              <span data-testid="organization-kind" className="vt-arrive text-xs font-medium tracking-wide text-stone-600 uppercase">
                {kindLabel(organization.kind)}
              </span>
              <h1 className="text-3xl font-bold tracking-tight text-stone-900 sm:text-4xl">
                <MorphTitle morphKey={key}>{organization.name}</MorphTitle>
              </h1>
            </div>
            <TopicHeartButton target={{ kind: "organization", slug: organization.slug }} title={organization.name} className="vt-arrive ml-auto self-start" />
          </div>
          <div className="vt-arrive">
            <p className="mt-3 text-lg text-stone-700">{organization.summary}</p>
            <a
              href={organization.url}
              target="_blank"
              rel="noreferrer"
              aria-describedby="website-note"
              data-testid="website"
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-stone-900 px-4 py-2 text-sm font-medium text-white hover:bg-stone-700"
            >
              Visit {host}
              <span aria-hidden>↗</span>
            </a>
            <p id="website-note" className="mt-2 text-xs text-stone-600">Opens their own website in a new tab.</p>
          </div>
        </div>
      </header>

      <section data-testid="works-on">
        <div className="vt-arrive">
          <h2 className="text-xl font-semibold">What they work on</h2>
          <p className="mt-1 text-sm text-stone-600">We only list an organization on a problem that is one of its main focuses.</p>
        </div>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {problems.map((problem) => {
            const theme = themeFor(problem.colorKey);
            return (
              <MorphSource key={problem.slug} id={`works-on-${problem.slug}`} morphKey={problemKey(problem.slug)} isDefault>
                <li>
                  <MorphLink
                    href={`/p/${problem.slug}`}
                    data-testid="works-on-problem"
                    className="group relative block h-full p-4 transition hover:-translate-y-0.5 motion-reduce:hover:translate-y-0"
                  >
                    <MorphBox morphKey={problemKey(problem.slug)} className={`rounded-2xl bg-white ring-1 transition group-hover:shadow-md ${theme.ring}`} />
                    <h3 className={`relative text-lg font-semibold ${theme.text}`}>
                      <MorphTitle morphKey={problemKey(problem.slug)}>{problem.title}</MorphTitle>
                    </h3>
                    <p className="vt-arrive relative mt-1 text-sm text-stone-700">{problem.note}</p>
                  </MorphLink>
                </li>
              </MorphSource>
            );
          })}
        </ul>
      </section>

      <CommentPreview target={{ kind: "organization", slug: organization.slug }} />
    </article>
  );
}

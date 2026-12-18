import type { Metadata } from "next";
import { getDb } from "@/src/db/client";
import { getUnderServed } from "@/src/graph/queries";
import { themeFor } from "@/src/ui/colors";
import { EffortLine, underServedSentence } from "@/src/ui/EffortText";
import { MorphBox, MorphLink, MorphSource, MorphTitle } from "@/src/ui/morph";
import { problemKey } from "@/src/ui/morphKeys";
import { Stars } from "@/src/ui/Stars";

/** Cached until the next deploy (map content only changes then). Comments load separately, per visitor. */
export const revalidate = false;

export const metadata: Metadata = {
  title: "Under-served problems",
  description: "Problems that get far less money or people than less important problems beside them.",
};

export default async function UnderServedPage() {
  const entries = await getUnderServed(await getDb());
  return (
    <>
      <section className="vt-arrive py-10">
        <h1 className="text-4xl font-bold tracking-tight">Under-served problems</h1>
        <p className="mt-4 max-w-2xl text-lg text-stone-600">
          Each of these matters more to its goal than a neighbouring problem that gets at least ten times as much money or as many
          people. An extra person or dollar may go further here. Estimates are rough; follow each one to see how it was made.
        </p>
      </section>
      <ul className="space-y-3">
        {entries.map(({ parent, child }) => {
          const theme = themeFor(child.colorKey);
          return (
            // A problem can be under-served for several parents, so no entry carries its morph by default.
            <MorphSource key={`${parent.slug}/${child.slug}`} id={`under-served-${parent.slug}-${child.slug}`} morphKey={problemKey(child.slug)} isDefault={false}>
              <li data-testid="under-served-entry" className="relative isolate p-4">
                <MorphBox morphKey={problemKey(child.slug)} className="-z-10 rounded-2xl bg-white ring-1 ring-stone-200" />
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <MorphLink href={`/p/${child.slug}`} className={`text-lg font-semibold after:absolute after:inset-0 after:rounded-2xl ${theme.text}`}>
                    <MorphTitle morphKey={problemKey(child.slug)}>{child.title}</MorphTitle>
                  </MorphLink>
                  <span className={`vt-arrive text-sm ${themeFor(parent.colorKey).text}`}>
                    <Stars score={child.priority?.score ?? null} /> for {parent.title}
                  </span>
                </div>
                {child.underServed && (
                  <p className="vt-arrive mt-1 text-stone-700">{underServedSentence(child.underServed, parent.title)}</p>
                )}
                {child.effort && <EffortLine effort={child.effort} className="vt-arrive mt-1 text-sm text-stone-600" />}
              </li>
            </MorphSource>
          );
        })}
      </ul>
    </>
  );
}

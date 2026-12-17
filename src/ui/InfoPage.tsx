type InfoPageProps = {
  title: string;
  intro: React.ReactNode;
  /** For policies: when the text last changed, e.g. "16 December 2026". */
  updated?: string;
  children: React.ReactNode;
};

/**
 * A page of reading text (About, policies): a title and intro, then the body,
 * whose headings, paragraphs, lists and links are styled here so each page
 * can be written as plain elements.
 */
export function InfoPage({ title, intro, updated, children }: InfoPageProps) {
  return (
    <article className="vt-arrive mx-auto max-w-2xl py-10">
      <h1 className="text-4xl font-bold tracking-tight">{title}</h1>
      <p className="mt-4 text-lg text-stone-600">{intro}</p>
      {updated && <p className="mt-3 text-sm text-stone-500">Last updated {updated}</p>}
      <div className="mt-10 space-y-4 leading-relaxed text-stone-800 [&_a]:font-medium [&_a]:text-stone-950 [&_a]:underline [&_a]:decoration-stone-300 [&_a]:underline-offset-2 [&_a:hover]:decoration-stone-900 [&_h2]:pt-6 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:tracking-tight [&_h2]:text-stone-950 [&_li]:pl-1 [&_strong]:font-semibold [&_strong]:text-stone-950 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5">
        {children}
      </div>
    </article>
  );
}

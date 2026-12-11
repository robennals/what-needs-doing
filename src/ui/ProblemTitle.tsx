import { ViewTransition } from "react";

/**
 * A problem's title, tagged so that clicking it morphs it into the next
 * page's heading. Each slug must appear at most once per page.
 */
export function ProblemTitle({ slug, children }: { slug: string; children: React.ReactNode }) {
  return (
    <ViewTransition name={`problem-${slug}`} share="morph" default="none">
      <span className="inline-block">{children}</span>
    </ViewTransition>
  );
}

import { ViewTransition } from "react";

type ProblemBackdropProps = { slug: string; className: string };

/**
 * The background box of a problem's card, pill or page header. It shares a
 * transition name across pages, so clicking a card grows its box into the
 * next page's header. Its parent must be `relative`, with content above it.
 */
export function ProblemBackdrop({ slug, className }: ProblemBackdropProps) {
  return (
    <ViewTransition name={`problem-box-${slug}`} share="box-morph" default="none">
      <div aria-hidden className={`absolute inset-0 ${className}`} />
    </ViewTransition>
  );
}

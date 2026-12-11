"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useState, ViewTransition } from "react";

/*
 * Which element a problem's title and box morph out of when you navigate.
 *
 * A view-transition name must be unique on the page, but a problem can show
 * up more than once (a "Helps solve" pill and a "Why it matters" card for the
 * same parent). So each place a problem appears is a MorphSource. Default
 * sources carry the name until something else for that problem is clicked;
 * the clicked source then takes it, so the animation starts where you clicked.
 */

type ClickedSource = { id: string; slug: string };

const ClickedContext = createContext<{ clicked: ClickedSource | null; setClicked: (s: ClickedSource) => void }>({
  clicked: null,
  setClicked: () => {},
});

type Source = { id: string; slug: string; isDefault: boolean };

/** null means "not inside a MorphSource": a page header, which always carries its problem's name. */
const SourceContext = createContext<Source | null>(null);

/** Tracks the clicked source; forgets it once the new page is showing. */
export function MorphProvider({ children }: { children: React.ReactNode }) {
  const [clicked, setClicked] = useState<ClickedSource | null>(null);
  const pathname = usePathname();
  useEffect(() => setClicked(null), [pathname]);
  return <ClickedContext value={{ clicked, setClicked }}>{children}</ClickedContext>;
}

type MorphSourceProps = { id: string; slug: string; isDefault: boolean; children: React.ReactNode };

/** One place a problem appears that can morph into its page header. `id` must be unique on the page. */
export function MorphSource({ id, slug, isDefault, children }: MorphSourceProps) {
  return <SourceContext value={{ id, slug, isDefault }}>{children}</SourceContext>;
}

/** A link that makes its MorphSource the one the next transition morphs out of. */
export function MorphLink(props: React.ComponentProps<typeof Link>) {
  const source = useContext(SourceContext);
  const { setClicked } = useContext(ClickedContext);
  return (
    <Link
      {...props}
      onClick={(event) => {
        if (source) setClicked({ id: source.id, slug: source.slug });
        props.onClick?.(event);
      }}
    />
  );
}

/** Whether the enclosing source should carry its problem's transition name right now. */
function useCarriesName(): boolean {
  const source = useContext(SourceContext);
  const { clicked } = useContext(ClickedContext);
  if (!source) return true;
  if (clicked?.slug === source.slug) return clicked.id === source.id;
  return source.isDefault;
}

/** Wraps children in a named ViewTransition when the enclosing source carries the name. */
function Named({ name, share, children }: { name: string; share: string; children: React.ReactElement }) {
  return useCarriesName() ? (
    <ViewTransition name={name} share={share} default="none">
      {children}
    </ViewTransition>
  ) : (
    children
  );
}

/** A problem's title; morphs into the next page's heading. */
export function ProblemTitle({ slug, children }: { slug: string; children: React.ReactNode }) {
  return (
    <Named name={`problem-${slug}`} share="morph">
      <span className="inline-block">{children}</span>
    </Named>
  );
}

type ProblemBackdropProps = { slug: string; className: string };

/**
 * The background box of a problem's card, pill or page header; grows into the
 * next page's header box. Its parent must be `relative`, with content above it.
 */
export function ProblemBackdrop({ slug, className }: ProblemBackdropProps) {
  return (
    <Named name={`problem-box-${slug}`} share="box-morph">
      <div aria-hidden className={`absolute inset-0 ${className}`} />
    </Named>
  );
}

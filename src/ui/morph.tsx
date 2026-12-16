"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useState, ViewTransition } from "react";

/*
 * Which element a problem's or organization's title and box morph out of
 * when you navigate.
 *
 * Each morphing thing has a morph key (see morphKeys.ts). A
 * view-transition name must be unique on the page, but a thing can show up
 * more than once (a "Helps solve" pill and a "Why it matters" card for the
 * same parent). So each place it appears is a MorphSource. Default sources
 * carry the name until something else with that key is clicked; the clicked
 * source then takes it, so the animation starts where you clicked.
 */

type ClickedSource = { id: string; morphKey: string };

const ClickedContext = createContext<{ clicked: ClickedSource | null; setClicked: (s: ClickedSource) => void }>({
  clicked: null,
  setClicked: () => {},
});

type Source = { id: string; morphKey: string; isDefault: boolean };

/** null means "not inside a MorphSource": a page header, which always carries its name. */
const SourceContext = createContext<Source | null>(null);

/** Tracks the clicked source; forgets it once the new page is showing. */
export function MorphProvider({ children }: { children: React.ReactNode }) {
  const [clicked, setClicked] = useState<ClickedSource | null>(null);
  const pathname = usePathname();
  useEffect(() => setClicked(null), [pathname]);
  return <ClickedContext value={{ clicked, setClicked }}>{children}</ClickedContext>;
}

type MorphSourceProps = { id: string; morphKey: string; isDefault: boolean; children: React.ReactNode };

/** One place a problem or organization appears that can morph into its page header. `id` must be unique on the page. */
export function MorphSource({ id, morphKey, isDefault, children }: MorphSourceProps) {
  return <SourceContext value={{ id, morphKey, isDefault }}>{children}</SourceContext>;
}

/** A link that makes its MorphSource the one the next transition morphs out of. */
export function MorphLink(props: React.ComponentProps<typeof Link>) {
  const source = useContext(SourceContext);
  const { setClicked } = useContext(ClickedContext);
  return (
    <Link
      {...props}
      onClick={(event) => {
        if (source) setClicked({ id: source.id, morphKey: source.morphKey });
        props.onClick?.(event);
      }}
    />
  );
}

/** Whether the enclosing source should carry its transition name right now. */
function useCarriesName(): boolean {
  const source = useContext(SourceContext);
  const { clicked } = useContext(ClickedContext);
  if (!source) return true;
  if (clicked?.morphKey === source.morphKey) return clicked.id === source.id;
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

/** A title that morphs into the next page's heading. */
export function MorphTitle({ morphKey, children }: { morphKey: string; children: React.ReactNode }) {
  return (
    <Named name={morphKey} share="morph">
      <span className="inline-block">{children}</span>
    </Named>
  );
}

type MorphBoxProps = { morphKey: string | undefined; className: string };

/**
 * The background box of a card, pill, comment box or page header; grows
 * into the next page's box with the same key (no key: a plain box). Its
 * parent must be `relative`, with content above it.
 */
export function MorphBox({ morphKey, className }: MorphBoxProps) {
  const box = <div aria-hidden className={`absolute inset-0 ${className}`} />;
  return morphKey ? (
    <Named name={`${morphKey}-box`} share="box-morph">
      {box}
    </Named>
  ) : (
    box
  );
}

type MorphPartProps = { morphKey: string | undefined; children: React.ReactElement };

/**
 * Any one element (an avatar, a line of text) that glides into the element
 * with the same key on the next page, cross-fading its content on the way.
 * No key: the element as it is.
 */
export function MorphPart({ morphKey, children }: MorphPartProps) {
  return morphKey ? (
    <Named name={morphKey} share="morph">
      {children}
    </Named>
  ) : (
    children
  );
}

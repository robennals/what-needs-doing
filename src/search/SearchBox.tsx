"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { themeFor } from "@/src/ui/colors";
import { OrganizationBadge } from "@/src/ui/OrganizationCard";
import { searchEntries, type SearchEntry } from "./search";

/** The index is the same for every search box, so fetch it once per page load. */
let indexRequest: Promise<SearchEntry[]> | null = null;
function loadIndex(): Promise<SearchEntry[]> {
  indexRequest ??= fetch("/search-index")
    // The body is what app/search-index/route.ts returns: getSearchIndex's SearchEntry[].
    .then((r) => (r.ok ? (r.json() as Promise<SearchEntry[]>) : Promise.reject(new Error(`search index: ${r.status}`))))
    .catch((error: unknown) => {
      indexRequest = null; // let the next focus try again
      throw error;
    });
  return indexRequest;
}

/**
 * The header search box. Fetches the list of problems and organizations the
 * first time it is focused, then filters it as you type. Up and down move
 * through the results, Enter opens one, Escape clears the box, and Ctrl+K
 * (⌘K on a Mac) anywhere on the page jumps to it. A single-key shortcut such
 * as "/" would fire by accident for people using speech input (WCAG 2.1.4).
 *
 * Built as an ARIA combobox: focus stays in the box while the arrow keys move
 * the highlighted option, and a hidden status line tells screen-reader users
 * how many results there are.
 */
export function SearchBox() {
  const router = useRouter();
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [index, setIndex] = useState<SearchEntry[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const groups = useMemo(() => (index ? searchEntries(index, query) : { problems: [], organizations: [] }), [index, query]);
  /** Both sections in display order, so the arrow keys can move across them. */
  const results = [...groups.problems, ...groups.organizations];
  const showList = open && query.trim() !== "";

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key.toLowerCase() !== "k" || !(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey) return;
      e.preventDefault();
      inputRef.current?.focus();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function startLoading() {
    if (index) return;
    setFailed(false);
    loadIndex().then(setIndex, () => setFailed(true));
  }

  /** After choosing a result: clear the box and let the new page take focus. */
  function close() {
    setOpen(false);
    setQuery("");
    inputRef.current?.blur();
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (results.length === 0) return;
      e.preventDefault();
      setOpen(true);
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((a) => (a + step + results.length) % results.length);
    } else if (e.key === "Enter") {
      const chosen = results[active];
      if (!showList || !chosen) return;
      e.preventDefault();
      close();
      router.push(chosen.href);
    } else if (e.key === "Escape") {
      // Clear but keep focus here, so keyboard users don't lose their place.
      setOpen(false);
      setQuery("");
    }
  }

  const optionId = (i: number) => `${listId}-option-${i}`;
  const status = !showList
    ? ""
    : failed
      ? "Search isn't available right now."
      : !index
        ? "Loading…"
        : results.length === 0
          ? `Nothing matches "${query.trim()}".`
          : `${results.length} ${results.length === 1 ? "result" : "results"}. Use up and down to choose one.`;

  return (
    <div className="relative w-full sm:max-w-xs">
      <input
        ref={inputRef}
        type="search"
        role="combobox"
        aria-label="Search problems and organizations"
        aria-keyshortcuts="Control+K Meta+K"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList && results[active] ? optionId(active) : undefined}
        placeholder="Search…"
        value={query}
        onFocus={() => {
          startLoading();
          setOpen(true);
        }}
        onBlur={() => setOpen(false)}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onKeyDown={onKeyDown}
        className="w-full rounded-full border border-stone-300 bg-white px-4 py-1.5 text-sm placeholder:text-stone-500 focus:border-stone-500"
      />
      {showList && (
        <div className="absolute inset-x-0 z-20 mt-2 sm:left-auto sm:w-[28rem] overflow-hidden rounded-xl bg-white shadow-lg ring-1 ring-stone-200">
          <div id={listId} role="listbox" aria-label="Search results">
            {(
              [
                ["Problems", groups.problems, 0],
                ["Organizations", groups.organizations, groups.problems.length],
              ] as const
            ).map(
              ([label, entries, offset]) =>
                entries.length > 0 && (
                  <ul key={label} role="group" aria-label={label} data-testid={`search-${label.toLowerCase()}`}>
                    {/* The group's aria-label already names it for screen readers. */}
                    <li role="none" aria-hidden className="px-4 pt-3 pb-1 text-xs font-semibold uppercase tracking-wide text-stone-600">
                      {label}
                    </li>
                    {entries.map((entry, j) => {
                      const i = offset + j;
                      return (
                        <li key={entry.href} role="none">
                          {/* The link itself is the option, so there's no control nested inside another. */}
                          <Link
                            href={entry.href}
                            id={optionId(i)}
                            role="option"
                            aria-selected={i === active}
                            data-testid="search-result"
                            tabIndex={-1}
                            // Navigate before the input's blur hides the list.
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={close}
                            onMouseEnter={() => setActive(i)}
                            className={`flex items-start gap-3 px-4 py-2 ${i === active ? "bg-stone-100" : ""}`}
                          >
                            <ResultIcon entry={entry} />
                            <span className="min-w-0">
                              <span className="block truncate text-sm font-semibold">{entry.title}</span>
                              <span className="block truncate text-xs text-stone-600">{entry.summary}</span>
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                ),
            )}
          </div>
          {results.length === 0 && (
            <p aria-hidden data-testid="search-empty" className="px-4 py-3 text-sm text-stone-600">
              {status}
            </p>
          )}
        </div>
      )}
      {/* Always rendered, so screen readers are already watching it when the text changes. */}
      <p role="status" className="sr-only">
        {status}
      </p>
    </div>
  );
}

/** A problem shows a dot in its goal's colour; an organization shows its initials badge, as on its cards. */
function ResultIcon({ entry }: { entry: SearchEntry }) {
  if (entry.kind === "organization") return <OrganizationBadge name={entry.title} className="mt-0.5 h-5 w-5 rounded text-[9px]" />;
  return <span aria-hidden className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${themeFor(entry.colorKey).fill}`} />;
}

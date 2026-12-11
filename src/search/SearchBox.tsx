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
 * through the results, Enter opens one, Escape closes the list, and "/"
 * anywhere on the page jumps to the box.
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
      if (e.key !== "/" || e.metaKey || e.ctrlKey) return;
      // Leave "/" alone while someone is typing in a field.
      const target = e.target;
      if (target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))) return;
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
      close();
    }
  }

  const optionId = (i: number) => `${listId}-option-${i}`;

  return (
    <div className="relative w-full sm:max-w-xs">
      <input
        ref={inputRef}
        type="search"
        role="combobox"
        aria-label="Search problems and organizations"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList && results[active] ? optionId(active) : undefined}
        placeholder="Search…  /"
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
        className="w-full rounded-full border border-stone-300 bg-white px-4 py-1.5 text-sm placeholder:text-stone-400 focus:border-stone-500 focus:outline-none"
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
                    <li role="presentation" className="px-4 pt-3 pb-1 text-xs font-semibold uppercase tracking-wide text-stone-400">
                      {label}
                    </li>
                    {entries.map((entry, j) => {
                      const i = offset + j;
                      return (
                        <li key={entry.href} id={optionId(i)} role="option" aria-selected={i === active} data-testid="search-result">
                          <Link
                            href={entry.href}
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
                              <span className="block truncate text-xs text-stone-500">{entry.summary}</span>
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
            <p className="px-4 py-3 text-sm text-stone-500">
              {failed ? "Search isn't available right now." : index ? `Nothing matches "${query.trim()}".` : "Loading…"}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/** A problem shows a dot in its goal's colour; an organization shows its initials badge, as on its cards. */
function ResultIcon({ entry }: { entry: SearchEntry }) {
  if (entry.kind === "organization") return <OrganizationBadge name={entry.title} className="mt-0.5 h-5 w-5 rounded text-[9px]" />;
  return <span aria-hidden className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${themeFor(entry.colorKey).fill}`} />;
}

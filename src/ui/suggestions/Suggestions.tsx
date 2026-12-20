"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { SuggestionKind } from "@/src/db/schema";
import { suggest } from "@/src/suggestions/actions";
import { MAX_SUGGESTION_BODY, MAX_SUGGESTION_TITLE, MAX_SUGGESTION_URL } from "@/src/suggestions/limits";
import type { SuggestionView } from "@/src/suggestions/service";
import { currentPath, signInHref, useViewer, welcomeHref } from "@/src/ui/auth/viewer";
import { Avatar } from "@/src/ui/Avatar";
import { plural } from "@/src/ui/comments/counts";
import { RelativeTime } from "@/src/ui/comments/RelativeTime";
import { OutcomeBadge, ResolutionReply } from "@/src/ui/resolutions/ResolutionReply";

const COPY: Record<SuggestionKind, { cta: string; title: string; titlePlaceholder: string; body: string; bodyPlaceholder: string }> = {
  sub_problem: {
    cta: "Suggest something that would help",
    title: "What would help?",
    titlePlaceholder: "e.g. Build more homes near jobs",
    body: "How would it help solve this?",
    bodyPlaceholder: "Links to evidence are welcome.",
  },
  organization: {
    cta: "Suggest an organization",
    title: "Organization",
    titlePlaceholder: "Its name",
    body: "What do they do on this?",
    bodyPlaceholder: "What they work on, and roughly how much.",
  },
};

type Props = { problemSlug: string; kind: SuggestionKind; initial: SuggestionView[] };

/**
 * Members' suggestions for a section of a problem page, folded away behind a
 * count until someone opens them, and a link to add one. Open suggestions come
 * first; resolved ones follow, in full, with the editors' reply, whether or not
 * they were added, so anyone can see what was taken and what wasn't.
 */
export function Suggestions({ problemSlug, kind, initial }: Props) {
  const router = useRouter();
  const { viewer, loaded } = useViewer();
  // Suggestions made on this visit: the pre-built page won't have them yet.
  const [mine, setMine] = useState<SuggestionView[]>([]);
  const [expanded, setExpanded] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const shown = [...initial, ...mine.filter((m) => !initial.some((s) => s.id === m.id))];
  const open = shown.filter((s) => !s.resolution);
  const resolved = shown.filter((s) => s.resolution);
  const mineIds = new Set(mine.map((m) => m.id));
  const copy = COPY[kind];

  function openForm() {
    if (loaded && !viewer) return router.push(signInHref(currentPath()));
    if (viewer && !viewer.name.trim()) return router.push(welcomeHref(currentPath()));
    setNotice(null);
    setFormOpen(true);
  }

  return (
    <div data-testid={`suggestions-${kind}`} className="vt-arrive mt-3">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
        {shown.length > 0 && (
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
            className="inline-flex items-center gap-1.5 text-stone-500 hover:text-stone-900"
          >
            <span aria-hidden className={`inline-block transition ${expanded ? "rotate-90" : ""}`}>
              ›
            </span>
            {expanded ? "Hide" : "Show"} {plural(shown.length, "suggestion")} from members
          </button>
        )}
        {!formOpen && (
          <button type="button" onClick={openForm} className="font-medium text-stone-600 underline-offset-2 hover:text-stone-900 hover:underline">
            + {copy.cta}
          </button>
        )}
      </div>

      {expanded && open.length > 0 && (
        <>
          <p className="mt-3 text-xs text-stone-400">Suggested by members and not yet reviewed.</p>
          <ul className="mt-2 grid gap-2 sm:grid-cols-2">
            {open.map((s) => (
              <SuggestionCard key={s.id} suggestion={s} isMine={mineIds.has(s.id)} />
            ))}
          </ul>
        </>
      )}

      {expanded && resolved.length > 0 && (
        <>
          <h3 className="mt-4 text-xs font-semibold uppercase tracking-wide text-stone-500">Resolved</h3>
          <ul className="mt-2 grid gap-2 sm:grid-cols-2">
            {resolved.map((s) => (
              <SuggestionCard key={s.id} suggestion={s} isMine={false} />
            ))}
          </ul>
        </>
      )}

      {formOpen && (
        <SuggestionForm
          problemSlug={problemSlug}
          kind={kind}
          onCancel={() => setFormOpen(false)}
          onDone={(suggestion, hiddenReason) => {
            setFormOpen(false);
            if (hiddenReason) {
              setNotice(`Thanks. An editor will look at it, but it won't be shown to others: ${hiddenReason}`);
              return;
            }
            setMine((list) => [...list, suggestion]);
            setExpanded(true);
            setNotice("Thanks! An editor will review it and, if it fits, add it to the map.");
          }}
        />
      )}

      {notice && (
        <p role="status" className="mt-3 text-sm text-stone-600">
          {notice}
        </p>
      )}
    </div>
  );
}

function SuggestionCard({ suggestion, isMine }: { suggestion: SuggestionView; isMine: boolean }) {
  const { resolution } = suggestion;
  return (
    <li data-testid="suggestion" className="rounded-2xl border-2 border-dashed border-stone-300 bg-white/60 p-4 text-stone-600">
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-semibold text-stone-700">{suggestion.title}</h3>
        {resolution ? <OutcomeBadge outcome={resolution.outcome} /> : <span className="shrink-0 rounded-full bg-stone-200 px-2 py-0.5 text-xs">suggested</span>}
      </div>
      {suggestion.url && (
        <a href={suggestion.url} target="_blank" rel="noreferrer nofollow ugc" className="mt-0.5 block truncate text-sm text-stone-500 underline underline-offset-2">
          {suggestion.url.replace(/^https?:\/\//, "").replace(/\/$/, "")}
        </a>
      )}
      <p className="mt-1 whitespace-pre-line text-sm">{suggestion.body}</p>
      <p className="mt-3 flex items-center gap-2 text-xs text-stone-400">
        <Avatar name={suggestion.author.name} image={suggestion.author.image} size="sm" />
        <span>{isMine ? "Yours, waiting for review" : suggestion.author.name}</span>
        <span aria-hidden>·</span>
        <RelativeTime iso={suggestion.createdAt} />
      </p>
      {resolution && <ResolutionReply resolution={resolution} />}
    </li>
  );
}

type FormProps = {
  problemSlug: string;
  kind: SuggestionKind;
  onCancel: () => void;
  onDone: (suggestion: SuggestionView, hiddenReason: string | null) => void;
};

function SuggestionForm({ problemSlug, kind, onCancel, onDone }: FormProps) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const copy = COPY[kind];
  const field = "mt-1 block w-full rounded-xl bg-white px-3 py-2 text-[15px] ring-1 ring-stone-200 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-stone-900";

  function submit() {
    if (pending) return;
    setError(null);
    startTransition(async () => {
      const result = await suggest({ problemSlug, kind, title, url: kind === "organization" ? url : undefined, body });
      if (result.ok) onDone(result.suggestion, result.hiddenReason);
      else if (result.needs === "sign-in") router.push(signInHref(currentPath()));
      else if (result.needs === "name") router.push(welcomeHref(currentPath()));
      else setError(result.error);
    });
  }

  return (
    <form
      data-testid="suggestion-form"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="mt-3 max-w-xl space-y-3 rounded-2xl bg-stone-50 p-4 ring-1 ring-stone-200"
    >
      <label className="block text-sm font-medium text-stone-700">
        {copy.title}
        <input
          autoFocus
          value={title}
          maxLength={MAX_SUGGESTION_TITLE}
          placeholder={copy.titlePlaceholder}
          onChange={(e) => setTitle(e.target.value)}
          className={field}
        />
      </label>
      {kind === "organization" && (
        <label className="block text-sm font-medium text-stone-700">
          Website <span className="font-normal text-stone-400">(optional)</span>
          <input
            type="url"
            inputMode="url"
            value={url}
            maxLength={MAX_SUGGESTION_URL}
            placeholder="example.org"
            onChange={(e) => setUrl(e.target.value)}
            className={field}
          />
        </label>
      )}
      <label className="block text-sm font-medium text-stone-700">
        {copy.body}
        <textarea
          value={body}
          rows={3}
          maxLength={MAX_SUGGESTION_BODY}
          placeholder={copy.bodyPlaceholder}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submit();
          }}
          className={`${field} resize-y`}
        />
      </label>
      <p className="text-xs text-stone-500">Suggestions are shown, marked as suggested, until an editor reviews them.</p>
      {error && (
        <p role="alert" className="text-sm text-rose-700">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="rounded-full px-3 py-1.5 text-sm font-medium text-stone-500 hover:text-stone-900">
          Cancel
        </button>
        <button
          type="submit"
          disabled={!title.trim() || !body.trim() || pending}
          className="rounded-full bg-stone-900 px-4 py-1.5 text-sm font-semibold text-white transition hover:bg-stone-700 disabled:opacity-40"
        >
          {pending ? "Sending…" : "Suggest"}
        </button>
      </div>
    </form>
  );
}

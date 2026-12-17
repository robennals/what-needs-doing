"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { MAX_COMMENT_LENGTH } from "@/src/comments/limits";
import type { PostResult } from "@/src/comments/service";
import type { CommentView } from "@/src/comments/tree";
import { currentPath, signInHref, useViewer, welcomeHref } from "@/src/ui/auth/viewer";
import { Avatar } from "@/src/ui/Avatar";
import { MorphBox, MorphPart } from "@/src/ui/morph";
import { avatarKey } from "@/src/ui/morphKeys";

type Props = {
  placeholder: string;
  submitLabel: string;
  pendingLabel?: string;
  initialText?: string;
  autoFocus?: boolean;
  /** Show the viewer's avatar beside the box (top-level composer). */
  withAvatar?: boolean;
  /** Lets another page's comment box (and avatar) grow into this one. */
  morphKey?: string;
  onSubmit: (body: string) => Promise<PostResult>;
  onDone: (comment: CommentView) => void;
  onCancel?: () => void;
};

/**
 * A comment box. Grows as you type; Ctrl/Cmd+Enter posts. Signed-out people
 * (and people who haven't chosen a name) see a link styled like the box,
 * which takes them to sign in and back. It's a link rather than a box that
 * redirects when focused, so tabbing past it never leaves the page (WCAG 3.2.1).
 */
export function Composer({ placeholder, submitLabel, pendingLabel = "Posting…", initialText = "", autoFocus, withAvatar, morphKey, onSubmit, onDone, onCancel }: Props) {
  const router = useRouter();
  const { viewer, loaded } = useViewer();
  const [text, setText] = useState(initialText);
  const [error, setError] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  const [pending, startTransition] = useTransition();
  const box = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [text]);

  // Focus once we know they can write here. Signed-out people aren't focused, since
  // focusing would send them straight to sign in before they asked to write.
  const autoFocused = useRef(false);
  useEffect(() => {
    if (!autoFocus || autoFocused.current || !loaded || !viewer?.name.trim()) return;
    autoFocused.current = true;
    box.current?.focus();
    box.current?.setSelectionRange(text.length, text.length);
  }, [autoFocus, loaded, viewer]);

  /** What someone must do before they can write here, once we know who they are. */
  const accountStep = !loaded ? null : !viewer ? "sign-in" : !viewer.name.trim() ? "name" : null;

  /** Whether the viewer can write. While the session is loading we assume so. */
  function requireAccount(): boolean {
    if (!loaded) return true;
    if (!viewer) {
      router.push(signInHref(currentPath()));
      return false;
    }
    if (!viewer.name.trim()) {
      router.push(welcomeHref(currentPath()));
      return false;
    }
    return true;
  }

  function submit() {
    if (!text.trim() || pending || !requireAccount()) return;
    setError(null);
    startTransition(async () => {
      const result = await onSubmit(text);
      if (result.ok) {
        setText("");
        setFocused(false);
        onDone(result.comment);
      } else if (result.needs === "sign-in") router.push(signInHref(currentPath()));
      else if (result.needs === "name") router.push(welcomeHref(currentPath()));
      else setError(result.error);
    });
  }

  const open = !accountStep && (focused || text.length > 0 || !!onCancel);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="flex gap-3"
    >
      {withAvatar && (
        <MorphPart morphKey={morphKey && avatarKey(morphKey)}>
          {viewer ? <Avatar name={viewer.name} image={viewer.image} /> : <span className="size-8 shrink-0 rounded-full bg-stone-200" aria-hidden />}
        </MorphPart>
      )}
      <div className="min-w-0 flex-1">
        <div className="group relative">
          {/* The box is drawn behind the text so it can morph without stretching the words. */}
          <MorphBox
            morphKey={morphKey}
            className={`rounded-2xl bg-white ring-1 ring-stone-500 transition ${open ? "shadow-sm" : ""} group-focus-within:ring-2 group-focus-within:ring-stone-900`}
          />
          <div className="relative">
            {accountStep ? (
              <Link
                href={accountStep === "sign-in" ? signInHref(currentPath()) : welcomeHref(currentPath())}
                className="block rounded-2xl px-4 py-3 text-[15px] leading-relaxed text-stone-500 focus-visible:outline-none"
              >
                {placeholder}
                <span className="sr-only">{accountStep === "sign-in" ? " (sign in first)" : " (choose a name first)"}</span>
              </Link>
            ) : (
              <textarea
                ref={box}
                value={text}
                rows={open ? 3 : 1}
                maxLength={MAX_COMMENT_LENGTH}
                placeholder={placeholder}
                aria-label={placeholder}
                onFocus={() => setFocused(true)}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submit();
                  if (e.key === "Escape" && onCancel) onCancel();
                }}
                className="block w-full resize-none rounded-2xl bg-transparent px-4 py-3 text-[15px] leading-relaxed placeholder:text-stone-500 focus:outline-none"
              />
            )}
            {open && (
              <div className="flex items-center justify-end gap-2 px-3 pb-3">
                {text.length > MAX_COMMENT_LENGTH - 500 && (
                  <span className="mr-auto pl-1 text-xs text-stone-600">{MAX_COMMENT_LENGTH - text.length} left</span>
                )}
                {onCancel && (
                  <button type="button" onClick={onCancel} className="rounded-full px-3 py-1.5 text-sm font-medium text-stone-600 hover:text-stone-900">
                    Cancel
                  </button>
                )}
                <button
                  type="submit"
                  disabled={!text.trim() || pending}
                  className="rounded-full bg-stone-900 px-4 py-1.5 text-sm font-semibold text-white transition hover:bg-stone-700 disabled:opacity-40"
                >
                  {pending ? pendingLabel : submitLabel}
                </button>
              </div>
            )}
          </div>
        </div>
        {error && (
          <p role="alert" className="mt-2 text-sm text-rose-700">
            {error}
          </p>
        )}
      </div>
    </form>
  );
}

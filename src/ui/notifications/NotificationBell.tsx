"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { markNotificationsRead } from "@/src/notifications/actions";
import type { NotificationView } from "@/src/notifications/store";
import { useViewer } from "@/src/ui/auth/viewer";
import { RelativeTime } from "@/src/ui/comments/RelativeTime";

type Notifications = { unread: number; items: NotificationView[] };

function BellIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </svg>
  );
}

async function load(): Promise<Notifications | null> {
  const response = await fetch("/api/notifications", { cache: "no-store" });
  // The body is what app/api/notifications/route.ts returns.
  return response.ok ? (response.json() as Promise<Notifications>) : null;
}

/**
 * The header's bell, for signed-in members: a count of what's new since they
 * last looked, and a panel listing their notifications (replies, the editors'
 * replies, new comments on pages they follow). Checks again whenever they
 * come back to the tab, so news they missed by email is waiting for them.
 */
export function NotificationBell() {
  const { viewer } = useViewer();
  const [data, setData] = useState<Notifications | null>(null);
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const viewerId = viewer?.id ?? null;

  const refresh = useCallback(async () => {
    const next = await load();
    if (next) setData(next);
  }, []);

  useEffect(() => {
    setData(null);
    if (!viewerId) return;
    void refresh();
    const onVisible = () => document.visibilityState === "visible" && void refresh();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [viewerId, refresh]);

  const close = useCallback(() => {
    setOpen(false);
    // What was new while the panel was open is now seen, so it loses its highlight next time.
    setData((d) => d && { ...d, items: d.items.map((n) => ({ ...n, read: true })) });
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    const onPointer = (e: PointerEvent) => e.target instanceof Node && !root.current?.contains(e.target) && close();
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open, close]);

  if (!viewerId) return null;
  // Holds the bell's place while it loads, so the header doesn't shift.
  if (!data) return <span className="inline-block size-8" aria-hidden />;

  const toggle = () => {
    if (open) return close();
    setOpen(true);
    if (data.unread > 0) {
      setData({ ...data, unread: 0 });
      void markNotificationsRead();
    }
  };

  const label = data.unread ? `Notifications, ${data.unread} new` : "Notifications";
  return (
    <div ref={root} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={label}
        title="Notifications"
        className="relative flex size-8 items-center justify-center rounded-full text-stone-600 transition hover:bg-stone-200 hover:text-stone-950"
      >
        <BellIcon className="size-5" />
        {data.unread > 0 && (
          <span
            data-testid="notification-count"
            className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] leading-none font-semibold text-white"
          >
            {data.unread > 9 ? "9+" : data.unread}
          </span>
        )}
      </button>
      {open && (
        <section
          id={panelId}
          aria-label="Notifications"
          className="absolute top-full right-0 z-20 mt-2 w-[min(22rem,calc(100vw-2.5rem))] overflow-hidden rounded-2xl bg-white shadow-lg ring-1 ring-stone-200"
        >
          <h2 className="border-b border-stone-100 px-4 py-3 text-sm font-semibold">Notifications</h2>
          {data.items.length === 0 ? (
            <p className="px-4 py-6 text-sm text-stone-500">
              Nothing yet. Replies to your comments, the editors&apos; replies to your suggestions, and new comments on pages you follow will show up here.
            </p>
          ) : (
            <ul className="max-h-[min(28rem,70vh)] divide-y divide-stone-100 overflow-y-auto">
              {data.items.map((n) => (
                <li key={n.id}>
                  <Link
                    href={n.href}
                    onClick={close}
                    data-testid="notification"
                    className={`block px-4 py-3 transition hover:bg-stone-50 ${n.read ? "" : "bg-amber-50"}`}
                  >
                    <span className="flex items-start gap-2">
                      <span className="flex-1 text-sm font-medium text-stone-900">
                        {!n.read && <span className="sr-only">New: </span>}
                        {n.title}
                      </span>
                      <RelativeTime iso={n.createdAt} className="shrink-0 text-xs text-stone-500" />
                    </span>
                    {n.body && <span className="mt-0.5 line-clamp-2 block text-sm text-stone-600">{n.body}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <p className="border-t border-stone-100 px-4 py-2.5 text-xs text-stone-500">
            <Link href="/account" prefetch={false} onClick={close} className="underline hover:text-stone-900">
              Choose which emails you get
            </Link>
          </p>
        </section>
      )}
    </div>
  );
}

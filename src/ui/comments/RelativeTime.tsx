"use client";

import { useEffect, useState } from "react";

/** "just now", "5m", "3h", "2d", then a date like "12 Mar" (with the year if not this year). */
export function relativeTime(iso: string, now: Date): string {
  const then = new Date(iso);
  const minutes = Math.round((now.getTime() - then.getTime()) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d`;
  return then.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    ...(then.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
  });
}

/**
 * A short "how long ago", kept current, with the full date on hover. Screen
 * readers hear the full date instead, since "5m" would be read as "5 metres".
 */
export function RelativeTime({ iso, className = "" }: { iso: string; className?: string }) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return (
    <time dateTime={iso} title={new Date(iso).toLocaleString()} className={className}>
      {/* Rendered after mount so the server and browser agree. */}
      {now ? (
        <>
          <span aria-hidden>{relativeTime(iso, now)}</span>
          <span className="sr-only">{new Date(iso).toLocaleString(undefined, { dateStyle: "long", timeStyle: "short" })}</span>
        </>
      ) : (
        " "
      )}
    </time>
  );
}

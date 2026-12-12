"use client";

import { authClient } from "@/src/auth/client";

export type Viewer = { id: string; name: string; image: string | null };

/**
 * Who is signed in, for client components on pre-built pages (which can't
 * know). Better Auth's session hook, reduced to what the UI shows.
 */
export function useViewer(): { viewer: Viewer | null; loaded: boolean; refresh: () => Promise<void> } {
  const { data, isPending, refetch } = authClient.useSession();
  const user = data?.user;
  return {
    viewer: user ? { id: user.id, name: user.name, image: user.image ?? null } : null,
    loaded: !isPending,
    refresh: () => refetch(),
  };
}

/** Where to send someone to sign in (or finish their profile) and come back here afterwards. */
export function signInHref(next: string): string {
  return `/sign-in?next=${encodeURIComponent(next)}`;
}

export function welcomeHref(next: string): string {
  return `/welcome?next=${encodeURIComponent(next)}`;
}

/** The current page, for coming back to after signing in. */
export function currentPath(): string {
  return `${window.location.pathname}${window.location.search}${window.location.hash}`;
}

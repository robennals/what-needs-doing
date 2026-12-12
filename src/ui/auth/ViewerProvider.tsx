"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";

export type Viewer = { id: string; name: string; image: string | null };

type ViewerState = {
  viewer: Viewer | null;
  /** False until the first check of who is signed in has come back. */
  loaded: boolean;
  refresh: () => Promise<void>;
};

const ViewerContext = createContext<ViewerState>({ viewer: null, loaded: false, refresh: async () => {} });

/**
 * Who is signed in, for client components on pre-built pages. Asks the
 * server once per page load (pages themselves are cached and can't know),
 * and again whenever sign-in state changes.
 */
export function ViewerProvider({ children }: { children: React.ReactNode }) {
  const [viewer, setViewer] = useState<Viewer | null>(null);
  const [loaded, setLoaded] = useState(false);
  const refresh = useCallback(async () => {
    const response = await fetch("/api/me", { cache: "no-store" });
    // The body is what app/api/me/route.ts returns.
    const body = response.ok ? ((await response.json()) as { viewer: Viewer | null }) : { viewer: null };
    setViewer(body.viewer);
    setLoaded(true);
  }, []);
  useEffect(() => {
    void refresh();
  }, [refresh]);
  return <ViewerContext value={{ viewer, loaded, refresh }}>{children}</ViewerContext>;
}

export function useViewer(): ViewerState {
  return useContext(ViewerContext);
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

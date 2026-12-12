"use client";

import { useEffect, useState } from "react";
import type { Preview } from "@/src/comments/queries";
import type { TargetRef } from "@/src/comments/target";
import { useViewer } from "@/src/ui/auth/ViewerProvider";

export type DiscussionSummary = { preview: Preview; following: boolean };

const requests = new Map<string, Promise<DiscussionSummary | null>>();

function load(target: TargetRef, viewerId: string): Promise<DiscussionSummary | null> {
  const key = `${target.kind}:${target.slug}:${viewerId}`;
  let request = requests.get(key);
  if (!request) {
    request = fetch(`/api/discussion?kind=${target.kind}&slug=${encodeURIComponent(target.slug)}`, { cache: "no-store" })
      // The body is what app/api/discussion/route.ts returns.
      .then((r) => (r.ok ? (r.json() as Promise<DiscussionSummary>) : null))
      .finally(() => setTimeout(() => requests.delete(key), 1000));
    requests.set(key, request);
  }
  return request;
}

/**
 * The comment preview and heart state for a pre-built topic page, fetched
 * once for both, and again when the signed-in person changes.
 */
export function useDiscussionSummary(target: TargetRef): DiscussionSummary | null {
  const { viewer, loaded } = useViewer();
  const [summary, setSummary] = useState<DiscussionSummary | null>(null);
  const viewerId = viewer?.id ?? "";
  useEffect(() => {
    if (!loaded) return;
    let live = true;
    void load(target, viewerId).then((s) => live && setSummary(s));
    return () => {
      live = false;
    };
  }, [target.kind, target.slug, viewerId, loaded]); // eslint-disable-line react-hooks/exhaustive-deps -- target is compared by value
  return summary;
}

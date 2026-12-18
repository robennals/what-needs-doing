import { and, eq, ne } from "drizzle-orm";
import type { Db } from "@/src/db/client";
import { organizations } from "@/src/db/schema";
import type { ColorKey } from "@/src/graph/colors";
import { getProblemHeader } from "@/src/graph/queries";

/** A page people can comment on and follow, as named in URLs. */
export type TargetRef = { kind: "problem" | "organization"; slug: string };

export type Target = TargetRef & {
  id: string;
  title: string;
  /** The page itself, e.g. /p/homelessness. */
  href: string;
  colorKey: ColorKey;
};

/** Column values selecting this target in the comments and follows tables. */
export function targetColumns(target: Pick<Target, "kind" | "id">): { problemId: string | null; organizationId: string | null } {
  return target.kind === "problem" ? { problemId: target.id, organizationId: null } : { problemId: null, organizationId: target.id };
}

export function discussionHref(target: Pick<TargetRef, "kind" | "slug">, commentId?: string): string {
  const base = `/${target.kind === "problem" ? "p" : "o"}/${target.slug}/comments`;
  return commentId ? `${base}/${commentId}` : base;
}

/** The cache tag on a page's comment preview as signed-out visitors see it, so changing a comment can expire it. */
export function publicPreviewTag(target: Pick<TargetRef, "kind" | "slug">): string {
  return `discussion-preview:${target.kind}:${target.slug}`;
}

/** A target named in a request, if it names one. */
export function parseTargetRef(kind: string | null, slug: string | null): TargetRef | null {
  return (kind === "problem" || kind === "organization") && slug ? { kind, slug } : null;
}

export async function resolveTarget(db: Db, ref: TargetRef): Promise<Target | null> {
  if (ref.kind === "problem") {
    const problem = await getProblemHeader(db, ref.slug);
    return problem && { kind: "problem", slug: problem.slug, id: problem.id, title: problem.title, href: `/p/${problem.slug}`, colorKey: problem.colorKey };
  }
  const [org] = await db
    .select({ id: organizations.id, slug: organizations.slug, name: organizations.name })
    .from(organizations)
    .where(and(eq(organizations.slug, ref.slug), ne(organizations.status, "rejected")));
  return org ? { kind: "organization", slug: org.slug, id: org.id, title: org.name, href: `/o/${org.slug}`, colorKey: null } : null;
}

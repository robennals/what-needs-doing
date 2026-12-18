import type { Db } from "@/src/db/client";
import { effortEstimates, externalAnalyses, links, organizations, priorityScores, problemOrganizations, problems } from "@/src/db/schema";
import type { ItemStatus } from "@/src/db/schema";
import type { ColorKey } from "./colors";

/** Test helpers for building small graphs. */
export async function addProblem(
  db: Db,
  slug: string,
  /** `colorKey` is stored as given: the content sync works it out, not these helpers. */
  opts: { isGoal?: boolean; isMeta?: boolean; status?: ItemStatus; title?: string; colorKey?: ColorKey } = {},
) {
  const [row] = await db
    .insert(problems)
    .values({
      slug,
      title: opts.title ?? slug,
      summary: `${slug} summary`,
      description: "",
      isGoal: opts.isGoal ?? false,
      isMeta: opts.isMeta ?? false,
      status: opts.status ?? "official",
      colorKey: opts.colorKey ?? null,
    })
    .returning();
  return row;
}

export async function addLink(
  db: Db,
  parentId: string,
  childId: string,
  priority: number | null,
  status: ItemStatus = "official",
) {
  const [link] = await db.insert(links).values({ parentId, childId, status }).returning();
  if (priority !== null) await addPriority(db, link.id, priority);
  return link;
}

/** Adds an official priority whose justification is "priority <n>" and whose one source is "source <n>". */
export async function addPriority(db: Db, linkId: string, score: number, createdAt?: Date) {
  await db.insert(priorityScores).values({
    linkId,
    score,
    justification: `priority ${score}`,
    sources: [{ title: `source ${score}`, url: `https://example.org/${score}` }],
    status: "official",
    ...(createdAt ? { createdAt } : {}),
  });
}

/** Adds an official effort estimate for 2025, explained as "effort". */
export async function addEffort(db: Db, problemId: string, figures: { usdPerYear?: number; people?: number }, createdAt?: Date) {
  await db.insert(effortEstimates).values({
    problemId,
    ...figures,
    year: 2025,
    justification: "effort",
    status: "official",
    ...(createdAt ? { createdAt } : {}),
  });
}

/** Adds an organization (named after its slug) working on a problem, with the note "<slug> works here". */
export async function addOrganization(db: Db, slug: string, problemId: string, status: ItemStatus = "official") {
  const [org] = await db
    .insert(organizations)
    .values({ slug, name: slug, kind: "nonprofit", url: `https://${slug}.example.org`, summary: `${slug} summary`, status })
    .returning();
  await db.insert(problemOrganizations).values({ problemId, organizationId: org.id, note: `${slug} works here`, status: "official" });
  return org;
}

/** Adds an outside analysis of a problem, titled and published by "<title>", at https://example.org/<title>. */
export async function addAnalysis(db: Db, problemId: string, title: string, status: ItemStatus = "official") {
  await db
    .insert(externalAnalyses)
    .values({ problemId, title, url: `https://example.org/${title}`, publisher: title, note: `${title} note`, status });
}

import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

/** Whether an item is approved by an editor, merely suggested by a member, or rejected. */
export const itemStatus = pgEnum("item_status", ["official", "suggested", "rejected"]);
export type ItemStatus = (typeof itemStatus.enumValues)[number];

export type Source = { title: string; url: string };
/** What each 1–5 level means for this problem's sub-problems, e.g. {5: "removes an extinction pathway"}. */
export type PriorityKey = Partial<Record<number, string>>;

export const problems = pgTable("problems", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  summary: text("summary").notNull(),
  description: text("description").notNull(),
  isGoal: boolean("is_goal").notNull().default(false),
  isMeta: boolean("is_meta").notNull().default(false),
  status: itemStatus("status").notNull(),
  priorityKey: jsonb("priority_key").$type<PriorityKey>(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** "child would significantly contribute to solving parent". */
export const links = pgTable(
  "links",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    parentId: uuid("parent_id").notNull().references(() => problems.id, { onDelete: "cascade" }),
    childId: uuid("child_id").notNull().references(() => problems.id, { onDelete: "cascade" }),
    status: itemStatus("status").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("links_parent_child").on(t.parentId, t.childId), check("links_not_self", sql`${t.parentId} <> ${t.childId}`)],
);

/** How much a link's child would help solve its parent. The newest official row is the current score. */
export const priorityScores = pgTable(
  "priority_scores",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    linkId: uuid("link_id").notNull().references(() => links.id, { onDelete: "cascade" }),
    score: integer("score").notNull(),
    justification: text("justification").notNull(),
    sources: jsonb("sources").$type<Source[]>().notNull().default([]),
    status: itemStatus("status").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [check("priority_score_range", sql`${t.score} between 1 and 5`)],
);

/** An organization doing work on problems. Organizations have no logins; we or members add them. */
export const organizations = pgTable("organizations", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  url: text("url").notNull(),
  summary: text("summary").notNull(),
  status: itemStatus("status").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** "organization does substantial work on problem", with a note on what it does there. */
export const problemOrganizations = pgTable(
  "problem_organizations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    problemId: uuid("problem_id").notNull().references(() => problems.id, { onDelete: "cascade" }),
    organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    note: text("note").notNull(),
    status: itemStatus("status").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("problem_organizations_pair").on(t.problemId, t.organizationId)],
);

/**
 * Roughly how much money and how many full-time people currently go into a
 * problem, from all sources. The newest official row is the current estimate.
 */
export const effortEstimates = pgTable(
  "effort_estimates",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    problemId: uuid("problem_id").notNull().references(() => problems.id, { onDelete: "cascade" }),
    usdPerYear: bigint("usd_per_year", { mode: "number" }),
    people: integer("people"),
    year: integer("year").notNull(),
    justification: text("justification").notNull(),
    sources: jsonb("sources").$type<Source[]>().notNull().default([]),
    status: itemStatus("status").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("effort_has_a_figure", sql`${t.usdPerYear} is not null or ${t.people} is not null`),
    check("effort_figures_positive", sql`coalesce(${t.usdPerYear}, 1) > 0 and coalesce(${t.people}, 1) > 0`),
  ],
);

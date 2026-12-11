import { sql } from "drizzle-orm";
import {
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
export type PriorityKey = Partial<Record<1 | 2 | 3 | 4 | 5, string>>;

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

/** How bad a problem is. The newest official row is the current score. */
export const severityScores = pgTable(
  "severity_scores",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    problemId: uuid("problem_id").notNull().references(() => problems.id, { onDelete: "cascade" }),
    score: integer("score").notNull(),
    justification: text("justification").notNull(),
    sources: jsonb("sources").$type<Source[]>().notNull().default([]),
    status: itemStatus("status").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [check("severity_score_range", sql`${t.score} between 1 and 5`)],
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

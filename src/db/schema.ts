import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  bigint,
  boolean,
  check,
  index,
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

/**
 * What kind of organization it is. Government covers government agencies and
 * intergovernmental bodies (UN agencies, development banks), including those
 * that mainly fund others. Otherwise, a funder's main way of working on a
 * problem is paying others to (foundations, pooled funds), whatever its legal
 * form; a company is for-profit; and everything else (charities, universities,
 * research institutes) is a nonprofit.
 */
export const organizationKind = pgEnum("organization_kind", ["nonprofit", "for_profit", "funder", "government"]);
export type OrganizationKind = (typeof organizationKind.enumValues)[number];

export type Source = { title: string; url: string };
/** What each 1–5 level means for this problem's sub-problems, e.g. {5: "removes an extinction pathway"}. */
export type PriorityKey = Partial<Record<number, string>>;
/** How big a problem is, in one line ("~600,000 deaths a year"), and where that figure comes from. */
export type Magnitude = { text: string; source?: Source };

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
  magnitude: jsonb("magnitude").$type<Magnitude>(),
  /** Its colour: a goal's slug, "meta", or null. Worked out from the seed files by `colorKeys`, so pages needn't load the graph. */
  colorKey: text("color_key"),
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
  (t) => [
    unique("links_parent_child").on(t.parentId, t.childId),
    index("links_child").on(t.childId),
    check("links_not_self", sql`${t.parentId} <> ${t.childId}`),
  ],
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
  (t) => [
    check("priority_score_range", sql`${t.score} between 1 and 5`),
    // Finds a link's newest score.
    index("priority_scores_link_time").on(t.linkId, t.createdAt),
  ],
);

/** An organization doing work on problems. Organizations have no logins; we or members add them. */
export const organizations = pgTable("organizations", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  url: text("url").notNull(),
  summary: text("summary").notNull(),
  kind: organizationKind("kind").notNull(),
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
  (t) => [unique("problem_organizations_pair").on(t.problemId, t.organizationId), index("problem_organizations_organization").on(t.organizationId)],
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
    // Finds a problem's newest estimate.
    index("effort_estimates_problem_time").on(t.problemId, t.createdAt),
  ],
);

/**
 * Someone else's analysis of a problem, e.g. a research review or a
 * problem profile. Shown alongside our own breakdown, never
 * instead of it.
 */
export const externalAnalyses = pgTable(
  "external_analyses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    problemId: uuid("problem_id").notNull().references(() => problems.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    url: text("url").notNull(),
    /** Who wrote it, e.g. "80,000 Hours". */
    publisher: text("publisher").notNull(),
    /** What it covers that our page doesn't, in a sentence. */
    note: text("note").notNull(),
    status: itemStatus("status").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("external_analyses_problem_url").on(t.problemId, t.url)],
);

// ---- Accounts (Better Auth). Property names are the ones Better Auth expects. ----

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  /** Email me when someone replies to my comment. */
  replyEmails: boolean("reply_emails").notNull().default(true),
  /** Send me the daily email about pages I follow. */
  digestEmails: boolean("digest_emails").notNull().default(true),
  /** When the last daily round reached this person (by email, or only as notifications); the next covers everything since. */
  digestSentAt: timestamp("digest_sent_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [index("session_user").on(t.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("account_user").on(t.userId)],
);

/** Sign-in PINs waiting to be used. */
export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("verification_identifier").on(t.identifier)],
);

/** Better Auth's request counts, kept in the database so limits hold across serverless instances. */
export const rateLimit = pgTable("rate_limit", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: bigint("last_request", { mode: "number" }).notNull(),
});

// ---- Discussion ----

/** What the abuse check decided: shown, folded behind "Show hidden comment", or never shown. */
export const commentModeration = pgEnum("comment_moderation", ["visible", "collapsed", "refused"]);
export type CommentModeration = (typeof commentModeration.enumValues)[number];

/** A comment on a problem or an organization page, optionally replying to another comment. */
export const comments = pgTable(
  "comments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    problemId: uuid("problem_id").references(() => problems.id, { onDelete: "cascade" }),
    organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }),
    parentId: uuid("parent_id").references((): AnyPgColumn => comments.id, { onDelete: "cascade" }),
    authorId: text("author_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    moderation: commentModeration("moderation").notNull(),
    /** The abuse check's one-sentence reason, shown only to the author. */
    moderationReason: text("moderation_reason"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    editedAt: timestamp("edited_at", { withTimezone: true }),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => [
    check("comments_one_target", sql`num_nonnulls(${t.problemId}, ${t.organizationId}) = 1`),
    index("comments_problem").on(t.problemId),
    index("comments_organization").on(t.organizationId),
    index("comments_parent").on(t.parentId),
    index("comments_author_time").on(t.authorId, t.createdAt),
  ],
);

// ---- Suggestions ----

/** What a member is suggesting a problem is missing: something that would help solve it, or someone working on it. */
export const suggestionKind = pgEnum("suggestion_kind", ["sub_problem", "organization"]);
export type SuggestionKind = (typeof suggestionKind.enumValues)[number];

/**
 * A member's free-text suggestion for a problem page, waiting for an editor.
 * Kept apart from the map's own tables because it isn't map content yet: an
 * editor turns it into a proper problem, link and score (or organization and
 * note), with sources, in `seed/areas/`, and answers it in `seed/resolutions.ts`.
 * It's open until it has a row in `resolutions`.
 *
 * The database still has the old `status`, `review_note` and `reviewed_at`
 * columns, unused: deployments from before replies read them, so they're
 * dropped in a later deploy, once none of those can still be serving.
 */
export const suggestions = pgTable(
  "suggestions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    problemId: uuid("problem_id")
      .notNull()
      .references(() => problems.id, { onDelete: "cascade" }),
    kind: suggestionKind("kind").notNull(),
    authorId: text("author_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** The sub-problem's title, or the organization's name. */
    title: text("title").notNull(),
    /** The organization's website; null for sub-problems. */
    url: text("url"),
    /** How it would help, or what the organization does on this problem. */
    body: text("body").notNull(),
    /** The abuse check's verdict, as for comments: only visible suggestions are shown to others. */
    moderation: commentModeration("moderation").notNull(),
    moderationReason: text("moderation_reason"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("suggestions_url_only_for_organizations", sql`${t.kind} = 'organization' or ${t.url} is null`),
    index("suggestions_problem").on(t.problemId),
    index("suggestions_author_time").on(t.authorId, t.createdAt),
  ],
);

// ---- Editors' replies ----

/** What the editors did with a suggestion (or a comment that amounted to one). */
export const resolutionOutcome = pgEnum("resolution_outcome", ["added", "not_added"]);
export type ResolutionOutcome = (typeof resolutionOutcome.enumValues)[number];

/** A page a reply points to, by slug, so it follows renames and shows the page's current title. */
export type ResolutionLink = { kind: "problem" | "organization"; slug: string };

/**
 * The editors' public reply to a suggestion or comment. Written in
 * `seed/resolutions.ts` and copied here by the deploy's content sync; never
 * edited on the site.
 */
export const resolutions = pgTable(
  "resolutions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    suggestionId: uuid("suggestion_id")
      .unique()
      .references(() => suggestions.id, { onDelete: "cascade" }),
    commentId: uuid("comment_id")
      .unique()
      .references(() => comments.id, { onDelete: "cascade" }),
    outcome: resolutionOutcome("outcome").notNull(),
    reply: text("reply").notNull(),
    links: jsonb("links").$type<ResolutionLink[]>().notNull().default([]),
    /** When the sync first wrote it; shown as the reply's date. */
    resolvedAt: timestamp("resolved_at", { withTimezone: true }).notNull().defaultNow(),
    /** The Vercel deployment whose build synced it: that deployment shows it before it's published. */
    deploymentId: text("deployment_id"),
    /** Set by the next production sync, once the deployment that carried it has gone live; shown everywhere from then on. */
    publishedAt: timestamp("published_at", { withTimezone: true }),
    /** When `pnpm suggestions notify --send` emailed the author (or skipped them because they turned reply emails off). */
    emailedAt: timestamp("emailed_at", { withTimezone: true }),
  },
  (t) => [check("resolutions_one_target", sql`num_nonnulls(${t.suggestionId}, ${t.commentId}) = 1`)],
);

/** "Send me the daily email about new comments on this page." */
export const follows = pgTable(
  "follows",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    problemId: uuid("problem_id").references(() => problems.id, { onDelete: "cascade" }),
    organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("follows_one_target", sql`num_nonnulls(${t.problemId}, ${t.organizationId}) = 1`),
    unique("follows_user_problem").on(t.userId, t.problemId),
    unique("follows_user_organization").on(t.userId, t.organizationId),
  ],
);

// ---- Notifications ----

/** What a notification is about; each matches an email the site sends. */
export const notificationKind = pgEnum("notification_kind", ["reply", "followed_page", "resolution", "new_comment", "new_suggestion"]);
export type NotificationKind = (typeof notificationKind.enumValues)[number];

/**
 * One entry in a member's notifications panel (the bell in the header).
 * Everything the site emails a member about also lands here, so they see it
 * when they come back even if they missed the email, or turned that email
 * off. Written once, with its text, like the email it goes with.
 */
export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    kind: notificationKind("kind").notNull(),
    /** One line saying what happened, e.g. "Bob replied to you on Homelessness". */
    title: text("title").notNull(),
    /** A short excerpt of what was written, or "". */
    body: text("body").notNull(),
    /** Site-relative link to where it happened. */
    href: text("href").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    /** When the member opened the panel with it in; null while it's new. */
    readAt: timestamp("read_at", { withTimezone: true }),
  },
  (t) => [index("notifications_user_time").on(t.userId, t.createdAt)],
);

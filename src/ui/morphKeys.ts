/** Morph keys name what a title or box morphs into: the same key on two pages links their elements. */
export const problemKey = (slug: string) => `problem-${slug}`;
export const organizationKey = (slug: string) => `org-${slug}`;

/** A topic's new-comment box: the preview's "Write a comment…" grows into the discussion page's box. */
export const composerKey = (target: { kind: string; slug: string }) => `composer-${target.kind}-${target.slug}`;
export const avatarKey = (morphKey: string) => `${morphKey}-avatar`;

/** One part ("avatar", "meta", "body") of a comment, shared by its preview and its place in the discussion. */
export const commentKey = (id: string, part: "avatar" | "meta" | "body") => `comment-${id}-${part}`;

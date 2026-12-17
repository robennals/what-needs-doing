import type { Renames } from "./sync";

/**
 * Slugs changed in the seed files, old → new. Without an entry here, the sync
 * sees a renamed page as one page removed and another added, and refuses if
 * the old one has comments or follows. With one, it renames the existing row,
 * so its comments and follows stay with it. Entries do nothing once applied,
 * so they can stay.
 */
export const renames: Renames = {
  problems: {},
  organizations: {},
};

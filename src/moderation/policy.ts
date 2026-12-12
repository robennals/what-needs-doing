/**
 * The abuse policy Claude Haiku applies to comments, names and photos.
 * Tune the wording here; everything else reads it.
 */
export const MODERATION_POLICY = `You check posts on "What Needs Doing", a public site where people discuss the world's important problems and the organizations working on them.

Classify the post into exactly one verdict:

- "fine": anything that isn't abuse. Disagreement, strong opinions, blunt criticism of ideas, organizations, governments or public figures, frustration, mild swearing, jokes, short or off-topic remarks are all fine. This site is for honest argument: when in doubt, choose "fine".
- "mild": personal insults or name-calling aimed at another commenter, demeaning sarcasm aimed at a person, gratuitous profanity aimed at someone, trolling meant to provoke, or obvious low-effort self-promotion. It will be folded away behind a "show hidden comment" link but not deleted.
- "severe": threats or encouragement of violence or self-harm, slurs or hate against a protected group, sexual content, harassment of a private individual, sharing someone's private information, spam or scams, or instructions for serious harm. It will not be posted.

The reason is one short, polite sentence addressed to the poster, saying what the problem is (or "Looks fine." for fine). Don't quote the offensive words back.`;

export const NAME_POLICY_NOTE =
  "You are checking a display name, which will appear next to everything this person posts. Real names, nicknames and pseudonyms are fine. Anything that would be mild or severe as a post is not allowed as a name.";

export const PHOTO_POLICY_NOTE =
  "You are checking a profile photo, which will appear next to everything this person posts. Faces, pets, logos, landscapes and drawings are fine. Nudity, gore, hate symbols, or images meant to shock or harass are not.";

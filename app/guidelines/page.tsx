import type { Metadata } from "next";
import { InfoPage } from "@/src/ui/InfoPage";

export const metadata: Metadata = {
  title: "Community guidelines",
  description: "What is and isn't welcome in discussions on What Needs Doing, and how moderation works.",
};

/** The human-readable version of src/moderation/policy.ts; keep the two in step. */
export default function GuidelinesPage() {
  return (
    <InfoPage
      title="Community guidelines"
      intro="Discussions here exist to make the map better and to help people find work worth doing. Honest argument is welcome; abuse is not."
    >
      <h2>Welcome</h2>
      <ul>
        <li>Disagreement, including strong disagreement, with the map, with other commenters, or with organizations.</li>
        <li>Blunt criticism of ideas, organizations, governments and public figures.</li>
        <li>Corrections, better sources, and arguments that something deserves more or fewer stars.</li>
        <li>Short remarks, questions, jokes, and the occasional mild swear word.</li>
      </ul>
      <p>When in doubt, say it. This site would rather hear an awkward truth than a polite silence.</p>

      <h2>Folded away</h2>
      <p>
        These comments are kept but hidden behind a &ldquo;show hidden comment&rdquo; link, so readers choose whether to see them:
      </p>
      <ul>
        <li>Personal insults or name-calling aimed at another commenter.</li>
        <li>Demeaning sarcasm or profanity aimed at a person.</li>
        <li>Trolling meant to provoke rather than discuss.</li>
        <li>Obvious low-effort self-promotion.</li>
      </ul>

      <h2>Not allowed</h2>
      <p>These are refused and never posted:</p>
      <ul>
        <li>Threats, or encouragement of violence or self-harm.</li>
        <li>Slurs or hate against a protected group.</li>
        <li>Sexual content.</li>
        <li>Harassment of a private individual, or sharing someone&apos;s private information.</li>
        <li>Spam, scams, or instructions for causing serious harm.</li>
      </ul>

      <h2>Names and photos</h2>
      <p>
        Your display name and photo appear next to everything you post. Real names, nicknames and pseudonyms are all fine, as are photos of
        faces, pets, logos, landscapes or drawings. Names and photos follow the same rules as comments: nothing that would be folded away
        or refused as a comment, and no nudity, gore, hate symbols, or images meant to shock or harass.
      </p>

      <h2>How moderation works</h2>
      <p>
        Every comment, name and photo is checked automatically by an AI model before it appears. If it is folded away or refused, you are
        told why in a short sentence, and you can edit and try again. Automated checks make mistakes in both directions; if you think one
        got it wrong, please get in touch through the contact details on the About page.
      </p>
    </InfoPage>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { InfoPage } from "@/src/ui/InfoPage";
import { CREATOR } from "@/src/ui/site";

export const metadata: Metadata = {
  title: "Privacy",
  description: "What What Needs Doing collects about you, why, and who else sees it.",
};

export default function PrivacyPage() {
  return (
    <InfoPage
      title="Privacy"
      intro="What Needs Doing collects as little as it can: enough to let you sign in, take part in discussions and get the emails you ask for."
      updated="16 December 2026"
    >
      <h2>Reading the site</h2>
      <p>
        You can read everything on What Needs Doing without an account. The site doesn&apos;t use advertising, analytics or tracking
        cookies, and doesn&apos;t build a profile of what you read.
      </p>

      <h2>If you sign in</h2>
      <p>Signing in stores:</p>
      <ul>
        <li>
          <strong>Your email address</strong>, used to sign you in with a one-time code and to send the emails described below. It is
          never shown to other people.
        </li>
        <li>
          <strong>Your display name and optional photo</strong>, shown publicly next to your comments.
        </li>
        <li>
          <strong>Your comments</strong>, which are public. Comments you delete disappear from the site, but a record is kept so abuse can
          still be dealt with. Comments refused by moderation are kept on the same basis and never shown.
        </li>
        <li>
          <strong>The pages you follow</strong> and your email settings.
        </li>
        <li>
          <strong>Sign-in cookies</strong>, which keep you signed in. They are the only cookies the site sets.
        </li>
      </ul>

      <h2>Emails</h2>
      <p>
        Besides sign-in codes, the site can email you when someone replies to your comment and once a day about new discussion on pages
        you follow. Every email has a one-click unsubscribe link, and you can turn either kind off on your{" "}
        <Link href="/account">account page</Link>.
      </p>

      <h2>Services that handle your data</h2>
      <p>The site relies on a few outside services, each of which only receives what it needs:</p>
      <ul>
        <li>
          <strong>Vercel</strong> hosts the site and stores profile photos.
        </li>
        <li>
          <strong>Neon</strong> hosts the database.
        </li>
        <li>
          <strong>Resend</strong> delivers emails.
        </li>
        <li>
          <strong>Anthropic</strong> checks comments, display names and profile photos against the{" "}
          <Link href="/guidelines">community guidelines</Link> before they appear. It receives the text or image being checked and the
          title of the page, not your email address.
        </li>
      </ul>
      <p>Your information is never sold or shared for advertising.</p>

      <h2>Your choices</h2>
      <p>
        You can change your name and photo, delete your comments, and turn off emails at any time. To have your account and its data
        deleted, or to ask what is held about you, contact {CREATOR.name} through <a href={CREATOR.url}>robennals.org</a>.
      </p>

      <h2>Changes</h2>
      <p>If this policy changes, the new version will be posted here with a new date.</p>
    </InfoPage>
  );
}

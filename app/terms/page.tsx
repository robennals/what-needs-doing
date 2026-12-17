import type { Metadata } from "next";
import Link from "next/link";
import { InfoPage } from "@/src/ui/InfoPage";
import { CREATOR } from "@/src/ui/site";

export const metadata: Metadata = {
  title: "Terms of use",
  description: "The terms for using What Needs Doing and posting in its discussions.",
};

export default function TermsPage() {
  return (
    <InfoPage
      title="Terms of use"
      intro="By using What Needs Doing you agree to these terms. They are short and written to be read."
      updated="16 December 2026"
    >
      <h2>The map is a starting point, not advice</h2>
      <p>
        The problems, stars, effort figures and organization listings on this site are judgments and rough estimates, offered in good
        faith to help you think. They may be incomplete or wrong. Nothing here is professional, financial or career advice, and listing an
        organization is not an endorsement of it. Check what matters to you before acting on it.
      </p>

      <h2>Your account</h2>
      <p>
        You need an account only to comment and follow pages. Keep access to your email address secure, since that is how you sign in. You
        are responsible for what is posted from your account.
      </p>

      <h2>What you post</h2>
      <ul>
        <li>
          Follow the <Link href="/guidelines">community guidelines</Link>. Comments, names or photos that break them may be hidden or
          refused, and accounts that repeatedly break them may be suspended.
        </li>
        <li>Only post what you have the right to share.</li>
        <li>
          You keep ownership of your comments. By posting, you allow What Needs Doing to display them publicly on the site and in emails to
          people following the page, and to keep them as described in the <Link href="/privacy">privacy policy</Link>.
        </li>
      </ul>

      <h2>Links to other sites</h2>
      <p>
        The map links to sources and organizations elsewhere on the web. Those sites are not run by What Needs Doing, which isn&apos;t
        responsible for their content.
      </p>

      <h2>No warranty</h2>
      <p>
        The site is provided as it is, without guarantees that it will be accurate, complete or always available. To the extent the law
        allows, What Needs Doing and its creator are not liable for losses arising from its use.
      </p>

      <h2>Changes and contact</h2>
      <p>
        These terms may be updated as the site grows; the date above shows the latest version. Questions are welcome — contact{" "}
        {CREATOR.name} through <a href={CREATOR.url}>robennals.org</a>.
      </p>
    </InfoPage>
  );
}

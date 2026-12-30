import type { Metadata } from "next";
import Link from "next/link";
import { SearchBox } from "@/src/search/SearchBox";
import { AccountChip } from "@/src/ui/auth/AccountChip";
import { NotificationBell } from "@/src/ui/notifications/NotificationBell";
import { MorphProvider } from "@/src/ui/morph";
import { CREATOR } from "@/src/ui/site";
import { SiteFooter } from "@/src/ui/SiteFooter";
import { SiteMark } from "@/src/ui/SiteMark";
import Script from "next/script";
import "./globals.css";

const DESCRIPTION = "The world's important problems, how they connect, and who is working on them.";

export const metadata: Metadata = {
  title: { default: "What Needs Doing", template: "%s · What Needs Doing" },
  description: DESCRIPTION,
  authors: [{ name: CREATOR.name, url: CREATOR.url }],
  creator: CREATOR.name,
  openGraph: { type: "website", siteName: "What Needs Doing", title: "What Needs Doing", description: DESCRIPTION },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col bg-stone-50 text-stone-900 antialiased">
        {/* Lets keyboard and screen-reader users jump past the header; shown only when focused. */}
        <a
          href="#main"
          className="sr-only rounded-full bg-stone-900 text-sm font-medium text-white focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-30 focus:px-4 focus:py-2"
        >
          Skip to main content
        </a>
        <header className="mx-auto flex w-full max-w-5xl flex-wrap items-center gap-x-4 gap-y-3 px-5 py-5">
          <Link href="/" className="flex shrink-0 items-center gap-2 text-lg font-bold tracking-tight">
            <SiteMark />
            What Needs Doing
          </Link>
          {/* On phones the search box gets its own full-width row under the title. */}
          <search className="order-last w-full sm:order-none sm:flex sm:w-auto sm:flex-1 sm:justify-end">
            <SearchBox />
          </search>
          <nav aria-label="Site" className="ml-auto flex shrink-0 items-center gap-4 sm:ml-0">
            <Link href="/about" className="hidden text-sm font-medium text-stone-600 transition hover:text-stone-950 md:block">
              About
            </Link>
            <NotificationBell />
            <AccountChip />
          </nav>
        </header>
        <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-5 pb-20">
          <MorphProvider>{children}</MorphProvider>
        </main>
        <SiteFooter />
        {/* Cookieless analytics (github.com/robennals/analytics): no cookies, no ids kept across visits. */}
        <Script src="https://a.ennals.org/a.js" data-site="needs" strategy="afterInteractive" />
      </body>
    </html>
  );
}

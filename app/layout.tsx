import type { Metadata } from "next";
import Link from "next/link";
import { SearchBox } from "@/src/search/SearchBox";
import { AccountChip } from "@/src/ui/auth/AccountChip";
import { ViewerProvider } from "@/src/ui/auth/ViewerProvider";
import { MorphProvider } from "@/src/ui/morph";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "What Needs Doing", template: "%s · What Needs Doing" },
  description: "The world's important problems, how they connect, and who is working on them.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-stone-50 text-stone-900 antialiased">
        <ViewerProvider>
          <header className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-4 gap-y-3 px-5 py-5">
            <Link href="/" className="shrink-0 text-lg font-bold tracking-tight">
              What Needs Doing
            </Link>
            {/* On phones the search box gets its own full-width row under the title. */}
            <div className="order-last w-full sm:order-none sm:flex sm:w-auto sm:flex-1 sm:justify-end">
              <SearchBox />
            </div>
            <nav className="ml-auto flex shrink-0 items-center gap-4 sm:ml-0">
              <Link href="/under-served" className="text-sm font-medium text-stone-600 hover:text-stone-900">
                Under-served
              </Link>
              <AccountChip />
            </nav>
          </header>
          <main className="mx-auto max-w-5xl px-5 pb-20">
            <MorphProvider>{children}</MorphProvider>
          </main>
        </ViewerProvider>
      </body>
    </html>
  );
}

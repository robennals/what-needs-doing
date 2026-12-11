import type { Metadata } from "next";
import Link from "next/link";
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
        <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-5">
          <Link href="/" className="text-lg font-bold tracking-tight">
            What Needs Doing
          </Link>
          <nav>
            <Link href="/under-served" className="text-sm font-medium text-stone-600 hover:text-stone-900">
              Under-served
            </Link>
          </nav>
        </header>
        <main className="mx-auto max-w-5xl px-5 pb-20">
          <MorphProvider>{children}</MorphProvider>
        </main>
      </body>
    </html>
  );
}

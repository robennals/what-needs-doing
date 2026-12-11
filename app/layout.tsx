import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "What Needs Doing",
  description: "The world's important problems, how they connect, and who is working on them.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-stone-50 text-stone-900 antialiased">{children}</body>
    </html>
  );
}

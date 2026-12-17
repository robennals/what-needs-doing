import Link from "next/link";
import { CREATOR } from "@/src/ui/site";
import { SiteMark } from "@/src/ui/SiteMark";

const COLUMNS: { heading: string; links: { href: string; label: string }[] }[] = [
  {
    heading: "Explore",
    links: [
      { href: "/", label: "All goals" },
      { href: "/under-served", label: "Under-served problems" },
    ],
  },
  {
    heading: "About",
    links: [
      { href: "/about", label: "About the project" },
      { href: "/how-it-works", label: "How the map works" },
      { href: "/guidelines", label: "Community guidelines" },
    ],
  },
  {
    heading: "Legal",
    links: [
      { href: "/privacy", label: "Privacy" },
      { href: "/terms", label: "Terms of use" },
    ],
  },
];

/** Every page's footer: what the site is, where to read more, and who made it. */
export function SiteFooter() {
  return (
    <footer className="border-t border-stone-200 bg-white">
      <div className="mx-auto grid max-w-5xl gap-10 px-5 py-12 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
        <div className="max-w-xs">
          <Link href="/" className="flex items-center gap-2 font-bold tracking-tight">
            <SiteMark />
            What Needs Doing
          </Link>
          <p className="mt-3 text-sm text-stone-600">
            A map of the world&apos;s important problems, how they connect, and who is working on them.
          </p>
        </div>
        {COLUMNS.map((column) => (
          <nav key={column.heading} aria-label={column.heading}>
            <h2 className="text-xs font-semibold tracking-wider text-stone-500 uppercase">{column.heading}</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {column.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-stone-700 transition hover:text-stone-950 hover:underline">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-stone-100">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-5 text-sm text-stone-500">
          <p>
            Created by{" "}
            <a href={CREATOR.url} className="font-medium text-stone-700 hover:text-stone-950 hover:underline">
              {CREATOR.name}
            </a>
          </p>
          <p>© {new Date().getFullYear()} What Needs Doing</p>
        </div>
      </div>
    </footer>
  );
}

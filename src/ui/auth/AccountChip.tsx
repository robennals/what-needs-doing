"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Avatar } from "@/src/ui/Avatar";
import { signInHref, useViewer } from "./ViewerProvider";

/** The header's sign-in link, or the signed-in person's avatar linking to their account settings. */
export function AccountChip() {
  const { viewer, loaded } = useViewer();
  const pathname = usePathname();
  if (!loaded) return <span className="inline-block size-8" aria-hidden />;
  if (!viewer)
    return (
      <Link
        href={pathname.startsWith("/sign-in") ? "/sign-in" : signInHref(pathname)}
        className="rounded-full bg-stone-900 px-3.5 py-1.5 text-sm font-medium text-white transition hover:bg-stone-700"
      >
        Sign in
      </Link>
    );
  return (
    <Link href="/account" aria-label="Your account" title={viewer.name || "Your account"} className="block rounded-full ring-stone-300 transition hover:ring-2">
      <Avatar name={viewer.name} image={viewer.image} />
    </Link>
  );
}

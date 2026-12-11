import Link from "next/link";

export default function OrganizationNotFound() {
  return (
    <div className="py-20 text-center">
      <h1 className="text-2xl font-semibold">We don&apos;t list that organization</h1>
      <p className="mt-2 text-stone-600">It may have been renamed or removed.</p>
      <Link href="/" className="mt-6 inline-block underline">
        Back to all goals
      </Link>
    </div>
  );
}

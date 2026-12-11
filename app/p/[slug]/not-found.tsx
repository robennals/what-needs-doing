import Link from "next/link";

export default function ProblemNotFound() {
  return (
    <div className="py-20 text-center">
      <h1 className="text-2xl font-semibold">We haven&apos;t mapped that problem</h1>
      <p className="mt-2 text-stone-600">It may have been renamed or merged.</p>
      <Link href="/" className="mt-6 inline-block underline">
        Back to all goals
      </Link>
    </div>
  );
}

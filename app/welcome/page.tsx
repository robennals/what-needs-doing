import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/src/auth/session";
import { ProfileForm } from "@/src/ui/auth/ProfileForm";
import { safeNext } from "@/src/ui/auth/safeNext";

export const metadata: Metadata = { title: "Welcome" };

type Props = { searchParams: Promise<{ next?: string }> };

/** First sign-in: choose the name (and optional photo) shown next to your comments. */
export default async function WelcomePage({ searchParams }: Props) {
  const next = safeNext((await searchParams).next);
  const me = await getCurrentUser();
  if (!me) redirect(`/sign-in?next=${encodeURIComponent(`/welcome?next=${encodeURIComponent(next)}`)}`);
  return (
    <div className="mx-auto max-w-md pt-10">
      <h1 className="text-3xl font-bold tracking-tight">Welcome</h1>
      <p className="mt-2 text-stone-600">Choose the name people will see next to your comments. You can change it later.</p>
      <div className="mt-8">
        <ProfileForm name={me.name} image={me.image} submitLabel="Continue" next={next} />
      </div>
    </div>
  );
}

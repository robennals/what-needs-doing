import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/src/auth/session";
import { EmailSettings, SignOutButton } from "@/src/ui/auth/AccountSettings";
import { ProfileForm } from "@/src/ui/auth/ProfileForm";

export const metadata: Metadata = { title: "Your account" };

type Props = { searchParams: Promise<{ unsubscribed?: string }> };

const UNSUBSCRIBED: Record<string, string> = {
  reply: "You won't get emails about replies any more.",
  digest: "You won't get the daily email any more.",
  invalid: "That unsubscribe link didn't work. You can change your emails below.",
};

export default async function AccountPage({ searchParams }: Props) {
  const { unsubscribed } = await searchParams;
  const me = await getCurrentUser();
  if (!me) {
    if (unsubscribed && unsubscribed !== "invalid")
      return <p className="mx-auto max-w-md pt-10 text-lg">{UNSUBSCRIBED[unsubscribed]}</p>;
    redirect("/sign-in?next=/account");
  }
  return (
    <div className="mx-auto max-w-xl space-y-10 pt-10">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Your account</h1>
          <p className="mt-1 text-stone-500">{me.email}</p>
        </div>
        <SignOutButton />
      </div>
      {unsubscribed && UNSUBSCRIBED[unsubscribed] && (
        <p className="rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900 ring-1 ring-emerald-200">{UNSUBSCRIBED[unsubscribed]}</p>
      )}
      <section>
        <h2 className="text-xl font-semibold">Profile</h2>
        <div className="mt-4">
          <ProfileForm name={me.name} image={me.image} submitLabel="Save" />
        </div>
      </section>
      <section>
        <h2 className="text-xl font-semibold">Emails</h2>
        <div className="mt-4">
          <EmailSettings initial={{ replyEmails: me.replyEmails, digestEmails: me.digestEmails }} />
        </div>
      </section>
    </div>
  );
}

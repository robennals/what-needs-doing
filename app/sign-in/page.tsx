import type { Metadata } from "next";
import { DEMO_ACCOUNTS } from "@/seed/demo/accounts";
import { isLocalMode } from "@/src/env";
import { safeNext } from "@/src/ui/auth/safeNext";
import { SignInForm } from "@/src/ui/auth/SignInForm";

export const metadata: Metadata = { title: "Sign in" };
export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ next?: string }> };

export default async function SignInPage({ searchParams }: Props) {
  const next = safeNext((await searchParams).next);
  const demoAccounts = isLocalMode() ? DEMO_ACCOUNTS.map(({ email, name }) => ({ email, name })) : [];
  return (
    <div className="mx-auto max-w-md pt-10">
      <h1 className="text-3xl font-bold tracking-tight">Sign in</h1>
      <p className="mt-2 text-stone-600">To join the discussion and follow the problems you care about.</p>
      <div className="mt-8">
        <SignInForm next={next} demoAccounts={demoAccounts} />
      </div>
    </div>
  );
}

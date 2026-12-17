"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveEmailPrefs } from "@/src/auth/actions";
import { authClient } from "@/src/auth/client";
import { useViewer } from "./viewer";

type Prefs = { replyEmails: boolean; digestEmails: boolean };

function Toggle({ checked, onChange, label, detail }: { checked: boolean; onChange: (v: boolean) => void; label: string; detail: string }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200">
      <span>
        <span className="block text-sm font-medium">{label}</span>
        <span className="block text-sm text-stone-500">{detail}</span>
      </span>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span
        aria-hidden
        className="relative mt-0.5 h-6 w-10 shrink-0 rounded-full bg-stone-500 transition peer-checked:bg-stone-900 peer-focus-visible:ring-2 peer-focus-visible:ring-stone-900 peer-focus-visible:ring-offset-2 after:absolute after:top-0.5 after:left-0.5 after:size-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-4"
      />
    </label>
  );
}

export function EmailSettings({ initial }: { initial: Prefs }) {
  const [prefs, setPrefs] = useState(initial);
  const [, startTransition] = useTransition();
  const update = (change: Partial<Prefs>) => {
    const nextPrefs = { ...prefs, ...change };
    setPrefs(nextPrefs);
    startTransition(async () => void (await saveEmailPrefs(nextPrefs)));
  };
  return (
    <div className="space-y-2">
      <Toggle
        checked={prefs.replyEmails}
        onChange={(replyEmails) => update({ replyEmails })}
        label="Replies to my comments"
        detail="An email each time someone replies to you."
      />
      <Toggle
        checked={prefs.digestEmails}
        onChange={(digestEmails) => update({ digestEmails })}
        label="Daily email about pages I follow"
        detail="At most one a day, only when there's something new."
      />
    </div>
  );
}

export function SignOutButton() {
  const router = useRouter();
  const { refresh } = useViewer();
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          await authClient.signOut();
          await refresh();
          router.replace("/");
        })
      }
      className="rounded-full px-4 py-2 text-sm font-medium text-stone-600 ring-1 ring-stone-200 transition hover:bg-white"
    >
      {pending ? "Signing out…" : "Sign out"}
    </button>
  );
}

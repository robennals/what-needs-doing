"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { devPinFor, signInAsDemo } from "@/src/auth/actions";
import { authClient } from "@/src/auth/client";
import { Avatar } from "@/src/ui/Avatar";
import { useViewer, welcomeHref } from "./viewer";

const field =
  "w-full rounded-xl border-0 bg-white px-4 py-3 text-base shadow-sm ring-1 ring-stone-500 placeholder:text-stone-500 focus:ring-2 focus:ring-stone-900 focus:outline-none";
const primary =
  "w-full rounded-full bg-stone-900 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-stone-700 disabled:cursor-wait disabled:opacity-60";
const demoButton = "flex items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition hover:-translate-y-0.5 hover:shadow-md disabled:opacity-60";

type DemoAccount = { email: string; name: string };

/**
 * What to tell someone when a sign-in step fails: too many tries, our own
 * failure (a 5xx, or no response at all), or else `theirs` — a problem with
 * what they typed. Blaming their input for our failure sends them hunting for
 * a typo that isn't there.
 */
function failureMessage(error: { status?: number; code?: string; message?: string } | null, theirs: string): string {
  const { status, code, message } = error ?? {};
  if (code === "VERIFICATION_FAILED") return "We couldn't confirm that you're not a bot. Please reload the page and try again, or try another browser.";
  if (code === "TOO_MANY_EMAILS" && message) return message;
  if (status === 429) return "Too many tries. Please wait a minute.";
  if (!status || status >= 500) return "Sign-in isn't working on our side right now. Please try again in a few minutes.";
  return theirs;
}
type Props = { next: string; demoAccounts: DemoAccount[] };

/**
 * Email → PIN → signed in. In local mode it also lists the demo accounts
 * (one click each) and shows the PIN on screen instead of emailing it.
 */
export function SignInForm({ next, demoAccounts }: Props) {
  const router = useRouter();
  const { refresh } = useViewer();
  const [step, setStep] = useState<"email" | "pin">("email");
  const [email, setEmail] = useState("");
  const [pin, setPin] = useState("");
  const [devPin, setDevPin] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const pinInput = useRef<HTMLInputElement>(null);

  async function finish(name: string) {
    await refresh();
    router.replace(name.trim() ? next : welcomeHref(next));
  }

  function sendPin(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const { error } = await authClient.emailOtp.sendVerificationOtp({ email: email.trim(), type: "sign-in" });
      if (error) return setError(failureMessage(error, "Check that email address and try again."));
      setDevPin(await devPinFor(email.trim()));
      setStep("pin");
      requestAnimationFrame(() => pinInput.current?.focus());
    });
  }

  function verify(event?: React.FormEvent, code = pin) {
    event?.preventDefault();
    setError(null);
    startTransition(async () => {
      const { data, error } = await authClient.signIn.emailOtp({ email: email.trim(), otp: code });
      if (error || !data) return setError(failureMessage(error, "That PIN didn't work. Check it, or send a new one."));
      await finish(data.user.name);
    });
  }

  /** null: someone new, who hasn't set up their profile yet. */
  function demo(account: DemoAccount | null) {
    setError(null);
    startTransition(async () => {
      const { ok } = await signInAsDemo(account?.email ?? null);
      if (!ok) return setError("Couldn't sign in as that account.");
      await finish(account?.name ?? "");
    });
  }

  return (
    <div className="space-y-8">
      {demoAccounts.length > 0 && step === "email" && (
        <section data-testid="demo-accounts" className="rounded-3xl bg-amber-50 p-5 ring-1 ring-amber-200">
          <h2 className="text-sm font-semibold text-amber-900">Local development: sign in as a test account</h2>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {demoAccounts.map((account) => (
              <button
                key={account.email}
                type="button"
                disabled={pending}
                onClick={() => demo(account)}
                className={`${demoButton} bg-white shadow-sm ring-1 ring-amber-200`}
              >
                <Avatar name={account.name} image={null} />
                <span>
                  <span className="block text-sm font-medium">{account.name}</span>
                  <span className="block text-xs text-stone-500">{account.email}</span>
                </span>
              </button>
            ))}
            <button type="button" disabled={pending} onClick={() => demo(null)} className={`${demoButton} border border-dashed border-amber-300 bg-white/60`}>
              <span aria-hidden className="inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-dashed border-stone-300 text-stone-400">
                +
              </span>
              <span>
                <span className="block text-sm font-medium">Someone new</span>
                <span className="block text-xs text-stone-500">Goes through sign-up</span>
              </span>
            </button>
          </div>
        </section>
      )}

      {step === "email" ? (
        <form onSubmit={sendPin} className="space-y-3">
          <label htmlFor="email" className="block text-sm font-medium text-stone-700">
            Your email
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            autoFocus={demoAccounts.length === 0}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className={field}
          />
          <button type="submit" disabled={pending} className={primary}>
            {pending ? "Sending…" : "Email me a PIN"}
          </button>
          <p className="text-xs text-stone-500">We&apos;ll email you a 6-digit PIN. No password needed. New here? This creates your account.</p>
        </form>
      ) : (
        <form onSubmit={verify} className="space-y-3">
          <p className="text-sm text-stone-600">
            We sent a PIN to <strong className="text-stone-900">{email}</strong>.{" "}
            <button type="button" onClick={() => (setStep("email"), setPin(""), setError(null))} className="text-stone-500 underline underline-offset-2">
              Change
            </button>
          </p>
          {devPin && (
            <p data-testid="dev-pin" className="rounded-xl bg-amber-50 px-4 py-2 text-sm text-amber-900 ring-1 ring-amber-200">
              Development: your PIN is <strong className="font-mono tracking-widest">{devPin}</strong>
            </p>
          )}
          <label htmlFor="pin" className="block text-sm font-medium text-stone-700">
            PIN
          </label>
          <input
            ref={pinInput}
            id="pin"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="\d{6}"
            maxLength={6}
            required
            value={pin}
            onChange={(e) => {
              const code = e.target.value.replace(/\D/g, "").slice(0, 6);
              setPin(code);
              if (code.length === 6) verify(undefined, code);
            }}
            placeholder="123456"
            aria-describedby="pin-hint"
            className={`${field} text-center font-mono text-2xl tracking-[0.5em]`}
          />
          <p id="pin-hint" className="text-xs text-stone-500">
            We&apos;ll sign you in as soon as you&apos;ve entered all 6 digits.
          </p>
          <button type="submit" disabled={pending || pin.length !== 6} className={primary}>
            {pending ? "Checking…" : "Sign in"}
          </button>
        </form>
      )}

      {error && (
        <p role="alert" className="text-sm text-rose-700">
          {error}
        </p>
      )}
    </div>
  );
}

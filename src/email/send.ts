import { Resend } from "resend";
import { isLocalMode, requireEnv } from "@/src/env";

export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
  html: string;
  headers?: Record<string, string>;
};

let resend: Resend | undefined;

/** Sends through Resend; in local mode, prints the email to the server log instead. */
export async function sendEmail(message: EmailMessage): Promise<void> {
  if (isLocalMode()) {
    console.info(`\n[email] to ${message.to}: ${message.subject}\n${message.text}\n`);
    return;
  }
  resend ??= new Resend(requireEnv("RESEND_API_KEY"));
  const { error } = await resend.emails.send({ from: requireEnv("EMAIL_FROM"), ...message });
  if (error) throw new Error(`Resend failed: ${error.message}`);
}

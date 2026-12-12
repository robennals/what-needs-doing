import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { emailOTP } from "better-auth/plugins";
import { getDb, type Db } from "@/src/db/client";
import { account, rateLimit, session, user, verification } from "@/src/db/schema";
import { sendEmail } from "@/src/email/send";
import { isLocalMode, requireEnv } from "@/src/env";
import { rememberDevPin } from "./devPins";

/**
 * The site's own address, for links in emails and for sign-in: BETTER_AUTH_URL,
 * else the production domain in production, else this deployment's URL, else localhost.
 */
export function siteUrl(): string {
  if (process.env.BETTER_AUTH_URL) return process.env.BETTER_AUTH_URL;
  if (process.env.VERCEL_ENV === "production" && process.env.VERCEL_PROJECT_PRODUCTION_URL)
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return `http://localhost:${process.env.PORT ?? 3000}`;
}

/** Local mode signs with a fixed secret, since its sessions die with the in-memory database anyway. */
function secret(): string {
  return isLocalMode() ? (process.env.BETTER_AUTH_SECRET ?? "local-mode-secret-not-for-real-data") : requireEnv("BETTER_AUTH_SECRET");
}

export function createAuth(db: Db) {
  return betterAuth({
    baseURL: siteUrl(),
    secret: secret(),
    trustedOrigins: [siteUrl(), ...(process.env.VERCEL_BRANCH_URL ? [`https://${process.env.VERCEL_BRANCH_URL}`] : [])],
    database: drizzleAdapter(db, { provider: "pg", schema: { user, session, account, verification, rateLimit } }),
    rateLimit: { storage: "database" },
    user: {
      additionalFields: {
        replyEmails: { type: "boolean", defaultValue: true, input: false },
        digestEmails: { type: "boolean", defaultValue: true, input: false },
        digestSentAt: { type: "date", required: false, input: false },
      },
    },
    plugins: [
      emailOTP({
        otpLength: 6,
        expiresIn: 600,
        allowedAttempts: 5,
        async sendVerificationOTP({ email, otp }) {
          if (isLocalMode()) {
            rememberDevPin(email, otp);
            return;
          }
          await sendEmail({
            to: email,
            subject: `${otp} is your What Needs Doing PIN`,
            text: `Your PIN is ${otp}. It works for 10 minutes.\n\nIf you didn't ask to sign in, you can ignore this email.`,
            html: `<p>Your PIN is <strong style="font-size:20px;letter-spacing:2px">${otp}</strong>. It works for 10 minutes.</p><p style="color:#78716c">If you didn't ask to sign in, you can ignore this email.</p>`,
          });
        },
      }),
      nextCookies(),
    ],
  });
}

export type Auth = ReturnType<typeof createAuth>;

let shared: Promise<Auth> | undefined;

export function getAuth(): Promise<Auth> {
  shared ??= getDb().then(createAuth);
  return shared;
}

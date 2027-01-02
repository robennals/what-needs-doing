import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { captcha, emailOTP } from "better-auth/plugins";
import { getDb, type Db } from "@/src/db/client";
import { account, rateLimit, session, user, verification } from "@/src/db/schema";
import { sendEmail } from "@/src/email/send";
import { authSecret, isLocalMode } from "@/src/env";
import { checkForBot } from "./botCheck";
import { rememberDevPin } from "./devPins";
import { limitPinEmails } from "./limitPinEmails";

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

export function createAuth(db: Db) {
  return betterAuth({
    baseURL: siteUrl(),
    secret: authSecret(),
    trustedOrigins: [siteUrl(), ...(process.env.VERCEL_BRANCH_URL ? [`https://${process.env.VERCEL_BRANCH_URL}`] : [])],
    database: drizzleAdapter(db, { provider: "pg", schema: { user, session, account, verification, rateLimit } }),
    // Only the PIN steps are limited: sending one costs an email, and checking one is where a
    // guesser would try. Better Auth limits every auth request by default, so every page load's
    // "who's signed in" check wrote a database row, even for signed-out visitors. The first
    // matching rule wins, so the catch-all goes last. The numbers are Better Auth's defaults.
    rateLimit: {
      storage: "database",
      customRules: {
        "/email-otp/send-verification-otp": { window: 60, max: 3 },
        "/sign-in/email-otp": { window: 10, max: 3 },
        "/**": false,
      },
    },
    hooks: { before: limitPinEmails(db) },
    user: {
      additionalFields: {
        replyEmails: { type: "boolean", defaultValue: true, input: false },
        digestEmails: { type: "boolean", defaultValue: true, input: false },
        digestSentAt: { type: "date", required: false, input: false },
      },
    },
    plugins: [
      captcha({ provider: "vercel-botid", endpoints: ["/email-otp/send-verification-otp"], checkBotId: checkForBot }),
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

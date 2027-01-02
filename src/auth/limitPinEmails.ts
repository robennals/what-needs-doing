import { APIError, createAuthMiddleware } from "better-auth/api";
import type { Db } from "@/src/db/client";
import { countSignInEmail } from "./signInEmailLimit";

/**
 * Runs before Better Auth handles a request, and refuses to email a PIN to an
 * inbox that has had too many today. Calls from our own server code have no
 * request, and aren't counted.
 */
export const limitPinEmails = (db: Db) =>
  createAuthMiddleware(async (ctx) => {
    if (ctx.path !== "/email-otp/send-verification-otp" || !ctx.request) return;
    const email: unknown = ctx.body?.email;
    if (typeof email === "string" && !(await countSignInEmail(db, email))) {
      throw new APIError("TOO_MANY_REQUESTS", {
        code: "TOO_MANY_EMAILS",
        message: "That address has been sent too many PINs today. Please try again tomorrow.",
      });
    }
  });

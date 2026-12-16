"use client";

import { emailOTPClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

/** Browser side of sign-in: requests go through /api/auth, where Better Auth applies its rate limits. */
export const authClient = createAuthClient({ plugins: [emailOTPClient()] });

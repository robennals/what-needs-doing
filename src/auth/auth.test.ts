import { describe, expect, it } from "vitest";
import { createTestDb } from "@/src/db/client";
import { createAuth } from "./auth";
import { takeDevPin } from "./devPins";

describe("PIN sign-in (local mode)", () => {
  it("creates a nameless account from the PIN shown on screen", async () => {
    const auth = createAuth(await createTestDb());
    await auth.api.sendVerificationOTP({ body: { email: "Ann@Example.com", type: "sign-in" } });
    const otp = takeDevPin("ann@example.com");
    expect(otp).toMatch(/^\d{6}$/);
    const result = await auth.api.signInEmailOTP({ body: { email: "ann@example.com", otp: otp! } });
    expect(result.user).toMatchObject({ email: "ann@example.com", name: "", replyEmails: true });
  });

  it("refuses a wrong PIN", async () => {
    const auth = createAuth(await createTestDb());
    await auth.api.sendVerificationOTP({ body: { email: "bob@example.com", type: "sign-in" } });
    const otp = takeDevPin("bob@example.com")!;
    const wrong = otp === "000000" ? "111111" : "000000";
    await expect(auth.api.signInEmailOTP({ body: { email: "bob@example.com", otp: wrong } })).rejects.toThrow();
  });
});

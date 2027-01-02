import { beforeEach, describe, expect, it, vi } from "vitest";
import { checkBotId } from "botid/server";
import { createTestDb } from "@/src/db/client";
import { createAuth } from "./auth";
import { takeDevPin } from "./devPins";
import { countSignInEmail, inboxFor, SIGN_IN_EMAILS_PER_INBOX_PER_DAY } from "./signInEmailLimit";

vi.mock("botid/server", () => ({ checkBotId: vi.fn() }));

const now = new Date("2027-01-01T00:00:00Z");
const nextDay = new Date("2027-01-02T00:00:00Z");

describe("countSignInEmail", () => {
  it("allows a day's worth of emails to one inbox, whatever its +tag", async () => {
    const db = await createTestDb();
    for (let i = 0; i < SIGN_IN_EMAILS_PER_INBOX_PER_DAY; i++) expect(await countSignInEmail(db, `Rob+${i}@example.com`, now)).toBe(true);
    expect(await countSignInEmail(db, "rob@example.com", now)).toBe(false);
    expect(await countSignInEmail(db, "ann@example.com", now)).toBe(true);
    expect(await countSignInEmail(db, "rob@example.com", nextDay)).toBe(true);
  });

  it("counts requests made at the same moment", async () => {
    const db = await createTestDb();
    const allowed = await Promise.all(Array.from({ length: 15 }, () => countSignInEmail(db, "rob@example.com", now)));
    expect(allowed.filter(Boolean)).toHaveLength(SIGN_IN_EMAILS_PER_INBOX_PER_DAY);
  });

  it("ignores dots only for Gmail", () => {
    expect(inboxFor("R.ob+x@Gmail.com")).toBe("rob@gmail.com");
    expect(inboxFor("r.ob@example.com")).toBe("r.ob@example.com");
  });
});

describe("asking for a PIN from the sign-in page", () => {
  beforeEach(() => void vi.mocked(checkBotId, { partial: true }).mockResolvedValue({ isBot: false }));

  async function setup() {
    takeDevPin("rob@example.com"); // Left over from another test.
    vi.stubEnv("BETTER_AUTH_URL", "http://localhost:3000");
    const auth = createAuth(await createTestDb());
    const askForPin = () =>
      auth.handler(
        new Request("http://localhost:3000/api/auth/email-otp/send-verification-otp", {
          method: "POST",
          headers: { "content-type": "application/json", origin: "http://localhost:3000" },
          body: JSON.stringify({ email: "rob@example.com", type: "sign-in" }),
        }),
      );
    return { askForPin, sent: () => takeDevPin("rob@example.com") !== undefined };
  }

  it("sends people a PIN, up to the day's limit", async () => {
    const { askForPin, sent } = await setup();
    for (let i = 0; i < SIGN_IN_EMAILS_PER_INBOX_PER_DAY; i++) expect((await askForPin()).status).toBe(200);
    expect(sent()).toBe(true);
    const refused = await askForPin();
    expect(refused.status).toBe(429);
    expect(await refused.json()).toMatchObject({ code: "TOO_MANY_EMAILS" });
  });

  it("refuses bots", async () => {
    vi.mocked(checkBotId, { partial: true }).mockResolvedValue({ isBot: true });
    const { askForPin, sent } = await setup();
    const refused = await askForPin();
    expect(refused.status).toBe(403);
    expect(await refused.json()).toMatchObject({ code: "VERIFICATION_FAILED" });
    expect(sent()).toBe(false);
  });

  it("still sends PINs when the bot check is down", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(checkBotId).mockRejectedValue(new Error("BotID unavailable"));
    const { askForPin, sent } = await setup();
    expect((await askForPin()).status).toBe(200);
    expect(sent()).toBe(true);
  });
});

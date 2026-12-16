import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The live path: a stand-in for the Anthropic client, so no request leaves the machine.
const parse = vi.fn();
vi.mock("@anthropic-ai/sdk", () => ({ default: class { messages = { parse }; } }));

const { checkComment, checkPhoto, ModerationUnavailableError } = await import("./check");

describe("abuse check with a real database configured", () => {
  beforeEach(() => {
    process.env.DATABASE_URL = "postgres://not-used";
    parse.mockReset();
  });
  afterEach(() => {
    delete process.env.DATABASE_URL;
  });

  it("asks Claude Haiku and returns its verdict", async () => {
    parse.mockResolvedValue({ stop_reason: "end_turn", parsed_output: { verdict: "mild", reason: "Insulting." } });
    expect(await checkComment({ body: "x", topicTitle: "T" })).toEqual({ verdict: "mild", reason: "Insulting." });
    expect(parse.mock.calls[0][0]).toMatchObject({ model: "claude-haiku-5-5" });
  });

  it("treats a safety refusal as severe", async () => {
    parse.mockResolvedValue({ stop_reason: "refusal", parsed_output: null });
    expect((await checkComment({ body: "x", topicTitle: "T" })).verdict).toBe("severe");
  });

  it("does not let the stand-in's test markers through", async () => {
    parse.mockResolvedValue({ stop_reason: "end_turn", parsed_output: { verdict: "fine", reason: "Looks fine." } });
    expect((await checkComment({ body: "[[test:severe]]", topicTitle: "T" })).verdict).toBe("fine");
  });

  it("reports the check as unavailable when the call fails, so nothing is posted unchecked", async () => {
    parse.mockRejectedValue(new Error("overloaded"));
    await expect(checkComment({ body: "x", topicTitle: "T" })).rejects.toBeInstanceOf(ModerationUnavailableError);
    parse.mockResolvedValue({ stop_reason: "max_tokens", parsed_output: null });
    await expect(checkPhoto(Buffer.from("x"), "image/png")).rejects.toBeInstanceOf(ModerationUnavailableError);
  });
});

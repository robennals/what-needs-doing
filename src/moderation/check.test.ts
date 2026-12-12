import { describe, expect, it } from "vitest";
import { buildCommentPrompt, checkComment, checkName } from "./check";

describe("abuse check in local mode", () => {
  it("passes ordinary text", async () => {
    expect((await checkComment({ body: "I disagree strongly.", topicTitle: "T" })).verdict).toBe("fine");
    expect((await checkName("Ann")).verdict).toBe("fine");
  });

  it("can be forced to each verdict", async () => {
    expect((await checkComment({ body: "x [[test:mild]]", topicTitle: "T" })).verdict).toBe("mild");
    expect((await checkComment({ body: "x [[test:severe]]", topicTitle: "T" })).verdict).toBe("severe");
  });
});

describe("buildCommentPrompt", () => {
  it("includes the page and the comment being replied to", () => {
    const prompt = buildCommentPrompt({ body: "Yes!", topicTitle: "Homelessness", replyingTo: "Permits matter." });
    expect(prompt).toContain('"Homelessness"');
    expect(prompt).toContain("<replied_to>\nPermits matter.\n</replied_to>");
    expect(prompt).toContain("<comment>\nYes!\n</comment>");
  });

  it("leaves out the reply section for a top-level comment", () => {
    expect(buildCommentPrompt({ body: "Hi", topicTitle: "T" })).not.toContain("replied_to");
  });
});

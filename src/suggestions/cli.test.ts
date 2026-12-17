import { describe, expect, it } from "vitest";
import { addUser } from "@/src/comments/testing";
import { createTestDb } from "@/src/db/client";
import { suggestions } from "@/src/db/schema";
import { addProblem } from "@/src/graph/testing";
import { runSuggestionsCommand } from "./cli";

async function setup() {
  const db = await createTestDb();
  const problem = await addProblem(db, "homelessness", { title: "End homelessness" });
  await addUser(db, "ann", { name: "Ann" });
  const [row] = await db
    .insert(suggestions)
    .values({ problemId: problem.id, kind: "organization", authorId: "ann", title: "Shelter", url: "https://shelter.org.uk/", body: "Runs hostels.\nAnd campaigns.", moderation: "visible" })
    .returning();
  const output: string[] = [];
  const run = (...args: string[]) => runSuggestionsCommand(db, args, (text) => output.push(text));
  return { db, id: row.id, output, run };
}

describe("pnpm suggestions", () => {
  it("lists pending suggestions with everything needed to review them", async () => {
    const { id, output, run } = await setup();
    expect(await run("list")).toBe(0);
    expect(output[0]).toBe(
      [
        `${id}  ${new Date().toISOString().slice(0, 10)}`,
        "  On:     End homelessness (/p/homelessness)",
        "  Org:    Shelter  <https://shelter.org.uk/>",
        "  Why:    Runs hostels.",
        "          And campaigns.",
        "  By:     Ann <ann@example.com>",
      ].join("\n"),
    );
  });

  it("lists as JSON for scripts and agents", async () => {
    const { output, run } = await setup();
    await run("list", "--json");
    expect(JSON.parse(output[0])).toMatchObject([{ title: "Shelter", problem: { slug: "homelessness" } }]);
  });

  it("approves with a note, after which it's no longer pending", async () => {
    const { id, output, run } = await setup();
    expect(await run("approve", id, "Added", "as", "shelter")).toBe(0);
    await run("list");
    expect(output.at(-1)).toBe("No pending suggestions.");
    await run("list", "--status", "approved");
    expect(output.at(-1)).toContain("Note:   Added as shelter");
  });

  it("needs a reason to reject, and a real id", async () => {
    const { id, run } = await setup();
    expect(await run("reject", id)).toBe(1);
    expect(await run("reject", "nonsense", "dup")).toBe(1);
    expect(await run("reject", "00000000-0000-0000-0000-000000000000", "dup")).toBe(1);
    expect(await run("reject", id, "Duplicate")).toBe(0);
  });

  it("rejects an unknown status or command", async () => {
    const { run } = await setup();
    expect(await run("list", "--status", "maybe")).toBe(1);
    expect(await run("frobnicate")).toBe(1);
  });
});

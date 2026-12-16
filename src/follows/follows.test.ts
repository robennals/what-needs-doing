import { describe, expect, it } from "vitest";
import { addUser } from "@/src/comments/testing";
import { createTestDb } from "@/src/db/client";
import { addProblem } from "@/src/graph/testing";
import { isFollowing, setFollowing } from "./follows";

describe("following", () => {
  it("follows once, however often you ask, and unfollows", async () => {
    const db = await createTestDb();
    const target = { kind: "problem" as const, id: (await addProblem(db, "p")).id };
    await addUser(db, "ann");
    expect(await isFollowing(db, "ann", target)).toBe(false);
    expect(await setFollowing(db, "ann", target, true)).toBe(true);
    expect(await setFollowing(db, "ann", target, true)).toBe(true);
    expect(await isFollowing(db, "ann", target)).toBe(true);
    expect(await setFollowing(db, "ann", target, false)).toBe(false);
    expect(await isFollowing(db, "ann", target)).toBe(false);
  });
});

import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { addUser } from "@/src/comments/testing";
import { createTestDb } from "@/src/db/client";
import { user } from "@/src/db/schema";
import { saveProfileFor } from "./profile";

describe("saveProfileFor", () => {
  it("saves a tidied name and a photo", async () => {
    const db = await createTestDb();
    await addUser(db, "ann", { name: "" });
    const result = await saveProfileFor(db, "ann", { name: "  Ann   Lee ", photo: { bytes: Buffer.from("png"), type: "image/png" } });
    expect(result).toEqual({ ok: true, name: "Ann Lee", image: `data:image/png;base64,${Buffer.from("png").toString("base64")}` });
  });

  it("refuses an empty or flagged name and a wrong photo type", async () => {
    const db = await createTestDb();
    await addUser(db, "ann", { name: "Ann" });
    expect(await saveProfileFor(db, "ann", { name: " " })).toMatchObject({ ok: false });
    expect(await saveProfileFor(db, "ann", { name: "x [[test:mild]]" })).toMatchObject({ ok: false });
    expect(await saveProfileFor(db, "ann", { name: "Ann", photo: { bytes: Buffer.from("gif"), type: "image/gif" } })).toMatchObject({
      ok: false,
    });
    const [row] = await db.select().from(user).where(eq(user.id, "ann"));
    expect(row.name).toBe("Ann");
  });
});

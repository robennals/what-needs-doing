import { describe, expect, it } from "vitest";
import { relativeTime } from "./RelativeTime";

describe("relativeTime", () => {
  const now = new Date("2026-06-15T12:00:00Z");
  it.each([
    ["2026-06-15T11:59:40Z", "just now"],
    ["2026-06-15T11:55:00Z", "5m"],
    ["2026-06-15T09:00:00Z", "3h"],
    ["2026-06-13T12:00:00Z", "2d"],
  ])("%s → %s", (iso, expected) => {
    expect(relativeTime(iso, now)).toBe(expected);
  });
});

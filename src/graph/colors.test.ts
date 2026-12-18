import { describe, expect, it } from "vitest";
import { goal, link, problem, score } from "@/seed/helpers";
import { colorKeys } from "./colors";

const p = (slug: string, title = slug) => problem(slug, title, `${slug} summary`, "");
const g = (slug: string, title = slug) => goal(slug, title, `${slug} summary`, "");
const l = (parent: string, child: string, stars: number) => link(parent, child, score(stars, `${child} helps ${parent}`));

describe("colorKeys", () => {
  it("colours a goal by itself and a deep problem by the goal its highest-starred parent serves", () => {
    const colors = colorKeys({
      problems: [g("a"), g("b"), p("mid"), p("leaf")],
      links: [l("a", "mid", 3), l("b", "mid", 5), l("mid", "leaf", 4)],
    });
    expect(Object.fromEntries(colors)).toEqual({ a: "a", b: "b", mid: "b", leaf: "b" });
  });

  it("breaks a tie between equally starred parents by the parent's title", () => {
    const colors = colorKeys({ problems: [g("z", "Alpha"), g("y", "Beta"), p("child")], links: [l("y", "child", 4), l("z", "child", 4)] });
    expect(colors.get("child")).toBe("z");
  });

  it("colours meta problems, and problems that mainly serve one, as meta", () => {
    const colors = colorKeys({
      problems: [g("goal"), { ...p("meta"), isMeta: true }, p("leaf")],
      links: [l("goal", "meta", 5), l("meta", "leaf", 4)],
    });
    expect([colors.get("meta"), colors.get("leaf")]).toEqual(["meta", "meta"]);
  });

  it("has no colour for a problem with no parent", () => {
    expect(colorKeys({ problems: [p("orphan")], links: [] }).get("orphan")).toBeNull();
  });
});

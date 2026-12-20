import { describe, expect, it } from "vitest";
import type { SeedGraph } from "@/src/graph/validate";
import { seedGraph } from "./graph";
import { nonprofit, problem } from "./helpers";
import { orgLink, problemLink, resolution, resolutions, validateResolutions } from "./resolutions";

const graph: SeedGraph = {
  problems: [problem("housing", "Housing", "", "")],
  organizations: [nonprofit("shelter", "Shelter", "https://shelter.example", "")],
  links: [],
  work: [],
  efforts: [],
  analyses: [],
};

const ID = "7433ed11-c902-4c12-be30-b2c8fd9ee799";
const OTHER = "39b1287a-344c-416e-9f5d-de02322aa972";
const good = resolution({ suggestion: ID, outcome: "added", reply: "Added.", links: [problemLink("housing"), orgLink("shelter")] });

describe("validateResolutions", () => {
  it("accepts a well-formed resolution", () => {
    expect(validateResolutions([good, resolution({ comment: OTHER, outcome: "not_added", reply: "No." })], graph)).toEqual([]);
  });

  it("needs exactly one of suggestion or comment", () => {
    expect(validateResolutions([{ outcome: "added", reply: "x" }], graph)).toHaveLength(1);
    expect(validateResolutions([{ suggestion: ID, comment: OTHER, outcome: "added", reply: "x" }], graph)).toHaveLength(1);
  });

  it("rejects an id that isn't a UUID, and the same id twice", () => {
    expect(validateResolutions([{ ...good, suggestion: "7433ed11" }], graph)).toHaveLength(1);
    expect(validateResolutions([good, good], graph)).toHaveLength(1);
  });

  it("rejects an empty reply", () => {
    expect(validateResolutions([{ ...good, reply: "  " }], graph)).toHaveLength(1);
  });

  it("rejects links to pages the map doesn't have", () => {
    expect(validateResolutions([{ ...good, links: [problemLink("nowhere")] }], graph)).toHaveLength(1);
    expect(validateResolutions([{ ...good, links: [orgLink("nobody")] }], graph)).toHaveLength(1);
  });
});

it("the real resolutions are valid", () => {
  expect(validateResolutions(resolutions, seedGraph)).toEqual([]);
});

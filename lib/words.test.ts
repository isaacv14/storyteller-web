import { describe, expect, it } from "vitest";
import { baseForm, coverageCheck, dedupeWords, normalizeWord, wordsMatch } from "./words";

describe("word normalization", () => {
  it("normalizes punctuation and case", () => {
    expect(normalizeWord("  Turbulence! ")).toBe("turbulence");
    expect(normalizeWord("'don't'")).toBe("don't");
  });

  it("matches simple inflections", () => {
    expect(wordsMatch("assist", "assisted")).toBe(true);
    expect(wordsMatch("comply", "complies")).toBe(true);
    expect(wordsMatch("run", "running")).toBe(true);
    expect(baseForm("boarding")).toBe("board");
  });

  it("dedupes by base form", () => {
    expect(dedupeWords(["Assist", "assisted", "boarding", "board"])).toEqual(["assist", "boarding"]);
  });
});

describe("coverage check", () => {
  it("detects used and missing target words", () => {
    const body = "She assisted passengers during boarding and stayed calm.";
    const res = coverageCheck(["assist", "boarding", "turbulence"], body);
    expect(res.used).toEqual(["assist", "boarding"]);
    expect(res.missing).toEqual(["turbulence"]);
  });
});

import { describe, expect, it } from "vitest";
import { applyAnswer, nextReviewDate } from "./srs";

describe("spaced repetition", () => {
  it("promotes on correct answer", () => {
    const r = applyAnswer(0, true);
    expect(r.level).toBe(1);
  });

  it("resets on wrong answer", () => {
    const r = applyAnswer(3, false);
    expect(r.level).toBe(0);
  });

  it("computes next review date", () => {
    expect(nextReviewDate(0, new Date("2026-01-01T00:00:00Z"))).toBe("2026-01-02");
    expect(nextReviewDate(2, new Date("2026-01-01T00:00:00Z"))).toBe("2026-01-08");
  });
});

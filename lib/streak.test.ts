import { describe, expect, it } from "vitest";
import { computeStreak } from "./streak";

describe("streak calculation", () => {
  it("counts current and longest streak", () => {
    const dates = ["2026-05-01", "2026-05-02", "2026-05-04", "2026-05-05", "2026-05-06"];
    expect(computeStreak(dates, "2026-05-06")).toEqual({ current: 3, longest: 3 });
  });

  it("keeps streak if today not done but yesterday was", () => {
    const dates = ["2026-05-04", "2026-05-05"];
    expect(computeStreak(dates, "2026-05-06")).toEqual({ current: 2, longest: 2 });
  });

  it("returns zero when gap", () => {
    const dates = ["2026-05-01", "2026-05-02"];
    expect(computeStreak(dates, "2026-05-06")).toEqual({ current: 0, longest: 2 });
  });
});

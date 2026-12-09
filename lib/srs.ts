export const LEVEL_INTERVALS_DAYS = [1, 3, 7, 14, 30];

export function nextReviewDate(level: number, from: Date = new Date()): string {
  const clamped = Math.max(0, Math.min(level, LEVEL_INTERVALS_DAYS.length - 1));
  const days = LEVEL_INTERVALS_DAYS[clamped];
  const d = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate()));
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function applyAnswer(level: number, knewIt: boolean): { level: number; next_review: string } {
  const nextLevel = knewIt ? Math.min(level + 1, LEVEL_INTERVALS_DAYS.length - 1) : 0;
  return { level: nextLevel, next_review: nextReviewDate(nextLevel) };
}

export function isMastered(level: number): boolean {
  return level >= 4;
}

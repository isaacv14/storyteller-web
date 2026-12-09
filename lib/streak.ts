export function computeStreak(completedDates: string[], today: string): { current: number; longest: number } {
  const uniq = Array.from(new Set(completedDates.map((d) => d.slice(0, 10)))).sort();
  if (uniq.length === 0) return { current: 0, longest: 0 };

  // longest
  let longest = 1;
  let run = 1;
  for (let i = 1; i < uniq.length; i++) {
    if (diffDays(uniq[i - 1], uniq[i]) === 1) {
      run++;
      if (run > longest) longest = run;
    } else {
      run = 1;
    }
  }

  // current: consecutive ending today or yesterday
  const set = new Set(uniq);
  let anchor = today;
  if (!set.has(anchor)) {
    const y = addDays(today, -1);
    if (!set.has(y)) return { current: 0, longest };
    anchor = y;
  }
  let current = 0;
  let cur = anchor;
  while (set.has(cur)) {
    current++;
    cur = addDays(cur, -1);
  }
  return { current, longest };
}

export function diffDays(a: string, b: string): number {
  const da = Date.parse(a + "T00:00:00Z");
  const db = Date.parse(b + "T00:00:00Z");
  return Math.round((db - da) / 86400000);
}

export function addDays(date: string, days: number): string {
  const d = new Date(date + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

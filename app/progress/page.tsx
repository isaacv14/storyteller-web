import { getServerSupabase, hasServerSupabase } from "@/lib/supabase";
import { computeStreak, todayISO } from "@/lib/streak";
import { isMastered } from "@/lib/srs";

export const dynamic = "force-dynamic";

export default async function ProgressPage() {
  let total = 0, mastered = 0, readingsDone = 0;
  let streak = { current: 0, longest: 0 };
  let recent: { word: string; level: number; source: string }[] = [];

  if (hasServerSupabase()) {
    const sb = getServerSupabase();
    const [wordsRes, logRes, recentRes] = await Promise.all([
      sb.from("study_words").select("word, level, source"),
      sb.from("reading_log").select("completed_at").order("completed_at", { ascending: false }).limit(1000),
      sb.from("study_words").select("word, level, source").order("created_at", { ascending: false }).limit(30),
    ]);
    const words = (wordsRes.data || []) as { word: string; level: number; source: string }[];
    total = words.length;
    mastered = words.filter((w) => isMastered(w.level || 0)).length;
    const logs = (logRes.data || []) as { completed_at: string }[];
    readingsDone = logs.length;
    streak = computeStreak(logs.map((l) => l.completed_at.slice(0, 10)), todayISO());
    recent = (recentRes.data || []) as typeof recent;
  }

  return (
    <main>
      <header className="mb-6">
        <p className="text-sm text-muted">Progress</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">Your progress</h1>
      </header>

      <div className="grid grid-cols-2 gap-3 mb-8">
        <Stat label="Words saved" value={total} />
        <Stat label="Mastered" value={mastered} />
        <Stat label="Readings done" value={readingsDone} />
        <Stat label="Streak" value={`${streak.current}d`} sub={`Longest ${streak.longest}d`} />
      </div>

      <section>
        <h2 className="text-base font-medium mb-3">Recent words</h2>
        <div className="rounded-lg border border-line bg-surface divide-y divide-line">
          {recent.length === 0 && <p className="p-4 text-sm text-muted">No saved words yet. Tap a word while reading to save it.</p>}
          {recent.map((w, i) => (
            <div key={`${w.word}-${i}`} className="flex items-center justify-between px-4 py-3">
              <div>
                <p className="font-medium">{w.word}</p>
                <p className="text-xs text-muted">{w.source.replace(/_/g, " ")}</p>
              </div>
              <span className="text-xs text-muted">Level {w.level ?? 0}</span>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}

function Stat({ label, value, sub }: { label: string; value: number | string; sub?: string }) {
  return (
    <div className="rounded-lg border border-line bg-surface p-4">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
      {sub && <p className="text-xs text-muted mt-1">{sub}</p>}
    </div>
  );
}

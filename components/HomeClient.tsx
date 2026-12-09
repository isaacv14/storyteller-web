"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

type Item = { id: string; type: "story" | "article"; title: string; minutes: number; date: string };

export function HomeClient({ initialReadings, initialDue, streak }: { initialReadings: Item[]; initialDue: number; streak: { current: number; longest: number } }) {
  const [readings, setReadings] = useState(initialReadings);
  const [due] = useState(initialDue);
  const [loading, setLoading] = useState<"story" | "article" | "both" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const generate = async (type: "story" | "article" | "both") => {
    setLoading(type);
    setError(null);
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ type }),
      });
      const json = await res.json().catch(() => null) as { error?: string; readings?: { id: string; type: "story" | "article"; title: string; word_count?: number; date: string }[] } | null;
      if (!res.ok) throw new Error(json?.error || `Could not generate reading (${res.status}).`);
      const created: Item[] = (json?.readings || []).map((r) => ({
        id: r.id,
        type: r.type,
        title: r.title,
        minutes: Math.max(1, Math.round((r.word_count || 350) / 180)),
        date: r.date,
      }));
      if (created.length === 0) throw new Error("Generation finished but no reading was returned.");
      setReadings((prev) => [...created.reverse(), ...prev]);
      router.push(`/read/${created[0].id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not generate reading. Try again.");
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="space-y-8">
      <section className="grid grid-cols-3 gap-2">
        <GenButton label="New Story" busy={loading === "story"} disabled={!!loading} onClick={() => generate("story")} />
        <GenButton label="New Article" busy={loading === "article"} disabled={!!loading} onClick={() => generate("article")} />
        <GenButton label="Generate Both" busy={loading === "both"} disabled={!!loading} onClick={() => generate("both")} />
      </section>

      {loading && <p className="text-sm text-muted">Generating your reading. This usually takes 10–20 seconds...</p>}
      {error && <p className="text-sm text-red-700 dark:text-red-400">{error}</p>}

      <section className="flex items-center justify-between rounded-lg border border-line bg-surface px-4 py-3">
        <div>
          <p className="text-sm text-muted">Reading streak</p>
          <p className="text-lg font-medium">{streak.current} day{streak.current === 1 ? "" : "s"}</p>
        </div>
        <Link href="/practice" className="text-sm text-accent underline-offset-4 hover:underline min-h-[44px] inline-flex items-center">
          {due} word{due === 1 ? "" : "s"} due for review
        </Link>
      </section>

      <section>
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-base font-medium">Today</h2>
          <Link href="/history" className="text-sm text-muted hover:text-ink min-h-[44px] inline-flex items-center">Earlier</Link>
        </div>
        <div className="space-y-3">
          {readings.length === 0 && <p className="text-sm text-muted">No readings yet. Generate one when you are ready.</p>}
          {readings.map((r) => (
            <Link key={r.id} href={`/read/${r.id}`} className="block rounded-lg border border-line bg-surface p-4 hover:border-accent/40">
              <div className="mb-1 flex items-center gap-2">
                <span className="rounded-full bg-paper px-2 py-0.5 text-[11px] uppercase tracking-wide text-muted border border-line">{r.type}</span>
                <span className="text-xs text-muted">{r.minutes} min</span>
              </div>
              <p className="font-reading text-lg leading-snug">{r.title}</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

function GenButton({ label, busy, disabled, onClick }: { label: string; busy: boolean; disabled: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} disabled={disabled} className="min-h-[52px] rounded-lg border border-line bg-surface px-2 text-sm font-medium text-ink hover:border-accent/50 disabled:opacity-60">
      {busy ? "Working..." : label}
    </button>
  );
}

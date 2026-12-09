"use client";

import { useEffect, useState } from "react";
import { speakText, stopSpeech } from "@/lib/speech";
import type { DefinitionResult } from "@/lib/types";

type Props = { word: string; onClose: () => void };

export function DefinitionSheet({ word, onClose }: Props) {
  const [data, setData] = useState<DefinitionResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/define?word=${encodeURIComponent(word)}`);
      const json = await res.json().catch(() => null) as (DefinitionResult & { error?: string }) | null;
      if (!res.ok || !json) throw new Error(json?.error || "Couldn't load the definition. Try again.");
      setData(json as DefinitionResult);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load the definition. Try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [word]);

  const save = async () => {
    if (!data) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/words", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ word: data.word, definition: data.definition, example: data.example, source: "tapped" }),
      });
      const json = await res.json().catch(() => null) as { error?: string } | null;
      if (!res.ok) throw new Error(json?.error || "Could not save this word. Try again.");
      setSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save this word. Try again.");
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => () => { stopSpeech(); }, []);

  const speak = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    speakText(word, { rate: 0.86, pitch: 1 });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/30" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="sheet-up safe-bottom w-full max-w-3xl rounded-t-2xl bg-surface p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <p className="font-reading text-2xl">{word}</p>
            {data?.partOfSpeech && <p className="text-sm text-muted">{data.partOfSpeech}</p>}
          </div>
          <button onClick={onClose} aria-label="Close" className="min-h-[44px] min-w-[44px] rounded border border-line text-sm">Close</button>
        </div>

        {loading && <div className="space-y-3 py-2"><div className="h-4 w-4/5 animate-pulse rounded bg-line" /><div className="h-4 w-2/3 animate-pulse rounded bg-line" /></div>}
        {error && <div className="py-2"><p className="text-sm text-muted">{error}</p><button onClick={load} className="mt-3 min-h-[44px] rounded border border-line px-4 text-sm">Retry</button></div>}
        {data && !loading && (
          <div className="space-y-3">
            <p className="text-base leading-relaxed">{data.definition}</p>
            {data.example && <p className="text-sm text-muted">“{data.example}”</p>}
            <div className="flex gap-3 pt-2">
              <button onClick={speak} className="min-h-[44px] rounded border border-line px-4 text-sm">Listen</button>
              <button onClick={save} disabled={saved || saving} className="min-h-[44px] rounded bg-accent px-4 text-sm font-medium text-white disabled:opacity-60">
                {saved ? "Saved" : saving ? "Saving..." : "Save to practice"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

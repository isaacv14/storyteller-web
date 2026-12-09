"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { tokenizeText, wordsMatch } from "@/lib/words";
import { speakText, stopSpeech } from "@/lib/speech";
import { DefinitionSheet } from "@/components/DefinitionSheet";
import type { Reading } from "@/lib/types";

const SIZES = ["1.05rem", "1.25rem", "1.45rem"];

export function ReaderView({ reading }: { reading: Reading }) {
  const [sizeIdx, setSizeIdx] = useState(1);
  const [selected, setSelected] = useState<string | null>(null);
  const [marking, setMarking] = useState(false);
  const [done, setDone] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const stopRef = useRef<(() => void) | null>(null);
  const tokens = useMemo(() => tokenizeText(reading.body), [reading.body]);
  const targets = reading.target_words || [];

  const isTarget = (w: string) => targets.some((t) => wordsMatch(t, w));

  const markRead = async () => {
    setMarking(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/readings/${reading.id}/complete`, { method: "POST" });
      const json = await res.json().catch(() => null) as { error?: string } | null;
      if (!res.ok) throw new Error(json?.error || "Could not save progress. Try again.");
      setDone(true);
      setMsg("Marked as read.");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Could not save progress. Try again.");
    } finally {
      setMarking(false);
    }
  };

  useEffect(() => {
    return () => {
      stopRef.current?.();
      stopSpeech();
    };
  }, []);

  const listen = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (speaking) {
      stopRef.current?.();
      stopRef.current = null;
      stopSpeech();
      setSpeaking(false);
      return;
    }
    stopRef.current?.();
    setSpeaking(true);
    stopRef.current = speakText(reading.body, {
      rate: 0.86,
      pitch: 1,
      onEnd: () => {
        setSpeaking(false);
        stopRef.current = null;
      },
    });
  };

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="rounded-full border border-line px-2 py-1 text-xs text-muted uppercase tracking-wide">{reading.type}</span>
          <span className="text-xs text-muted">{reading.word_count ? Math.max(1, Math.round(reading.word_count / 180)) : 2} min</span>
        </div>
        <div className="flex items-center gap-2">
          <button aria-label="Decrease font size" className="min-h-[44px] min-w-[44px] rounded border border-line text-sm" onClick={() => setSizeIdx((i) => Math.max(0, i - 1))}>A-</button>
          <button aria-label="Increase font size" className="min-h-[44px] min-w-[44px] rounded border border-line text-base" onClick={() => setSizeIdx((i) => Math.min(SIZES.length - 1, i + 1))}>A+</button>
        </div>
      </div>

      <h1 className="font-reading text-3xl leading-tight mb-6">{reading.title}</h1>

      <div className="reader-body max-w-[65ch]" style={{ ["--reader-size" as string]: SIZES[sizeIdx] }}>
        {tokens.map((t, i) =>
          t.isWord ? (
            <button
              key={i}
              type="button"
              className={`word-token ${isTarget(t.token) ? "word-target" : ""}`}
              onClick={() => setSelected(t.token)}
            >
              {t.token}
            </button>
          ) : (
            <span key={i}>{t.token}</span>
          )
        )}
      </div>

      <div className="mt-10 flex flex-col gap-3 border-t border-line pt-6">
        <div className="flex gap-3">
          <button onClick={listen} className="min-h-[44px] rounded-md border border-line px-4 text-sm text-ink">{speaking ? "Stop" : "Listen"}</button>
          <button onClick={markRead} disabled={marking || done} className="min-h-[44px] rounded-md bg-accent px-5 text-sm font-medium text-white disabled:opacity-60">
            {done ? "Read" : marking ? "Saving..." : "Mark as read"}
          </button>
        </div>
        {msg && <p className="text-sm text-muted">{msg}</p>}
      </div>

      {selected && <DefinitionSheet word={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}

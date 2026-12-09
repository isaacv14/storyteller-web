"use client";

import { useEffect, useMemo, useState } from "react";
import { normalizeWord } from "@/lib/words";

type Word = { id: string; word: string; definition: string | null; example: string | null; cloze_sentence: string | null; level: number };
type Cloze = { sentence: string; answer: string; choices: string[] };

export function PracticeClient({ initialWords }: { initialWords: Word[] }) {
  const [mode, setMode] = useState<"flashcards" | "cloze">("flashcards");
  const [words, setWords] = useState(initialWords);
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [correct, setCorrect] = useState(0);
  const [incorrect, setIncorrect] = useState(0);
  const [done, setDone] = useState(initialWords.length === 0);
  const [feedback, setFeedback] = useState<string | null>(null);

  const current = words[idx];

  const cloze = useMemo<Cloze | null>(() => {
    if (!current?.cloze_sentence) return null;
    try { return JSON.parse(current.cloze_sentence) as Cloze; } catch { return null; }
  }, [current]);

  // Lazily hydrate words that were saved without a definition.
  useEffect(() => {
    let cancelled = false;
    const missing = words.filter((w) => !w.definition).slice(0, 8);
    if (!missing.length) return;
    (async () => {
      for (const w of missing) {
        if (cancelled) return;
        try {
          const res = await fetch(`/api/define?word=${encodeURIComponent(w.word)}`);
          const json = await res.json().catch(() => null) as { definition?: string; example?: string } | null;
          if (!res.ok || !json?.definition) continue;
          if (cancelled) return;
          setWords((prev) => prev.map((p) => (p.id === w.id && !p.definition)
            ? { ...p, definition: json.definition || p.definition, example: json.example || p.example }
            : p));
          // Best-effort persist so it's saved next time.
          void fetch("/api/words", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ word: w.word, definition: json.definition, example: json.example || undefined, source: "tapped" }),
          }).catch(() => undefined);
        } catch {
          // ignore; UI keeps fallback
        }
      }
    })();
    return () => { cancelled = true; };
  }, [words]);

  const answer = async (knewIt: boolean) => {
    if (!current) return;
    try {
      const res = await fetch("/api/practice/answer", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: current.id, knewIt }) });
      const json = await res.json().catch(() => null) as { error?: string } | null;
      if (!res.ok) throw new Error(json?.error || "Could not save answer.");
    } catch (e) {
      setFeedback(e instanceof Error ? e.message : "Could not save answer.");
    }
    if (knewIt) setCorrect((n) => n + 1); else setIncorrect((n) => n + 1);
    next();
  };

  const next = () => {
    setFeedback(null);
    setFlipped(false);
    if (idx + 1 >= words.length) setDone(true);
    else setIdx((i) => i + 1);
  };

  const pickCloze = (choice: string) => {
    if (!cloze) return;
    const knewIt = normalizeWord(choice) === normalizeWord(cloze.answer);
    setFeedback(knewIt ? "Correct." : `Not quite. Answer: ${cloze.answer}`);
    setTimeout(() => { void answer(knewIt); }, 700);
  };

  const reload = async () => {
    setFeedback(null);
    try {
      const res = await fetch("/api/practice/next");
      const json = await res.json().catch(() => null) as { error?: string; words?: Word[] } | null;
      if (!res.ok) throw new Error(json?.error || "Could not load practice words.");
      const list = (json?.words || []) as Word[];
      setWords(list); setIdx(0); setCorrect(0); setIncorrect(0); setDone(list.length === 0); setFlipped(false);
    } catch (e) {
      setFeedback(e instanceof Error ? e.message : "Could not load practice words.");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex gap-2">
        <ModeButton active={mode === "flashcards"} onClick={() => setMode("flashcards")}>Flashcards</ModeButton>
        <ModeButton active={mode === "cloze"} onClick={() => setMode("cloze")}>Fill in the blank</ModeButton>
      </div>

      {done ? (
        <div className="rounded-lg border border-line bg-surface p-6 space-y-3">
          <h2 className="text-lg font-medium">Session complete</h2>
          <p className="text-sm text-muted">Correct: {correct} · Incorrect: {incorrect} · Reviewed: {correct + incorrect}</p>
          <button onClick={reload} className="min-h-[44px] rounded-md bg-accent px-4 text-sm font-medium text-white">Load more due words</button>
        </div>
      ) : !current ? (
        <p className="text-sm text-muted">No words due right now.</p>
      ) : mode === "flashcards" ? (
        <div className="rounded-lg border border-line bg-surface p-6">
          <p className="text-xs text-muted mb-4">{idx + 1} / {words.length}</p>
          {!flipped ? (
            <button onClick={() => setFlipped(true)} className="w-full text-left">
              <p className="font-reading text-3xl mb-3">{current.word}</p>
              <p className="text-sm text-muted">Tap to reveal definition</p>
            </button>
          ) : (
            <div>
              <p className="font-reading text-3xl mb-3">{current.word}</p>
              <p className="text-base leading-relaxed">{current.definition || "No definition saved yet."}</p>
              {current.example && <p className="mt-2 text-sm text-muted">“{current.example}”</p>}
              <div className="mt-6 flex gap-3">
                <button onClick={() => answer(false)} className="min-h-[44px] flex-1 rounded-md border border-line px-4 text-sm">Didn't know</button>
                <button onClick={() => answer(true)} className="min-h-[44px] flex-1 rounded-md bg-accent px-4 text-sm font-medium text-white">Knew it</button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-lg border border-line bg-surface p-6">
          <p className="text-xs text-muted mb-4">{idx + 1} / {words.length}</p>
          {cloze ? (
            <>
              <p className="font-reading text-xl leading-relaxed mb-5">{cloze.sentence.replace(new RegExp(cloze.answer, "i"), "____")}</p>
              <div className="grid grid-cols-1 gap-2">
                {cloze.choices.map((c) => (
                  <button key={c} onClick={() => pickCloze(c)} className="min-h-[44px] rounded-md border border-line px-4 text-left text-sm hover:border-accent/50">
                    {c}
                  </button>
                ))}
              </div>
              {feedback && <p className="mt-4 text-sm text-muted">{feedback}</p>}
            </>
          ) : (
            <div>
              <p className="text-sm text-muted mb-4">No fill-in-the-blank sentence for this word yet. Use flashcards, or reload to generate one.</p>
              <div className="flex gap-3">
                <button onClick={reload} className="min-h-[44px] rounded-md border border-line px-4 text-sm">Reload</button>
                <button onClick={next} className="min-h-[44px] rounded-md border border-line px-4 text-sm">Skip</button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ModeButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button onClick={onClick} className={`min-h-[44px] rounded-md px-4 text-sm border ${active ? "border-accent text-accent" : "border-line text-muted"}`}>{children}</button>;
}

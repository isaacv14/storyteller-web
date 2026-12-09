import { NextResponse } from "next/server";
import { getServerSupabase, hasServerSupabase } from "@/lib/supabase";
import { todayISO } from "@/lib/streak";
import { generateText, hasGeminiApiKey, parseJsonObject } from "@/lib/llm";
import { clozePrompt } from "@/lib/prompts";
import { normalizeWord } from "@/lib/words";
import { dbErrorMessage } from "@/lib/errors";
import { lookupDefinyDb, lookupDefinyWeb } from "@/lib/definy";

type Cloze = { sentence: string; answer: string; choices: string[] };

export async function GET() {
  if (!hasServerSupabase()) return NextResponse.json({ words: [] });
  const sb = getServerSupabase();
  const today = todayISO();
  const { data, error } = await sb
    .from("study_words")
    .select("*")
    .lte("next_review", today)
    .order("level", { ascending: true })
    .order("next_review", { ascending: true })
    .limit(20);
  if (error) {
    console.error("practice next failed", error);
    return NextResponse.json({ error: dbErrorMessage(error, "Could not load practice words.") }, { status: 500 });
  }

  const words = (data || []) as { id: string; word: string; definition: string | null; example: string | null; cloze_sentence: string | null; level: number }[];
  // Backfill missing definitions and lazily build cloze (best-effort)
  for (const w of words) {
    if (!w.definition) {
      const def = await fetchDefinition(w.word);
      if (def) {
        const { error: updateErr } = await sb.from("study_words").update({ definition: def.definition, example: def.example || w.example }).eq("id", w.id);
        if (updateErr) console.error("definition cache save failed", { id: w.id, error: updateErr });
        w.definition = def.definition;
        if (def.example && !w.example) w.example = def.example;
      }
    }
    if (!w.cloze_sentence) {
      const cloze = await buildCloze(w.word, w.definition || "a useful English word");
      if (cloze) {
        const { error: updateErr } = await sb.from("study_words").update({ cloze_sentence: JSON.stringify(cloze) }).eq("id", w.id);
        if (updateErr) console.error("cloze cache save failed", { id: w.id, error: updateErr });
        w.cloze_sentence = JSON.stringify(cloze);
      }
    }
  }

  return NextResponse.json({ words });
}

function cleanText(value: unknown, max: number): string | undefined {
  if (typeof value !== "string") return undefined;
  const s = value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
  return s || undefined;
}

async function fetchDefinition(word: string): Promise<{ definition: string; example?: string } | null> {
  try {
    const db = await lookupDefinyDb(word);
    if (db) {
      const definition = cleanText(db.definition, 500);
      if (definition) return { definition, example: cleanText(db.example, 500) };
    }
  } catch {}
  try {
    const web = await lookupDefinyWeb(word);
    if (web) {
      const definition = cleanText(web.definition, 500);
      if (definition) return { definition, example: cleanText(web.example, 500) };
    }
  } catch {}
  return null;
}

async function buildCloze(word: string, definition: string): Promise<Cloze | null> {
  if (!hasGeminiApiKey()) {
    return fallbackCloze(word);
  }
  try {
    const raw = await generateText(clozePrompt(word, definition), { model: process.env.GEMINI_FAST_MODEL || process.env.GEMINI_MODEL, maxTokens: 250 });
    const parsed = parseJsonObject<Cloze>(raw);
    if (!parsed.sentence || !Array.isArray(parsed.choices)) return fallbackCloze(word);
    // ensure answer present
    const choices = parsed.choices.map((c) => normalizeWord(String(c))).filter(Boolean);
    const answer = normalizeWord(parsed.answer || word);
    if (!choices.includes(answer)) choices.unshift(answer);
    return { sentence: parsed.sentence, answer, choices: shuffle(Array.from(new Set(choices))).slice(0, 4) };
  } catch {
    return fallbackCloze(word);
  }
}

function fallbackCloze(word: string): Cloze {
  const answer = normalizeWord(word);
  const distractors = ["prepare", "improve", "confirm", "assist"].filter((d) => d !== answer).slice(0, 3);
  return {
    sentence: `I tried to ____ the situation by staying calm and clear.`,
    answer,
    choices: shuffle([answer, ...distractors]),
  };
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

import { NextResponse } from "next/server";
import { getServerSupabase, hasServerSupabase } from "@/lib/supabase";
import { normalizeWord } from "@/lib/words";
import { dbErrorMessage } from "@/lib/errors";

export async function GET() {
  if (!hasServerSupabase()) return NextResponse.json({ words: [] });
  const sb = getServerSupabase();
  const { data, error } = await sb.from("study_words").select("*").order("created_at", { ascending: false }).limit(200);
  if (error) {
    console.error("words list failed", error);
    return NextResponse.json({ error: dbErrorMessage(error, "Could not load saved words.") }, { status: 500 });
  }
  return NextResponse.json({ words: data || [] });
}

const ALLOWED_SOURCES = new Set(["definy_recent", "definy_old", "versant_bank", "tapped"]);

function cleanText(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const s = value.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max);
  return s || null;
}

export async function POST(request: Request) {
  if (!hasServerSupabase()) return NextResponse.json({ error: "Storage is not configured." }, { status: 503 });
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  const word = normalizeWord(String(body.word || ""));
  if (!word || word.length > 64) return NextResponse.json({ error: "Word is required." }, { status: 400 });
  const source = typeof body.source === "string" && ALLOWED_SOURCES.has(body.source) ? body.source : "tapped";
  const sb = getServerSupabase();
  const row = {
    word,
    source,
    definition: cleanText(body.definition, 500),
    example: cleanText(body.example, 500),
  };
  const { data, error } = await sb
    .from("study_words")
    .upsert(row, { onConflict: "user_id,word" })
    .select("*")
    .single();
  if (error) {
    console.error("word save failed", { word, error });
    return NextResponse.json({ error: dbErrorMessage(error, "Could not save this word.") }, { status: 500 });
  }
  return NextResponse.json({ word: data });
}

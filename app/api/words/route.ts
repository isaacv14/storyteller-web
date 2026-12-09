import { NextResponse } from "next/server";
import { getServerSupabase, hasServerSupabase } from "@/lib/supabase";
import { normalizeWord } from "@/lib/words";

export async function GET() {
  if (!hasServerSupabase()) return NextResponse.json({ words: [] });
  const sb = getServerSupabase();
  const { data, error } = await sb.from("study_words").select("*").order("created_at", { ascending: false }).limit(200);
  if (error) return NextResponse.json({ error: "Could not load saved words." }, { status: 500 });
  return NextResponse.json({ words: data || [] });
}

export async function POST(request: Request) {
  if (!hasServerSupabase()) return NextResponse.json({ error: "Storage is not configured." }, { status: 503 });
  const body = await request.json().catch(() => ({}));
  const word = normalizeWord(String(body.word || ""));
  if (!word) return NextResponse.json({ error: "Word is required." }, { status: 400 });
  const sb = getServerSupabase();
  const row = {
    word,
    source: body.source || "tapped",
    definition: body.definition || null,
    example: body.example || null,
  };
  const { data, error } = await sb
    .from("study_words")
    .upsert(row, { onConflict: "user_id,word" })
    .select("*")
    .single();
  if (error) return NextResponse.json({ error: "Could not save this word." }, { status: 500 });
  return NextResponse.json({ word: data });
}

import { NextResponse } from "next/server";
import { getServerSupabase, hasServerSupabase } from "@/lib/supabase";
import { applyAnswer } from "@/lib/srs";
import { dbErrorMessage } from "@/lib/errors";

export async function POST(request: Request) {
  if (!hasServerSupabase()) return NextResponse.json({ error: "Storage is not configured." }, { status: 503 });
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  const id = String(body.id || "");
  const knewIt = Boolean(body.knewIt);
  if (!id) return NextResponse.json({ error: "Missing word id." }, { status: 400 });

  const sb = getServerSupabase();
  const { data: existing, error: readErr } = await sb.from("study_words").select("id, level, times_seen").eq("id", id).maybeSingle();
  if (readErr) {
    console.error("practice answer read failed", { id, error: readErr });
    return NextResponse.json({ error: dbErrorMessage(readErr, "Could not load the word.") }, { status: 500 });
  }
  if (!existing) return NextResponse.json({ error: "Word not found." }, { status: 404 });

  const next = applyAnswer(existing.level ?? 0, knewIt);
  const { data, error } = await sb
    .from("study_words")
    .update({ level: next.level, next_review: next.next_review, times_seen: (existing.times_seen ?? 0) + 1 })
    .eq("id", id)
    .select("*")
    .single();
  if (error) {
    console.error("practice answer save failed", { id, error });
    return NextResponse.json({ error: dbErrorMessage(error, "Could not save answer.") }, { status: 500 });
  }
  return NextResponse.json({ word: data });
}

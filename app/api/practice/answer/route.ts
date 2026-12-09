import { NextResponse } from "next/server";
import { getServerSupabase, hasServerSupabase } from "@/lib/supabase";
import { applyAnswer } from "@/lib/srs";

export async function POST(request: Request) {
  if (!hasServerSupabase()) return NextResponse.json({ error: "Storage is not configured." }, { status: 503 });
  const body = await request.json().catch(() => ({}));
  const id = String(body.id || "");
  const knewIt = Boolean(body.knewIt);
  if (!id) return NextResponse.json({ error: "Missing word id." }, { status: 400 });

  const sb = getServerSupabase();
  const { data: existing, error: readErr } = await sb.from("study_words").select("id, level, times_seen").eq("id", id).maybeSingle();
  if (readErr || !existing) return NextResponse.json({ error: "Word not found." }, { status: 404 });

  const next = applyAnswer(existing.level ?? 0, knewIt);
  const { data, error } = await sb
    .from("study_words")
    .update({ level: next.level, next_review: next.next_review, times_seen: (existing.times_seen ?? 0) + 1 })
    .eq("id", id)
    .select("*")
    .single();
  if (error) return NextResponse.json({ error: "Could not save answer." }, { status: 500 });
  return NextResponse.json({ word: data });
}

import { NextResponse } from "next/server";
import { getServerSupabase, hasServerSupabase } from "@/lib/supabase";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  if (!hasServerSupabase()) return NextResponse.json({ ok: true, local: true });
  const { id } = await context.params;
  const sb = getServerSupabase();
  const { error } = await sb.from("reading_log").insert({ reading_id: id });
  if (error) return NextResponse.json({ error: "Could not save reading progress." }, { status: 500 });
  return NextResponse.json({ ok: true });
}

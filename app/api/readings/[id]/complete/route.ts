import { NextResponse } from "next/server";
import { getServerSupabase, hasServerSupabase } from "@/lib/supabase";
import { dbErrorMessage } from "@/lib/errors";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  if (!hasServerSupabase()) return NextResponse.json({ ok: true, local: true });
  const { id } = await context.params;
  if (!id) return NextResponse.json({ error: "Missing reading id." }, { status: 400 });
  const sb = getServerSupabase();
  const { error } = await sb.from("reading_log").insert({ reading_id: id });
  if (error) {
    console.error("reading complete failed", { id, error });
    return NextResponse.json({ error: dbErrorMessage(error, "Could not save reading progress.") }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}

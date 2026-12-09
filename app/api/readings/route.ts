import { NextResponse } from "next/server";
import { getServerSupabase, hasServerSupabase } from "@/lib/supabase";
import { todayISO } from "@/lib/streak";
import { dbErrorMessage } from "@/lib/errors";

export async function GET(request: Request) {
  if (!hasServerSupabase()) return NextResponse.json({ readings: [] });
  const { searchParams } = new URL(request.url);
  const date = searchParams.get("date") || todayISO();
  const sb = getServerSupabase();
  const { data, error } = await sb.from("readings").select("*").eq("date", date).order("created_at", { ascending: false });
  if (error) {
    console.error("readings list failed", { date, error });
    return NextResponse.json({ error: dbErrorMessage(error, "Could not load readings.") }, { status: 500 });
  }
  return NextResponse.json({ readings: data || [] });
}

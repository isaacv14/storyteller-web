import { NextResponse } from "next/server";
import { generateReadings } from "@/lib/generate";
import { hasServerSupabase } from "@/lib/supabase";
import { apiErrorMessage } from "@/lib/errors";
import { hasGeminiApiKey } from "@/lib/llm";

export async function POST(request: Request) {
  if (!hasServerSupabase()) return NextResponse.json({ error: "Storage is not configured." }, { status: 503 });
  if (!hasGeminiApiKey()) return NextResponse.json({ error: "Generation is not configured." }, { status: 503 });
  const body = await request.json().catch(() => ({}));
  const type = body.type;
  if (type !== "story" && type !== "article" && type !== "both") {
    return NextResponse.json({ error: "Invalid generation type." }, { status: 400 });
  }
  try {
    const readings = await generateReadings(type);
    return NextResponse.json({ readings });
  } catch (e) {
    const message = apiErrorMessage(e, "Could not generate reading.");
    console.error("generate failed", e);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

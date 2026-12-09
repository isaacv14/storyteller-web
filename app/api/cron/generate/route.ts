import { NextResponse } from "next/server";
import { generateReadings } from "@/lib/generate";
import { apiErrorMessage } from "@/lib/errors";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "Cron is disabled." }, { status: 404 });
  const auth = request.headers.get("authorization");
  if (auth !== `Bearer ${secret}`) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  try {
    const readings = await generateReadings("both");
    return NextResponse.json({ ok: true, count: readings.length });
  } catch (e) {
    console.error("cron generate failed", e);
    return NextResponse.json({ error: apiErrorMessage(e, "Generation failed.") }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import { lookupDefinyDb, lookupDefinyWeb } from "@/lib/definy";
import { normalizeWord } from "@/lib/words";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const raw = searchParams.get("word") || "";
  const word = normalizeWord(raw);
  if (!word) return NextResponse.json({ error: "Word is required." }, { status: 400 });

  try {
    const db = await lookupDefinyDb(word).catch((e) => {
      console.error("define db lookup failed", { word, e });
      return null;
    });
    if (db) return NextResponse.json(db);

    const web = await lookupDefinyWeb(word).catch((e) => {
      console.error("define web lookup failed", { word, e });
      return null;
    });
    if (web) return NextResponse.json(web);

    return NextResponse.json({ error: "No definition found for this word." }, { status: 404 });
  } catch (e) {
    console.error("define failed", { word, e });
    return NextResponse.json({ error: "Couldn't load the definition. Try again." }, { status: 500 });
  }
}

import { notFound } from "next/navigation";
import { getServerSupabase, hasServerSupabase } from "@/lib/supabase";
import { ReaderView } from "@/components/ReaderView";
import type { Reading } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function ReadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let reading: Reading | null = null;

  if (id === "sample-story") {
    reading = sample();
  } else if (hasServerSupabase()) {
    const sb = getServerSupabase();
    const { data } = await sb.from("readings").select("*").eq("id", id).maybeSingle();
    reading = (data as Reading) || null;
  }

  if (!reading) notFound();
  return (
    <main>
      <ReaderView reading={reading} />
    </main>
  );
}

function sample(): Reading {
  return {
    id: "sample-story",
    date: new Date().toISOString().slice(0, 10),
    type: "story",
    title: "The Early Gate",
    topic: null,
    target_words: ["boarding", "assist", "turbulence", "itinerary", "comply", "calm", "aisle"],
    word_count: 220,
    created_at: new Date().toISOString(),
    body: `Mina arrived at the airport before sunrise with a printed itinerary and a quiet sense of purpose. As a new flight attendant, she wanted to assist every passenger with calm confidence, even when the morning felt rushed.

At the gate, a family could not find their seats. Mina listened carefully, checked their boarding passes, and guided them down the aisle. "Thank you for waiting," she said. "Everything is in order now." Her clear voice helped the group relax.

During the flight, light turbulence made a child nervous. Mina knelt beside him and explained that the crew was trained to handle the moment. She reminded everyone to comply with the seat belt sign until it was safe to move again.

When the plane landed, the child's mother smiled. "You made this feel easy," she said. Mina realized that a good journey was not only about distance. It was also about making people feel safe, heard, and ready for what came next.`,
  };
}

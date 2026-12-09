import { getServerSupabase, hasServerSupabase } from "@/lib/supabase";
import { computeStreak, todayISO } from "@/lib/streak";
import { readingMinutes } from "@/lib/words";
import { HomeClient } from "@/components/HomeClient";
import type { Reading } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const today = todayISO();
  let readings: Reading[] = [];
  let dueCount = 0;
  let streak = { current: 0, longest: 0 };

  if (hasServerSupabase()) {
    const sb = getServerSupabase();
    const [rRes, dueRes, logRes] = await Promise.all([
      sb.from("readings").select("*").eq("date", today).order("created_at", { ascending: false }),
      sb.from("study_words").select("id", { count: "exact", head: true }).lte("next_review", today),
      sb.from("reading_log").select("completed_at").order("completed_at", { ascending: false }).limit(400),
    ]);
    readings = (rRes.data as Reading[]) || [];
    dueCount = dueRes.count || 0;
    const dates = ((logRes.data || []) as { completed_at: string }[]).map((r) => r.completed_at.slice(0, 10));
    streak = computeStreak(dates, today);
  } else {
    readings = sampleReadings(today);
  }

  const items = readings.map((r) => ({
    id: r.id,
    type: r.type,
    title: r.title,
    minutes: readingMinutes(r.body),
    date: r.date,
  }));

  return (
    <main>
      <header className="mb-8">
        <p className="text-sm text-muted">Daily Reader</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">Read. Tap. Remember.</h1>
      </header>

      <HomeClient initialReadings={items} initialDue={dueCount} streak={streak} />
    </main>
  );
}

function sampleReadings(today: string): Reading[] {
  return [
    {
      id: "sample-story",
      date: today,
      type: "story",
      title: "The Early Gate",
      topic: null,
      target_words: ["boarding", "assist", "turbulence", "itinerary", "comply", "calm"],
      word_count: 220,
      created_at: new Date().toISOString(),
      body: `Mina arrived at the airport before sunrise with a printed itinerary and a quiet sense of purpose. As a new flight attendant, she wanted to assist every passenger with calm confidence, even when the morning felt rushed.

At the gate, a family could not find their seats. Mina listened carefully, checked their boarding passes, and guided them down the aisle. "Thank you for waiting," she said. "Everything is in order now." Her clear voice helped the group relax.

During the flight, light turbulence made a child nervous. Mina knelt beside him and explained that the crew was trained to handle the moment. She reminded everyone to comply with the seat belt sign until it was safe to move again.

When the plane landed, the child's mother smiled. "You made this feel easy," she said. Mina realized that a good journey was not only about distance. It was also about making people feel safe, heard, and ready for what came next.`,
    },
  ];
}

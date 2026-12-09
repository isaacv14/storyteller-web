import { getServerSupabase, hasServerSupabase } from "@/lib/supabase";
import { todayISO } from "@/lib/streak";
import { PracticeClient } from "@/components/PracticeClient";

export const dynamic = "force-dynamic";

export default async function PracticePage() {
  let words: { id: string; word: string; definition: string | null; example: string | null; cloze_sentence: string | null; level: number }[] = [];
  if (hasServerSupabase()) {
    const sb = getServerSupabase();
    const { data } = await sb
      .from("study_words")
      .select("id, word, definition, example, cloze_sentence, level")
      .lte("next_review", todayISO())
      .order("level", { ascending: true })
      .order("next_review", { ascending: true })
      .limit(20);
    words = (data || []) as typeof words;
  }
  return (
    <main>
      <header className="mb-6">
        <p className="text-sm text-muted">Practice</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">Review your words</h1>
      </header>
      <PracticeClient initialWords={words} />
    </main>
  );
}

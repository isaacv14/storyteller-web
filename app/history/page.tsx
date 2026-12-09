import Link from "next/link";
import { getServerSupabase, hasServerSupabase } from "@/lib/supabase";
import { readingMinutes } from "@/lib/words";
import type { Reading } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function HistoryPage() {
  let readings: Reading[] = [];
  if (hasServerSupabase()) {
    const sb = getServerSupabase();
    const { data } = await sb.from("readings").select("*").order("date", { ascending: false }).order("created_at", { ascending: false }).limit(50);
    readings = (data || []) as Reading[];
  }

  return (
    <main>
      <header className="mb-6">
        <p className="text-sm text-muted">History</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">Earlier readings</h1>
      </header>
      <div className="space-y-3">
        {readings.length === 0 && <p className="text-sm text-muted">No readings yet.</p>}
        {readings.map((r) => (
          <Link key={r.id} href={`/read/${r.id}`} className="block rounded-lg border border-line bg-surface p-4">
            <div className="mb-1 flex items-center gap-2">
              <span className="text-xs text-muted">{r.date}</span>
              <span className="rounded-full bg-paper px-2 py-0.5 text-[11px] uppercase tracking-wide text-muted border border-line">{r.type}</span>
              <span className="text-xs text-muted">{readingMinutes(r.body)} min</span>
            </div>
            <p className="font-reading text-lg leading-snug">{r.title}</p>
          </Link>
        ))}
      </div>
    </main>
  );
}

import { getServerSupabase } from "@/lib/supabase";
import { generateText, parseJsonObject } from "@/lib/llm";
import { articlePrompt, storyPrompt, STORY_SYSTEM } from "@/lib/prompts";
import { coverageCheck, dedupeWords, normalizeWord, wordCount, wordsMatch } from "@/lib/words";
import { getRandomOlderDefinyWords, getRecentDefinyWords } from "@/lib/definy";
import { dbErrorMessage } from "@/lib/errors";
import type { Reading, ReadingType } from "@/lib/types";

const MAX_PER_DAY = Number(process.env.MAX_GENERATIONS_PER_DAY || 6);
const REPEAT_WINDOW_DAYS = Number(process.env.WORD_REPEAT_WINDOW_DAYS || 14);

type GenOut = { title: string; body: string; target_words_used?: string[]; topic?: string };

export async function generateReadings(type: ReadingType | "both"): Promise<Reading[]> {
  const sb = getServerSupabase();
  await enforceDailyCap(sb);

  const types: ReadingType[] = type === "both" ? ["story", "article"] : [type];
  const usedInBatch: string[] = [];
  const results: Reading[] = [];

  // Build lists sequentially so "both" avoids overlap; call model in parallel where safe.
  if (type === "both") {
    const storyTargets = await buildTargetWords(usedInBatch);
    usedInBatch.push(...storyTargets);
    const articleTargets = await buildTargetWords(usedInBatch);
    const recentTitles = await getRecentTitles();
    const [story, article] = await Promise.all([
      generateOne("story", storyTargets, recentTitles),
      generateOne("article", articleTargets, recentTitles),
    ]);
    results.push(story, article);
  } else {
    for (const t of types) {
      const targets = await buildTargetWords(usedInBatch);
      usedInBatch.push(...targets);
      const recentTitles = await getRecentTitles();
      results.push(await generateOne(t, targets, recentTitles));
    }
  }
  return results;
}

async function enforceDailyCap(sb: ReturnType<typeof getServerSupabase>) {
  const today = new Date().toISOString().slice(0, 10);
  const { count, error } = await sb.from("readings").select("id", { count: "exact", head: true }).eq("date", today);
  if (error) throw new Error(dbErrorMessage(error, "Could not check generation limit."));
  if ((count || 0) >= MAX_PER_DAY) throw new Error(`Daily generation limit reached (${MAX_PER_DAY}). Try again tomorrow.`);
}

async function getRecentTitles(): Promise<string[]> {
  const sb = getServerSupabase();
  const { data } = await sb.from("readings").select("title").eq("type", "article").order("created_at", { ascending: false }).limit(6);
  return (data || []).map((r: { title: string }) => r.title);
}

async function getRecentTargetWords(days: number): Promise<string[]> {
  const sb = getServerSupabase();
  const since = new Date();
  since.setUTCDate(since.getUTCDate() - days);
  const { data } = await sb.from("readings").select("target_words").gte("created_at", since.toISOString());
  const words: string[] = [];
  for (const row of (data || []) as { target_words: string[] }[]) {
    for (const w of row.target_words || []) words.push(w);
  }
  return dedupeWords(words);
}

export async function buildTargetWords(exclude: string[] = []): Promise<string[]> {
  const recentDefiny = await getRecentDefinyWords(5);
  const recentSet = dedupeWords(recentDefiny).slice(0, 5);
  const excludeBase = dedupeWords([...exclude, ...recentSet]);

  let recentUsed = await getRecentTargetWords(REPEAT_WINDOW_DAYS);
  let older = await getRandomOlderDefinyWords(3, [...excludeBase, ...recentUsed], 5);
  older = filterByWindow(older, recentUsed, excludeBase);
  if (older.length < 3) {
    recentUsed = await getRecentTargetWords(7);
    const more = await getRandomOlderDefinyWords(3 - older.length, [...excludeBase, ...recentUsed, ...older], 5);
    older = [...older, ...filterByWindow(more, recentUsed, [...excludeBase, ...older])];
  }
  // if still short, drop restriction
  if (older.length < 3) {
    const more = await getRandomOlderDefinyWords(3 - older.length, [...excludeBase, ...older], 5);
    older = [...older, ...more.filter((w) => !excludeBase.some((e) => wordsMatch(e, w)) && !older.some((e) => wordsMatch(e, w)))];
  }

  const picked = dedupeWords([...recentSet, ...older]).slice(0, 8);
  const bank = await pickBankWords(12 - picked.length, [...exclude, ...picked, ...recentUsed]);
  const final = dedupeWords([...picked, ...bank]).slice(0, 12);
  // Ensure we have something even without Definy/bank configured
  if (final.length === 0) {
    return ["travel", "assist", "schedule", "confirm", "unexpected", "calm", "decision", "improve", "experience", "prepare", "clear", "result"];
  }
  await upsertStudyWords(final, recentSet, older);
  return final;
}

function filterByWindow(words: string[], windowWords: string[], exclude: string[]): string[] {
  return words.filter((w) => !windowWords.some((x) => wordsMatch(x, w)) && !exclude.some((x) => wordsMatch(x, w)));
}

async function pickBankWords(count: number, exclude: string[]): Promise<string[]> {
  if (count <= 0) return [];
  const sb = getServerSupabase();
  const { data } = await sb.from("versant_word_bank").select("word, category, difficulty").limit(500);
  const pool = ((data || []) as { word: string }[])
    .map((r) => normalizeWord(r.word))
    .filter((w) => w && !exclude.some((e) => wordsMatch(e, w)));
  // rotate by shuffling lightly with day bias
  const day = new Date().getUTCDate();
  pool.sort((a, b) => ((a.charCodeAt(0) + day) % 7) - ((b.charCodeAt(0) + day) % 7) || a.localeCompare(b));
  const out: string[] = [];
  for (const w of pool) {
    if (out.length >= count) break;
    if (!out.some((x) => wordsMatch(x, w))) out.push(w);
  }
  return out;
}

async function upsertStudyWords(words: string[], recentDefiny: string[], olderDefiny: string[]) {
  const sb = getServerSupabase();
  for (const w of words) {
    const source = recentDefiny.some((x) => wordsMatch(x, w))
      ? "definy_recent"
      : olderDefiny.some((x) => wordsMatch(x, w))
      ? "definy_old"
      : "versant_bank";
    const { error } = await sb.from("study_words").upsert({ word: normalizeWord(w), source }, { onConflict: "user_id,word", ignoreDuplicates: true });
    if (error) console.error("study_words upsert failed", { word: w, error });
  }
}

async function generateOne(type: ReadingType, targetWords: string[], recentTitles: string[]): Promise<Reading> {
  const prompt = type === "story" ? storyPrompt(targetWords) : articlePrompt(targetWords, recentTitles);
  let out = await requestAndParse(prompt);
  let { used, missing } = coverageCheck(targetWords, out.body || "");
  if (missing.length > 2) {
    out = await requestAndParse(prompt);
    ({ used } = coverageCheck(targetWords, out.body || ""));
  }
  const body = String(out.body || "").trim();
  const title = String(out.title || (type === "story" ? "Untitled story" : "Untitled article")).trim();
  if (!body) throw new Error("Generation returned empty text.");
  const sb = getServerSupabase();
  const row = {
    date: new Date().toISOString().slice(0, 10),
    type,
    title,
    body,
    topic: type === "article" ? String(out.topic || "general") : null,
    target_words: used.length ? used : targetWords,
    word_count: wordCount(body),
  };
  const { data, error } = await sb.from("readings").insert(row).select("*").single();
  if (error || !data) {
    console.error("readings insert failed", { error, row: { ...row, body: `[${row.word_count} words]` } });
    throw new Error(dbErrorMessage(error, "Could not save the reading."));
  }
  return data as Reading;
}

async function requestAndParse(prompt: string): Promise<GenOut> {
  const attempt = async () => {
    const raw = await generateText(prompt, { system: STORY_SYSTEM, maxTokens: 1600 });
    return parseJsonObject<GenOut>(raw);
  };
  try {
    return await attempt();
  } catch (err) {
    // retry once on parse/format failure
    try {
      return await attempt();
    } catch (retryErr) {
      const message = retryErr instanceof Error ? retryErr.message : (err instanceof Error ? err.message : "Could not generate reading.");
      throw new Error(message);
    }
  }
}

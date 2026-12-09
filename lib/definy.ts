import { getDefinySupabase } from "@/lib/supabase";
import type { DefinitionResult } from "@/lib/types";

const DEFINY_WORD_TABLE = process.env.DEFINY_WORD_TABLE || "words";
const DEFINY_WORD_COLUMN = process.env.DEFINY_WORD_COLUMN || "word";
const DEFINY_CREATED_COLUMN = process.env.DEFINY_CREATED_COLUMN || "created_at";
const DEFINY_DEFINITION_COLUMN = process.env.DEFINY_DEFINITION_COLUMN || "definition";
const DEFINY_EXAMPLE_COLUMN = process.env.DEFINY_EXAMPLE_COLUMN || "example";
const DEFINY_POS_COLUMN = process.env.DEFINY_POS_COLUMN || "part_of_speech";

export type DefinyWordRow = { word: string; created_at?: string; definition?: string; example?: string; part_of_speech?: string };

export async function getRecentDefinyWords(limit: number): Promise<string[]> {
  const sb = getDefinySupabase();
  if (!sb) return [];
  const { data, error } = await sb
    .from(DEFINY_WORD_TABLE)
    .select(`${DEFINY_WORD_COLUMN}, ${DEFINY_CREATED_COLUMN}`)
    .order(DEFINY_CREATED_COLUMN, { ascending: false })
    .limit(limit);
  if (error || !data) return [];
  return (data as unknown as Record<string, unknown>[])
    .map((r) => String(r[DEFINY_WORD_COLUMN] || ""))
    .filter(Boolean);
}

export async function getRandomOlderDefinyWords(count: number, exclude: string[], recentLimit: number): Promise<string[]> {
  const sb = getDefinySupabase();
  if (!sb) return [];
  // Fetch a pool older than the recent set, then sample client-side.
  const { data, error } = await sb
    .from(DEFINY_WORD_TABLE)
    .select(`${DEFINY_WORD_COLUMN}, ${DEFINY_CREATED_COLUMN}`)
    .order(DEFINY_CREATED_COLUMN, { ascending: false })
    .range(recentLimit, recentLimit + 500);
  if (error || !data) return [];
  const excludeSet = new Set(exclude.map((w) => w.toLowerCase()));
  const pool = (data as unknown as Record<string, unknown>[])
    .map((r) => String(r[DEFINY_WORD_COLUMN] || "").toLowerCase())
    .filter((w) => w && !excludeSet.has(w));
  // shuffle
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return Array.from(new Set(pool)).slice(0, count);
}

export async function lookupDefinyDb(word: string): Promise<DefinitionResult | null> {
  const sb = getDefinySupabase();
  if (!sb) return null;
  const { data, error } = await sb
    .from(DEFINY_WORD_TABLE)
    .select(`${DEFINY_WORD_COLUMN}, ${DEFINY_DEFINITION_COLUMN}, ${DEFINY_EXAMPLE_COLUMN}, ${DEFINY_POS_COLUMN}`)
    .ilike(DEFINY_WORD_COLUMN, word)
    .limit(1)
    .maybeSingle();
  if (error || !data) return null;
  const row = data as unknown as Record<string, unknown>;
  const definition = String(row[DEFINY_DEFINITION_COLUMN] || "").trim();
  if (!definition) return null;
  return {
    word,
    definition,
    example: String(row[DEFINY_EXAMPLE_COLUMN] || "") || undefined,
    partOfSpeech: String(row[DEFINY_POS_COLUMN] || "") || undefined,
    source: "definy_db",
  };
}

const DEFAULT_DEFINY_WORD_TEMPLATE = "/api/word/{word}";

export async function lookupDefinyWeb(word: string): Promise<DefinitionResult | null> {
  const base = process.env.DEFINY_BASE_URL;
  if (!base) return null;
  const configured = process.env.DEFINY_WORD_URL_TEMPLATE || DEFAULT_DEFINY_WORD_TEMPLATE;
  // Always also try the known-good endpoint so a stale env template can't break lookups.
  const templates = Array.from(new Set([configured, DEFAULT_DEFINY_WORD_TEMPLATE]));
  for (const template of templates) {
    const result = await fetchDefinyDefinition(base, template, word);
    if (result) return result;
  }
  return null;
}

async function fetchDefinyDefinition(base: string, template: string, word: string): Promise<DefinitionResult | null> {
  const url = base.replace(/\/$/, "") + template.replace("{word}", encodeURIComponent(word));
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(url, { signal: controller.signal, headers: { accept: "application/json,text/html" } });
    if (!res.ok) return null;
    const ct = res.headers.get("content-type") || "";
    if (ct.includes("application/json")) {
      const data = (await res.json()) as Record<string, unknown>;
      if (data.error) return null;

      let definition = String(data.definition || data.meaning || data.gloss || "").trim();
      let example = String(data.example || data.example_sentence || "");
      let partOfSpeech = String(data.partOfSpeech || data.part_of_speech || data.pos || "");

      // Definy returns { senses: [{ part_of_speech, meaning, examples[] }, ...] }
      const senses = Array.isArray(data.senses) ? (data.senses as Record<string, unknown>[]) : [];
      if (senses.length) {
        const first = senses[0];
        if (!definition) definition = String(first.meaning || first.definition || "").trim();
        if (!partOfSpeech) partOfSpeech = String(first.part_of_speech || first.partOfSpeech || "");
        if (!example) {
          const ex = first.examples ?? first.example;
          example = Array.isArray(ex) ? String(ex[0] || "") : String(ex || "");
        }
      }

      if (!definition) return null;
      return {
        word,
        definition,
        example: example || undefined,
        partOfSpeech: partOfSpeech || undefined,
        pronunciation: String(data.pronunciation || "") || undefined,
        source: "definy_web",
      };
    }
    // HTML fallback: try to extract a meta description or main text naively
    const html = await res.text();
    const m = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i)
      || html.match(/<p[^>]*>([^<]{20,300})<\/p>/i);
    if (!m) return null;
    return { word, definition: m[1].trim(), source: "definy_web" };
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

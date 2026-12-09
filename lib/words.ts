const SUFFIXES = ["ing", "ed", "ies", "es", "s"];

export function normalizeWord(token: string): string {
  return token.toLowerCase().replace(/^[^a-z']+|[^a-z']+$/g, "").replace(/^'+|'+$/g, "");
}

export function baseForm(word: string): string {
  const w = normalizeWord(word);
  if (w.length <= 3) return w;
  for (const suf of SUFFIXES) {
    if (w.endsWith(suf) && w.length - suf.length >= 3) {
      let stem = w.slice(0, w.length - suf.length);
      if (suf === "ies") stem += "y";
      if (suf === "ing" && stem.length >= 3) {
        const doubled = stem[stem.length - 1] === stem[stem.length - 2];
        if (doubled) return stem.slice(0, -1);
      }
      if (suf === "ed" && stem.length >= 3) {
        const doubled = stem[stem.length - 1] === stem[stem.length - 2];
        if (doubled) return stem.slice(0, -1);
      }
      return stem;
    }
  }
  return w;
}

export function wordsMatch(a: string, b: string): boolean {
  const na = normalizeWord(a);
  const nb = normalizeWord(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  return baseForm(na) === baseForm(nb);
}

export function tokenizeText(text: string): { token: string; isWord: boolean }[] {
  const parts = text.split(/([a-zA-Z']+)/);
  return parts
    .filter((p) => p.length > 0)
    .map((p) => ({ token: p, isWord: /^[a-zA-Z']+$/.test(p) }));
}

export function wordAppearsInText(word: string, text: string): boolean {
  const tokens = tokenizeText(text).filter((t) => t.isWord).map((t) => t.token);
  return tokens.some((t) => wordsMatch(t, word));
}

export function coverageCheck(targetWords: string[], body: string): { used: string[]; missing: string[] } {
  const used: string[] = [];
  const missing: string[] = [];
  for (const w of targetWords) {
    if (wordAppearsInText(w, body)) used.push(w);
    else missing.push(w);
  }
  return { used, missing };
}

export function dedupeWords(words: string[]): string[] {
  const out: string[] = [];
  for (const w of words) {
    const n = normalizeWord(w);
    if (!n) continue;
    if (!out.some((x) => wordsMatch(x, n))) out.push(n);
  }
  return out;
}

export function readingMinutes(text: string): number {
  const count = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(count / 180));
}

export function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

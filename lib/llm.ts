type GeminiPart = { text?: string };
type GeminiCandidate = { content?: { parts?: GeminiPart[] } };
type GeminiError = { error?: { message?: string } };

function getGeminiApiKeys(): string[] {
  const keys = [process.env.GEMINI_API_KEY, process.env.GEMINI_API_KEY_BACKUP, process.env.GEMINI_API_KEY_2]
    .map((k) => (k || "").trim())
    .filter(Boolean);
  return Array.from(new Set(keys));
}

export function hasGeminiApiKey(): boolean {
  return getGeminiApiKeys().length > 0;
}

function shouldRetryStatus(status: number): boolean {
  return status === 401 || status === 403 || status === 408 || status === 429 || status >= 500;
}

export async function generateText(prompt: string, opts?: { system?: string; model?: string; maxTokens?: number }): Promise<string> {
  const apiKeys = getGeminiApiKeys();
  if (apiKeys.length === 0) throw new Error("GEMINI_API_KEY is not configured.");
  const model = opts?.model || process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

  let lastError: Error | null = null;
  for (let i = 0; i < apiKeys.length; i++) {
    const apiKey = apiKeys[i];
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          systemInstruction: opts?.system ? { parts: [{ text: opts.system }] } : undefined,
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: {
            maxOutputTokens: opts?.maxTokens ?? 1400,
            temperature: 0.7,
            responseMimeType: "application/json",
          },
        }),
      });

      const raw = await res.text().catch(() => "");
      if (!res.ok) {
        let detail = "";
        try {
          detail = (JSON.parse(raw) as GeminiError).error?.message || "";
        } catch {
          detail = raw.slice(0, 160);
        }
        const msg = detail ? `Generation service error (${res.status}): ${detail}` : `Generation service error (${res.status}).`;
        lastError = new Error(msg);
        if (i < apiKeys.length - 1 && shouldRetryStatus(res.status)) continue;
        throw lastError;
      }

      let data: { candidates?: GeminiCandidate[] };
      try {
        data = JSON.parse(raw) as { candidates?: GeminiCandidate[] };
      } catch {
        lastError = new Error("Generation service returned an invalid response.");
        if (i < apiKeys.length - 1) continue;
        throw lastError;
      }

      const text = (data.candidates || [])
        .flatMap((c) => c.content?.parts || [])
        .map((p) => p.text || "")
        .join("\n")
        .trim();
      if (!text) {
        lastError = new Error("Generation service returned an empty response.");
        if (i < apiKeys.length - 1) continue;
        throw lastError;
      }
      return text;
    } catch (e) {
      if (e instanceof Error && e.message.startsWith("Generation service")) {
        // already handled above; rethrow unless we decided to continue
        throw e;
      }
      lastError = new Error("Could not reach the generation service. Check your connection and try again.");
      if (i < apiKeys.length - 1) continue;
      throw lastError;
    }
  }

  throw lastError || new Error("Generation service error.");
}

export function parseJsonObject<T>(raw: string): T {
  const stripped = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  try {
    return JSON.parse(stripped) as T;
  } catch {
    const m = stripped.match(/\{[\s\S]*\}/);
    if (!m) throw new Error("Could not parse model response.");
    try {
      return JSON.parse(m[0]) as T;
    } catch {
      throw new Error("Could not parse model response.");
    }
  }
}

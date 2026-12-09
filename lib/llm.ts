type GeminiPart = { text?: string };
type GeminiCandidate = { content?: { parts?: GeminiPart[] } };
type GeminiError = { error?: { message?: string } };

export async function generateText(prompt: string, opts?: { system?: string; model?: string; maxTokens?: number }): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not configured.");
  const model = opts?.model || process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

  let res: Response;
  try {
    res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`, {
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
  } catch {
    throw new Error("Could not reach the generation service. Check your connection and try again.");
  }

  const raw = await res.text().catch(() => "");
  if (!res.ok) {
    let detail = "";
    try {
      detail = (JSON.parse(raw) as GeminiError).error?.message || "";
    } catch {
      detail = raw.slice(0, 160);
    }
    const msg = detail ? `Generation service error (${res.status}): ${detail}` : `Generation service error (${res.status}).`;
    throw new Error(msg);
  }

  let data: { candidates?: GeminiCandidate[] };
  try {
    data = JSON.parse(raw) as { candidates?: GeminiCandidate[] };
  } catch {
    throw new Error("Generation service returned an invalid response.");
  }

  const text = (data.candidates || [])
    .flatMap((c) => c.content?.parts || [])
    .map((p) => p.text || "")
    .join("\n")
    .trim();
  if (!text) throw new Error("Generation service returned an empty response.");
  return text;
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

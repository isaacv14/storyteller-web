function getVoicesAsync(timeoutMs = 800): Promise<SpeechSynthesisVoice[]> {
  return new Promise((resolve) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      resolve([]);
      return;
    }
    const synth = window.speechSynthesis;
    const existing = synth.getVoices();
    if (existing.length) {
      resolve(existing);
      return;
    }
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      synth.removeEventListener?.("voiceschanged", onChange);
      resolve(synth.getVoices());
    };
    const onChange = () => finish();
    synth.addEventListener?.("voiceschanged", onChange);
    // Some browsers need this nudge.
    try { synth.getVoices(); } catch {}
    setTimeout(finish, timeoutMs);
  });
}

export function pickVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  const en = voices.filter((v) => v.lang?.toLowerCase().startsWith("en"));
  if (!en.length) return null;
  const preferred = [
    /premium/i,
    /enhanced/i,
    /natural/i,
    /google us english/i,
    /samantha/i,
    /ava/i,
    /allison/i,
    /karen/i,
    /daniel/i,
    /siri/i,
  ];
  for (const p of preferred) {
    const m = en.find((v) => p.test(v.name) && v.lang?.toLowerCase().startsWith("en-us"))
      || en.find((v) => p.test(v.name));
    if (m) return m;
  }
  return en.find((v) => v.lang === "en-US" && v.localService)
    || en.find((v) => v.lang === "en-US")
    || en.find((v) => v.localService)
    || en[0]
    || null;
}

function splitForSpeech(text: string): string[] {
  return text
    .split(/\n+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .flatMap((para) => {
      if (para.length <= 220) return [para];
      const parts = para.match(/[^.!?]+[.!?]+(?:["')\]]+)?|[^.!?]+$/g) || [para];
      const out: string[] = [];
      let buf = "";
      for (const part of parts.map((p) => p.trim()).filter(Boolean)) {
        const next = buf ? `${buf} ${part}` : part;
        if (next.length > 220 && buf) {
          out.push(buf);
          buf = part;
        } else {
          buf = next;
        }
      }
      if (buf) out.push(buf);
      return out;
    });
}

export function speakText(
  text: string,
  opts?: { rate?: number; pitch?: number; onEnd?: () => void },
): () => void {
  const synth = window.speechSynthesis;
  synth.cancel();
  const chunks = splitForSpeech(text);
  let i = 0;
  let stopped = false;
  let voice: SpeechSynthesisVoice | null = null;

  const finish = () => {
    if (stopped) return;
    stopped = true;
    opts?.onEnd?.();
  };

  const next = () => {
    if (stopped) return;
    if (i >= chunks.length) {
      finish();
      return;
    }
    const chunk = chunks[i++];
    const u = new SpeechSynthesisUtterance(chunk);
    if (voice) u.voice = voice;
    u.lang = voice?.lang || "en-US";
    u.rate = opts?.rate ?? 0.86;
    u.pitch = opts?.pitch ?? 1;
    u.volume = 1;
    u.onend = () => {
      if (stopped) return;
      setTimeout(next, 300);
    };
    u.onerror = (e) => {
      if (stopped) return;
      const err = (e as SpeechSynthesisErrorEvent).error;
      if (err === "canceled" || err === "interrupted") return;
      finish();
    };
    synth.speak(u);
  };

  void getVoicesAsync().then((voices) => {
    if (stopped) return;
    voice = pickVoice(voices);
    next();
  });

  return () => {
    stopped = true;
    synth.cancel();
  };
}

export function stopSpeech() {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
}

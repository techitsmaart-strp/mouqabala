/* Browser speech: the officer speaks with speechSynthesis, the candidate answers with SpeechRecognition (typing is always available). */

export function pickVoice(lang: string): SpeechSynthesisVoice | undefined {
  const vs = window.speechSynthesis?.getVoices() ?? [];
  const base = lang.slice(0, 2);
  const score = (v: SpeechSynthesisVoice) =>
    (v.lang === lang ? 4 : v.lang.startsWith(base) ? 2 : 0) + (/natural|neural|premium|enhanced|google/i.test(v.name) ? 2 : 0) + (v.localService ? 0 : 1);
  return vs.filter((v) => v.lang.startsWith(base)).sort((a, b) => score(b) - score(a))[0];
}

export function speak(text: string, lang: string, onWord: () => void): Promise<void> {
  return new Promise((resolve) => {
    const synth = window.speechSynthesis;
    if (!synth) { resolve(); return; }
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang; u.rate = 0.98; u.pitch = 1;
    const v = pickVoice(lang); if (v) u.voice = v;
    // Some voices never fire boundary events: keep the lips moving with a timer as well.
    const timer = window.setInterval(onWord, 170);
    u.onboundary = () => onWord();
    const done = () => { window.clearInterval(timer); resolve(); };
    u.onend = done; u.onerror = done;
    // Safety net if the engine never reports the end.
    window.setTimeout(done, Math.max(4000, text.length * 95));
    synth.speak(u);
  });
}

export function stopSpeaking() { window.speechSynthesis?.cancel(); }

type Rec = {
  lang: string; continuous: boolean; interimResults: boolean;
  start(): void; stop(): void; abort(): void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null;
};

export const canListen = () => 'SpeechRecognition' in window || 'webkitSpeechRecognition' in window;

/** Start dictation. Calls onText with the running transcript; returns a stop function. */
export function listen(lang: string, onText: (text: string, final: boolean) => void, onEnd: (err?: string) => void): () => void {
  const W = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec };
  const Ctor = W.SpeechRecognition ?? W.webkitSpeechRecognition;
  if (!Ctor) { onEnd('unsupported'); return () => {}; }
  const r = new Ctor();
  r.lang = lang; r.continuous = true; r.interimResults = true;
  let finalText = '';
  r.onresult = (e) => {
    let interim = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const res = e.results[i]; if (!res) continue;
      if (res.isFinal) finalText += res[0].transcript + ' '; else interim += res[0].transcript;
    }
    onText((finalText + interim).trim(), !interim);
  };
  r.onerror = (e) => onEnd(e.error);
  r.onend = () => onEnd();
  r.start();
  return () => { try { r.stop(); } catch { /* already stopped */ } };
}

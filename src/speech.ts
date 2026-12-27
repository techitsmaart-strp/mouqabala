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

/* ---------- natural AI voice (Gemini TTS through /api/voice) ---------- */
const audioCache = new Map<string, string>();
/** Longest wait for the natural voice before the browser voice takes over, so the officer never goes quiet. */
const VOICE_WAIT_MS = 4500;
/** After two slow or failed lines in a row, the session keeps the browser voice. */
let voiceMisses = 0;

/** Fetch a line's audio ahead of time (the greeting, for example) so it plays instantly. */
export function prefetchVoice(text: string, track: string) {
  const key = `officer||${track}|${text}`;
  if (audioCache.has(key) || voiceMisses >= 2) return;
  void fetch('/api/voice', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ track, text }) })
    .then(async (res) => { if (res.ok && (res.headers.get('content-type') ?? '').startsWith('audio/')) audioCache.set(key, URL.createObjectURL(await res.blob())); else voiceMisses++; })
    .catch(() => undefined);
}
let current: HTMLAudioElement | null = null;
/** Bumped by stopNatural: a line still loading when someone interrupts is dropped instead of played late. */
let cancelled = 0;
let actx: AudioContext | null = null;

/** Plays the officer's line with the natural voice. Resolves false if it could not be played (caller falls back). */
/** Who is talking: the officer (track voice) or the mentor (its own voice, in the language the applicant chose). */
export interface VoiceOpts { who?: 'officer' | 'mentor'; lang?: string }

export async function speakNatural(text: string, track: string, onLevel: (v: number) => void, opts: VoiceOpts = {}): Promise<boolean> {
  const key = `${opts.who ?? 'officer'}|${opts.lang ?? ''}|${track}|${text}`;
  const token = cancelled;
  let url = audioCache.get(key);
  if (!url) {
    try {
      if (voiceMisses >= 2) return false;
      const ctrl = new AbortController();
      const t = window.setTimeout(() => ctrl.abort(), VOICE_WAIT_MS);
      const res = await fetch('/api/voice', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ track, text, who: opts.who ?? 'officer', lang: opts.lang }), signal: ctrl.signal });
      if (!res.ok || !(res.headers.get('content-type') ?? '').startsWith('audio/')) { window.clearTimeout(t); voiceMisses++; return false; }
      url = URL.createObjectURL(await res.blob());
      window.clearTimeout(t);
      audioCache.set(key, url);
      voiceMisses = 0;
    } catch { voiceMisses++; return false; }
  }
  if (token !== cancelled) return true;
  return new Promise((resolve) => {
    const a = new Audio(url);
    current = a;
    let raf = 0;
    try {
      actx ??= new AudioContext();
      const src = actx.createMediaElementSource(a);
      const an = actx.createAnalyser(); an.fftSize = 512;
      src.connect(an); an.connect(actx.destination);
      const buf = new Uint8Array(an.fftSize);
      const tick = () => { an.getByteTimeDomainData(buf); let s = 0; for (const x of buf) s += (x - 128) ** 2; onLevel(Math.min(1, Math.sqrt(s / buf.length) / 40)); raf = requestAnimationFrame(tick); };
      tick();
    } catch { /* no analyser: lips use the fallback rhythm */ }
    const done = (ok: boolean) => { cancelAnimationFrame(raf); onLevel(0); if (current === a) current = null; resolve(ok); };
    a.onended = () => done(true);
    // Interrupted (the applicant started talking): the line is over.
    a.onpause = () => done(true);
    a.onerror = () => done(false);
    void actx?.resume();
    a.play().catch(() => done(false));
  });
}

export function stopNatural() { cancelled++; current?.pause(); current = null; }

/* ---------- hands-free conversation, like a video call ----------
   The mic stays open for the whole session. Recognition is paused while the officer speaks (so it does not
   hear itself), resumes right after, and an answer is sent automatically after a short silence. */
export type ListenState = 'listening' | 'hearing' | 'sending' | 'paused' | 'muted' | 'denied' | 'unsupported';

export class Listener {
  private rec: Rec | null = null;
  private on = false;        // session running
  private open = false;      // allowed to listen right now (officer not speaking)
  muted = false;
  private finalText = ''; private interim = '';
  private silence = 0; private restart = 0;
  constructor(
    private lang: string,
    private onText: (text: string) => void,
    private onSubmit: (text: string) => void,
    private onState: (s: ListenState) => void,
    private pauseMs = 1100,
  ) {}
  start() { if (!canListen()) { this.onState('unsupported'); return; } this.on = true; }
  /** Officer finished speaking: listen for the answer. */
  resume() { if (!this.on) return; this.open = true; this.finalText = ''; this.interim = ''; if (this.muted) { this.onState('muted'); return; } this.spawn(); }
  /** Officer is about to speak, or the app is busy. */
  pause() { this.open = false; this.clearTimers(); this.kill(); if (this.on && !this.muted) this.onState('paused'); }
  stop() { this.on = false; this.open = false; this.clearTimers(); this.kill(); }
  setMuted(m: boolean) {
    this.muted = m;
    if (m) { this.clearTimers(); this.kill(); this.onState('muted'); }
    else if (this.open) this.spawn();
    else this.onState('paused');
  }
  /** Switch recognition language, e.g. from the interview language to the mentor's. */
  setLang(lang: string) { if (lang === this.lang) return; this.lang = lang; if (this.rec) this.spawn(); }
  get listening() { return this.open && !this.muted; }
  /** Typing takes over: stop auto-sending until the next question. */
  holdForTyping() { this.clearTimers(); this.kill(); this.open = false; }
  private clearTimers() { window.clearTimeout(this.silence); window.clearTimeout(this.restart); }
  private kill() { const r = this.rec; this.rec = null; if (r) { r.onend = null; r.onresult = null; r.onerror = null; try { r.abort(); } catch { /* already stopped */ } } }
  private spawn() {
    this.kill();
    const W = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec };
    const Ctor = W.SpeechRecognition ?? W.webkitSpeechRecognition;
    if (!Ctor) { this.onState('unsupported'); return; }
    const r = new Ctor();
    r.lang = this.lang; r.continuous = true; r.interimResults = true;
    r.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i]; if (!res) continue;
        if (res.isFinal) this.finalText += res[0].transcript.trim() + ' '; else interim += res[0].transcript;
      }
      this.interim = interim;
      const text = (this.finalText + interim).trim();
      this.onText(text);
      this.onState('hearing');
      // Each new word resets the clock; a pause long enough sends the answer.
      window.clearTimeout(this.silence);
      if (text) this.silence = window.setTimeout(() => this.submit(), this.pauseMs + (interim ? 350 : 0));
    };
    r.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { this.on = false; this.onState('denied'); }
    };
    // Browsers end recognition on their own after a while: start again silently while the session is open.
    r.onend = () => { if (this.rec === r && this.on && this.open && !this.muted) this.restart = window.setTimeout(() => this.spawn(), 200); };
    this.rec = r;
    try { r.start(); this.onState('listening'); } catch { this.restart = window.setTimeout(() => this.spawn(), 400); }
  }
  private submit() {
    const text = (this.finalText + this.interim).trim();
    if (!text || !this.open) return;
    this.onState('sending');
    this.open = false; this.kill();
    this.onSubmit(text);
  }
}

/** Live microphone level (0 to 1) for the meeting-style indicators. Returns a stop function. */
export async function micLevel(onLevel: (v: number) => void): Promise<() => void> {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    const ctx = new AudioContext();
    const an = ctx.createAnalyser(); an.fftSize = 512;
    ctx.createMediaStreamSource(stream).connect(an);
    const buf = new Uint8Array(an.fftSize);
    let raf = 0;
    const tick = () => { an.getByteTimeDomainData(buf); let s = 0; for (const x of buf) s += (x - 128) ** 2; onLevel(Math.min(1, Math.sqrt(s / buf.length) / 30)); raf = requestAnimationFrame(tick); };
    tick();
    return () => { cancelAnimationFrame(raf); stream.getTracks().forEach((t) => t.stop()); void ctx.close(); };
  } catch { return () => {}; }
}

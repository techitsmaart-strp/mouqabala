/// <reference types="@cloudflare/workers-types" />
import { TRACKS, COACH_LANGS, clean, type TrackId, type CoachLang } from '../../src/shared';

interface Env { GEMINI_API_KEY?: string; GEMINI_TTS_MODEL?: string }

/* Natural voices from Gemini TTS: one per interviewer. */
const VOICE = { laurent: 'Kore', daniels: 'Charon' } as const;
/** The mentor has its own warm voice, and speaks the language the applicant chose. */
const MENTOR_VOICE = 'Sulafat';
const MENTOR_STYLE: Record<CoachLang, string> = {
  darija: 'Say this in natural Moroccan Darija, warmly and casually, like a friend talking on a video call:',
  fr: 'Dis ceci en français, chaleureusement et naturellement, comme un ami en visio :',
  en: 'Say this warmly and naturally, like a friend on a video call:',
  ar: 'Say this in clear Modern Standard Arabic, warmly and naturally, like a friendly coach on a video call:',
};
const STYLE = {
  fr: 'Lis ce texte comme une responsable d’entretien française, posée, professionnelle et bienveillante, à un rythme naturel :',
  en: 'Read this as a calm, professional US consular officer, clear and neutral, at a natural pace:',
} as const;
const MODELS = ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts', 'gemini-2.5-flash-preview-tts'];
/** The first model that answered, kept for the life of this isolate so later lines skip retired ones. */
let working: string | null = null;

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

/** Wrap raw 16-bit mono PCM in a WAV header. */
function wav(pcm: Uint8Array, rate: number): Uint8Array {
  const out = new Uint8Array(44 + pcm.length);
  const v = new DataView(out.buffer);
  const w = (o: number, s: string) => { for (let i = 0; i < s.length; i++) out[o + i] = s.charCodeAt(i); };
  w(0, 'RIFF'); v.setUint32(4, 36 + pcm.length, true); w(8, 'WAVE'); w(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, pcm.length, true);
  out.set(pcm, 44);
  return out;
}

async function limited(req: Request): Promise<boolean> {
  const ip = req.headers.get('cf-connecting-ip') ?? 'unknown';
  const key = new Request(`https://rate.local/voice/${encodeURIComponent(ip)}/${Math.floor(Date.now() / 60000)}`);
  const cache = (caches as unknown as { default: Cache }).default;
  const hit = await cache.match(key);
  const n = hit ? Number(await hit.text()) : 0;
  if (n >= 30) return true;
  await cache.put(key, new Response(String(n + 1), { headers: { 'cache-control': 'max-age=70' } }));
  return false;
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env, waitUntil }) => {
  const origin = request.headers.get('origin');
  if (origin && new URL(origin).host !== new URL(request.url).host) return json(403, { error: 'origin' });
  if (Number(request.headers.get('content-length') ?? '0') > 4000) return json(413, { error: 'too_large' });
  let body: Record<string, unknown>;
  try { body = (await request.json()) as Record<string, unknown>; } catch { return json(400, { error: 'json' }); }
  const track = (Object.keys(TRACKS) as TrackId[]).find((t) => t === body.track);
  const text = clean(body.text, 700);
  const mentor = body.who === 'mentor';
  const lang: CoachLang = COACH_LANGS.find((c) => c === body.lang) ?? 'darija';
  if (!track || !text) return json(400, { error: 'input' });
  if (!env.GEMINI_API_KEY) return json(503, { error: 'offline' });

  const t = TRACKS[track];
  // Same sentence, same voice: serve it from the cache instead of paying for it again.
  const digest = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(mentor ? `mentor|${lang}|${text}` : `${t.look}|${t.lang}|${text}`)))).map((b) => b.toString(16).padStart(2, '0')).join('');
  const cacheKey = new Request(`https://voice.local/${digest}.wav`);
  const cache = (caches as unknown as { default: Cache }).default;
  const cached = await cache.match(cacheKey);
  if (cached) return cached;
  if (await limited(request)) return json(429, { error: 'rate' });

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 25_000);
  try {
    const payload = JSON.stringify({
      contents: [{ parts: [{ text: `${mentor ? MENTOR_STYLE[lang] : STYLE[t.lang]}\n${text}` }] }],
      generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: mentor ? MENTOR_VOICE : VOICE[t.look] } } } },
    });
    const models = env.GEMINI_TTS_MODEL ? [env.GEMINI_TTS_MODEL] : working ? [working, ...MODELS.filter((x) => x !== working)] : MODELS;
    let res: Response | null = null;
    for (const m of models) {
      res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent`, {
        method: 'POST', signal: ctrl.signal, headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY }, body: payload,
      });
      if (![404, 429, 500, 503].includes(res.status)) { if (res.ok) working = m; break; }
    }
    if (!res || !res.ok) return json(502, { error: 'upstream', status: res?.status ?? 0 });
    const data = (await res.json()) as { candidates?: { content?: { parts?: { inlineData?: { data?: string; mimeType?: string } }[] } }[] };
    const part = data.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)?.inlineData;
    if (!part?.data) return json(502, { error: 'shape' });
    const raw = Uint8Array.from(atob(part.data), (c) => c.charCodeAt(0));
    const rate = Number(/rate=(\d+)/.exec(part.mimeType ?? '')?.[1] ?? 24000);
    const out = (part.mimeType ?? '').includes('wav') ? raw : wav(raw, rate);
    const response = new Response(out.slice().buffer as ArrayBuffer, { headers: { 'content-type': 'audio/wav', 'cache-control': 'public, max-age=604800' } });
    waitUntil(cache.put(cacheKey, response.clone()));
    return response;
  } catch {
    return json(504, { error: 'timeout' });
  } finally {
    clearTimeout(timer);
  }
};

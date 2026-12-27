/* Shared between the browser and the Pages Function: types, limits, validation, question banks. */

import { TRACKS, type Outcome } from './tracks';
export { TRACKS, plan, type Track, type Q, type Outcome } from './tracks';

export type TrackId = 'campus-france' | 'schengen' | 'us-b1b2' | 'us-f1' | 'us-work' | 'us-spouse';
export type Level = 'friendly' | 'neutral' | 'tough';
export type Action = 'next' | 'hint' | 'example' | 'report' | 'mentor';
export type CoachLang = 'darija' | 'fr' | 'en' | 'ar';
export const COACH_LANGS: CoachLang[] = ['darija', 'fr', 'en', 'ar'];
export const isRtl = (l: CoachLang) => l === 'darija' || l === 'ar';
export type Topic = 'intro' | 'background' | 'purpose' | 'choice' | 'country' | 'host' | 'stay' | 'funding' | 'ties' | 'plan' | 'history' | 'relationship' | 'planb' | 'difficulty';

export interface Profile {
  name: string;
  city: string;
  situation: string;   // current studies or job
  purpose: string;     // purpose of the trip / target program / job
  host: string;        // school, company, person or hotel
  stay: string;        // planned dates and length of stay
  why: string;         // reasons, in the applicant's own words
  funding: string;     // who pays
  ties: string;        // family, job, property in Morocco
  after: string;       // plans after the stay / on return
}
export const PROFILE_KEYS: (keyof Profile)[] = ['name', 'city', 'situation', 'purpose', 'host', 'stay', 'why', 'funding', 'ties', 'after'];
export const emptyProfile = (): Profile => ({ name: '', city: '', situation: '', purpose: '', host: '', stay: '', why: '', funding: '', ties: '', after: '' });

export interface Turn { role: 'officer' | 'candidate'; text: string }
/** One line of the side conversation with the mentor. */
export interface ChatLine { role: 'me' | 'mentor'; text: string }

export interface OfficerRequest {
  track: TrackId;
  level: Level;
  coachLang: CoachLang;
  action: Action;
  message: string;
  /** Session seed: picks which optional questions this session uses, so each practice run differs. */
  seed: number;
  profile: Profile;
  history: Turn[];
  /** The conversation with the mentor so far, so it can follow up like a person would. */
  chat: ChatLine[];
}

export interface NextReply { say: string; done: boolean; outcome: Outcome }
export interface HintReply { hint: string; focus: string }
export interface ExampleReply { example: string }
export interface MentorReply { reply: string }
export interface ReportReply {
  overall: number;
  scores: { clarity: number; coherence: number; confidence: number; concision: number };
  strengths: string[];
  improve: string[];
  answers: { question: string; verdict: 'good' | 'ok' | 'weak'; tip: string }[];
}

export const LIMITS = { field: 400, turn: 1500, turns: 60, questions: 14, chat: 24 } as const;

const LEVELS: Level[] = ['friendly', 'neutral', 'tough'];
const ACTIONS: Action[] = ['next', 'hint', 'example', 'report', 'mentor'];

/** Strip control characters and cap length. */
export function clean(v: unknown, max: number): string {
  if (typeof v !== 'string') return '';
  return v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max);
}

export type Parsed = { ok: true; value: OfficerRequest } | { ok: false; error: string };

/** Validate an untrusted request body. Never throws. */
export function parseRequest(body: unknown): Parsed {
  if (!body || typeof body !== 'object') return { ok: false, error: 'body' };
  const b = body as Record<string, unknown>;
  const track = (Object.keys(TRACKS) as TrackId[]).find((t) => t === b.track);
  if (!track) return { ok: false, error: 'track' };
  const level = LEVELS.find((l) => l === b.level) ?? 'neutral';
  const action = ACTIONS.find((a) => a === b.action);
  if (!action) return { ok: false, error: 'action' };
  const rawP = (b.profile && typeof b.profile === 'object' ? b.profile : {}) as Record<string, unknown>;
  const profile = Object.fromEntries(PROFILE_KEYS.map((k) => [k, clean(rawP[k], LIMITS.field)])) as unknown as Profile;
  if (!Array.isArray(b.history)) return { ok: false, error: 'history' };
  if (b.history.length > LIMITS.turns) return { ok: false, error: 'history_length' };
  const history: Turn[] = [];
  for (const t of b.history) {
    if (!t || typeof t !== 'object') return { ok: false, error: 'turn' };
    const r = (t as Record<string, unknown>).role;
    if (r !== 'officer' && r !== 'candidate') return { ok: false, error: 'role' };
    history.push({ role: r, text: clean((t as Record<string, unknown>).text, LIMITS.turn) });
  }
  const coachLang = COACH_LANGS.find((c) => c === b.coachLang) ?? 'darija';
  const message = clean(b.message, LIMITS.turn);
  if (action === 'mentor' && !message) return { ok: false, error: 'message' };
  const seed = typeof b.seed === 'number' && Number.isInteger(b.seed) && b.seed >= 0 && b.seed < 2 ** 32 ? b.seed : 1;
  const chat: ChatLine[] = [];
  if (Array.isArray(b.chat)) {
    for (const c of b.chat.slice(-LIMITS.chat)) {
      if (!c || typeof c !== 'object') return { ok: false, error: 'chat' };
      const r = (c as Record<string, unknown>).role;
      if (r !== 'me' && r !== 'mentor') return { ok: false, error: 'chat_role' };
      chat.push({ role: r, text: clean((c as Record<string, unknown>).text, LIMITS.turn) });
    }
  }
  return { ok: true, value: { track, level, coachLang, action, message, seed, profile, history, chat } };
}

export const questionsAsked = (h: Turn[]) => h.filter((t) => t.role === 'officer').length;
export const lastOfficer = (h: Turn[]) => [...h].reverse().find((t) => t.role === 'officer')?.text ?? '';
export const lastCandidate = (h: Turn[]) => [...h].reverse().find((t) => t.role === 'candidate')?.text ?? '';

/** "Pardon, vous pouvez répéter ?", "Sorry, could you repeat?", "عاود"… : a short request to hear the question again. */
const REPEAT = /(r[ée]p[ée]t|redire|pardon|j['’]?\s?ai (pas|mal) (compris|entendu)|je n['’]?ai pas (compris|entendu)|pas compris|repeat|come again|say (that|it) again|didn'?t (catch|hear|understand)|sorry\??$|excuse me\??$|عاود|ما فهمتش|ما سمعتش|3awd|ma fhamtch)/i;
export const isRepeatRequest = (t: string) => t.split(/\s+/).length <= 12 && REPEAT.test(t);

/** "Qu'est-ce que vous voulez dire ?", "What do you mean?", "شنو كتقصد؟"… : the applicant asks what the question means. The mentor explains, the officer stays in role. */
const EXPLAIN = /(qu['’]?est-ce que (ça|cela|vous) (veut|voulez) dire|ça veut dire quoi|c['’]?est[- ]à[- ]dire|que voulez-vous dire|expliqu|what do you mean|what does (that|it|this) mean|what is meant|explain|شنو كتقصد|شنو يعني|شنو معنى|اش كتقصد|chno ya3ni|chno kat9sed|ach kat9sed|chnou ya3ni)/i;
export const isExplainRequest = (t: string) => t.split(/\s+/).length <= 14 && EXPLAIN.test(t);

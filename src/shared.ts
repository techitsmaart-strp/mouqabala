/* Shared between the browser and the Pages Function: types, limits, validation, question banks. */

export type TrackId = 'campus-france' | 'us-f1';
export type Level = 'friendly' | 'neutral' | 'tough';
export type Action = 'next' | 'hint' | 'example' | 'report';

export interface Profile {
  name: string;
  city: string;
  studies: string;      // current studies / last diploma
  program: string;      // target program
  school: string;       // target school / university
  why: string;          // why this program, in the candidate's words
  funding: string;      // who pays and how
  after: string;        // plans after graduation
}

export interface Turn { role: 'officer' | 'candidate'; text: string }

export interface OfficerRequest {
  track: TrackId;
  level: Level;
  action: Action;
  profile: Profile;
  history: Turn[];
}

export interface NextReply { say: string; feedback: string; done: boolean }
export interface HintReply { hint: string; focus: string }
export interface ExampleReply { example: string }
export interface ReportReply {
  overall: number;
  scores: { clarity: number; coherence: number; confidence: number; concision: number };
  strengths: string[];
  improve: string[];
  answers: { question: string; verdict: 'good' | 'ok' | 'weak'; tip: string }[];
}

export const LIMITS = { field: 400, turn: 1500, turns: 40, questions: 8 } as const;

export const TRACKS: Record<TrackId, {
  label: string; lang: 'fr' | 'en'; speechLang: string; officer: string; place: string;
  intro: string; closing: string; questions: string[];
}> = {
  'campus-france': {
    label: 'Entretien Campus France',
    lang: 'fr',
    speechLang: 'fr-FR',
    officer: 'Mme Laurent',
    place: 'Entretien pédagogique, simulation',
    intro: 'Bonjour, installez-vous. Je suis Madame Laurent, et nous allons parler de votre projet d’études en France. Pour commencer, pouvez-vous vous présenter en quelques mots ?',
    closing: 'Merci, j’ai toutes les informations dont j’ai besoin. L’entretien est terminé. Bonne continuation.',
    questions: [
      'Pouvez-vous me décrire votre parcours, depuis le baccalauréat ?',
      'Pourquoi avez-vous choisi cette formation en particulier ?',
      'Pourquoi la France, et pas le Maroc ou un autre pays ?',
      'Que savez-vous de l’établissement et de la ville où vous allez étudier ?',
      'Comment allez-vous financer vos études et votre vie sur place ?',
      'Quel est votre projet professionnel après cette formation ?',
      'Si votre candidature n’est pas retenue, quel est votre plan ?',
      'Quelles difficultés pensez-vous rencontrer, et comment allez-vous les surmonter ?',
    ],
  },
  'us-f1': {
    label: 'US student visa (F-1)',
    lang: 'en',
    speechLang: 'en-US',
    officer: 'Officer Daniels',
    place: 'Consular interview, simulation',
    intro: 'Good morning. Please state your name and tell me why you are going to the United States.',
    closing: 'Thank you. That is all I need for today. The interview is over.',
    questions: [
      'Why did you choose this university?',
      'What will you study, and why this field?',
      'Who is sponsoring your education, and what do they do?',
      'How many universities did you apply to, and which ones admitted you?',
      'What are your plans after you graduate?',
      'Why not study the same program in Morocco?',
      'Do you have family or friends in the United States?',
      'What ties do you have to Morocco that will bring you back?',
    ],
  },
};

const LEVELS: Level[] = ['friendly', 'neutral', 'tough'];
const ACTIONS: Action[] = ['next', 'hint', 'example', 'report'];
const PROFILE_KEYS: (keyof Profile)[] = ['name', 'city', 'studies', 'program', 'school', 'why', 'funding', 'after'];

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
  const track = b.track;
  if (track !== 'campus-france' && track !== 'us-f1') return { ok: false, error: 'track' };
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
  return { ok: true, value: { track, level, action, profile, history } };
}

export const questionsAsked = (h: Turn[]) => h.filter((t) => t.role === 'officer').length;
export const lastOfficer = (h: Turn[]) => [...h].reverse().find((t) => t.role === 'officer')?.text ?? '';
export const lastCandidate = (h: Turn[]) => [...h].reverse().find((t) => t.role === 'candidate')?.text ?? '';

/* Shared between the browser and the Pages Function: types, limits, validation, question banks. */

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

export interface OfficerRequest {
  track: TrackId;
  level: Level;
  coachLang: CoachLang;
  action: Action;
  message: string;
  profile: Profile;
  history: Turn[];
}

export interface NextReply { say: string; feedback: string; done: boolean }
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

export const LIMITS = { field: 400, turn: 1500, turns: 40, questions: 8 } as const;

export interface Track {
  label: string; short: string; group: 'france' | 'europe' | 'usa'; lang: 'fr' | 'en'; speechLang: string;
  officer: string; look: 'laurent' | 'daniels'; place: string; who: string;
  intro: string; closing: string; questions: { q: string; topic: Topic }[];
  fields: Partial<Record<keyof Profile, string>>; // placeholder per field
}

export const TRACKS: Record<TrackId, Track> = {
  'campus-france': {
    label: 'Entretien Campus France', short: 'Études en France', group: 'france', lang: 'fr', speechLang: 'fr-FR',
    officer: 'Mme Laurent', look: 'laurent', place: 'Entretien pédagogique, simulation', who: 'Étudiants',
    intro: 'Bonjour, installez-vous. Je suis Madame Laurent, et nous allons parler de votre projet d’études en France. Pour commencer, pouvez-vous vous présenter en quelques mots ?',
    closing: 'Merci, j’ai toutes les informations dont j’ai besoin. L’entretien est terminé. Bonne continuation.',
    questions: [
      { q: 'Pouvez-vous me décrire votre parcours, depuis le baccalauréat ?', topic: 'background' },
      { q: 'Pourquoi avez-vous choisi cette formation en particulier ?', topic: 'choice' },
      { q: 'Pourquoi la France, et pas le Maroc ou un autre pays ?', topic: 'country' },
      { q: 'Que savez-vous de l’établissement et de la ville où vous allez étudier ?', topic: 'host' },
      { q: 'Comment allez-vous financer vos études et votre vie sur place ?', topic: 'funding' },
      { q: 'Quel est votre projet professionnel après cette formation ?', topic: 'plan' },
      { q: 'Si votre candidature n’est pas retenue, quel est votre plan ?', topic: 'planb' },
      { q: 'Quelles difficultés pensez-vous rencontrer, et comment allez-vous les surmonter ?', topic: 'difficulty' },
    ],
    fields: { situation: 'Licence en informatique, 3e année', purpose: 'Master en science des données', host: 'Université de Lyon', stay: 'Deux ans, à partir de septembre', funding: 'Mes parents, avec un garant', ties: 'Ma famille à Casablanca', after: 'Travailler comme data scientist au Maroc' },
  },
  schengen: {
    label: 'Visa Schengen (court séjour)', short: 'Tourisme, affaires, visite familiale', group: 'europe', lang: 'fr', speechLang: 'fr-FR',
    officer: 'Mme Martin', look: 'laurent', place: 'Questions au dépôt du dossier, simulation', who: 'Voyageurs, professionnels, familles',
    intro: 'Bonjour. Je vais vous poser quelques questions sur votre demande de visa. Quel est l’objet de votre voyage ?',
    closing: 'Très bien, merci. Votre dossier sera transmis pour instruction. Au revoir.',
    questions: [
      { q: 'Quelles sont les dates exactes de votre séjour, et combien de temps restez-vous ?', topic: 'stay' },
      { q: 'Où allez-vous séjourner pendant votre voyage ?', topic: 'host' },
      { q: 'Quelle est votre situation professionnelle actuelle au Maroc ?', topic: 'background' },
      { q: 'Qui prend en charge les frais de votre voyage ?', topic: 'funding' },
      { q: 'Avez-vous déjà voyagé dans l’espace Schengen ?', topic: 'history' },
      { q: 'Connaissez-vous quelqu’un sur place ?', topic: 'relationship' },
      { q: 'Qu’est-ce qui vous attend au Maroc à votre retour ?', topic: 'ties' },
      { q: 'Pourquoi ce voyage maintenant, à ces dates ?', topic: 'purpose' },
    ],
    fields: { situation: 'Comptable dans une PME, depuis 5 ans', purpose: 'Tourisme à Paris et Barcelone', host: 'Hôtel réservé, 12e arrondissement', stay: '10 jours, du 5 au 15 avril', funding: 'Moi-même, avec mon salaire', ties: 'Mon emploi, ma famille, mon appartement', after: 'Reprendre mon travail le 16 avril' },
  },
  'us-b1b2': {
    label: 'US visitor visa (B1/B2)', short: 'Tourism, business, family visit', group: 'usa', lang: 'en', speechLang: 'en-US',
    officer: 'Officer Daniels', look: 'daniels', place: 'Consular interview, simulation', who: 'Travellers, professionals',
    intro: 'Good morning. What is the purpose of your trip to the United States?',
    closing: 'Thank you. That is all I need for today. The interview is over.',
    questions: [
      { q: 'How long do you plan to stay, and when are you leaving?', topic: 'stay' },
      { q: 'Where will you stay in the United States?', topic: 'host' },
      { q: 'What do you do for a living?', topic: 'background' },
      { q: 'Who is paying for this trip?', topic: 'funding' },
      { q: 'Have you traveled abroad before? Which countries?', topic: 'history' },
      { q: 'Do you have family or friends in the United States?', topic: 'relationship' },
      { q: 'What will bring you back to Morocco after your trip?', topic: 'ties' },
      { q: 'Why do you want to go now?', topic: 'purpose' },
    ],
    fields: { situation: 'Sales manager at a Casablanca company', purpose: 'Business trip to a trade fair in Las Vegas', host: 'Hotel near the convention center', stay: '8 days in January', funding: 'My employer', ties: 'My job, my wife and two children', after: 'Back to work on Monday 20th' },
  },
  'us-f1': {
    label: 'US student visa (F-1)', short: 'Studies in the United States', group: 'usa', lang: 'en', speechLang: 'en-US',
    officer: 'Officer Daniels', look: 'daniels', place: 'Consular interview, simulation', who: 'Students',
    intro: 'Good morning. Please state your name and tell me why you are going to the United States.',
    closing: 'Thank you. That is all I need for today. The interview is over.',
    questions: [
      { q: 'Why did you choose this university?', topic: 'choice' },
      { q: 'What will you study, and why this field?', topic: 'purpose' },
      { q: 'Who is sponsoring your education, and what do they do?', topic: 'funding' },
      { q: 'How many universities did you apply to, and which ones admitted you?', topic: 'history' },
      { q: 'What are your plans after you graduate?', topic: 'plan' },
      { q: 'Why not study the same program in Morocco?', topic: 'country' },
      { q: 'Do you have family or friends in the United States?', topic: 'relationship' },
      { q: 'What ties do you have to Morocco that will bring you back?', topic: 'ties' },
    ],
    fields: { situation: 'Bachelor in computer science, final year', purpose: 'MS in Computer Science', host: 'University of Texas at Dallas', stay: 'Two years, from August', funding: 'My father, engineer at OCP', ties: 'My family, a job offer to come back to', after: 'Join a Moroccan tech company as an engineer' },
  },
  'us-work': {
    label: 'US work visa (H-1B)', short: 'Employment in the United States', group: 'usa', lang: 'en', speechLang: 'en-US',
    officer: 'Officer Daniels', look: 'daniels', place: 'Consular interview, simulation', who: 'Professionals',
    intro: 'Good morning. Which company will you be working for in the United States, and in what position?',
    closing: 'Thank you. That is all I need for today. The interview is over.',
    questions: [
      { q: 'What exactly will you do in this role, day to day?', topic: 'purpose' },
      { q: 'How did you find this job, and how did the hiring process go?', topic: 'history' },
      { q: 'What is your educational background?', topic: 'background' },
      { q: 'Why did this company choose you, and not a local candidate?', topic: 'choice' },
      { q: 'What is your salary, and where will you work?', topic: 'funding' },
      { q: 'What do you know about the company?', topic: 'host' },
      { q: 'What are you doing now, in Morocco?', topic: 'ties' },
      { q: 'What are your long-term career plans?', topic: 'plan' },
    ],
    fields: { situation: 'Software engineer, 4 years of experience', purpose: 'Senior software engineer', host: 'A software company in Austin, Texas', stay: 'Three-year contract', funding: 'My salary from the employer', ties: 'My parents and my apartment in Rabat', after: 'Grow as a tech lead' },
  },
  'us-spouse': {
    label: 'US spouse visa (immigrant)', short: 'Joining your spouse', group: 'usa', lang: 'en', speechLang: 'en-US',
    officer: 'Officer Daniels', look: 'daniels', place: 'Immigrant visa interview, simulation', who: 'Spouses',
    intro: 'Good morning. Please raise your right hand and confirm that the information you will give today is true. Now, tell me: who is your petitioner?',
    closing: 'Thank you. That is all I need for today. The interview is over.',
    questions: [
      { q: 'How and when did you meet your spouse?', topic: 'relationship' },
      { q: 'When and where did you get married? Who attended?', topic: 'history' },
      { q: 'What does your spouse do for a living, and where do they live?', topic: 'host' },
      { q: 'How do you keep in touch when you are apart?', topic: 'relationship' },
      { q: 'Have you met each other’s families?', topic: 'relationship' },
      { q: 'What do you do now, in Morocco?', topic: 'background' },
      { q: 'Where will you live in the United States?', topic: 'stay' },
      { q: 'What are your plans together?', topic: 'plan' },
    ],
    fields: { situation: 'Nurse at a private clinic', purpose: 'Join my husband', host: 'My husband, software engineer in New Jersey', stay: 'Permanent residence', funding: 'My husband, sponsor', ties: 'My parents and siblings in Fès', after: 'Get my nursing license in the US' },
  },
};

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
  return { ok: true, value: { track, level, coachLang, action, message, profile, history } };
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

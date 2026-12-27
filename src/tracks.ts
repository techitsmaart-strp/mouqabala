/* The six interviews, written from how the real ones run: who you face, the opening formalities, the questions
   officers actually ask (in their usual order), the follow-ups they use when an answer is vague, and how it ends.
   Sources are listed in docs/INTERVIEWS.md. This is practice material, not official guidance. */
import type { Profile, Topic, TrackId } from './shared';

export interface Q {
  q: string;
  topic: Topic;
  /** Asked in every real interview of this kind. Optional questions are mixed in so no two sessions are identical. */
  core?: boolean;
  /** What the officer asks next when the answer is short or vague. */
  follow?: string;
}

export type Outcome = 'approved' | 'refused' | 'pending' | 'neutral';

export interface Track {
  label: string; short: string; group: 'france' | 'europe' | 'usa'; lang: 'fr' | 'en'; speechLang: string;
  officer: string; look: 'laurent' | 'daniels'; place: string; who: string;
  /** First words of the interview: greeting and formalities. */
  intro: string;
  /** Said right before the first question, once the formalities are done (fingerprints, oath…). */
  prefix: string;
  questions: Q[];
  /** Main questions in a typical real interview of this kind. */
  max: number;
  /** How the officer ends the interview, for each possible result. */
  closing: Partial<Record<Outcome, string>> & { neutral: string };
  /** Whether the officer announces a decision at the end (US consular interviews do). */
  decides: boolean;
  /** How the real interview runs, for the AI officer. */
  brief: string;
  fields: Partial<Record<keyof Profile, string>>;
}

const FINGERS = 'Thank you. Please place the four fingers of your left hand on the scanner… and now your left thumb. Thank you. ';

export const TRACKS: Record<TrackId, Track> = {
  'campus-france': {
    label: 'Entretien Campus France', short: 'Études en France', group: 'france', lang: 'fr', speechLang: 'fr-FR',
    officer: 'Mme Laurent', look: 'laurent', place: 'Entretien pédagogique, simulation', who: 'Étudiants',
    intro: 'Bonjour, installez-vous. Je suis Madame Laurent, conseillère Campus France. Nous avons une vingtaine de minutes pour parler de votre projet. Pour commencer, présentez-vous et résumez votre parcours.',
    prefix: '',
    questions: [
      { q: 'Quel est votre projet d’études en France ?', topic: 'purpose', core: true, follow: 'Concrètement, quelle formation, et dans quel établissement en premier choix ?' },
      { q: 'Que savez-vous du programme de la formation que vous avez placée en premier choix ?', topic: 'choice', core: true, follow: 'Pouvez-vous me citer deux ou trois matières, ou un projet, de ce programme ?' },
      { q: 'Pourquoi cet établissement, et pourquoi cette ville ?', topic: 'choice' },
      { q: 'Qu’est-ce qui relie vos différents choix de formation ?', topic: 'choice' },
      { q: 'Quelles matières de votre parcours vous ont le plus servi, et pourquoi ?', topic: 'background' },
      { q: 'Pourquoi étudier en France plutôt qu’au Maroc ?', topic: 'country', core: true, follow: 'Cette formation n’existe-t-elle pas au Maroc ?' },
      { q: 'Quel métier voulez-vous exercer, et que ferez-vous une fois diplômé ?', topic: 'plan', core: true, follow: 'Et où souhaitez-vous l’exercer, à quel horizon ?' },
      { q: 'Comment allez-vous financer vos études et votre séjour ?', topic: 'funding', core: true, follow: 'Avez-vous une idée de votre budget mensuel sur place ?' },
      { q: 'Combien coûtera votre première année, à peu près ?', topic: 'funding' },
      { q: 'Comment préparez-vous votre arrivée, en particulier le logement ?', topic: 'host' },
      { q: 'Comment avez-vous appris le français, et comment suivrez-vous un cours de deux heures en français ?', topic: 'difficulty' },
      { q: 'Vous allez vivre loin de votre famille. Comment vous organiserez-vous ?', topic: 'difficulty' },
      { q: 'Que ferez-vous si aucune formation ne vous accepte ?', topic: 'planb' },
      { q: 'Avant de terminer, souhaitez-vous ajouter quelque chose ?', topic: 'intro', core: true },
    ],
    max: 9,
    closing: { neutral: 'Merci. L’entretien est terminé. Mon avis sera joint à votre dossier ; ce sont les établissements qui prendront la décision. Bonne continuation.' },
    decides: false,
    brief: 'Real format: the Campus France "entretien pédagogique", in French, about 20 minutes, in a Campus France office (Rabat, Casablanca, Fès, Marrakech, Tanger) or by video. A counsellor checks the coherence of the study project with the file, the motivation, the professional project, the level of French, and whether the funding is realistic. The counsellor asks, lets the student answer without helping, tolerates silences, and follows up on vague points. The counsellor does not decide: the opinion is advisory and goes to the schools. It always ends with "Souhaitez-vous ajouter quelque chose ?".',
    fields: { situation: 'Licence en informatique, 3e année', purpose: 'Master en science des données', host: 'Université de Lyon', stay: 'Deux ans, à partir de septembre', funding: 'Mes parents, avec un garant', ties: 'Ma famille à Casablanca', after: 'Travailler comme data scientist au Maroc' },
  },
  schengen: {
    label: 'Visa Schengen (court séjour)', short: 'Tourisme, affaires, visite familiale', group: 'europe', lang: 'fr', speechLang: 'fr-FR',
    officer: 'Mme Martin', look: 'laurent', place: 'Entretien au consulat, simulation', who: 'Voyageurs, professionnels, familles',
    intro: 'Bonjour. Votre passeport et votre convocation, s’il vous plaît.',
    prefix: 'Merci. ',
    questions: [
      { q: 'Quel est l’objet de votre voyage ?', topic: 'purpose', core: true, follow: 'Pouvez-vous être plus précis ? Qu’allez-vous faire exactement sur place ?' },
      { q: 'Quels pays et quelles villes allez-vous visiter, et dans quel ordre ?', topic: 'stay', core: true },
      { q: 'Quelles sont vos dates de départ et de retour ?', topic: 'stay', core: true, follow: 'Avez-vous déjà votre réservation de vol aller-retour ?' },
      { q: 'Où allez-vous loger pendant votre séjour ?', topic: 'host' },
      { q: 'Que faites-vous dans la vie, et depuis combien de temps ?', topic: 'background', core: true, follow: 'Votre employeur vous a-t-il accordé un congé pour ces dates ?' },
      { q: 'Qui finance ce voyage, et quel budget avez-vous prévu ?', topic: 'funding', core: true },
      { q: 'Avez-vous déjà voyagé dans l’espace Schengen ? Avez-vous respecté la durée de votre visa ?', topic: 'history' },
      { q: 'Avez-vous de la famille ou des amis en Europe ?', topic: 'relationship' },
      { q: 'Avez-vous une assurance voyage qui couvre tout votre séjour ?', topic: 'stay' },
      { q: 'Qu’est-ce qui vous fera revenir au Maroc à la fin de votre séjour ?', topic: 'ties', core: true },
    ],
    max: 7,
    closing: { neutral: 'Merci, j’ai ce qu’il me faut. Votre dossier est transmis pour décision ; vous serez informé par le centre de visas. Bonne journée.' },
    decides: false,
    brief: 'Real format: short questions (5 to 10 minutes) when a consulate of a Schengen state calls the applicant, in French for France. The agent checks that the purpose is clear and matches the documents (itinerary, dates, accommodation, flight booking, travel insurance), the job and leave, the funding, previous Schengen travel, and the reasons to come back. Polite, quick and factual; the decision is not given at the desk.',
    fields: { situation: 'Comptable dans une PME, depuis 5 ans', purpose: 'Tourisme à Paris et Barcelone', host: 'Hôtel réservé, 12e arrondissement', stay: '10 jours, du 5 au 15 avril', funding: 'Moi-même, avec mon salaire', ties: 'Mon emploi, ma famille, mon appartement', after: 'Reprendre mon travail le 16 avril' },
  },
  'us-b1b2': {
    label: 'US visitor visa (B1/B2)', short: 'Tourism, business, family visit', group: 'usa', lang: 'en', speechLang: 'en-US',
    officer: 'Officer Daniels', look: 'daniels', place: 'Consular interview, simulation', who: 'Travellers, professionals',
    intro: 'Good morning. Can I have your passport, please?',
    prefix: FINGERS,
    questions: [
      { q: 'What’s the purpose of your trip to the United States?', topic: 'purpose', core: true, follow: 'Where exactly are you going, and what will you do there?' },
      { q: 'How long are you planning to stay?', topic: 'stay', core: true, follow: 'And when exactly are you coming back?' },
      { q: 'What do you do for a living?', topic: 'background', core: true, follow: 'How long have you been there? How much do you make a month?' },
      { q: 'Who’s paying for this trip?', topic: 'funding', core: true },
      { q: 'Do you have any relatives or friends in the United States?', topic: 'relationship', core: true },
      { q: 'Have you traveled outside Morocco before? Where?', topic: 'history' },
      { q: 'Have you ever been refused a US visa?', topic: 'history' },
      { q: 'Are you married? Do you have kids?', topic: 'ties' },
      { q: 'Where will you be staying?', topic: 'host' },
    ],
    max: 6,
    closing: {
      approved: 'Okay. Your visa is approved. We’ll keep your passport, and you’ll get it back through the courier in a few days. Have a good trip.',
      refused: 'I’m sorry, I’m not able to approve your visa today. Based on this interview, you haven’t shown that you qualify under section 214(b). This letter explains the decision. You can reapply if your situation changes. Have a good day.',
      neutral: 'Thank you. That’s all I need. Have a good day.',
    },
    decides: true,
    brief: 'Real format: a US consular interview at a window, in English, usually 2 to 4 minutes, rarely more than 5. Passport, fingerprints, then quick, direct questions, often only 4 to 6. The officer has the DS-160 on screen and checks that answers match it, that the trip is temporary, that the applicant can pay, and that ties to Morocco (job, family, property) are strong. Every applicant is presumed an intending immigrant until they show otherwise (section 214(b)). Vague answers ("I am in business", "maybe a month or two") get an immediate, sharper follow-up. The officer announces the decision at the window: approved, refused under 214(b) with a letter, or 221(g) administrative processing.',
    fields: { situation: 'Sales manager at a Casablanca company', purpose: 'Business trip to a trade fair in Las Vegas', host: 'Hotel near the convention center', stay: '8 days in January', funding: 'My employer', ties: 'My job, my wife and two children', after: 'Back to work on Monday 20th' },
  },
  'us-f1': {
    label: 'US student visa (F-1)', short: 'Studies in the United States', group: 'usa', lang: 'en', speechLang: 'en-US',
    officer: 'Officer Daniels', look: 'daniels', place: 'Consular interview, simulation', who: 'Students',
    intro: 'Good morning. Passport, I-20, and your DS-160 confirmation, please.',
    prefix: FINGERS,
    questions: [
      { q: 'Which university are you going to, and what will you study?', topic: 'purpose', core: true },
      { q: 'Why did you choose this university?', topic: 'choice', core: true, follow: 'Which other universities did you apply to? Were you admitted anywhere else?' },
      { q: 'Why this field of study?', topic: 'choice' },
      { q: 'Why study in the United States and not in Morocco?', topic: 'country' },
      { q: 'Tell me about your academic background. What did you do after high school?', topic: 'background' },
      { q: 'Who is sponsoring your education?', topic: 'funding', core: true, follow: 'What does your sponsor do, and how much do they earn per year?' },
      { q: 'How much will your first year cost?', topic: 'funding' },
      { q: 'What are your plans after graduation?', topic: 'plan', core: true, follow: 'So what exactly will you do back in Morocco?' },
      { q: 'Do you have any relatives in the United States?', topic: 'relationship' },
    ],
    max: 7,
    closing: {
      approved: 'Okay. Your visa is approved. You’ll get your passport back by courier. Good luck with your studies.',
      refused: 'I’m sorry, I can’t approve your visa today. You haven’t shown that you qualify under section 214(b). This letter explains why. You may reapply.',
      neutral: 'Thank you. That’s all for today.',
    },
    decides: true,
    brief: 'Real format: US consular interview at a window, in English, usually under 5 minutes; one or two questions or a dozen. The officer checks academic preparation (can the student describe the program and why this school, without "my agent chose it"), funding for at least the first year with real documents (a loan only intended is not enough; first-year costs paid by CPT or OPT work is a red flag), and present intent to leave the US after studies. Answers must match the I-20 and DS-160. The decision is announced at the window.',
    fields: { situation: 'Bachelor in computer science, final year', purpose: 'MS in Computer Science', host: 'University of Texas at Dallas', stay: 'Two years, from August', funding: 'My father, engineer at OCP', ties: 'My family, a job offer to come back to', after: 'Join a Moroccan tech company as an engineer' },
  },
  'us-work': {
    label: 'US work visa (H-1B)', short: 'Employment in the United States', group: 'usa', lang: 'en', speechLang: 'en-US',
    officer: 'Officer Daniels', look: 'daniels', place: 'Consular interview, simulation', who: 'Professionals',
    intro: 'Good morning. Passport and your I-797 approval notice, please.',
    prefix: FINGERS,
    questions: [
      { q: 'Who is your employer in the United States?', topic: 'host', core: true, follow: 'What does the company do, and roughly how many employees does it have?' },
      { q: 'What will your job title be, and what will you do day to day?', topic: 'purpose', core: true, follow: 'Give me an example of a project you’ll work on.' },
      { q: 'What’s your annual salary?', topic: 'funding', core: true },
      { q: 'Where will you be working? At the company’s office or at a client site?', topic: 'host', core: true },
      { q: 'What’s your highest degree, and where did you get it?', topic: 'background' },
      { q: 'Where do you work now, and what do you do there?', topic: 'background' },
      { q: 'How did you find this job? How many interviews did you have?', topic: 'choice' },
      { q: 'Have you been to the United States before?', topic: 'history' },
      { q: 'Is your family coming with you?', topic: 'ties' },
    ],
    max: 7,
    closing: {
      approved: 'Okay, your visa is approved. You’ll get your passport back by courier in a few days.',
      pending: 'I need to put your case in administrative processing. This 221(g) letter explains what happens next. Please watch your email.',
      refused: 'I’m sorry, I’m not able to issue your visa today. This letter explains why.',
      neutral: 'Thank you. That’s all I need for today.',
    },
    decides: true,
    brief: 'Real format: H-1B stamping interview at a US consulate, in English, usually 2 to 5 minutes, around 8 questions, almost entirely about the job: employer, title and daily duties, salary (must match the petition and LCA exactly), work location (office or client site), qualifications and degree, and visa history. Any mismatch with the I-797 petition triggers follow-ups or 221(g) administrative processing.',
    fields: { situation: 'Software engineer, 4 years of experience', purpose: 'Senior software engineer', host: 'A software company in Austin, Texas', stay: 'Three-year contract', funding: 'My salary from the employer', ties: 'My parents and my apartment in Rabat', after: 'Grow as a tech lead' },
  },
  'us-spouse': {
    label: 'US spouse visa (immigrant)', short: 'Joining your spouse', group: 'usa', lang: 'en', speechLang: 'en-US',
    officer: 'Officer Daniels', look: 'daniels', place: 'Immigrant visa interview, simulation', who: 'Spouses',
    intro: 'Good morning. Before we begin, please raise your right hand. Do you swear that everything in your application, and everything you’ll tell me today, is the truth?',
    prefix: 'Thank you, you can lower your hand. Please place the four fingers of your left hand on the scanner… thank you. ',
    questions: [
      { q: 'What’s your spouse’s full name, and what does your spouse do for a living?', topic: 'relationship', core: true },
      { q: 'How and when did you two meet?', topic: 'relationship', core: true, follow: 'Who introduced you? Where did you meet in person for the first time?' },
      { q: 'When and where did you get married?', topic: 'relationship', core: true, follow: 'How many people came to the wedding? Who was there from your spouse’s side?' },
      { q: 'How many times has your spouse visited you in Morocco?', topic: 'history', core: true },
      { q: 'How do you two stay in touch when you’re apart?', topic: 'relationship' },
      { q: 'Where will you live in the United States?', topic: 'host' },
      { q: 'Do you have any children?', topic: 'ties' },
      { q: 'Has either of you been married before?', topic: 'history' },
      { q: 'What do you plan to do once you’re in the United States?', topic: 'plan' },
    ],
    max: 8,
    closing: {
      approved: 'Thank you. Your immigrant visa is approved. You’ll receive instructions to collect your passport.',
      pending: 'I need one more document before I can finish your case. This 221(g) letter lists what to send.',
      neutral: 'Thank you. That’s all for today.',
    },
    decides: true,
    brief: 'Real format: immigrant visa interview at the US consulate, in English, often under 10 minutes. It starts with an oath and fingerprints. Most questions test whether the marriage is genuine: how you met (asked in about half of interviews), the wedding, visits, communication, the spouse\'s job and details. If the file is strong the officer may ask only a few questions. It ends with approval, or a 221(g) letter listing missing documents.',
    fields: { situation: 'Nurse at a private clinic', purpose: 'Join my husband', host: 'My husband, software engineer in New Jersey', stay: 'Permanent residence', funding: 'My husband, sponsor', ties: 'My parents and siblings in Fès', after: 'Get my nursing license in the US' },
  },
};

/** The questions for one session: every core question, plus optional ones picked by the session seed, in the real order. */
export function plan(t: Track, seed: number): Q[] {
  const opt = t.questions.map((q, i) => ({ q, i })).filter((x) => !x.q.core);
  const core = t.questions.filter((q) => q.core).length;
  let s = (seed >>> 0) || 1;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };
  const picked = new Set(opt.map((x) => ({ x, k: rnd() })).sort((a, b) => a.k - b.k).slice(0, Math.max(0, t.max - core)).map((p) => p.x.i));
  return t.questions.filter((q, i) => q.core || picked.has(i));
}

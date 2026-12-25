/* Offline coach: used when the AI service is unavailable. Deterministic, honest, and clearly labelled in the UI. */
import { TRACKS, LIMITS, questionsAsked, type CoachLang, type OfficerRequest, type NextReply, type HintReply, type ExampleReply, type MentorReply, type ReportReply, type Turn, type Topic, type Profile } from './shared';

type L3 = 'darija' | 'fr' | 'en';
const L = (c: CoachLang): L3 => (c === 'ar' ? 'darija' : c);
type F = { focus: string; hint: string[] };

/** What the officer checks behind each topic, explained by the mentor. Shared by every visa type. */
const FOCUS: Record<Topic, Record<L3, F>> = {
  intro: {
    darija: { focus: 'هادي غير بداية: بغا يتعرف عليك ويفهم علاش جيتي.', hint: ['• السمية، المدينة، شنو كدير دابا', '• الهدف ديال السفر فجملة وحدة', '• جواب قصير وواضح'] },
    fr: { focus: 'Simple entrée en matière : il veut vous connaître et comprendre l’objet de votre venue.', hint: ['• Prénom, ville, activité actuelle', '• L’objet de votre demande en une phrase', '• Une réponse courte et claire'] },
    en: { focus: 'Just an opening: they want to know who you are and why you are here.', hint: ['• Name, city, what you do now', '• The purpose of your trip in one sentence', '• Short and clear'] },
  },
  background: {
    darija: { focus: 'بغا يفهم شكون نتا ووشنو كدير فالمغرب.', hint: ['• الخدمة ولا الدراسة الحالية، بالضبط', '• شحال هادي وانت فيها', '• ربطها بالسفر ديالك إلا كانت عندها علاقة'] },
    fr: { focus: 'Il veut comprendre qui vous êtes et ce que vous faites au Maroc.', hint: ['• Votre emploi ou vos études, précisément', '• Depuis combien de temps', '• Le lien avec votre demande, s’il y en a un'] },
    en: { focus: 'They want to understand who you are and what you do in Morocco.', hint: ['• Your job or studies, precisely', '• For how long', '• How it connects to your trip, if it does'] },
  },
  purpose: {
    darija: { focus: 'بغا يتأكد بلي الهدف ديال السفر واضح وحقيقي.', hint: ['• قول الهدف بالضبط، بلا لف', '• عطي تفصيل دقيق: حدث، برنامج، خدمة', '• خليه منطقي مع الملف ديالك'] },
    fr: { focus: 'Il vérifie que l’objet de votre voyage est clair et réel.', hint: ['• Dites l’objet précisément, sans détour', '• Donnez un détail concret : événement, programme, poste', '• Restez cohérent avec votre dossier'] },
    en: { focus: 'They check that the purpose of your trip is clear and genuine.', hint: ['• State the purpose precisely', '• Give one concrete detail: event, program, role', '• Stay consistent with your file'] },
  },
  choice: {
    darija: { focus: 'بغا يعرف واش الاختيار ديالك مدروس، ماشي صدفة.', hint: ['• عطي سبب واضح ودقيق', '• ربطو بالمسار والمشروع ديالك', '• ذكر حاجة كتبيّن بلي قلبتي مزيان'] },
    fr: { focus: 'Il veut savoir si votre choix est réfléchi, et non le fruit du hasard.', hint: ['• Une raison claire et précise', '• Reliée à votre parcours et à votre projet', '• Un détail qui montre que vous vous êtes renseigné'] },
    en: { focus: 'They want to know your choice is well researched, not random.', hint: ['• One clear, specific reason', '• Linked to your background and plans', '• A detail that shows you did your research'] },
  },
  country: {
    darija: { focus: 'بغا يتأكد بلي عندك سبب حقيقي باش تمشي لهاد البلاد.', hint: ['• شنو كاين تما اللي ما كاينش هنا', '• بلا ما تنقّص من المغرب', '• ربطها بالمشروع ديالك من بعد'] },
    fr: { focus: 'Il vérifie que vous avez une vraie raison de choisir ce pays.', hint: ['• Ce que vous y trouvez et pas ici', '• Sans dévaloriser le Maroc', '• Le lien avec votre projet'] },
    en: { focus: 'They check you have a real reason to choose this country.', hint: ['• What you find there and not here', '• Without putting Morocco down', '• How it connects to your plan'] },
  },
  host: {
    darija: { focus: 'بغا يتأكد فين غادي تكون، وواش المعلومات متطابقة مع الملف.', hint: ['• العنوان ولا السمية بالضبط', '• نفس المعلومات اللي فالوثائق', '• إلا ما عرفتيش، قول الحقيقة'] },
    fr: { focus: 'Il vérifie où vous serez, et que cela correspond à votre dossier.', hint: ['• Le nom ou l’adresse exacts', '• Les mêmes informations que vos documents', '• Si vous ne savez pas, dites-le honnêtement'] },
    en: { focus: 'They check where you will be, and that it matches your file.', hint: ['• The exact name or address', '• The same details as your documents', '• If you do not know, say so honestly'] },
  },
  stay: {
    darija: { focus: 'بغا يتأكد بلي المدة واضحة ومنطقية.', hint: ['• التواريخ بالضبط', '• المدة منطقية مع الهدف', '• تاريخ الرجوع إلا كان'] },
    fr: { focus: 'Il vérifie que la durée est claire et cohérente.', hint: ['• Les dates exactes', '• Une durée cohérente avec l’objet', '• La date de retour, le cas échéant'] },
    en: { focus: 'They check the length of stay is clear and consistent.', hint: ['• Exact dates', '• A length that fits the purpose', '• Your return date, if any'] },
  },
  funding: {
    darija: { focus: 'بغا يتأكد بلي التمويل حقيقي وكافي.', hint: ['• شكون اللي غادي يخلص بالضبط', '• الرقم الحقيقي، بلا تضخيم', '• الوثائق اللي كتثبت هادشي'] },
    fr: { focus: 'Il vérifie que le financement est réel et suffisant.', hint: ['• Qui paie, précisément', '• Le montant réel, sans l’arrondir à la hausse', '• Les justificatifs qui le prouvent'] },
    en: { focus: 'They check the funding is real and sufficient.', hint: ['• Exactly who pays', '• The real amount, not inflated', '• The documents that prove it'] },
  },
  ties: {
    darija: { focus: 'بغا يتأكد بلي عندك أسباب حقيقية باش ترجع للمغرب.', hint: ['• العائلة، الخدمة، الدار، المشروع', '• أمثلة حقيقية ودقيقة', '• بهدوء، بلا مبالغة'] },
    fr: { focus: 'Il vérifie que vous avez de vraies raisons de revenir au Maroc.', hint: ['• Famille, emploi, logement, projet', '• Des exemples réels et précis', '• Calmement, sans en faire trop'] },
    en: { focus: 'They check you have real reasons to come back to Morocco.', hint: ['• Family, job, home, plans', '• Real, specific examples', '• Calmly, without overdoing it'] },
  },
  plan: {
    darija: { focus: 'بغا يشوف واش عندك رؤية واضحة ومنطقية للمستقبل.', hint: ['• وصف الهدف بالضبط', '• ربطو بهاد السفر خطوة بخطوة', '• خليه واقعي'] },
    fr: { focus: 'Il veut voir si votre projet d’avenir est clair et réaliste.', hint: ['• Décrivez l’objectif précisément', '• Reliez-le à ce séjour, étape par étape', '• Restez réaliste'] },
    en: { focus: 'They want to see a clear, realistic plan for the future.', hint: ['• Describe the goal precisely', '• Link it to this trip, step by step', '• Keep it realistic'] },
  },
  history: {
    darija: { focus: 'بغا يعرف التاريخ ديالك، ويتأكد بلي كتقول الصح.', hint: ['• جاوب بالصدق والدقة', '• التواريخ والأماكن كيف ما هي', '• نفس المعلومات اللي فالملف'] },
    fr: { focus: 'Il s’intéresse à votre historique, et vérifie votre sincérité.', hint: ['• Répondez avec exactitude', '• Dates et lieux tels qu’ils sont', '• Les mêmes informations que votre dossier'] },
    en: { focus: 'They look at your history, and check you are truthful.', hint: ['• Answer accurately', '• Real dates and places', '• The same facts as your file'] },
  },
  relationship: {
    darija: { focus: 'بغا يتأكد من العلاقات ديالك، وواش الجواب طبيعي ومتطابق.', hint: ['• جاوب بالصدق، بتفاصيل حقيقية', '• أسماء، تواريخ، أماكن', '• بلا حفظ: احكي كيف وقعات'] },
    fr: { focus: 'Il vérifie vos liens personnels, et que votre récit est naturel et cohérent.', hint: ['• Répondez honnêtement, avec de vrais détails', '• Noms, dates, lieux', '• Sans réciter : racontez comme cela s’est passé'] },
    en: { focus: 'They check your relationships, and that your story is natural and consistent.', hint: ['• Answer honestly, with real details', '• Names, dates, places', '• Do not recite: tell it as it happened'] },
  },
  planb: {
    darija: { focus: 'بغا يشوف واش نتا منظم وعندك خطة بديلة.', hint: ['• خطة B حقيقية وواضحة', '• بيّن بلي المشروع ديالك ما كيتوقفش', '• بهدوء'] },
    fr: { focus: 'Il veut voir si vous êtes organisé, avec une alternative.', hint: ['• Un vrai plan B, clair', '• Montrez que votre projet continue', '• Avec calme'] },
    en: { focus: 'They want to see you are organised, with a fallback.', hint: ['• A real, clear plan B', '• Show your project continues', '• Calmly'] },
  },
  difficulty: {
    darija: { focus: 'بغا يشوف واش نتا واعي وناضج.', hint: ['• صعوبة حقيقية: اللغة، الميزانية، الوحدة...', '• والحل اللي حاضرتي ليها', '• بيّن بلي مستعد'] },
    fr: { focus: 'Il évalue votre lucidité et votre maturité.', hint: ['• Une vraie difficulté : langue, budget, solitude…', '• Et la solution que vous préparez', '• Montrez que vous êtes prêt'] },
    en: { focus: 'They assess your awareness and maturity.', hint: ['• A real challenge: language, budget, loneliness…', '• And how you are preparing for it', '• Show you are ready'] },
  },
};

const TIPS: Record<L3, { short: string; long: string; filler: string; why: string }> = {
  darija: { short: 'الجواب قصير بزاف: زيد سبب واضح ولا مثال دقيق.', long: 'الجواب طويل شوية: ركّز على جوج ولا تلاتة ديال الأفكار.', filler: 'حاول تنقص من "euh": خود نفس قبل ما تجاوب.', why: 'زيد "علاش": عطي السبب ماشي غير الواقع.' },
  fr: { short: 'Réponse un peu courte : ajoutez une raison claire ou un exemple précis.', long: 'Réponse un peu longue : concentrez-vous sur deux ou trois idées.', filler: 'Moins de « euh » : prenez une respiration avant de répondre.', why: 'Ajoutez le « pourquoi » : donnez la raison, pas seulement le fait.' },
  en: { short: 'A bit short: add a clear reason or a specific example.', long: 'A bit long: focus on two or three ideas.', filler: 'Fewer "um"s: take a breath before answering.', why: 'Add the "why": give the reason, not just the fact.' },
};

/** Topic of the question the officer asked last. */
export function currentTopic(r: OfficerRequest): Topic {
  const asked = questionsAsked(r.history);
  if (asked <= 1) return 'intro';
  return TRACKS[r.track].questions[asked - 2]?.topic ?? 'purpose';
}

export function offlineNext(r: OfficerRequest): NextReply {
  const t = TRACKS[r.track];
  const asked = questionsAsked(r.history);
  const feedback = asked === 0 ? '' : tip(r.history, r.coachLang);
  if (asked === 0) return { say: t.intro, feedback, done: false };
  if (asked > Math.min(LIMITS.questions, t.questions.length)) return { say: t.closing, feedback, done: true };
  return { say: t.questions[asked - 1]?.q ?? t.closing, feedback, done: false };
}

/** The mentor only speaks up when the answer needs work. */
function tip(h: Turn[], c: CoachLang): string {
  const T = TIPS[L(c)];
  const a = [...h].reverse().find((x) => x.role === 'candidate')?.text ?? '';
  const words = a.split(/\s+/).filter(Boolean).length;
  if (words < 8) return T.short;
  if (words > 120) return T.long;
  if (/\b(euh|heu|um+|uh+)\b/i.test(a)) return T.filler;
  if (!/(parce que|car|because|since|pour|so that|afin|as)\b/i.test(a)) return T.why;
  return '';
}

export function offlineHint(r: OfficerRequest): HintReply {
  const f = FOCUS[currentTopic(r)][L(r.coachLang)];
  return { focus: f.focus, hint: f.hint.join('\n') };
}

/** Model answer by topic, built only from the profile; anything missing stays in brackets. */
export function offlineExample(r: OfficerRequest): ExampleReply {
  const fr = TRACKS[r.track].lang === 'fr';
  const p = r.profile;
  const v = (k: keyof Profile, fr_: string, en: string) => (p[k].trim() ? p[k].trim() : `[${fr ? fr_ : en}]`);
  const name = v('name', 'votre prénom', 'your name'), city = v('city', 'votre ville', 'your city');
  const sit = v('situation', 'votre situation actuelle', 'what you do now'), pur = v('purpose', 'l’objet de votre voyage', 'the purpose of your trip');
  const host = v('host', 'établissement, entreprise ou hébergement', 'school, company or accommodation'), stay = v('stay', 'dates exactes', 'exact dates');
  const why = v('why', 'votre vraie raison', 'your real reason'), fund = v('funding', 'qui finance, et le montant exact', 'who pays, and the exact amount');
  const ties = v('ties', 'vos attaches réelles au Maroc', 'your real ties to Morocco'), after = v('after', 'votre projet', 'your plan');
  const FR: Record<Topic, string> = {
    intro: `Je m’appelle ${name}, je viens de ${city}. Actuellement : ${sit}. L’objet de ma demande : ${pur}.`,
    background: `Aujourd’hui, ma situation est la suivante : ${sit}. C’est ce parcours qui m’amène naturellement vers ce projet : ${pur}.`,
    purpose: `L’objet de mon voyage est précis : ${pur}. Je le fais parce que ${why}.`,
    choice: `J’ai fait ce choix parce que ${why}. Il correspond directement à mon projet : ${after}.`,
    country: `Ce projet passe par ce pays parce que ${why}. C’est une étape vers mon objectif : ${after}.`,
    host: `Je serai reçu par ${host}. [Ajoutez un ou deux éléments précis, identiques à votre dossier.]`,
    stay: `Mon séjour est prévu ainsi : ${stay}. Mon retour est organisé, car ${ties}.`,
    funding: `Les frais sont pris en charge par ${fund}. Les justificatifs figurent dans mon dossier.`,
    ties: `Au Maroc, j’ai ${ties}. À mon retour, ${after}.`,
    plan: `Mon projet est clair : ${after}. Ce séjour, ${pur}, m’y prépare directement.`,
    history: `[Répondez avec exactitude : vos voyages, vos démarches, vos dates réelles.]`,
    relationship: `[Répondez honnêtement : qui, depuis quand, et dans quelles circonstances.]`,
    planb: `Si ma demande n’aboutit pas, je [votre plan B réel], afin de continuer vers ${after}.`,
    difficulty: `La principale difficulté sera [une difficulté réelle]. Je m’y prépare déjà en [ce que vous faites concrètement].`,
  };
  const EN: Record<Topic, string> = {
    intro: `My name is ${name}, from ${city}. I currently work or study as follows: ${sit}. The purpose of my trip is ${pur}.`,
    background: `Right now: ${sit}. That background is what leads me to ${pur}.`,
    purpose: `The purpose is specific: ${pur}. I am doing it because ${why}.`,
    choice: `I chose it because ${why}. It fits my plan: ${after}.`,
    country: `I need to do this in the United States because ${why}. It is a step towards ${after}.`,
    host: `I will be with ${host}. [Add one or two specific details that match your file.]`,
    stay: `My stay is planned as follows: ${stay}. My return is organised, because ${ties}.`,
    funding: `My trip is paid for by ${fund}. The documents are in my file.`,
    ties: `In Morocco I have ${ties}. When I come back, ${after}.`,
    plan: `My plan is ${after}. This trip, ${pur}, is a direct step towards it.`,
    history: `[Answer accurately: your real trips, applications and dates.]`,
    relationship: `[Answer honestly: who, since when, and how you met.]`,
    planb: `If this does not work out, I will [your real plan B], and keep working towards ${after}.`,
    difficulty: `The main challenge will be [a real challenge]. I am already preparing by [what you actually do].`,
  };
  const topic = currentTopic(r);
  return { example: (fr ? FR : EN)[topic] };
}

const REP: Record<L3, { strengths: string[]; improve: string[]; good: string; more: string }> = {
  darija: { strengths: ['كملتي المقابلة كاملة، وهادي أول خطوة.', 'جاوبتي على كل سؤال.'], improve: ['زيد الأسباب ("علاش") فكل جواب.', 'عاود السيمولاسيون مع الوضع الذكي باش تاخد تقييم مفصل.'], good: 'جواب مزيان.', more: 'زيد سبب ولا مثال دقيق.' },
  fr: { strengths: ['Vous êtes allé au bout de l’entretien : c’est un premier pas.', 'Vous avez répondu à chaque question.'], improve: ['Ajoutez le « pourquoi » à chaque réponse.', 'Refaites la séance avec l’IA activée pour un bilan détaillé.'], good: 'Bonne réponse.', more: 'Ajoutez une raison ou un exemple précis.' },
  en: { strengths: ['You completed the whole interview: a solid first step.', 'You answered every question.'], improve: ['Add the "why" to every answer.', 'Run the session again with AI enabled for a detailed report.'], good: 'Good answer.', more: 'Add a reason or a specific example.' },
};

export function offlineReport(r: OfficerRequest): ReportReply {
  const pairs: { q: string; a: string }[] = [];
  r.history.forEach((t, i) => { const n = r.history[i + 1]; if (t.role === 'officer' && n?.role === 'candidate') pairs.push({ q: t.text, a: n.text }); });
  const score = (a: string) => { const w = a.split(/\s+/).filter(Boolean).length; return w < 8 ? 45 : w > 120 ? 60 : /(parce que|because|car|pour|so that)/i.test(a) ? 85 : 70; };
  const s = pairs.map((p) => score(p.a));
  const avg = s.length ? Math.round(s.reduce((x, y) => x + y, 0) / s.length) : 0;
  return {
    overall: avg,
    scores: { clarity: avg, coherence: Math.max(0, avg - 5), confidence: avg, concision: Math.min(100, avg + 5) },
    strengths: REP[L(r.coachLang)].strengths,
    improve: REP[L(r.coachLang)].improve,
    answers: pairs.map((p, i) => ({ question: p.q, verdict: (s[i] ?? 0) >= 80 ? 'good' : (s[i] ?? 0) >= 65 ? 'ok' : 'weak', tip: (s[i] ?? 0) >= 80 ? REP[L(r.coachLang)].good : REP[L(r.coachLang)].more })),
  };
}

/** Without the AI service, the mentor still reviews a pasted draft answer; otherwise it points to the buttons that work offline. */
export function offlineMentor(r: OfficerRequest): MentorReply {
  const lang = L(r.coachLang);
  const words = r.message.split(/\s+/).filter(Boolean).length;
  const isQuestion = /\?\s*$|^(how|what|why|when|can|should|is|do|comment|pourquoi|quoi|quand|est-ce|dois|faut|كيفاش|علاش|شنو|واش|فين|chno|kifach|3lach|wach)\b/i.test(r.message.trim());
  if (words >= 6 && !isQuestion) {
    const T = TIPS[lang];
    const notes: string[] = [];
    if (words > 120) notes.push(T.long);
    if (/\b(euh|heu|um+|uh+)\b/i.test(r.message)) notes.push(T.filler);
    if (!/(parce que|car|because|since|pour|so that|afin|as)\b/i.test(r.message)) notes.push(T.why);
    const head = { darija: 'قريت الجواب ديالك:', fr: 'J’ai relu votre réponse :', en: 'I read your answer:' }[lang];
    const ok = { darija: 'الجواب واضح وفيه السبب. حافظ على نفس الطريقة، وقولو بهدوء.', fr: 'Elle est claire et donne la raison. Gardez cette structure et dites-la calmement.', en: 'It is clear and gives the reason. Keep this structure and say it calmly.' }[lang];
    const tail = { darija: 'ملاحظة: المنتور الذكي غادي يعطيك تحليل أعمق ملي يتفعّل.', fr: 'Le mentor IA donnera une analyse plus fine une fois activé.', en: 'The AI mentor will give a deeper review once it is enabled.' }[lang];
    return { reply: `${head}\n${notes.length ? notes.map((n) => '• ' + n).join('\n') : ok}\n\n${tail}` };
  }
  const t = {
    darija: 'المنتور الذكي ماخدامش دابا، ولكن تقدر: تضغط "Indice" باش نشرح ليك السؤال، "Exemple de réponse" باش تشوف جواب نموذجي، ولا تلصق هنا الجواب ديالك ونقراه ليك.',
    fr: 'Le mentor IA n’est pas encore activé. En attendant : « Indice » explique la question, « Exemple de réponse » propose une réponse modèle, et vous pouvez coller ici votre réponse pour que je la relise.',
    en: 'The AI mentor is not enabled yet. Meanwhile: "Indice" explains the question, "Exemple de réponse" gives a model answer, and you can paste your answer here for me to review.',
  } as const;
  return { reply: t[lang] };
}

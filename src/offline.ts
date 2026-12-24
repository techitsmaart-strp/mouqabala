/* Offline coach: used when the AI service is unavailable. Deterministic, honest, and clearly labelled in the UI. */
import { TRACKS, LIMITS, questionsAsked, type OfficerRequest, type NextReply, type HintReply, type ExampleReply, type ReportReply, type Turn, type Topic, type Profile } from './shared';

/** What the officer checks behind each topic, in Darija. Shared by every visa type. */
const FOCUS: Record<Topic, { focus: string; hint: string[] }> = {
  intro: { focus: 'هادي غير بداية: بغا يتعرف عليك ويفهم علاش جيتي.', hint: ['• السمية، المدينة، شنو كدير دابا', '• الهدف ديال السفر فجملة وحدة', '• جواب قصير وواضح'] },
  background: { focus: 'بغا يفهم شكون نتا ووشنو كدير فالمغرب.', hint: ['• الخدمة ولا الدراسة الحالية، بالضبط', '• شحال هادي وانت فيها', '• ربطها بالسفر ديالك إلا كانت عندها علاقة'] },
  purpose: { focus: 'بغا يتأكد بلي الهدف ديال السفر واضح وحقيقي.', hint: ['• قول الهدف بالضبط، بلا لف', '• عطي تفصيل دقيق: حدث، برنامج، خدمة', '• خليه منطقي مع الملف ديالك'] },
  choice: { focus: 'بغا يعرف واش الاختيار ديالك مدروس، ماشي صدفة.', hint: ['• عطي سبب واضح ودقيق', '• ربطو بالمسار والمشروع ديالك', '• ذكر حاجة كتبيّن بلي قلبتي مزيان'] },
  country: { focus: 'بغا يتأكد بلي عندك سبب حقيقي باش تمشي لهاد البلاد.', hint: ['• شنو كاين تما اللي ما كاينش هنا', '• بلا ما تنقّص من المغرب', '• ربطها بالمشروع ديالك من بعد'] },
  host: { focus: 'بغا يتأكد فين غادي تكون، وواش المعلومات متطابقة مع الملف.', hint: ['• العنوان ولا السمية بالضبط', '• نفس المعلومات اللي فالوثائق', '• إلا ما عرفتيش، قول الحقيقة'] },
  stay: { focus: 'بغا يتأكد بلي المدة واضحة ومنطقية.', hint: ['• التواريخ بالضبط', '• المدة منطقية مع الهدف', '• تاريخ الرجوع إلا كان'] },
  funding: { focus: 'بغا يتأكد بلي التمويل حقيقي وكافي.', hint: ['• شكون اللي غادي يخلص بالضبط', '• الرقم الحقيقي، بلا تضخيم', '• الوثائق اللي كتثبت هادشي'] },
  ties: { focus: 'بغا يتأكد بلي عندك أسباب حقيقية باش ترجع للمغرب.', hint: ['• العائلة، الخدمة، الدار، المشروع', '• أمثلة حقيقية ودقيقة', '• بهدوء، بلا مبالغة'] },
  plan: { focus: 'بغا يشوف واش عندك رؤية واضحة ومنطقية للمستقبل.', hint: ['• وصف الهدف بالضبط', '• ربطو بهاد السفر خطوة بخطوة', '• خليه واقعي'] },
  history: { focus: 'بغا يعرف التاريخ ديالك، ويتأكد بلي كتقول الصح.', hint: ['• جاوب بالصدق والدقة', '• التواريخ والأماكن كيف ما هي', '• نفس المعلومات اللي فالملف'] },
  relationship: { focus: 'بغا يتأكد من العلاقات ديالك، وواش الجواب طبيعي ومتطابق.', hint: ['• جاوب بالصدق، بتفاصيل حقيقية', '• أسماء، تواريخ، أماكن', '• بلا حفظ: احكي كيف وقعات'] },
  planb: { focus: 'بغا يشوف واش نتا منظم وعندك خطة بديلة.', hint: ['• خطة B حقيقية وواضحة', '• بيّن بلي المشروع ديالك ما كيتوقفش', '• بهدوء'] },
  difficulty: { focus: 'بغا يشوف واش نتا واعي وناضج.', hint: ['• صعوبة حقيقية: اللغة، الميزانية، الوحدة...', '• والحل اللي حاضرتي ليها', '• بيّن بلي مستعد'] },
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
  const feedback = asked === 0 ? '' : tip(r.history);
  if (asked === 0) return { say: t.intro, feedback, done: false };
  if (asked > Math.min(LIMITS.questions, t.questions.length)) return { say: t.closing, feedback, done: true };
  return { say: t.questions[asked - 1]?.q ?? t.closing, feedback, done: false };
}

function tip(h: Turn[]): string {
  const a = [...h].reverse().find((x) => x.role === 'candidate')?.text ?? '';
  const words = a.split(/\s+/).filter(Boolean).length;
  if (words < 8) return 'الجواب قصير بزاف: زيد سبب واضح ولا مثال دقيق.';
  if (words > 120) return 'الجواب طويل شوية: ركّز على جوج ولا تلاتة ديال الأفكار.';
  if (/\b(euh|heu|um+|uh+)\b/i.test(a)) return 'حاول تنقص من "euh": خود نفس قبل ما تجاوب.';
  if (!/(parce que|car|because|since|pour|so that|afin)/i.test(a)) return 'زيد "علاش": عطي السبب ماشي غير الواقع.';
  return 'مزيان، الجواب واضح. حافظ على هاد الإيقاع.';
}

export function offlineHint(r: OfficerRequest): HintReply {
  const f = FOCUS[currentTopic(r)];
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

export function offlineReport(r: OfficerRequest): ReportReply {
  const pairs: { q: string; a: string }[] = [];
  r.history.forEach((t, i) => { const n = r.history[i + 1]; if (t.role === 'officer' && n?.role === 'candidate') pairs.push({ q: t.text, a: n.text }); });
  const score = (a: string) => { const w = a.split(/\s+/).filter(Boolean).length; return w < 8 ? 45 : w > 120 ? 60 : /(parce que|because|car|pour|so that)/i.test(a) ? 85 : 70; };
  const s = pairs.map((p) => score(p.a));
  const avg = s.length ? Math.round(s.reduce((x, y) => x + y, 0) / s.length) : 0;
  return {
    overall: avg,
    scores: { clarity: avg, coherence: Math.max(0, avg - 5), confidence: avg, concision: Math.min(100, avg + 5) },
    strengths: ['كملتي المقابلة كاملة، وهادي أول خطوة.', 'جاوبتي على كل سؤال.'],
    improve: ['زيد الأسباب ("علاش") فكل جواب.', 'عاود السيمولاسيون مع الوضع الذكي باش تاخد تقييم مفصل.'],
    answers: pairs.map((p, i) => ({ question: p.q, verdict: (s[i] ?? 0) >= 80 ? 'good' : (s[i] ?? 0) >= 65 ? 'ok' : 'weak', tip: (s[i] ?? 0) >= 80 ? 'جواب مزيان.' : 'زيد سبب ولا مثال دقيق.' })),
  };
}

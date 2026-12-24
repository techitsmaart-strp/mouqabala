/* Offline coach: used when the AI service is unavailable. Deterministic, honest, and clearly labelled in the UI. */
import { TRACKS, LIMITS, questionsAsked, lastOfficer, type OfficerRequest, type NextReply, type HintReply, type ExampleReply, type ReportReply, type Turn } from './shared';

const fill = (v: string, ph: string) => (v.trim() ? v.trim() : `[${ph}]`);

/** What each bank question really checks, in Darija. Indexed like TRACKS[track].questions, intro = -1. */
const FOCUS: Record<string, { focus: string; hint: string[] }[]> = {
  'campus-france': [
    { focus: 'بغا يشوف واش المسار ديالك منطقي وكيوصل للتكوين اللي ختاريتي.', hint: ['• عاود المراحل بالترتيب: الباك، الدراسة، التجارب', '• بيّن الخيط اللي كيربط كلشي بالمشروع ديالك', '• خليها قصيرة: 4 ولا 5 جمل'] },
    { focus: 'بغا يعرف واش الاختيار ديالك مدروس، ماشي صدفة.', hint: ['• عطي سبب واضح مرتبط بالمواد ديال التكوين', '• ربطها بالمسار ديالك وبالمشروع المهني', '• ذكر حاجة دقيقة: module، stage، مشروع'] },
    { focus: 'بغا يتأكد بلي عندك سبب حقيقي باش تقرا فرنسا.', hint: ['• شنو كيعطيك هاد التكوين اللي ما كاينش هنا؟', '• بلا ما تنقّص من التعليم فالمغرب', '• ربطها بالخدمة اللي باغي تدير من بعد'] },
    { focus: 'بغا يشوف واش قلبتي مزيان على المؤسسة والمدينة.', hint: ['• ذكر حاجتين ولا تلاتة دقيقين على المؤسسة', '• قول علاش هاد المدينة كتناسبك', '• تجنب الكلام العام بحال "مدرسة مزيانة"'] },
    { focus: 'بغا يتأكد بلي التمويل واضح وكافي.', hint: ['• قول شكون غادي يخلص بالضبط', '• عطي رقم تقريبي حقيقي ديال الميزانية', '• ذكر الوثائق اللي كتثبت هادشي'] },
    { focus: 'بغا يشوف واش عندك رؤية واضحة للمستقبل.', hint: ['• وصف الخدمة اللي باغي توصل ليها', '• ربطها بالتكوين خطوة بخطوة', '• خليها واقعية ودقيقة'] },
    { focus: 'بغا يشوف واش نتا منظم وعندك خطة بديلة.', hint: ['• عطي خطة B حقيقية وواضحة', '• بيّن بلي المشروع ديالك ما كيتوقفش', '• بلا توتر، بهدوء'] },
    { focus: 'بغا يشوف واش نتا واعي وناضج.', hint: ['• عطي صعوبة حقيقية: اللغة، الميزانية، الوحدة...', '• وزيد الحل اللي حاضرتي ليها', '• بيّن بلي نتا مستعد'] },
  ],
  'us-f1': [
    { focus: 'بغا يشوف واش الاختيار ديال الجامعة مدروس.', hint: ['• ذكر برنامج ولا أستاذ ولا مختبر دقيق', '• ربطها بالأهداف ديالك', '• جملتين ولا تلاتة، بالإنجليزية'] },
    { focus: 'بغا يتأكد بلي عارف شنو غادي تقرا وعلاش.', hint: ['• سمي التخصص بالضبط', '• عطي سبب شخصي وحقيقي', '• ربطو بالخدمة من بعد'] },
    { focus: 'بغا يتأكد بلي التمويل حقيقي وكافي.', hint: ['• شكون الـsponsor وشنو كيخدم', '• عطي الرقم الحقيقي', '• ما تزيدش فالتفاصيل إلا سولك'] },
    { focus: 'بغا يشوف واش الاختيار ديالك جدي.', hint: ['• قول العدد الحقيقي', '• علاش ختاريتي هادي من بيناتهم', '• جواب قصير وصريح'] },
    { focus: 'بغا يتأكد بلي غادي ترجع للمغرب.', hint: ['• وصف خدمة واضحة فالمغرب', '• ذكر الروابط ديالك هنا', '• بلا ما تبالغ'] },
    { focus: 'بغا يعرف علاش أمريكا بالضبط.', hint: ['• شنو كاين فهاد البرنامج اللي ما كاينش هنا', '• بلا ما تنقّص من المغرب', '• ربطو بالمشروع ديالك'] },
    { focus: 'بغا يعرف واش عندك علاقات تما.', hint: ['• جاوب بالصدق', '• إلا كاين، قول شكون وفين', '• جواب قصير'] },
    { focus: 'بغا يتأكد بلي عندك أسباب حقيقية ترجع.', hint: ['• العائلة، الخدمة، المشروع فالمغرب', '• أمثلة حقيقية', '• بهدوء وثقة'] },
  ],
};
const INTRO_FOCUS = { focus: 'هادي غير بداية: بغا يتعرف عليك ويشوف واش مرتاح.', hint: ['• السمية، المدينة، شنو كتقرا دابا', '• التكوين اللي باغي', '• 3 جمل ماشي أكثر'] };

function currentIndex(h: Turn[]): number { return questionsAsked(h) - 2; } // -1 = intro answered next

export function offlineNext(r: OfficerRequest): NextReply {
  const t = TRACKS[r.track];
  const asked = questionsAsked(r.history);
  const feedback = asked === 0 ? '' : tip(r.history);
  if (asked === 0) return { say: t.intro, feedback, done: false };
  if (asked > Math.min(LIMITS.questions, t.questions.length)) return { say: t.closing, feedback, done: true };
  return { say: t.questions[asked - 1] ?? t.closing, feedback, done: false };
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
  const i = currentIndex(r.history);
  const f = i < 0 ? INTRO_FOCUS : FOCUS[r.track]?.[i] ?? INTRO_FOCUS;
  return { focus: f.focus, hint: f.hint.join('\n') };
}

export function offlineExample(r: OfficerRequest): ExampleReply {
  const p = r.profile;
  const i = currentIndex(r.history);
  const fr = r.track === 'campus-france';
  const name = fill(p.name, fr ? 'votre prénom' : 'your name');
  const prog = fill(p.program, fr ? 'formation visée' : 'program');
  const school = fill(p.school, fr ? 'établissement' : 'university');
  const why = fill(p.why, fr ? 'votre vraie raison' : 'your real reason');
  const fund = fill(p.funding, fr ? 'qui finance, et le montant exact' : 'sponsor and exact amount');
  const after = fill(p.after, fr ? 'votre projet professionnel' : 'your career plan');
  const studies = fill(p.studies, fr ? 'vos études actuelles' : 'current studies');
  const city = fill(p.city, fr ? 'votre ville' : 'your city');
  if (fr) {
    const bank = [
      `Je m’appelle ${name}, je viens de ${city}. Je suis actuellement en ${studies}, et je souhaite intégrer ${prog} à ${school}.`,
      `Après mon baccalauréat, j’ai suivi ${studies}. Ce parcours m’a donné de bonnes bases, et il m’a conduit naturellement vers ${prog}.`,
      `J’ai choisi ${prog} parce que ${why}. Cette formation correspond directement à mon projet : ${after}.`,
      `Je choisis la France pour ${prog}, parce que ${why}. C’est une étape vers mon projet : ${after}.`,
      `${school} propose exactement les enseignements dont j’ai besoin pour ${prog}. [Citez deux éléments précis : un module, un stage, un laboratoire.]`,
      `Mes études seront financées par ${fund}. Les justificatifs sont dans mon dossier.`,
      `Après la formation, mon objectif est ${after}. ${prog} me donnera les compétences pour y arriver.`,
      `Si ma candidature n’est pas retenue, je [votre plan B réel], afin de continuer à avancer vers ${after}.`,
      `La principale difficulté sera [une difficulté réelle]. Je m’y prépare déjà en [ce que vous faites concrètement].`,
    ];
    return { example: bank[i + 1] ?? bank[0] ?? '' };
  }
  const bank = [
    `My name is ${name}, from ${city}. I am going to the United States to study ${prog} at ${school}.`,
    `I chose ${school} because its ${prog} program fits my goals. [Name one specific course, lab or professor.]`,
    `I will study ${prog}, because ${why}.`,
    `My education is sponsored by ${fund}. The documents are in my file.`,
    `I applied to [real number] universities and was admitted to [real list]. I chose ${school} because [real reason].`,
    `After graduating, I plan to ${after}, back in Morocco.`,
    `${prog} at ${school} offers [what is not available in Morocco], which I need for ${after}.`,
    `[Answer honestly: yes or no, and who.]`,
    `My family is in ${city}, and my plan after graduation is ${after}. [Add your real ties.]`,
  ];
  return { example: bank[i + 1] ?? bank[0] ?? '' };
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

export const offlineQuestionText = (r: OfficerRequest) => lastOfficer(r.history);

import './style.css';
import { Officer, type Look } from './avatar';
import { speak, stopSpeaking, canListen, speakNatural, stopNatural, Listener, micLevel, type ListenState, prefetchVoice } from './speech';
import { TRACKS, plan, LIMITS, PROFILE_KEYS, COACH_LANGS, emptyProfile, clean, isRepeatRequest, isExplainRequest, isRtl, type CoachLang, type ChatLine, type Outcome, questionsAsked, lastOfficer, type TrackId, type Level, type Action, type Profile, type Turn, type OfficerRequest, type NextReply, type HintReply, type ExampleReply, type ReportReply } from './shared';
import { offlineNext, offlineHint, offlineExample, offlineReport, offlineMentor } from './offline';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const STORE = 'mouqabala.profile.v2';

/* ---------- state ---------- */
let track: TrackId = 'campus-france';
let level: Level = 'neutral';
let mode: 'practice' | 'exam' = 'practice';
let coachLang: CoachLang = 'darija';
let mentorBusy = false;
/** Picks this session's optional questions, so each practice run is a little different. */
let seed = 1;
/** The side conversation with the mentor, sent back so it remembers what was said. */
let chat: ChatLine[] = [];
/** Who the microphone is talking to right now. */
let talkTo: 'officer' | 'mentor' = 'officer';
let speaking = false;
let interrupted = false;
let outcome: Outcome = 'neutral';
/** Speech recognition language for each mentor language. */
const COACH_SPEECH: Record<CoachLang, string> = { darija: 'ar-MA', fr: 'fr-FR', en: 'en-US', ar: 'ar-SA' };
let profile: Profile = emptyProfile();
let history: Turn[] = [];
let snapshots: Turn[][] = [];
let officer: Officer | null = null;
let offline = false;
let busy = false;
let listener: Listener | null = null;
let stopLevel: (() => void) | null = null;
let inSession = false;

/* ---------- reply validation (the server answer is untrusted too) ---------- */
const str = (v: unknown, max = 1200) => clean(v, max);
const int = (v: unknown) => Math.max(0, Math.min(100, Math.round(Number(v) || 0)));
const strArr = (v: unknown, n = 6) => (Array.isArray(v) ? v.slice(0, n).map((x) => str(x, 400)).filter(Boolean) : []);
const OUTCOMES: Outcome[] = ['approved', 'refused', 'pending', 'neutral'];
const asNext = (o: Record<string, unknown>): NextReply => ({ say: str(o.say, 600), done: o.done === true, outcome: OUTCOMES.find((x) => x === o.outcome) ?? 'neutral' });
const asHint = (o: Record<string, unknown>): HintReply => ({ focus: str(o.focus, 300), hint: str(o.hint, 600) });
const asExample = (o: Record<string, unknown>): ExampleReply => ({ example: str(o.example, 1200) });
const asReport = (o: Record<string, unknown>): ReportReply => {
  const s = (o.scores && typeof o.scores === 'object' ? o.scores : {}) as Record<string, unknown>;
  const ans = Array.isArray(o.answers) ? o.answers.slice(0, 12) : [];
  return {
    overall: int(o.overall),
    scores: { clarity: int(s.clarity), coherence: int(s.coherence), confidence: int(s.confidence), concision: int(s.concision) },
    strengths: strArr(o.strengths), improve: strArr(o.improve),
    answers: ans.map((a) => { const x = (a && typeof a === 'object' ? a : {}) as Record<string, unknown>; const v = x.verdict; return { question: str(x.question, 400), verdict: v === 'good' || v === 'weak' ? v : 'ok', tip: str(x.tip, 400) }; }),
  };
};

async function ask(action: Action, message = ''): Promise<Record<string, unknown> | null> {
  if (offline) return null;
  const body: OfficerRequest = { track, level, coachLang, action, message, seed, profile, history: history.slice(-LIMITS.turns), chat: chat.slice(-LIMITS.chat) };
  try {
    const ctrl = new AbortController();
    // A live turn that takes too long falls back to the built-in officer, so the interview never stalls.
    const t = window.setTimeout(() => ctrl.abort(), action === 'report' ? 28000 : 13000);
    const res = await fetch('/api/officer', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: ctrl.signal });
    window.clearTimeout(t);
    if (res.status === 503) { setOffline(true); return null; }
    if (!res.ok) return null;
    const data: unknown = await res.json();
    return data && typeof data === 'object' ? (data as Record<string, unknown>) : null;
  } catch { return null; }
}

function setOffline(v: boolean) {
  offline = v;
  $('mode').innerHTML = v ? '<span class="badge">Mode essentiel · coach hors ligne</span>' : '';
}

const req = (action: Action, message = ''): OfficerRequest => ({ track, level, coachLang, action, message, seed, profile, history, chat });

/* ---------- setup ---------- */
const GROUP = { france: 'France', europe: 'Europe', usa: 'États-Unis' } as const;
function renderTracks(selected: TrackId) {
  $('trackChoices').innerHTML = (Object.keys(TRACKS) as TrackId[]).map((id, i) => {
    const t = TRACKS[id];
    return `<div class="choice"><input type="radio" name="track" id="tr${i}" value="${id}" ${id === selected ? 'checked' : ''} /><label for="tr${i}"><i>${GROUP[t.group]} · ${t.lang === 'fr' ? 'en français' : 'in English'}</i><b>${t.label}</b><span>${t.short}</span></label></div>`;
  }).join('');
  $('trackChoices').addEventListener('change', () => placeholders(selectedTrack()));
  placeholders(selected);
}
function selectedTrack(): TrackId {
  const v = document.querySelector<HTMLInputElement>('input[name=track]:checked')?.value;
  return (Object.keys(TRACKS) as TrackId[]).find((t) => t === v) ?? 'campus-france';
}
/** Example placeholders adapt to the chosen interview. */
function placeholders(id: TrackId) {
  const f = TRACKS[id].fields;
  for (const k of PROFILE_KEYS) { const el = document.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[name="${k}"]`); const ph = f[k]; if (el && ph) el.placeholder = ph; }
}
function loadProfile() {
  try {
    const raw = localStorage.getItem(STORE);
    if (raw) { const saved = JSON.parse(raw) as Record<string, unknown>; for (const k of PROFILE_KEYS) { const v = saved[k]; if (typeof v === 'string') profile[k] = clean(v, LIMITS.field); } }
  } catch { /* storage unavailable */ }
  for (const k of PROFILE_KEYS) { const el = document.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[name="${k}"]`); if (el) el.value = profile[k]; }
  const p = new URLSearchParams(location.search).get('parcours');
  renderTracks((Object.keys(TRACKS) as TrackId[]).find((t) => t === p) ?? 'campus-france');
}

/* Fetch the greeting's voice while the applicant fills in the form, so the interview opens instantly. */
let warmed = '';
const warmGreeting = () => { const id = selectedTrack(); if (offline || warmed === id) return; warmed = id; prefetchVoice(TRACKS[id].intro, id); };
$('setupForm').addEventListener('change', warmGreeting);
window.setTimeout(warmGreeting, 1500);

$('setupForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const f = new FormData(e.target as HTMLFormElement);
  const g = (k: string, m: number = LIMITS.field) => clean(f.get(k), m);
  profile = emptyProfile();
  for (const k of PROFILE_KEYS) profile[k] = g(k, k === 'name' || k === 'city' ? 80 : LIMITS.field);
  if (!profile.name || !profile.purpose) { $('setupError').textContent = 'Indiquez au moins votre prénom et l’objet de votre demande.'; return; }
  track = selectedTrack();
  const l = g('level'); level = l === 'friendly' || l === 'tough' ? l : 'neutral';
  mode = g('mode') === 'exam' ? 'exam' : 'practice';
  coachLang = COACH_LANGS.find((c) => c === g('coach')) ?? 'darija';
  try { localStorage.setItem(STORE, JSON.stringify(profile)); } catch { /* ignore */ }
  void startRoom();
});

/* ---------- room ---------- */
function show(id: 'setup' | 'room' | 'report') {
  for (const s of ['setup', 'room', 'report']) $(s).classList.toggle('hidden', s !== id);
  window.scrollTo({ top: 0 });
}

function progress() {
  const total = plan(TRACKS[track], seed).length + 2;
  const n = Math.min(total, questionsAsked(history));
  $('progress').innerHTML = Array.from({ length: total }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('');
}

function setState(s: 'speaking' | 'listening' | 'thinking' | 'idle') {
  officer?.set(s);
  const t = TRACKS[track];
  const fr = t.lang === 'fr';
  $('officerState').textContent = { speaking: fr ? 'parle' : 'speaking', listening: fr ? 'vous écoute' : 'listening', thinking: fr ? 'réfléchit…' : 'thinking…', idle: fr ? 'en ligne' : 'online' }[s];
}

/** Speak one line, as the officer or as the mentor. Anyone can cut in: speaking over it stops it, like in a call. */
async function speakLine(text: string, who: 'officer' | 'mentor') {
  listener?.pause();
  speaking = true; interrupted = false;
  const off = who === 'officer';
  if (off) setState('thinking');
  let started = false;
  const opts = off ? {} : { who: 'mentor' as const, lang: coachLang };
  const natural = offline ? false : await speakNatural(text, track, (v) => { if (!off) return; if (!started) { started = true; setState('speaking'); } officer?.level(v); }, opts);
  if (off) officer?.level(-1);
  if (!natural && !interrupted) {
    if (off) setState('speaking');
    await speak(text, off ? TRACKS[track].speechLang : COACH_SPEECH[coachLang], () => { if (off) officer?.syllable(); });
  }
  speaking = false;
  if (off) setState('listening');
}

/** Stop whoever is talking: the applicant started speaking, tapped the call, or pressed Space. */
function interrupt() {
  if (!speaking) return;
  interrupted = true;
  stopNatural(); stopSpeaking();
}

async function say(text: string) {
  await speakLine(text, 'officer');
  if (!busy && inSession && talkTo === 'officer') listener?.resume();
}

/** The officer's last question, without the formalities said before it (fingerprints, oath). */
function lastQuestion(): string {
  const q = lastOfficer(history); const p = TRACKS[track].prefix;
  return p && q.startsWith(p) ? q.slice(p.length) : q;
}

/* ---------- live microphone (meeting style) ---------- */
const MIC_TEXT: Record<ListenState, [string, string]> = {
  listening: ['Micro ouvert · répondez quand vous êtes prêt, naturellement.', 'Mic on · answer whenever you are ready.'],
  hearing: ['Je vous écoute… une courte pause, et votre réponse part.', 'Listening… pause briefly and your answer is sent.'],
  sending: ['Réponse envoyée.', 'Answer sent.'],
  paused: ['L’interlocuteur parle…', 'The officer is speaking…'],
  muted: ['Micro coupé · réactivez-le, ou écrivez votre réponse.', 'Mic muted · unmute, or type your answer.'],
  denied: ['Accès au micro refusé : autorisez-le dans votre navigateur, ou écrivez vos réponses.', 'Microphone access denied: allow it in your browser, or type your answers.'],
  unsupported: ['Ce navigateur ne permet pas la conversation vocale : écrivez vos réponses. Chrome ou Edge sont recommandés.', 'This browser does not support voice conversation: type your answers. Chrome or Edge recommended.'],
};
const MENTOR_MIC: Record<CoachLang, string> = {
  darija: 'كتهضر مع المنتور · المقابلة متوقفة. هضر عادي، وتقدر تقاطعو.',
  fr: 'Vous parlez au mentor · l’entretien est en pause. Parlez librement, vous pouvez l’interrompre.',
  en: 'You are talking to the mentor · the interview is paused. Speak freely; you can interrupt.',
  ar: 'أنت تتحدث مع المرشد · المقابلة متوقفة. تحدث بحرية، ويمكنك مقاطعته.',
};
function micState(s: ListenState) {
  const fr = TRACKS[track].lang === 'fr';
  $('micStatus').textContent = talkTo === 'mentor' && (s === 'listening' || s === 'hearing') ? MENTOR_MIC[coachLang] : (MIC_TEXT[s] ?? MIC_TEXT.listening)[fr ? 0 : 1];
  $('micStatus').setAttribute('dir', talkTo === 'mentor' && isRtl(coachLang) ? 'rtl' : 'ltr');
  const btn = $('micBtn');
  btn.classList.toggle('muted', s === 'muted' || s === 'denied');
  btn.classList.toggle('hearing', s === 'hearing');
  btn.setAttribute('aria-pressed', String(s === 'muted'));
  btn.setAttribute('aria-label', s === 'muted' ? (fr ? 'Réactiver le micro' : 'Unmute') : (fr ? 'Couper le micro' : 'Mute'));
  if (s === 'denied' || s === 'unsupported') btn.classList.add('hidden');
  if (s === 'hearing' && officer) setState('listening');
}

/* ---------- the mentor: a side conversation in the language the applicant chose ---------- */
const CHIPS: Record<CoachLang, { explain: string; example: string; again: string; talk: string; back: string; reply: string; placeholder: string }> = {
  darija: { explain: 'شرح ليا السؤال', example: 'جواب نموذجي', again: 'عاود السؤال', talk: 'هضر مع المنتور', back: 'رجع للمقابلة', reply: 'جواب', placeholder: 'كتب ولا لصق رسالة للمنتور…' },
  fr: { explain: 'Expliquer la question', example: 'Exemple de réponse', again: 'Reposer la question', talk: 'Parler au mentor', back: 'Reprendre l’entretien', reply: 'Réponse', placeholder: 'Écrivez ou collez un message pour le mentor…' },
  en: { explain: 'Explain the question', example: 'Example answer', again: 'Ask it again', talk: 'Talk to the mentor', back: 'Back to the interview', reply: 'Reply', placeholder: 'Write or paste a message for the mentor…' },
  ar: { explain: 'اشرح لي السؤال', example: 'إجابة نموذجية', again: 'أعد السؤال', talk: 'تحدث مع المرشد', back: 'العودة إلى المقابلة', reply: 'رد', placeholder: 'اكتب أو الصق رسالة للمرشد…' },
};
const UI: Record<CoachLang, { mentor: string; me: string; tip: string; hint: string; example: string; retry: string; exampleNote: string; strengths: string; improve: string; lang: string }> = {
  darija: { mentor: 'المنتور', me: 'أنا', tip: 'ملاحظة', hint: 'توضيح', example: 'جواب نموذجي', retry: 'عاود جاوب على نفس السؤال، وطبّق النصيحة.', exampleNote: 'استلهم منو بالكلمات ديالك، وعمّر اللي بين [ ] بالمعلومات الحقيقية ديالك.', strengths: 'نقاط القوة', improve: 'شنو خاصك تخدم عليه', lang: 'الدارجة' },
  fr: { mentor: 'Mentor', me: 'Moi', tip: 'Conseil', hint: 'Explication', example: 'Exemple de réponse', retry: 'Reprenez la même question en appliquant le conseil.', exampleNote: 'Inspirez-vous-en avec vos propres mots, et complétez les crochets avec vos vrais éléments.', strengths: 'Points forts', improve: 'À travailler', lang: 'Français' },
  en: { mentor: 'Mentor', me: 'Me', tip: 'Tip', hint: 'Explanation', example: 'Example answer', retry: 'Answer the same question again, applying the tip.', exampleNote: 'Use it as inspiration in your own words, and fill the brackets with your real facts.', strengths: 'Strengths', improve: 'To work on', lang: 'English' },
  ar: { mentor: 'المرشد', me: 'أنا', tip: 'ملاحظة', hint: 'توضيح', example: 'إجابة نموذجية', retry: 'أعد الإجابة عن السؤال نفسه مع تطبيق النصيحة.', exampleNote: 'استلهم منها بكلماتك الخاصة، واملأ ما بين [ ] بمعلوماتك الحقيقية.', strengths: 'نقاط القوة', improve: 'ما يجب العمل عليه', lang: 'العربية' },
};
function thread(html: string) { const t = $('coachOut'); t.insertAdjacentHTML('beforeend', html); t.scrollTop = t.scrollHeight; }
function mentorSay(label: string, text: string, opts: { example?: boolean } = {}) {
  $('coachOut').querySelector('.typing')?.remove();
  // Example answers are in the interview language; everything else in the mentor's language.
  const dir = !opts.example && isRtl(coachLang) ? ' dir="rtl" class="mentor-msg rtl"' : ` class="mentor-msg${opts.example ? ' example' : ''}"`;
  thread(`<li${dir}><span class="lbl">${esc(UI[coachLang].mentor)} · ${esc(label)}</span>${esc(text)}</li>`);
}
function meSay(text: string) { thread(`<li class="me"><span class="lbl">${esc(UI[coachLang].me)}</span>${esc(text)}</li>`); }
function mentorTyping() { thread('<li class="typing">…</li>'); }
function coach(html: string) { $('coachOut').innerHTML = html; }

/* ---------- notes panel: the conversation, like a meeting chat ---------- */
function noteHTML(role: 'officer' | 'candidate', text: string) {
  const fr = TRACKS[track].lang === 'fr';
  const who = role === 'officer' ? TRACKS[track].officer : fr ? 'Vous' : 'You';
  return `<li class="${role}"><small>${esc(who)}</small>${esc(text)}</li>`;
}
function renderNotes() {
  const list = $('transcript');
  list.innerHTML = history.map((t) => noteHTML(t.role, t.text)).join('');
  list.scrollTop = list.scrollHeight;
}
function addNote(role: 'officer' | 'candidate', text: string) {
  const list = $('transcript');
  list.insertAdjacentHTML('beforeend', noteHTML(role, text));
  list.scrollTop = list.scrollHeight;
}
function liveText(text: string) {
  const el = $('live');
  el.textContent = text;
  el.classList.toggle('hidden', !text);
  const list = $('transcript'); list.scrollTop = list.scrollHeight;
}
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);

async function startRoom() {
  history = []; snapshots = []; chat = []; talkTo = 'officer'; outcome = 'neutral';
  seed = crypto.getRandomValues(new Uint32Array(1))[0] ?? 1;
  const t = TRACKS[track];
  $('roomTitle').textContent = t.label;
  $('roomSub').textContent = `${t.place} · ${{ friendly: 'bienveillant', neutral: 'neutre', tough: 'exigeant' }[level]} · ${mode === 'practice' ? 'entraînement' : 'examen blanc'}`;
  $('officerName').textContent = t.officer;
  $('helpPanel').classList.toggle('hidden', mode === 'exam');
  coach('');
  $('mentorLang').textContent = UI[coachLang].lang;
  const C = CHIPS[coachLang];
  $<HTMLTextAreaElement>('mentorMsg').placeholder = C.placeholder;
  $('hintBtn').textContent = C.explain; $('exampleBtn').textContent = C.example; $('retryBtn').textContent = C.again;
  $('mentorTalkLabel').textContent = C.talk; $('mentorTalk').classList.remove('on');
  for (const id of ['hintBtn', 'exampleBtn', 'retryBtn', 'mentorTalk']) $(id).setAttribute('dir', isRtl(coachLang) ? 'rtl' : 'ltr');
  $('room').classList.remove('with-mentor');
  $('mentorMsg').setAttribute('dir', isRtl(coachLang) ? 'rtl' : 'ltr');
  $('transcript').innerHTML = ''; liveText('');
  $('micBtn').classList.remove('hidden', 'muted', 'hearing');
  $<HTMLTextAreaElement>('answer').placeholder = t.lang === 'fr' ? 'Vos paroles s’affichent ici en direct. Vous pouvez aussi écrire.' : 'Your words appear here live. You can also type.';
  endSession();
  inSession = true;
  listener = new Listener(t.speechLang, (text) => liveText(text), (text) => void (talkTo === 'mentor' ? toMentor(text, true) : sendAnswer(text)), micState);
  listener.start();
  if (canListen()) { micState('paused'); void micLevel(onMicLevel).then((stop) => { if (inSession) stopLevel = stop; else stop(); }); }
  else micState('unsupported');
  officer?.destroy();
  officer = new Officer($('officer'), TRACKS[track].look as Look, true);
  show('room');
  progress();
  await nextTurn();
}

async function nextTurn() {
  busy = true; lockControls(true);
  setState('thinking');
  // The greeting is fixed text: no round trip, and its voice was fetched while the form was being filled.
  const data = questionsAsked(history) === 0 ? null : await ask('next');
  const r = data ? asNext(data) : offlineNext(req('next'));
  const reply = r.say ? r : offlineNext(req('next'));
  outcome = reply.outcome;
  history.push({ role: 'officer', text: reply.say });
  renderNotes();
  progress();
  await say(reply.say);
  busy = false; lockControls(false);
  if (reply.done) { window.setTimeout(() => void finish(), 900); return; }
  if (inSession && talkTo === 'officer') listener?.resume();
}

function lockControls(v: boolean) {
  for (const id of ['sendBtn', 'retryBtn', 'endBtn']) $<HTMLButtonElement>(id).disabled = v;
}

async function sendAnswer(raw: string) {
  if (!inSession) return;
  // A help request may still be loading: wait for it rather than losing the spoken answer.
  while (busy) await new Promise((r) => window.setTimeout(r, 150));
  const ta = $<HTMLTextAreaElement>('answer');
  const text = clean(raw, LIMITS.turn);
  if (!text) { ta.focus(); return; }
  listener?.pause();
  ta.value = ''; liveText('');
  // "What do you mean?": in practice mode the mentor explains on the side; the officer stays in role.
  if (mode === 'practice' && isExplainRequest(text) && questionsAsked(history) > 0) {
    meSay(text);
    await explain();
    if (inSession && talkTo === 'officer') listener?.resume();
    return;
  }
  // Misheard? Just ask: the officer repeats the question, and nothing is scored.
  if ((isRepeatRequest(text) || isExplainRequest(text)) && questionsAsked(history) > 0) {
    addNote('candidate', text);
    const fr = TRACKS[track].lang === 'fr';
    const again = `${fr ? 'Bien sûr.' : 'Sure.'} ${lastQuestion()}`;
    addNote('officer', again);
    busy = true; lockControls(true);
    await say(again);
    busy = false; lockControls(false);
    if (inSession && talkTo === 'officer') listener?.resume();
    return;
  }
  snapshots.push(history.slice());
  history.push({ role: 'candidate', text });
  renderNotes();
  await nextTurn();
}
$('composer').addEventListener('submit', (e) => { e.preventDefault(); void sendAnswer($<HTMLTextAreaElement>('answer').value); });
// Typing takes over from the microphone until the answer is sent.
$('answer').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void sendAnswer($<HTMLTextAreaElement>('answer').value); return; }
  if (e.isTrusted && e.key.length === 1) listener?.holdForTyping();
});

window.addEventListener('pagehide', () => { endSession(); stopNatural(); stopSpeaking(); });

/** The mentor explains the officer's last question, out loud, in the applicant's language. */
async function explain() {
  if (mentorBusy) return; mentorBusy = true;
  mentorTyping();
  const d = await ask('hint');
  const h = d ? asHint(d) : offlineHint(req('hint'));
  const v = h.focus || h.hint ? h : offlineHint(req('hint'));
  mentorSay(UI[coachLang].hint, `${v.focus}\n${v.hint}`);
  chat.push({ role: 'mentor', text: `${v.focus} ${v.hint}` });
  mentorBusy = false;
  // Spoken: just the one-sentence explanation, like a whisper; the points stay written in the panel.
  await speakLine(v.focus || v.hint.replace(/•\s*/g, ''), 'mentor');
}
$('hintBtn').addEventListener('click', async () => { interrupt(); await explain(); if (inSession && !busy) listener?.resume(); });

$('exampleBtn').addEventListener('click', async () => {
  if (mentorBusy) return; mentorBusy = true;
  mentorTyping();
  const d = await ask('example');
  const x = d ? asExample(d) : offlineExample(req('example'));
  const v = x.example ? x : offlineExample(req('example'));
  mentorSay(UI[coachLang].example, v.example, { example: true });
  mentorBusy = false;
});

$('retryBtn').addEventListener('click', async () => {
  if (busy) return;
  interrupt();
  const prev = snapshots.pop();
  if (prev) { history = prev; renderNotes(); progress(); }
  await say(lastQuestion());
});

/* The mentor is a person in the call: talk to them by voice or text, interrupt them, and come back to the interview. */
async function toMentor(raw: string, spoken = false) {
  const text = clean(raw, LIMITS.turn);
  if (!text) { if (talkTo === 'mentor') listener?.resume(); return; }
  interrupt();
  while (mentorBusy) await new Promise((r) => window.setTimeout(r, 120));
  mentorBusy = true;
  liveText('');
  meSay(text);
  mentorTyping();
  const d = await ask('mentor', text);
  const reply = (d ? str(d.reply, 1500) : '') || offlineMentor(req('mentor', text)).reply;
  chat.push({ role: 'me', text }, { role: 'mentor', text: reply });
  mentorSay(CHIPS[coachLang].reply, reply);
  mentorBusy = false;
  if (spoken || talkTo === 'mentor') await speakLine(reply, 'mentor');
  if (inSession && !busy && (talkTo === 'mentor' || !spoken)) listener?.resume();
}
$('mentorForm').addEventListener('submit', (e) => { e.preventDefault(); const ta = $<HTMLTextAreaElement>('mentorMsg'); void toMentor(ta.value); ta.value = ''; });
$('mentorMsg').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $<HTMLFormElement>('mentorForm').requestSubmit(); } });

/** Switch the microphone between the officer and the mentor. The interview waits while you talk to the mentor. */
async function setTalkTo(to: 'officer' | 'mentor') {
  if (to === talkTo || !inSession) return;
  interrupt();
  while (busy) await new Promise((r) => window.setTimeout(r, 120));
  talkTo = to;
  const m = to === 'mentor';
  $('room').classList.toggle('with-mentor', m);
  $('mentorTalk').classList.toggle('on', m);
  $('mentorTalk').setAttribute('aria-pressed', String(m));
  $('mentorTalkLabel').textContent = m ? CHIPS[coachLang].back : CHIPS[coachLang].talk;
  liveText('');
  listener?.setLang(m ? COACH_SPEECH[coachLang] : TRACKS[track].speechLang);
  if (m) { setState('idle'); listener?.resume(); return; }
  // Back in the interview: the officer picks up where they left off.
  const fr = TRACKS[track].lang === 'fr';
  const back = `${fr ? 'Bien. Je reprends :' : 'Alright. Back to my question:'} ${lastQuestion()}`;
  addNote('officer', back);
  busy = true; lockControls(true);
  await say(back);
  busy = false; lockControls(false);
  if (inSession) listener?.resume();
}
$('mentorTalk').addEventListener('click', () => void setTalkTo(talkTo === 'mentor' ? 'officer' : 'mentor'));

/* Barge-in: talking over the officer or the mentor stops them, like in a real call. The mic stream has echo
   cancellation, so their own voice coming out of the speakers does not count. Tap the call or press Space too. */
let loud = 0;
function onMicLevel(v: number) {
  $('micBtn').style.setProperty('--lvl', v.toFixed(2));
  if (!speaking || listener?.muted) { loud = 0; return; }
  loud = v > 0.5 ? loud + 1 : Math.max(0, loud - 1);
  if (loud > 14) { loud = 0; interrupt(); }
}
document.querySelector('.stage')?.addEventListener('click', (e) => { if (!(e.target as HTMLElement).closest('button')) interrupt(); });
document.addEventListener('keydown', (e) => {
  const tag = (e.target as HTMLElement).tagName;
  if (e.code === 'Space' && speaking && tag !== 'TEXTAREA' && tag !== 'INPUT' && tag !== 'BUTTON') { e.preventDefault(); interrupt(); }
});

$('micBtn').addEventListener('click', () => { if (listener) listener.setMuted(!listener.muted); });

function endSession() { inSession = false; talkTo = 'officer'; listener?.stop(); listener = null; stopLevel?.(); stopLevel = null; }

$('camBtn').addEventListener('click', async () => {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 320, height: 240 }, audio: false });
    const v = document.createElement('video'); v.autoplay = true; v.muted = true; v.playsInline = true; v.srcObject = stream;
    $('self').replaceChildren(v);
  } catch { $('self').textContent = 'Caméra indisponible'; }
});

$('endBtn').addEventListener('click', () => { if (!busy) void finish(); });

/* ---------- report ---------- */
async function finish() {
  endSession(); stopSpeaking(); stopNatural();
  busy = true; lockControls(true); setState('thinking');
  const d = history.some((t) => t.role === 'candidate') ? await ask('report') : null;
  const r = d ? asReport(d) : offlineReport(req('report'));
  busy = false; lockControls(false);
  renderReport(r);
  show('report');
}

function renderReport(r: ReportReply) {
  const arc = $('ringArc') as unknown as SVGCircleElement;
  $('ringTxt').textContent = String(r.overall);
  const v = $('verdict');
  const [cls, label] = r.overall >= 80 ? ['stamp--green', 'Prêt'] : r.overall >= 60 ? ['stamp--gold', 'Presque prêt'] : ['', 'À retravailler'];
  v.className = `stamp verdict land ${cls}`;
  const decision = { approved: 'Décision simulée : visa approuvé', refused: 'Décision simulée : refus 214(b)', pending: 'Décision simulée : 221(g), document demandé', neutral: '' }[outcome];
  v.innerHTML = `<small>Mouqabala · bilan</small>${label}<small>${r.overall} / 100</small>`;
  $('decision').textContent = decision; $('decision').classList.toggle('hidden', !decision);
  requestAnimationFrame(() => arc.setAttribute('stroke-dashoffset', String(327 - (327 * r.overall) / 100)));
  const labels: [keyof ReportReply['scores'], string][] = [['clarity', 'Clarté'], ['coherence', 'Cohérence'], ['confidence', 'Assurance'], ['concision', 'Concision']];
  $('bars').innerHTML = labels.map(([k, l]) => `<div class="bar"><span>${l}</span><i><span data-w="${r.scores[k]}" style="width:0"></span></i><b>${r.scores[k]}</b></div>`).join('');
  requestAnimationFrame(() => document.querySelectorAll<HTMLElement>('#bars [data-w]').forEach((e) => { e.style.width = `${e.dataset.w}%`; }));
  const rtl = isRtl(coachLang);
  for (const id of ['strengthsBox', 'improveBox']) { $(id).classList.toggle('rtl', rtl); $(id).setAttribute('dir', rtl ? 'rtl' : 'ltr'); }
  $('strengthsTitle').textContent = UI[coachLang].strengths; $('improveTitle').textContent = UI[coachLang].improve;
  $('strengths').innerHTML = r.strengths.map((s) => `<li>${esc(s)}</li>`).join('');
  $('improve').innerHTML = r.improve.map((s) => `<li>${esc(s)}</li>`).join('');
  const vl = { good: 'Solide', ok: 'Correct', weak: 'À retravailler' };
  $('qa').innerHTML = r.answers.map((a) => `<div><span class="v ${a.verdict}">${vl[a.verdict]}</span><b>${esc(a.question)}</b><p${isRtl(coachLang) ? ' class="rtl" dir="rtl"' : ''}>${esc(a.tip)}</p></div>`).join('');
}

$('againBtn').addEventListener('click', () => void startRoom());
$('newBtn').addEventListener('click', () => { endSession(); officer?.destroy(); officer = null; show('setup'); });

loadProfile();
if (window.speechSynthesis) { window.speechSynthesis.getVoices(); window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices(); }

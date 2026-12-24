import './style.css';
import { Officer, type Look } from './avatar';
import { speak, stopSpeaking, listen, canListen, speakNatural, stopNatural } from './speech';
import { TRACKS, LIMITS, PROFILE_KEYS, emptyProfile, clean, questionsAsked, lastOfficer, type TrackId, type Level, type Action, type Profile, type Turn, type OfficerRequest, type NextReply, type HintReply, type ExampleReply, type ReportReply } from './shared';
import { offlineNext, offlineHint, offlineExample, offlineReport } from './offline';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const STORE = 'mouqabala.profile.v2';

/* ---------- state ---------- */
let track: TrackId = 'campus-france';
let level: Level = 'neutral';
let mode: 'practice' | 'exam' = 'practice';
let profile: Profile = emptyProfile();
let history: Turn[] = [];
let snapshots: Turn[][] = [];
let officer: Officer | null = null;
let offline = false;
let busy = false;
let stopMic: (() => void) | null = null;

/* ---------- reply validation (the server answer is untrusted too) ---------- */
const str = (v: unknown, max = 1200) => clean(v, max);
const int = (v: unknown) => Math.max(0, Math.min(100, Math.round(Number(v) || 0)));
const strArr = (v: unknown, n = 6) => (Array.isArray(v) ? v.slice(0, n).map((x) => str(x, 400)).filter(Boolean) : []);
const asNext = (o: Record<string, unknown>): NextReply => ({ say: str(o.say, 600), feedback: str(o.feedback, 400), done: o.done === true });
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

async function ask(action: Action): Promise<Record<string, unknown> | null> {
  if (offline) return null;
  const body: OfficerRequest = { track, level, action, profile, history: history.slice(-LIMITS.turns) };
  try {
    const ctrl = new AbortController();
    const t = window.setTimeout(() => ctrl.abort(), 28000);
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

const req = (action: Action): OfficerRequest => ({ track, level, action, profile, history });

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
  try { localStorage.setItem(STORE, JSON.stringify(profile)); } catch { /* ignore */ }
  void startRoom();
});

/* ---------- room ---------- */
function show(id: 'setup' | 'room' | 'report') {
  for (const s of ['setup', 'room', 'report']) $(s).classList.toggle('hidden', s !== id);
  window.scrollTo({ top: 0 });
}

function progress() {
  const n = Math.min(LIMITS.questions + 1, questionsAsked(history));
  $('progress').innerHTML = Array.from({ length: LIMITS.questions + 1 }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('');
}

function setState(s: 'speaking' | 'listening' | 'thinking' | 'idle') {
  officer?.set(s);
  const t = TRACKS[track];
  const fr = t.lang === 'fr';
  $('officerState').textContent = { speaking: fr ? 'parle' : 'speaking', listening: fr ? 'vous écoute' : 'listening', thinking: fr ? 'réfléchit…' : 'thinking…', idle: fr ? 'en ligne' : 'online' }[s];
}

async function say(text: string) {
  $('subsWho').textContent = TRACKS[track].officer;
  $('subs').textContent = text;
  setState('thinking');
  let started = false;
  const natural = offline ? false : await speakNatural(text, track, (v) => { if (!started) { started = true; setState('speaking'); } officer?.level(v); });
  officer?.level(-1);
  if (!natural) { setState('speaking'); await speak(text, TRACKS[track].speechLang, () => officer?.syllable()); }
  setState('listening');
}

function coach(html: string) { $('coachOut').innerHTML = html; }
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);

async function startRoom() {
  history = []; snapshots = [];
  const t = TRACKS[track];
  $('roomTitle').textContent = t.label;
  $('roomSub').textContent = `${t.place} · ${{ friendly: 'bienveillant', neutral: 'neutre', tough: 'exigeant' }[level]} · ${mode === 'practice' ? 'entraînement' : 'examen blanc'}`;
  $('officerName').textContent = t.officer;
  $('helpPanel').classList.toggle('hidden', mode === 'exam');
  coach('<p class="empty">Les conseils apparaîtront ici, en darija.</p>');
  $('micBtn').classList.toggle('hidden', !canListen());
  $('micStatus').textContent = canListen() ? (t.lang === 'fr' ? 'Appuyez sur le micro pour répondre à voix haute.' : 'Press the mic to answer out loud.') : 'Micro non disponible dans ce navigateur : écrivez votre réponse.';
  $<HTMLTextAreaElement>('answer').placeholder = t.lang === 'fr' ? 'Parlez avec le micro, ou écrivez votre réponse ici…' : 'Use the mic, or type your answer here…';
  $('sendBtn').textContent = t.lang === 'fr' ? 'Envoyer la réponse' : 'Send answer';
  officer?.destroy();
  officer = new Officer($('officer'), TRACKS[track].look as Look, true);
  show('room');
  progress();
  await nextTurn();
}

async function nextTurn() {
  busy = true; lockControls(true);
  setState('thinking');
  const data = await ask('next');
  const r = data ? asNext(data) : offlineNext(req('next'));
  const reply = r.say ? r : offlineNext(req('next'));
  if (mode === 'practice' && reply.feedback) coach(`<p class="tipbox rtl" dir="rtl"><span class="lbl">Conseil sur votre réponse</span>${esc(reply.feedback)}</p>`);
  history.push({ role: 'officer', text: reply.say });
  progress();
  await say(reply.say);
  busy = false; lockControls(false);
  if (reply.done) window.setTimeout(() => void finish(), 900);
}

function lockControls(v: boolean) {
  for (const id of ['sendBtn', 'hintBtn', 'exampleBtn', 'retryBtn', 'endBtn', 'repeatBtn']) $<HTMLButtonElement>(id).disabled = v;
}

$('sendBtn').addEventListener('click', async () => {
  if (busy) return;
  stopMic?.();
  const ta = $<HTMLTextAreaElement>('answer');
  const text = clean(ta.value, LIMITS.turn);
  if (!text) { ta.focus(); return; }
  snapshots.push(history.slice());
  history.push({ role: 'candidate', text });
  ta.value = '';
  $('subsWho').textContent = TRACKS[track].lang === 'fr' ? 'Vous' : 'You';
  $('subs').textContent = text;
  await nextTurn();
});

$('repeatBtn').addEventListener('click', () => { if (!busy) void say(lastOfficer(history)); });
window.addEventListener('pagehide', () => { stopNatural(); stopSpeaking(); });

$('hintBtn').addEventListener('click', async () => {
  if (busy) return; busy = true; lockControls(true);
  coach('<p class="empty">…</p>');
  const d = await ask('hint');
  const h = d ? asHint(d) : offlineHint(req('hint'));
  const v = h.focus || h.hint ? h : offlineHint(req('hint'));
  coach(`<div class="tipbox rtl" dir="rtl"><span class="lbl">Indice</span><b>${esc(v.focus)}</b>\n${esc(v.hint)}</div>`);
  busy = false; lockControls(false);
});

$('exampleBtn').addEventListener('click', async () => {
  if (busy) return; busy = true; lockControls(true);
  coach('<p class="empty">…</p>');
  const d = await ask('example');
  const x = d ? asExample(d) : offlineExample(req('example'));
  const v = x.example ? x : offlineExample(req('example'));
  const fr = TRACKS[track].lang === 'fr';
  coach(`<div class="tipbox example"><span class="lbl">${fr ? 'Exemple de réponse' : 'Example answer'}</span>${esc(v.example)}</div><p class="status" style="margin-top:8px">${fr ? 'Inspirez-vous-en avec vos propres mots. Complétez les crochets avec vos vrais éléments.' : 'Use it as inspiration, in your own words. Fill the brackets with your real facts.'}</p>`);
  busy = false; lockControls(false);
});

$('retryBtn').addEventListener('click', async () => {
  if (busy) return;
  const prev = snapshots.pop();
  if (!prev) { $<HTMLTextAreaElement>('answer').focus(); return; }
  history = prev;
  progress();
  coach('<p class="tipbox rtl" dir="rtl">عاود جاوب على نفس السؤال، وطبّق النصيحة.</p>');
  await say(lastOfficer(history));
});

$('micBtn').addEventListener('click', () => {
  const btn = $('micBtn');
  if (stopMic) { stopMic(); return; }
  stopSpeaking(); stopNatural(); setState('listening');
  const ta = $<HTMLTextAreaElement>('answer');
  const base = ta.value ? ta.value.trim() + ' ' : '';
  btn.classList.add('on'); btn.setAttribute('aria-pressed', 'true');
  $('micStatus').textContent = TRACKS[track].lang === 'fr' ? 'Je vous écoute… appuyez à nouveau pour arrêter.' : 'Listening… press again to stop.';
  stopMic = listen(TRACKS[track].speechLang, (text) => { ta.value = base + text; }, (err) => {
    btn.classList.remove('on'); btn.setAttribute('aria-pressed', 'false'); stopMic = null;
    $('micStatus').textContent = err && err !== 'no-speech' && err !== 'aborted' ? 'Micro indisponible : vous pouvez écrire votre réponse.' : (TRACKS[track].lang === 'fr' ? 'Relisez puis envoyez votre réponse.' : 'Review, then send your answer.');
  });
});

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
  stopSpeaking(); stopNatural(); stopMic?.();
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
  v.innerHTML = `<small>Mouqabala · bilan</small>${label}<small>${r.overall} / 100</small>`;
  requestAnimationFrame(() => arc.setAttribute('stroke-dashoffset', String(327 - (327 * r.overall) / 100)));
  const labels: [keyof ReportReply['scores'], string][] = [['clarity', 'Clarté'], ['coherence', 'Cohérence'], ['confidence', 'Assurance'], ['concision', 'Concision']];
  $('bars').innerHTML = labels.map(([k, l]) => `<div class="bar"><span>${l}</span><i><span data-w="${r.scores[k]}" style="width:0"></span></i><b>${r.scores[k]}</b></div>`).join('');
  requestAnimationFrame(() => document.querySelectorAll<HTMLElement>('#bars [data-w]').forEach((e) => { e.style.width = `${e.dataset.w}%`; }));
  $('strengths').innerHTML = r.strengths.map((s) => `<li>${esc(s)}</li>`).join('');
  $('improve').innerHTML = r.improve.map((s) => `<li>${esc(s)}</li>`).join('');
  const vl = { good: 'Solide', ok: 'Correct', weak: 'À retravailler' };
  $('qa').innerHTML = r.answers.map((a) => `<div><span class="v ${a.verdict}">${vl[a.verdict]}</span><b>${esc(a.question)}</b><p class="rtl" dir="rtl">${esc(a.tip)}</p></div>`).join('');
}

$('againBtn').addEventListener('click', () => void startRoom());
$('newBtn').addEventListener('click', () => { officer?.destroy(); officer = null; show('setup'); });

loadProfile();
if (window.speechSynthesis) { window.speechSynthesis.getVoices(); window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices(); }

import { describe, it, expect } from 'vitest';
import { parseRequest, LIMITS, TRACKS, plan, type TrackId } from '../src/shared';
import { offlineNext, offlineHint, offlineExample, offlineReport } from '../src/offline';

const base = { track: 'campus-france', level: 'neutral', coachLang: 'darija', action: 'next', profile: { name: 'Salma', purpose: 'Master data' }, history: [] };
type T = { role: 'officer' | 'candidate'; text: string };

describe('parseRequest', () => {
  it('accepts every visa type and fills missing profile fields', () => {
    for (const track of Object.keys(TRACKS)) {
      const r = parseRequest({ ...base, track });
      expect(r.ok).toBe(true);
      if (r.ok) expect(r.value.profile.ties).toBe('');
    }
  });
  it('rejects unknown tracks, actions and roles', () => {
    expect(parseRequest({ ...base, track: 'x' }).ok).toBe(false);
    expect(parseRequest({ ...base, action: 'delete' }).ok).toBe(false);
    expect(parseRequest({ ...base, history: [{ role: 'system', text: 'hi' }] }).ok).toBe(false);
  });
  it('caps lengths and history size', () => {
    const r = parseRequest({ ...base, profile: { name: 'a'.repeat(5000) } });
    expect(r.ok && r.value.profile.name.length).toBe(LIMITS.field);
    expect(parseRequest({ ...base, history: Array(LIMITS.turns + 1).fill({ role: 'officer', text: 'q' }) }).ok).toBe(false);
  });
});

describe('real interview flow (offline officer)', () => {
  const GOOD = 'I am going because my company sends me to the trade fair, and I come back on the 20th to my job and my family in Casablanca';
  /** Play a whole interview with the offline officer, answering every question with `answer`. */
  function play(id: TrackId, answer: (q: string) => string, seed = 7) {
    const h: T[] = [];
    for (let i = 0; i < 40; i++) {
      const r = parseRequest({ ...base, track: id, seed, history: h }); if (!r.ok) throw new Error(r.error);
      const n = offlineNext(r.value);
      h.push({ role: 'officer', text: n.say });
      if (n.done) return { h, last: n };
      h.push({ role: 'candidate', text: answer(n.say) });
    }
    throw new Error('never ended');
  }
  it('opens with the real formalities and ends with the real closing, for every visa type', () => {
    for (const id of Object.keys(TRACKS) as TrackId[]) {
      const t = TRACKS[id];
      const { h, last } = play(id, () => GOOD);
      expect(h[0]?.text).toBe(t.intro);
      if (t.prefix) expect(h[2]?.text.startsWith(t.prefix)).toBe(true);
      expect(last.done).toBe(true);
      const asked = h.filter((x) => x.role === 'officer').length - 2;
      expect(asked).toBe(plan(t, 7).length);
    }
  });
  it('keeps every line in the interview language: English for the US, French for France', () => {
    for (const id of Object.keys(TRACKS) as TrackId[]) {
      const lines = play(id, () => GOOD).h.filter((x) => x.role === 'officer').map((x) => x.text).join(' ');
      if (TRACKS[id].lang === 'en') expect(lines).not.toMatch(/[éèàùç]|\b(vous|votre|merci|bonjour)\b/i);
      else expect(lines).toMatch(/\b(vous|votre)\b/);
    }
  });
  it('asks every core question, and varies the optional ones between sessions', () => {
    for (const id of Object.keys(TRACKS) as TrackId[]) {
      const t = TRACKS[id];
      for (const q of t.questions.filter((x) => x.core)) expect(plan(t, 1).includes(q)).toBe(true);
    }
    const sets = new Set([1, 2, 3, 4, 5, 6].map((s) => plan(TRACKS['us-b1b2'], s).map((q) => q.q).join('|')));
    expect(sets.size).toBeGreaterThan(1);
  });
  it('follows up once on a vague answer, like a real officer, then moves on', () => {
    const { h } = play('us-b1b2', (q) => (q.includes('purpose') ? 'Tourism.' : GOOD));
    const i = h.findIndex((x) => x.text.includes('purpose of your trip'));
    expect(h[i + 2]?.text).toBe('Where exactly are you going, and what will you do there?');
    expect(h[i + 4]?.text).not.toBe(h[i + 2]?.text);
  });
  it('announces a decision at a US window, none at Campus France', () => {
    expect(play('us-b1b2', () => GOOD).last.outcome).toBe('approved');
    expect(play('us-b1b2', () => 'Yes.').last.outcome).toBe('refused');
    expect(play('us-spouse', () => 'No.').last.outcome).toBe('pending');
    expect(play('campus-france', () => GOOD).last.outcome).toBe('neutral');
  });
  it('never invents facts: missing profile data stays in brackets', () => {
    const { h } = play('us-b1b2', () => GOOD);
    const k = h.findIndex((x) => x.text.includes('paying for this trip'));
    const r = parseRequest({ ...base, track: 'us-b1b2', seed: 7, action: 'example', history: h.slice(0, k + 1) });
    expect(r.ok && offlineExample(r.value).example).toContain('[who pays, and the exact amount]');
  });
  it('gives a hint in Darija and a report with bounded scores', () => {
    const r = parseRequest({ ...base, action: 'hint', history: [{ role: 'officer', text: 'q' }] });
    expect(r.ok && offlineHint(r.value).focus).toMatch(/[\u0600-\u06FF]/);
    const rr = parseRequest({ ...base, action: 'report', history: [{ role: 'officer', text: 'q' }, { role: 'candidate', text: 'parce que je veux apprendre la data et travailler au Maroc ensuite' }] });
    if (!rr.ok) throw new Error();
    const rep = offlineReport(rr.value);
    expect(rep.overall).toBeGreaterThan(0); expect(rep.overall).toBeLessThanOrEqual(100);
  });
  it('keeps the mentor conversation, bounded and validated', () => {
    const r = parseRequest({ ...base, chat: Array(60).fill({ role: 'me', text: 'salam' }) });
    expect(r.ok && r.value.chat.length).toBe(LIMITS.chat);
    expect(parseRequest({ ...base, chat: [{ role: 'system', text: 'x' }] }).ok).toBe(false);
  });
});

import { isRepeatRequest } from '../src/shared';
describe('repeat requests', () => {
  it('recognises short requests to hear the question again, in French, English and Darija', () => {
    for (const t of ['Pardon, vous pouvez répéter ?', 'Je n’ai pas compris', "Sorry, could you repeat the question?", 'Come again?', 'عاود عافاك', 'ما فهمتش']) expect(isRepeatRequest(t)).toBe(true);
  });
  it('does not treat real answers as repeat requests', () => {
    for (const t of ['Je vais étudier la data à Lyon parce que je veux travailler dans une banque', 'My employer is paying for the trip', 'Deux ans, à partir de septembre']) expect(isRepeatRequest(t)).toBe(false);
  });
});

import { isExplainRequest } from '../src/shared';
import { offlineMentor } from '../src/offline';
describe('mentor', () => {
  it('recognises requests for an explanation', () => {
    for (const t of ['Qu’est-ce que vous voulez dire ?', 'What do you mean?', 'شنو كتقصد؟', 'chno ya3ni had so2al']) expect(isExplainRequest(t)).toBe(true);
    expect(isExplainRequest('Je veux travailler dans une banque marocaine après mon master')).toBe(false);
  });
  it('requires a message for the mentor chat', () => {
    expect(parseRequest({ ...base, action: 'mentor', message: '' }).ok).toBe(false);
    const p = parseRequest({ ...base, action: 'mentor', coachLang: 'fr', message: 'Je stresse beaucoup' });
    expect(p.ok && offlineMentor(p.value).reply).toMatch(/mode essentiel/);
    const d = parseRequest({ ...base, action: 'mentor', coachLang: 'en', message: 'I want to visit Paris with my wife for ten days in May' });
    expect(d.ok && offlineMentor(d.value).reply).toMatch(/I read your answer[\s\S]*why/);
  });
});

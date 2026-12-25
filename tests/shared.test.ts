import { describe, it, expect } from 'vitest';
import { parseRequest, LIMITS, TRACKS, type TrackId } from '../src/shared';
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

describe('offline coach', () => {
  const req = (h: T[], action: 'next' | 'hint' | 'example' | 'report' = 'next', track: TrackId = 'campus-france') => {
    const r = parseRequest({ ...base, track, action, history: h }); if (!r.ok) throw new Error(); return r.value;
  };
  const upTo = (n: number) => { const h: T[] = []; for (let i = 0; i < n; i++) { h.push({ role: 'officer', text: 'q' }); if (i < n - 1) h.push({ role: 'candidate', text: 'a' }); } return h; };
  it('runs every visa type from intro to closing', () => {
    for (const id of Object.keys(TRACKS) as TrackId[]) {
      expect(offlineNext(req([], 'next', id)).say).toBe(TRACKS[id].intro);
      const h: T[] = [];
      for (let i = 0; i < 9; i++) h.push({ role: 'officer', text: 'q' }, { role: 'candidate', text: 'answer' });
      expect(offlineNext(req(h, 'next', id)).done).toBe(true);
    }
  });
  it('never invents facts: missing profile data stays in brackets', () => {
    // Campus France, 6th officer turn = the funding question
    expect(offlineExample(req(upTo(6), 'example')).example).toContain('[qui finance, et le montant exact]');
    // US B1/B2, 5th officer turn = funding, in English
    expect(offlineExample(req(upTo(5), 'example', 'us-b1b2')).example).toContain('[who pays, and the exact amount]');
  });
  it('gives a hint in Darija and a report with bounded scores', () => {
    expect(offlineHint(req(upTo(1), 'hint')).focus).toMatch(/[\u0600-\u06FF]/);
    const rep = offlineReport(req([{ role: 'officer', text: 'q' }, { role: 'candidate', text: 'parce que je veux apprendre la data et travailler au Maroc ensuite' }], 'report'));
    expect(rep.overall).toBeGreaterThan(0); expect(rep.overall).toBeLessThanOrEqual(100);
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
  it('speaks the chosen language, and only when an answer needs work', () => {
    const r = (coachLang: string, answer: string) => { const p = parseRequest({ ...base, coachLang, history: [{ role: 'officer', text: 'q' }, { role: 'candidate', text: answer }] }); if (!p.ok) throw new Error(); return p.value; };
    expect(offlineNext(r('fr', 'Oui')).feedback).toMatch(/Réponse un peu courte/);
    expect(offlineNext(r('en', 'Yes')).feedback).toMatch(/A bit short/);
    expect(offlineNext(r('fr', 'Je choisis ce master parce que je veux devenir data scientist dans une banque à Casablanca')).feedback).toBe('');
    expect(offlineHint({ ...r('en', 'x'), action: 'hint' }).focus).toMatch(/[a-z]/);
  });
  it('requires a message for the mentor chat', () => {
    expect(parseRequest({ ...base, action: 'mentor', message: '' }).ok).toBe(false);
    const p = parseRequest({ ...base, action: 'mentor', coachLang: 'fr', message: 'Je stresse beaucoup' });
    expect(p.ok && offlineMentor(p.value).reply).toMatch(/mentor/);
    const d = parseRequest({ ...base, action: 'mentor', coachLang: 'en', message: 'I want to visit Paris with my wife for ten days in May' });
    expect(d.ok && offlineMentor(d.value).reply).toMatch(/I read your answer[\s\S]*why/);
  });
});

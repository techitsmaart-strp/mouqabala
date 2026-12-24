import { describe, it, expect } from 'vitest';
import { parseRequest, LIMITS, TRACKS } from '../src/shared';
import { offlineNext, offlineHint, offlineExample, offlineReport } from '../src/offline';

const base = { track: 'campus-france', level: 'neutral', action: 'next', profile: { name: 'Salma', program: 'Master data' }, history: [] };

describe('parseRequest', () => {
  it('accepts a valid request and fills missing profile fields', () => {
    const r = parseRequest(base);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value.profile.city).toBe('');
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
  const req = (h: { role: 'officer' | 'candidate'; text: string }[], action: 'next' | 'hint' | 'example' | 'report' = 'next') => {
    const r = parseRequest({ ...base, action, history: h }); if (!r.ok) throw new Error(); return r.value;
  };
  it('starts with the intro, then walks the question bank, then closes', () => {
    expect(offlineNext(req([])).say).toBe(TRACKS['campus-france'].intro);
    const h: { role: 'officer' | 'candidate'; text: string }[] = [];
    for (let i = 0; i < 9; i++) { h.push({ role: 'officer', text: 'q' }, { role: 'candidate', text: 'answer' }); }
    expect(offlineNext(req(h)).done).toBe(true);
  });
  it('never invents facts: missing profile data stays in brackets', () => {
    const ex = offlineExample(req([{ role: 'officer', text: 'intro' }, { role: 'candidate', text: 'x' }, { role: 'officer', text: 'parcours' }, { role: 'candidate', text: 'y' }, { role: 'officer', text: 'pourquoi' }, { role: 'candidate', text: 'z' }, { role: 'officer', text: 'france' }, { role: 'candidate', text: 'w' }, { role: 'officer', text: 'etab' }, { role: 'candidate', text: 'v' }, { role: 'officer', text: 'financement' }], 'example')).example;
    expect(ex).toContain('[qui finance, et le montant exact]');
  });
  it('gives a hint in Darija and a report with bounded scores', () => {
    expect(offlineHint(req([{ role: 'officer', text: 'intro' }], 'hint')).focus).toMatch(/[\u0600-\u06FF]/);
    const rep = offlineReport(req([{ role: 'officer', text: 'q' }, { role: 'candidate', text: 'parce que je veux apprendre la data et travailler au Maroc ensuite' }], 'report'));
    expect(rep.overall).toBeGreaterThan(0); expect(rep.overall).toBeLessThanOrEqual(100);
  });
});

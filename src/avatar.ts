/* Illustrated interviewer, drawn in SVG and animated in code: breathing, blinking, gaze, lip movement while speaking. */
export type Look = 'laurent' | 'daniels';
export type Mood = 'idle' | 'speaking' | 'listening' | 'thinking';

const P = {
  laurent: { skin: '#E9B99A', skinShade: '#D9A283', hair: '#3B2A22', suit: '#1F2A44', shirt: '#F4F1EC', lips: '#B5655A', accent: '#C9A227' },
  daniels: { skin: '#B98263', skinShade: '#A06E52', hair: '#1E1A18', suit: '#2B2F36', shirt: '#EEF1F4', lips: '#8E5242', accent: '#3E6FB0' },
};

export function avatarSVG(look: Look): string {
  const c = P[look];
  const L = look === 'laurent';
  // hair behind the head
  const hairBack = L
    ? `<path d="M138 204C128 120 168 60 222 60s94 60 84 144c-2 34 2 60 10 82-18 12-40 12-54 4V206h-80v84c-14 8-36 8-54-4 8-22 12-48 10-82z" fill="${c.hair}"/>`
    : '';
  const hairFront = L
    ? `<path d="M144 196c2-74 38-112 82-112 46 0 78 38 76 100-16-30-40-52-70-62-20 34-52 60-88 74z" fill="${c.hair}"/>`
    : `<path d="M146 172c-6-64 30-104 78-104 46 0 80 34 78 98-8-26-24-44-46-50-26 12-64 16-96 14-6 12-11 26-14 42z" fill="${c.hair}"/>`;
  const glasses = L
    ? `<g fill="none" stroke="#2a2a30" stroke-width="3"><rect x="166" y="178" width="40" height="28" rx="10"/><rect x="238" y="178" width="40" height="28" rx="10"/><path d="M206 190h32M166 190l-16-4M278 190l16-4"/></g>`
    : '';
  const beard = '';
  const tie = L ? `<path d="M212 300l10 12 10-12-10-6z" fill="${c.accent}" opacity=".9"/>` : `<path d="M216 304h12l6 60-12 14-12-14z" fill="${c.accent}"/><path d="M214 296h16l-2 10h-12z" fill="${c.accent}"/>`;
  return `<svg viewBox="0 0 440 420" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Interlocuteur virtuel" class="officer" preserveAspectRatio="xMidYMid slice">
  <defs>
    <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#EDEFF1"/><stop offset="1" stop-color="#DDE1E6"/></linearGradient>
    <linearGradient id="win" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#E4EEF6"/><stop offset="1" stop-color="#C9DAE8"/></linearGradient>
    <linearGradient id="desk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8A6A52"/><stop offset="1" stop-color="#5F4636"/></linearGradient>
    <linearGradient id="suit" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.suit}"/><stop offset="1" stop-color="#0d1322"/></linearGradient>
    <radialGradient id="face" cx=".45" cy=".4" r=".7"><stop offset="0" stop-color="${c.skin}"/><stop offset="1" stop-color="${c.skinShade}"/></radialGradient>
    <filter id="soft"><feGaussianBlur stdDeviation="2.5"/></filter>
  </defs>
  <rect width="440" height="420" fill="url(#wall)"/>
  <g class="bg" filter="url(#soft)" opacity=".9">
    <rect x="300" y="34" width="118" height="160" rx="4" fill="url(#win)" stroke="#C3CAD2" stroke-width="6"/>
    <path d="M359 34v160M300 114h118" stroke="#C3CAD2" stroke-width="4"/>
    <rect x="18" y="60" width="104" height="7" rx="2" fill="#BFC6CE"/>
    <rect x="26" y="30" width="12" height="30" fill="#8796A6"/><rect x="40" y="38" width="10" height="22" fill="#B59F86"/><rect x="52" y="28" width="9" height="32" fill="#6F7E8E"/><rect x="63" y="40" width="22" height="20" rx="3" fill="#D8D2C8"/>
    <rect x="18" y="128" width="104" height="7" rx="2" fill="#BFC6CE"/>
    <rect x="30" y="98" width="11" height="30" fill="#9A8770"/><rect x="43" y="104" width="10" height="24" fill="#7F8E9D"/>
    <path d="M58 330c-16-46-4-80 16-98 4 34 0 62-16 98z" fill="#6E8E70"/><path d="M68 330c4-50 24-76 48-84-8 34-24 60-48 84z" fill="#7FA283"/><rect x="46" y="324" width="44" height="36" rx="5" fill="#D6D0C7"/>
  </g>
  <ellipse cx="222" cy="400" rx="190" ry="40" fill="#000" opacity=".06"/>
  <g class="body">
    <path d="M78 420c6-92 60-132 144-132s138 40 144 132z" fill="url(#suit)"/>
    <path d="M190 292l32 66 32-66c-10-4-20-6-32-6s-22 2-32 6z" fill="${c.shirt}"/>
    ${tie}
    <path d="M170 296l52 80-36-82zM274 296l-52 80 36-82z" fill="#000" opacity=".22"/>
    <path d="M150 312c10 30 22 60 40 96M294 312c-10 30-22 60-40 96" stroke="#fff" stroke-opacity=".06" stroke-width="3" fill="none"/>
    <path d="M200 258h44v40c-6 8-14 12-22 12s-16-4-22-12z" fill="${c.skinShade}"/>
    <g class="head">
      ${hairBack}
      <path d="M144 196c0-58 34-104 78-104s78 46 78 104c0 34-10 62-28 80-14 14-32 22-50 22s-36-8-50-22c-18-18-28-46-28-80z" fill="url(#face)"/>
      ${L ? '' : `<ellipse cx="146" cy="206" rx="10" ry="17" fill="${c.skinShade}"/><ellipse cx="298" cy="206" rx="10" ry="17" fill="${c.skinShade}"/>`}
      ${hairFront}
      <g class="brows"><path d="M170 168c10-6 24-7 34-2" stroke="${c.hair}" stroke-width="5" stroke-linecap="round" fill="none"/><path d="M240 166c10-5 24-4 34 2" stroke="${c.hair}" stroke-width="5" stroke-linecap="round" fill="none"/></g>
      <g class="eyes">
        <g class="eye" transform="translate(186 192)"><ellipse rx="12" ry="8" fill="#fff"/><circle class="pupil" r="5.5" fill="#3A2A20"/><path d="M-13 -4q13 -9 26 0" stroke="${c.hair}" stroke-width="2.4" fill="none" stroke-linecap="round"/></g>
        <g class="eye" transform="translate(258 192)"><ellipse rx="12" ry="8" fill="#fff"/><circle class="pupil" r="5.5" fill="#3A2A20"/><path d="M-13 -4q13 -9 26 0" stroke="${c.hair}" stroke-width="2.4" fill="none" stroke-linecap="round"/></g>
      </g>
      ${glasses}
      <path d="M224 200c0 14-4 26-8 32 4 3 12 3 16 0" stroke="${c.skinShade}" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
      ${beard}
      <g class="mouth" transform="translate(222 254)"><path class="lip" d="M-18 0q18 7 36 0q-18 5-36 0z" fill="${c.lips}"/></g>
      <ellipse cx="174" cy="232" rx="13" ry="7" fill="#E07A6A" opacity=".1"/><ellipse cx="270" cy="232" rx="13" ry="7" fill="#E07A6A" opacity=".1"/>
    </g>
  </g>
  <rect x="0" y="372" width="440" height="48" fill="url(#desk)"/>
  <rect x="0" y="372" width="440" height="3" fill="#fff" opacity=".12"/>
  <rect x="292" y="350" width="104" height="24" rx="3" fill="#F7F5F1"/><rect x="304" y="342" width="80" height="10" rx="2" fill="#E8E3DB"/>
  <rect x="58" y="354" width="74" height="20" rx="3" fill="#2B313C"/><rect x="62" y="357" width="66" height="2" fill="#fff" opacity=".2"/>
</svg>`;
}

/* ---------- animation ---------- */
const MOUTHS = [
  'M-18 0q18 7 36 0q-18 5-36 0z',          // closed
  'M-18 -2q18 -4 36 0q-18 14 -36 0z',      // small
  'M-20 -4q20 -6 40 0q-20 24 -40 0z',      // open
  'M-14 -5q14 -6 28 0q-14 20 -28 0z',      // round
  'M-22 -2q22 -4 44 0q-22 12 -44 0z',      // wide
];

export class Officer {
  private head: SVGGElement; private eyes: SVGGElement; private lip: SVGPathElement; private pupils: SVGCircleElement[]; private brows: SVGGElement;
  mood: Mood = 'idle';
  private t0 = performance.now(); private nextBlink = 1500; private blinkAt = -1; private mouthUntil = 0; private mouthShape = 0;
  private gaze = { x: 0, y: 0, tx: 0, ty: 0 };
  private raf = 0;
  constructor(root: HTMLElement, look: Look, crop = false) {
    root.innerHTML = avatarSVG(look);
    if (crop) root.querySelector('svg')?.setAttribute('viewBox', '0 30 440 290');
    const q = <T extends Element>(s: string) => root.querySelector(s) as T;
    this.head = q<SVGGElement>('.head'); this.eyes = q<SVGGElement>('.eyes'); this.lip = q<SVGPathElement>('.lip'); this.brows = q<SVGGElement>('.brows');
    this.pupils = [...root.querySelectorAll<SVGCircleElement>('.pupil')];
    this.loop = this.loop.bind(this);
    this.raf = requestAnimationFrame(this.loop);
  }
  /** Called on each spoken word boundary (or by the fallback timer) to animate the lips. */
  syllable() { this.mouthShape = 1 + Math.floor(Math.random() * 4); this.mouthUntil = performance.now() + 90 + Math.random() * 80; }
  /** Drive the lips from the real audio level (0 to 1). */
  level(v: number) { this.audioLevel = v; }
  private audioLevel = -1;
  set(m: Mood) { this.mood = m; if (m === 'thinking') { this.gaze.tx = 5; this.gaze.ty = -4; } else { this.gaze.tx = 0; this.gaze.ty = 0; } }
  destroy() { cancelAnimationFrame(this.raf); }
  private loop(now: number) {
    const t = (now - this.t0) / 1000;
    // breathing and gentle head motion
    const nod = this.mood === 'listening' ? Math.sin(t * 2.2) * 1.6 : 0;
    const tilt = Math.sin(t * 0.6) * 1.2 + (this.mood === 'thinking' ? -3 : 0) + (this.mood === 'listening' ? 2 : 0);
    const bob = Math.sin(t * 1.4) * 1.2 + nod;
    this.head.setAttribute('transform', `translate(0 ${bob.toFixed(2)}) rotate(${tilt.toFixed(2)} 222 250)`);
    // brows lift a little while listening
    this.brows.setAttribute('transform', `translate(0 ${this.mood === 'listening' ? -3 : this.mood === 'thinking' ? -2 : 0})`);
    // blink
    if (this.blinkAt < 0 && now - this.t0 > this.nextBlink) { this.blinkAt = now; }
    let sy = 1;
    if (this.blinkAt >= 0) { const k = (now - this.blinkAt) / 140; sy = k < 1 ? Math.abs(1 - 2 * k) : 1; if (k >= 1) { this.blinkAt = -1; this.nextBlink = now - this.t0 + 2200 + Math.random() * 2800; } }
    this.eyes.querySelectorAll('.eye ellipse, .eye circle').forEach((e) => e.setAttribute('transform', `scale(1 ${Math.max(0.08, sy).toFixed(2)})`));
    // gaze, eased
    if (this.mood === 'idle' && Math.random() < 0.004) { this.gaze.tx = (Math.random() - 0.5) * 6; this.gaze.ty = (Math.random() - 0.5) * 3; }
    this.gaze.x += (this.gaze.tx - this.gaze.x) * 0.08; this.gaze.y += (this.gaze.ty - this.gaze.y) * 0.08;
    this.pupils.forEach((p) => { p.setAttribute('cx', this.gaze.x.toFixed(2)); p.setAttribute('cy', this.gaze.y.toFixed(2)); });
    // lips
    if (this.mood === 'speaking' && this.audioLevel >= 0) {
      this.mouthShape = this.audioLevel < 0.08 ? 0 : this.audioLevel < 0.25 ? 1 : this.audioLevel < 0.45 ? (Math.random() < 0.5 ? 3 : 4) : 2;
    } else if (this.mood === 'speaking' && now > this.mouthUntil) { if (Math.random() < 0.35) this.mouthShape = 0; else this.syllable(); this.mouthUntil = now + 80 + Math.random() * 90; }
    if (this.mood !== 'speaking') this.mouthShape = 0;
    this.lip.setAttribute('d', MOUTHS[this.mouthShape] ?? MOUTHS[0]!);
    this.raf = requestAnimationFrame(this.loop);
  }
}

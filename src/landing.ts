import './style.css';
import { Officer } from './avatar';

const host = document.getElementById('heroOfficer');
const q = document.getElementById('heroBubble');
const count = document.getElementById('heroCount');
const stamps = document.getElementById('heroStamps');
if (host && q && count && stamps) {
  const o = new Officer(host, 'laurent');
  const lines = [
    'Pourquoi avez-vous choisi cette formation en particulier ?',
    'Comment allez-vous financer vos études et votre vie sur place ?',
    'Quel est votre projet professionnel après cette formation ?',
  ];
  const marks = [
    { cls: 'stamp--green', html: '<small>Réponse</small>Claire', x: 8, y: 12, r: -9 },
    { cls: 'stamp--gold', html: '<small>Cohérence</small>82 / 100', x: 48, y: 64, r: 6 },
    { cls: 'stamp--round', html: '<span><small>Entretien</small>Prêt<small>2026</small></span>', x: 46, y: 0, r: 12 },
  ];
  let i = 0;
  const cycle = () => {
    const k = i % lines.length;
    q.textContent = lines[k] ?? '';
    count.textContent = `0${k + 1} / 08`;
    o.set('speaking');
    window.setTimeout(() => o.set('listening'), 2600);
    const m = marks[k];
    if (k === 0) stamps.replaceChildren();
    if (m) {
      const s = document.createElement('span');
      s.className = `stamp land ${m.cls}`;
      s.style.cssText = `left:${m.x}%;top:${m.y}%;--r:${m.r}deg`;
      s.innerHTML = m.html;
      window.setTimeout(() => stamps.appendChild(s), 2900);
    }
    i++;
  };
  cycle();
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) window.setInterval(cycle, 6000);
}

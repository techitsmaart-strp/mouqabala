import './style.css';
import { Officer } from './avatar';

const host = document.getElementById('heroOfficer');
const bubble = document.getElementById('heroBubble');
if (host && bubble) {
  const o = new Officer(host, 'laurent');
  const lines = [
    'Pourquoi avez-vous choisi cette formation en particulier ?',
    'Comment allez-vous financer vos études et votre vie sur place ?',
    'Quel est votre projet professionnel après cette formation ?',
  ];
  let i = 0;
  const cycle = () => {
    bubble.textContent = lines[i % lines.length] ?? '';
    o.set('speaking');
    window.setTimeout(() => o.set('listening'), 2600);
    i++;
  };
  cycle();
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) window.setInterval(cycle, 6500);
}

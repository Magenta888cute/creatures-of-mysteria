// Small hand-drawn icons, used on buttons (SVG) and on enemy labels (canvas).
import { EL } from './data.js';

const STAR = 'M12 2.6l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17l-5.700 3.100 1.200-6.400L2.800 9.300l6.400-.8z';
export const EL_PATH = {
  fire: 'M12.500 2c.6 4 5.700 6 5.700 11.800a6.200 6.200 0 0 1-12.400 0c0-2.800 1.700-4.200 2-6.800 1.700.8 2.700 2 2.900 3.700C12 8.800 12.900 5.500 12.500 2z',
  water: 'M12 2.500C15 7 18.500 10.300 18.500 14.600a6.500 6.500 0 0 1-13 0C5.500 10.300 9 7 12 2.500z',
  leaf: 'M20.500 3.500C10 3.500 3.500 7.500 3.500 15c0 1.700.4 3.200 1.200 4.700C7 14.500 10 11.500 14.500 9.500 10.500 12.500 8.200 15.800 7 20.500 15.500 21 20.500 14.500 20.500 3.500z',
  wind: 'M3 9h10.500a2.800 2.800 0 1 0-2.700-3.500M3 13h15a3 3 0 1 1-2.900 3.700M3 17h6.500a2 2 0 1 1-1.900 2.600',
  light: STAR,
};
const stroke = (d, w = 2.4) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const fill = d => `<path d="${d}" fill="currentColor"/>`;
const I = {
  shot: fill('M15 5.500a6.500 6.500 0 1 1 0 13 6.500 6.500 0 0 1 0-13z') + stroke('M2.500 9H6M1.500 13H5M3.500 17h3'),
  zone: stroke('M12 21c5.500 0 9.500-1.700 9.500-4S17.500 13 12 13s-9.500 1.700-9.500 4 4 4 9.500 4z') + fill('M12 2.500l2 4 4.500.500-3.200 3 .8 4L12 12l-4.100 2 .8-4L5.500 7l4.500-.5z'),
  cone: fill('M3 12l15.500-8.500c2 2.500 3 5.300 3 8.500s-1 6-3 8.500z'),
  burst: fill('M12 7.500a4.500 4.500 0 1 1 0 9 4.500 4.500 0 0 1 0-9z') + stroke('M12 1.800v2.400M12 19.800v2.400M1.800 12h2.400M19.800 12h2.400M4.800 4.800l1.700 1.700M17.500 17.500l1.700 1.700M4.800 19.200l1.700-1.700M17.500 6.500l1.700-1.700'),
  storm: stroke('M3.500 5h17M6 9.500h13M8.500 14h8M11 18.500h3.500', 2.8),
  heart: fill('M12 20.500C5.500 16 2.500 12.500 2.500 8.700 2.500 5.800 4.700 3.700 7.400 3.700c1.900 0 3.600 1 4.600 2.700 1-1.700 2.700-2.700 4.600-2.700 2.700 0 4.900 2.100 4.900 5 0 3.800-3 7.300-9.500 11.800z'),
  dash: fill('M13 4l9 8-9 8v-5H8V9h5z') + stroke('M2 9.500h3M2 14.500h3'),
  arch: stroke('M2.500 19a9.500 9.500 0 0 1 19 0', 2.6) + stroke('M6.500 19a5.500 5.500 0 0 1 11 0', 2.6) + fill('M10.500 19a1.500 1.500 0 0 1 3 0z'),
  sword: fill('M21.500 2.500l-1 5.500-9.300 9.300-4.500-4.500L16 3.500z') + stroke('M4.500 11.500l8 8M7.500 16.500L3 21', 2.6),
  swordab: fill('M20 4l-.8 4.200-7 7-3.400-3.400 7-7z') + stroke('M7 11l6 6M9.500 14.500L6 18', 2.2) + stroke('M3 9a9.500 9.500 0 0 1 5-6M21 15a9.500 9.500 0 0 1-5 6', 2),
  jump: fill('M12 3l7.500 8.500H15V16H9v-4.500H4.500z') + stroke('M5.500 20.500h13', 2.8),
  crouch: fill('M12 17L4.500 8.500H9V4h6v4.500h4.500z') + stroke('M5.500 20.500h13', 2.8),
  swap: stroke('M4 9.500a8.500 8.500 0 0 1 15-2M20 14.500a8.500 8.500 0 0 1-15 2', 2.6) + stroke('M20 3v5h-5M4 21v-5h5', 2.6),
  gear: fill('M10 2h4l.6 2.700 2 1.100 2.600-.9 2 3.500-2 1.800v2.300l2 1.800-2 3.500-2.600-.9-2 1.100L14 21h-4l-.6-2.700-2-1.100-2.600.9-2-3.500 2-1.800V10.500l-2-1.800 2-3.500 2.600.9 2-1.100zM12 8.500a3 3 0 1 0 0 6 3 3 0 0 0 0-6z').replace('/>', ' fill-rule="evenodd"/>'),
  hand: fill('M8 11V4.500a1.500 1.500 0 0 1 3 0V10h.5V3a1.500 1.500 0 0 1 3 0v7h.5V5a1.500 1.500 0 0 1 3 0v9.500c0 4-2.500 7-6.500 7-3 0-4.700-1.500-6-4L3 13.200c-.8-1.700 1.400-2.900 2.500-1.500z'),
  close: stroke('M5.500 5.500l13 13M18.500 5.500l-13 13', 3.4),
};
export const icon = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
export const elIcon = el => `<svg viewBox="0 0 24 24" aria-hidden="true">${el === 'wind' ? stroke(EL_PATH.wind, 2.8) : fill(EL_PATH[el])}</svg>`;
export const badge = (el, word) => `<span class="badge" style="--c:${EL[el].color};--d:${EL[el].dark}">${elIcon(el)}${word === undefined ? '' : `<b>${word}</b>`}</span>`;
export const coin = '<i class="coin"></i>', spark = '<i class="spark"></i>', mini = '<i class="mini"></i>';
export const itemDot = c => `<i class="gem" style="--c:${c}"></i>`;

export function drawBadge(g, el, x, y, r) {
  g.fillStyle = EL[el].color; g.strokeStyle = '#2b2350'; g.lineWidth = r * .16;
  g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke();
  g.save(); g.translate(x - r * .72, y - r * .72); g.scale(r * 1.44 / 24, r * 1.44 / 24);
  const p = new Path2D(EL_PATH[el]);
  if (el === 'wind') { g.strokeStyle = '#fff'; g.lineWidth = 3; g.lineCap = 'round'; g.stroke(p); } else { g.fillStyle = '#fff'; g.fill(p); }
  g.restore();
}

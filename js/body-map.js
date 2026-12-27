// Silhouette face + dos. Chaque forme est dessinée à gauche puis recopiée en miroir.
const e = (cx, cy, rx, ry, rot = 0) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"${rot ? ` transform="rotate(${rot} ${cx} ${cy})"` : ''}/>`;
const p = d => `<path d="${d}"/>`;
const FRONT = {
  cou: p('M54 34H60V44L50 43Z'),
  epaules: e(32, 56, 8, 10, 15),
  pecs: p('M59 52V72C52 78 42 75 39 66C38 57 44 51 59 52Z'),
  biceps: e(27.5, 79, 5, 12, 12),
  avant_bras: e(20.5, 110, 4.5, 14, 11),
  abdos: p('M59 79V123C52 120 46 112 46 98C46 88 49 82 59 79Z'),
  quadriceps: e(46, 156, 9, 25, 2),
  adducteurs: e(56.3, 146, 2.8, 13, 6),
  tibial: e(47.5, 211, 3.6, 18),
  mollets: e(41.3, 208, 2.2, 13),
};
const BACK = {
  cou: p('M55 32H60V38H55Z'),
  trapezes: p('M59 38V66C55 60 48 53 39 48C49 46 55 44 56 38Z'),
  epaules_arriere: e(32, 56, 8, 10, 15),
  coiffe: e(44, 60, 6, 4.5, 25),
  milieu_dos: p('M59 68V88C54 86 49 78 47 68C51 64 55 64 59 68Z'),
  grand_dorsal: p('M39 66C39 84 46 98 58 106V91C51 88 45 78 44 68Z'),
  bas_dos: e(55.5, 113, 3.6, 10),
  triceps: e(27.5, 78, 5, 13, 12),
  avant_bras: e(20.5, 110, 4.5, 14, 11),
  abducteurs: e(40.5, 126, 3, 8, 10),
  fessiers: e(50, 134, 9, 10),
  ischios: e(47, 167, 8.5, 20),
  mollets: e(46, 207, 6.2, 17),
};
const BASE = `<g class="base"><path d="M60 38C52 42 40 43 33 50C31 62 37 82 42 98C43 108 40 116 38 128L60 136Z"/>
<path class="limb" d="M32 57L24 94" stroke-width="15"/><path class="limb" d="M24 94L17 128" stroke-width="10.5"/><circle cx="15.5" cy="136" r="5.5"/>
<path class="limb" d="M48 130L46 184" stroke-width="22"/><path class="limb" d="M46 186L46 238" stroke-width="14"/><ellipse cx="44" cy="246" rx="8" ry="5"/></g>`;

function side(shapes, primary, secondary, x, label) {
  const half = BASE + Object.entries(shapes).map(([k, s]) =>
    `<g class="m ${primary.includes(k) ? 'm1' : secondary.includes(k) ? 'm2' : ''}" data-m="${k}">${s}</g>`).join('');
  return `<g transform="translate(${x})"><g class="base"><ellipse cx="60" cy="20" rx="10.5" ry="14"/><rect x="54" y="30" width="12" height="12"/></g>
  <g>${half}</g><g transform="translate(120) scale(-1 1)">${half}</g><text x="60" y="268" text-anchor="middle">${label}</text></g>`;
}
export const bodyMap = (primary, secondary = []) =>
  `<svg class="bodymap" viewBox="0 0 250 274" role="img" aria-label="Muscles travaillés, vus de face et de dos">${side(FRONT, primary, secondary, 0, 'Face')}${side(BACK, primary, secondary, 130, 'Dos')}</svg>`;

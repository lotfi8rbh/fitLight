// Photos d'exercices : Free Exercise DB, version figée v1.1.0. Seule adresse internet contactée.
import { PROGRAM, VARIANTS, STRETCH } from './program.js';
const BASE = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@v1.1.0/';
const CACHE = 'fitlight-photos'; // même nom que dans sw.js
export const photoUrl = (folder, i) => `${BASE}exercises/${encodeURIComponent(folder)}/${i}.jpg`;

let list;
export async function loadDb() {
  if (list) return list;
  const r = await cached(BASE + 'dist/exercises.json');
  return list = (await r.json()).filter(e => e.images?.length === 2 && e.primaryMuscles?.length);
}
async function cached(url) {
  if (!globalThis.caches) return fetch(url);
  const c = await caches.open(CACHE);
  const hit = await c.match(url);
  if (hit) return hit;
  const r = await fetch(url, { mode: 'cors' });
  if (!r.ok) throw new Error('Téléchargement impossible');
  await c.put(url, r.clone());
  return r;
}
export function programUrls(program = PROGRAM) {
  const f = new Set(STRETCH.list.map(e => e.photo));
  for (const d of Object.values(program)) for (const e of d.exercises) {
    if (e.photo) f.add(e.photo);
    (e.variants || []).forEach(v => VARIANTS[v] && f.add(VARIANTS[v].photo));
  }
  return [...f].flatMap(x => [photoUrl(x, 0), photoUrl(x, 1)]);
}
export async function downloadAll(program, onProgress) {
  const urls = [...programUrls(program), BASE + 'dist/exercises.json'];
  let done = 0, failed = 0;
  const queue = [...urls];
  await Promise.all(Array.from({ length: 5 }, async () => {
    while (queue.length) {
      try { await cached(queue.shift()); } catch { failed++; }
      onProgress(++done, urls.length);
    }
  }));
  return { total: urls.length, failed };
}

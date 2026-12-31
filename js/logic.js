// Règles de l'appli (dates, phases, progression). Aucun affichage ici : tout est testable.
import { CALENDAR } from './program.js';

export const MUSCLES = {
  pecs: 'Pectoraux', epaules: 'Épaules', epaules_arriere: 'Arrière d’épaules', coiffe: 'Coiffe des rotateurs',
  biceps: 'Biceps', triceps: 'Triceps', avant_bras: 'Avant-bras', abdos: 'Abdos et tronc',
  grand_dorsal: 'Grand dorsal', milieu_dos: 'Milieu du dos', bas_dos: 'Bas du dos', trapezes: 'Trapèzes', cou: 'Cou',
  quadriceps: 'Quadriceps', ischios: 'Ischios', fessiers: 'Fessiers', adducteurs: 'Adducteurs', abducteurs: 'Abducteurs',
  mollets: 'Mollets', tibial: 'Devant du tibia',
};
const LEGS = ['quadriceps', 'ischios', 'fessiers', 'adducteurs', 'abducteurs', 'mollets', 'tibial'];

export const PHASES = {
  adaptation: { name: 'Adaptation', rir: '3 à 4 répétitions en réserve', text: 'Tu apprends les gestes : 2 séries par exercice, sans forcer.' },
  construction: { name: 'Construction', rir: '2 à 3 répétitions en réserve (1 sur la dernière série)', text: 'Toutes les séries. Tu essaies de faire un peu mieux que la dernière fois.' },
  decharge: { name: 'Décharge', rir: 'reste facile, sans forcer', text: 'Semaine légère pour récupérer : moitié des séries, charge réduite de 10 %.' },
};

// ---- Dates : des textes AAAA-MM-JJ, calculés en UTC pour ignorer l'heure d'été ----
const toMs = d => Date.parse(d + 'T00:00:00Z');
export const addDays = (d, n) => new Date(toMs(d) + n * 864e5).toISOString().slice(0, 10);
export const diffDays = (a, b) => Math.round((toMs(b) - toMs(a)) / 864e5);
export const weekday = d => new Date(toMs(d)).getUTCDay();
export const fmt = (d, o = { weekday: 'long', day: 'numeric', month: 'long' }) =>
  new Intl.DateTimeFormat('fr-FR', { ...o, timeZone: 'UTC' }).format(toMs(d));
export const localDate = (n = new Date()) =>
  `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
export const isDate = d => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) && !isNaN(toMs(d));

export const phaseOf = w => CALENDAR.adaptation.includes(w) ? 'adaptation' : CALENDAR.decharge.includes(w) ? 'decharge' : 'construction';
export const endDate = () => addDays(CALENDAR.start, CALENDAR.weeks * 7 - 1);

// Séance du programme (1 à 6) prévue ce jour-là.
export const slotOf = date => { const k = weekday(date), m = CALENDAR.mix; return (date >= m.from && m.swap[k]) || k; };

export function dayInfo(date) {
  const n = diffDays(CALENDAR.start, date);
  const base = { date, weekday: weekday(date), slot: slotOf(date), holiday: CALENDAR.holidays.includes(date), measure: CALENDAR.measures.includes(date) };
  if (n < 0) return { ...base, state: 'before', daysLeft: -n };
  const week = Math.floor(n / 7) + 1;
  if (week > CALENDAR.weeks) return { ...base, state: 'after' };
  return { ...base, state: base.weekday === 0 ? 'rest' : 'train', week, phase: phaseOf(week) };
}

export function dayStatus(date, today, session) {
  const i = dayInfo(date);
  if (session?.status === 'done') return 'done';
  if (session?.status === 'active') return 'active';
  if (i.state !== 'train') return 'rest';
  if (date === today) return 'today';
  if (date > today) return 'todo';
  return i.holiday ? 'free' : 'missed';
}

// Rappel des mesures : dernière échéance passée sans mesure depuis.
export function measureDue(today, bodyDates) {
  const due = CALENDAR.measures.filter(d => d <= today).pop();
  return due && !bodyDates.some(d => d >= due && d <= today) ? due : null;
}
export const nextMeasure = today => CALENDAR.measures.find(d => d > today) || null;

// ---- Objectif du jour ----
// Les exercices socle ne sont jamais ajustés à la phase.
export function targetSets(ex, phase) {
  if (ex.socle) return ex.sets;
  if (phase === 'adaptation') return Math.min(2, ex.sets);
  if (phase === 'decharge') return Math.ceil(ex.sets / 2);
  return ex.sets;
}
export function targetText(ex, sets = ex.sets) {
  if (ex.unit === 'tours' && ex.min == null) return `${sets} tours`;
  const r = ex.min === ex.max || ex.max == null ? `${ex.min}` : `${ex.min}-${ex.max}`;
  return `${sets} x ${r}${ex.unit === 's' ? ' s' : ''}${ex.side ? ' ' + ex.side : ''}`;
}
export const isLegs = ex => LEGS.includes(ex.primary?.[0]);
export const stepFor = ex => (isLegs(ex) ? 5 : 2.5);
export const kg = n => String(Math.round(n * 100) / 100).replace('.', ',');

// ---- Historique d'un exercice : [{ date, phase, planned, sets:[{w,r}] }], du plus ancien au plus récent ----
export function historyOf(sessions, exId, upTo = '9999-12-31', excludeId = null) {
  return sessions
    .filter(s => s.id !== excludeId && (s.doneOn || s.id) <= upTo)
    .flatMap(s => s.entries.filter(e => e.ex.id === exId).map(e => ({
      date: s.doneOn || s.id, phase: s.phase, planned: e.sets.length, min: e.ex.min, max: e.ex.max,
      sets: e.sets.filter(x => x.done).map(x => ({ w: x.w, r: x.r })),
    })))
    .filter(h => h.sets.length)
    .sort((a, b) => a.date.localeCompare(b.date));
}
export const topWeight = h => h.sets.reduce((m, s) => Math.max(m, s.w ?? 0), 0);

export function plateau(ex, history, today) {
  if (ex.socle) return false;
  const work = history.filter(h => h.phase !== 'decharge');
  if (work.length < 2) return false;
  const w = topWeight(work.at(-1));
  if (!w) return false;
  let first = work.at(-1);
  for (let i = work.length - 1; i >= 0 && topWeight(work[i]) === w; i--) first = work[i];
  return first !== work.at(-1) && diffDays(first.date, today) >= 21;
}

// Double progression. Renvoie { kind, weight, sets:[{w,r}], text }.
export function suggest(ex, history, phase, today) {
  const n = targetSets(ex, phase);
  const fill = f => Array.from({ length: n }, (_, i) => f(i));
  // Une semaine de décharge n'est jamais la référence, sauf si c'est la seule trace.
  const work = ex.socle ? history : history.filter(h => h.phase !== 'decharge');
  const last = work.at(-1);

  if (!last) {
    const w = ex.start ?? (ex.body ? 0 : null);
    const sets = fill(() => ({ w, r: ex.min }));
    if (w) return { kind: 'first', weight: w, sets, text: `Aujourd’hui essaie ${kg(w)} kg` };
    if (ex.body) return { kind: 'first', weight: 0, sets, text: 'Au poids du corps' };
    return { kind: 'first', weight: null, sets,
      text: 'Première fois : trouve ta charge',
      help: ex.socle ? `Charge non indiquée : ${ex.hint || 'commence léger'}. Note ce que tu prends, l’appli le retiendra.`
        : `Commence par le plus léger. Vise ${ex.min} ${ex.unit === 's' ? 'secondes' : 'répétitions'} en sentant que tu pourrais en faire 3 ou 4 de plus. Trop facile ? Monte d’un cran à la série suivante.` };
  }

  const w = topWeight(last);
  const same = fill(i => { const s = last.sets[Math.min(i, last.sets.length - 1)]; return { w: s.w, r: s.r ?? ex.min }; });
  if (ex.socle) return { kind: 'socle', weight: w, sets: same, text: w ? `Même charge que la dernière fois : ${kg(w)} kg` : 'Au poids du corps, comme la dernière fois' };

  if (phase === 'decharge') {
    if (!w) return { kind: 'deload', weight: 0, sets: fill(() => ({ w: 0, r: ex.min })), text: 'Semaine légère : poids du corps, sans forcer' };
    const d = Math.round(w * 0.9 * 2) / 2;
    return { kind: 'deload', weight: d, sets: fill(() => ({ w: d, r: ex.min })), text: `Semaine légère : prends ${kg(d)} kg`, help: `C’est ta charge habituelle (${kg(w)} kg) moins 10 %.` };
  }

  const full = last.sets.length >= last.planned && last.sets.every(s => (s.w ?? 0) === w && (s.r ?? 0) >= ex.max);
  if (full) {
    if (ex.body && !w) return { kind: 'keep', weight: 0, sets: same, text: 'Haut de la fourchette atteint, bravo',
      help: ex.unit === 's' ? 'Garde cette durée en soignant la position.' : 'Ralentis la descente, ou ajoute 2,5 kg si tu es à l’aise.' };
    const up = w + stepFor(ex);
    return { kind: 'raise', weight: up, sets: fill(() => ({ w: up, r: ex.min })), text: `Aujourd’hui essaie ${kg(up)} kg`,
      help: `Tu as réussi ${ex.max} répétitions partout : +${kg(stepFor(ex))} kg, et tu repars à ${ex.min} répétitions.` };
  }
  const out = { kind: 'keep', weight: w, sets: same, text: w ? `Aujourd’hui essaie ${kg(w)} kg` : 'Au poids du corps',
    help: `Même charge, vise 1 ${ex.unit === 's' ? 'seconde' : 'répétition'} de plus, jusqu’à ${ex.max} sur toutes les séries.` };
  if (plateau(ex, history, today)) { out.plateau = true; }
  return out;
}

export function records(history) {
  let weight = null, reps = null;
  for (const h of history) for (const s of h.sets) {
    const c = { w: s.w ?? 0, r: s.r ?? 0, date: h.date };
    if (c.w > 0 && (!weight || c.w > weight.w || (c.w === weight.w && c.r > weight.r))) weight = c;
    if (c.r > 0 && (!reps || c.r > reps.r || (c.r === reps.r && c.w > reps.w))) reps = c;
  }
  return { weight, reps };
}

// ---- Protection du dos ----
const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// Jamais proposés : squats chargés sur la colonne, soulevés de terre et mouvements d'haltérophilie.
export function isBanned(name, equipment = '') {
  const n = norm(name), e = norm(equipment);
  if (/dead ?lift|souleve de terre|good ?morning|\bclean\b|\bsnatch|\bjerk\b|epaule[- ]jete|arrache/.test(n)) return true;
  if (/squat/.test(n)) return !/split|bulgar/.test(n) && (/barbell|smith|zercher|front|olympic|safety|barre/.test(n) || /barbell|barre/.test(e) || /weighted squat|chair squat|overhead/.test(n));
  return false;
}
// Avertissement : le poids appuie sur la colonne de haut en bas.
export function loadsSpine(name, equipment = '') {
  const n = norm(name), e = norm(equipment);
  if (isBanned(n, e)) return true;
  if (/goblet|squat|rack pull|standing.*dumbbell press|standing.*one-arm dumbbell press|overhead press|shoulder press|military|militaire|push press|developpe (epaules|nuque)|arnold|thruster|shrug|haussement|farmer|yoke|rickshaw|atlas|\blog lift|keg|sandbag|tire flip|stones?\b|kettlebell.*press|barbell.*(lunge|step|calf)|(lunge|step.?up|calf raise).*barbell|standing.*calf raise|mollets debout|fentes?.*barre|turkish|swing/.test(n)) return !/freehand|bodyweight|body only/.test(n) && !(e === 'body only');
  return /barbell|barre/.test(e) && /lunge|step.?up|calf raise|fente|press.*(behind|neck|standing)|(standing|seated).*press/.test(n);
}

// ---- Base Free Exercise DB (en anglais) ----
export const DB_MUSCLES = { abdominals: 'abdos', hamstrings: 'ischios', adductors: 'adducteurs', quadriceps: 'quadriceps', biceps: 'biceps', shoulders: 'epaules', chest: 'pecs', 'middle back': 'milieu_dos', calves: 'mollets', glutes: 'fessiers', 'lower back': 'bas_dos', lats: 'grand_dorsal', triceps: 'triceps', traps: 'trapezes', forearms: 'avant_bras', neck: 'cou', abductors: 'abducteurs' };
export const EQUIPMENT = { 'body only': 'poids du corps', machine: 'machine', other: 'autre matériel', 'foam roll': 'rouleau', kettlebells: 'kettlebell', dumbbell: 'haltères', cable: 'poulie', barbell: 'barre', bands: 'élastique', 'medicine ball': 'médecine-ball', 'exercise ball': 'ballon', 'e-z curl bar': 'barre EZ' };
const WORDS = { developpe: 'press', couche: 'bench', incline: 'incline', decline: 'decline', haltere: 'dumbbell', halteres: 'dumbbell', barre: 'bar', poulie: 'cable', tirage: 'pulldown|row|pull', rowing: 'row', traction: 'pull-?up|chin', tractions: 'pull-?up|chin', pompe: 'push-?up', pompes: 'push-?up', fente: 'lunge', fentes: 'lunge', mollet: 'calf', mollets: 'calf', epaule: 'shoulder', epaules: 'shoulder', ecarte: 'fly', ecartes: 'fly', elevation: 'raise', elevations: 'raise', laterale: 'lateral', laterales: 'lateral', gainage: 'plank|bridge', planche: 'plank', presse: 'press', cuisse: 'leg', cuisses: 'leg', jambe: 'leg', jambes: 'leg', extension: 'extension', marteau: 'hammer', oiseau: 'reverse fly|rear delt', fessier: 'glute|hip', fessiers: 'glute|hip', releve: 'raise', assis: 'seated', debout: 'standing', allonge: 'lying', corde: 'rope', elastique: 'band', abdos: 'crunch|sit-?up', etirement: 'stretch', machine: 'machine|leverage' };
export function searchDb(list, query, muscle) {
  const words = norm(query).split(/[^a-z0-9]+/).filter(w => w.length > 1 && !['de', 'la', 'le', 'les', 'au', 'aux', 'du', 'des', 'un', 'une', 'en'].includes(w));
  const tests = words.map(w => new RegExp(WORDS[w] ? `${WORDS[w]}|${w}` : w));
  const hits = list.filter(e => {
    if (muscle && !e.primaryMuscles.some(m => DB_MUSCLES[m] === muscle)) return false;
    const hay = norm(`${e.name} ${e.equipment} ${e.primaryMuscles.join(' ')} ${e.primaryMuscles.map(m => MUSCLES[DB_MUSCLES[m]]).join(' ')} ${EQUIPMENT[e.equipment] || ''}`);
    return tests.every(t => t.test(hay));
  });
  const ok = hits.filter(e => !isBanned(e.name, e.equipment));
  return { results: ok, hidden: hits.length - ok.length };
}

// ---- Vérification d'un fichier de sauvegarde (il remplace tout : on refuse s'il est abîmé) ----
export function checkBackup(b) {
  if (!b || b.app !== 'fitlight' || b.version !== 1) throw new Error('Ce fichier n’est pas une sauvegarde fitLight.');
  const num = v => v == null || (typeof v === 'number' && isFinite(v));
  const exOk = e => e && typeof e.id === 'string' && typeof e.name === 'string' && Array.isArray(e.primary) && Array.isArray(e.secondary) && [...e.primary, ...e.secondary].every(m => MUSCLES[m]) && num(e.min) && num(e.max) && num(e.start) && num(e.sets) && num(e.rest);
  const ok = Array.isArray(b.sessions) && b.sessions.every(s => isDate(s.id) && (!s.doneOn || isDate(s.doneOn)) && PHASES[s.phase] && Array.isArray(s.entries) && s.entries.length && s.entries.every(e => exOk(e.ex) && Array.isArray(e.sets) && e.sets.every(x => num(x.w) && num(x.r))))
    && b.sessions.every(s => s.warmup == null || (typeof s.warmup.type === 'string' && num(s.warmup.min)))
    && (b.stretch == null || (Array.isArray(b.stretch) && b.stretch.every(isDate)))
    && (b.origin == null || typeof b.origin === 'string')
    && Array.isArray(b.body) && b.body.every(x => isDate(x.id) && ['weight', 'waist', 'chest', 'arm', 'thigh'].every(k => num(x[k])))
    && Array.isArray(b.photos) && b.photos.every(p => typeof p.id === 'string' && isDate(p.date) && ['face', 'profil', 'dos'].includes(p.pose) && /^data:image\/(jpeg|png|webp);base64,/.test(p.data))
    && (b.program == null || [1, 2, 3, 4, 5, 6].every(d => b.program[d] && typeof b.program[d].name === 'string' && Array.isArray(b.program[d].exercises) && b.program[d].exercises.every(exOk)));
  if (!ok) throw new Error('Ce fichier de sauvegarde est incomplet ou abîmé. Rien n’a été changé.');
  return b;
}

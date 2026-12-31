import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/logic.js';
import { PROGRAM, VARIANTS, CALENDAR, STRETCH } from '../js/program.js';

const all = Object.values(PROGRAM).flatMap(d => d.exercises);
const find = id => all.find(e => e.id === id);
const H = (date, w, reps, phase = 'construction', planned = reps.length) => ({ date, phase, planned, sets: reps.map(r => ({ w, r })) });

test('calendrier : début, fin, phases, repos', () => {
  const d = L.dayInfo('2026-12-28');
  assert.deepEqual([d.state, d.week, d.phase, PROGRAM[d.weekday].name], ['train', 1, 'adaptation', 'Tirage A']);
  assert.equal(L.dayInfo('2026-12-27').state, 'before');
  assert.equal(L.dayInfo('2027-01-03').state, 'rest');
  assert.equal(L.endDate(), '2027-04-25');
  assert.equal(L.dayInfo('2027-04-25').week, 17);
  assert.equal(L.dayInfo('2027-04-26').state, 'after');
  assert.equal(Array.from({ length: 17 }, (_, i) => L.phaseOf(i + 1)[0]).join(''), 'aaccccdccccdccccd');
  assert.equal(L.dayInfo('2027-03-29').week, 14); // après le passage à l'heure d'été
});
test('mesures : que des dimanches, rappel jusqu’à la saisie', () => {
  CALENDAR.measures.slice(1).forEach(m => assert.equal(L.weekday(m), 0));
  assert.equal(L.measureDue('2027-01-12', ['2026-12-28']), '2027-01-10');
  assert.equal(L.measureDue('2027-01-12', ['2027-01-11']), null);
  assert.equal(L.measureDue('2027-01-09', ['2026-12-28']), null);
});
test('statuts : sautée, férié sans pénalité, à venir', () => {
  assert.equal(L.dayStatus('2026-12-29', '2027-01-05'), 'missed');
  assert.equal(L.dayStatus('2027-01-01', '2027-01-05'), 'free');
  assert.equal(L.dayStatus('2027-01-06', '2027-01-05'), 'todo');
  assert.equal(L.dayStatus('2026-12-29', '2027-01-05', { status: 'done' }), 'done');
});
test('séries selon la phase ; socle jamais modifié', () => {
  const c = find('v_couche');
  assert.deepEqual(['adaptation', 'construction', 'decharge'].map(p => L.targetSets(c, p)), [2, 4, 2]);
  all.filter(e => e.socle).forEach(e => ['adaptation', 'construction', 'decharge'].forEach(p => assert.equal(L.targetSets(e, p), e.sets)));
  const s = find('me_presse'), g = L.suggest(s, [H('2027-01-06', 40, [12, 12, 12])], 'construction', '2027-01-13');
  assert.deepEqual([g.kind, g.weight], ['socle', 40]);
  assert.equal(L.suggest(s, [H('2027-01-06', 40, [12, 12, 12])], 'decharge', '2027-02-10').weight, 40);
});
test('double progression', () => {
  const c = find('v_couche'), leg = find('s_presse');
  let g = L.suggest(c, [H('2027-01-15', 40, [10, 10, 10, 10])], 'construction', '2027-01-22');
  assert.deepEqual([g.kind, g.weight, g.sets[0].r, g.sets.length], ['raise', 42.5, 6, 4]);
  assert.equal(L.suggest(leg, [H('2027-01-16', 60, [12, 12, 12])], 'construction', '2027-01-23').weight, 65);
  assert.equal(L.suggest(c, [H('2027-01-15', 40, [10, 10, 10, 9])], 'construction', '2027-01-22').weight, 40);
  assert.equal(L.suggest(c, [H('2027-01-15', 40, [10, 10], 'construction', 4)], 'construction', '2027-01-22').weight, 40); // séance incomplète
});
test('décharge : -10 %, puis on repart de la charge normale', () => {
  const c = find('v_couche'), work = H('2027-02-05', 40, [8, 8, 8, 8]);
  assert.equal(L.suggest(c, [work], 'decharge', '2027-02-12').weight, 36);
  assert.equal(L.suggest(c, [work, H('2027-02-12', 36, [6, 6], 'decharge')], 'construction', '2027-02-19').weight, 40);
});
test('plateau après 3 semaines', () => {
  const c = find('v_couche'), h = ['2027-01-15', '2027-01-22', '2027-01-29'].map(d => H(d, 40, [8, 8, 8, 8]));
  assert.ok(L.suggest(c, h, 'construction', '2027-02-05').plateau);
  assert.ok(!L.suggest(c, h, 'construction', '2027-01-30').plateau);
});
test('protection du dos', () => {
  for (const n of ['Barbell Squat', 'Smith Machine Squat', 'Romanian Deadlift', 'Soulevé de terre', 'Squat à la barre']) assert.ok(L.isBanned(n), n);
  for (const n of ['Standing Military Press', 'Goblet Squat', 'Barbell Lunge', 'Développé militaire', 'Farmer’s Walk', 'Squat']) assert.ok(L.loadsSpine(n), n);
  for (const n of ['Leg Press', 'Cable Crossover', 'Plank', 'Curl incliné aux haltères']) assert.ok(!L.loadsSpine(n), n);
  Object.values(VARIANTS).forEach(v => assert.ok(!L.loadsSpine(v.name) && !L.loadsSpine(v.photo.replaceAll('_', ' ')), v.name));
});
test('programme cohérent', () => {
  const ids = [...all.map(e => e.id), ...Object.keys(VARIANTS)];
  assert.equal(new Set(ids).size, ids.length);
  all.forEach(e => { [...e.primary, ...e.secondary].forEach(m => assert.ok(L.MUSCLES[m], m)); e.variants.forEach(v => assert.ok(VARIANTS[v], v)); assert.ok(e.socle || e.variants.length, e.id); });
  assert.deepEqual([1, 2, 3, 4, 5, 6].map(d => PROGRAM[d].exercises.length), [8, 9, 9, 6, 6, 6]);
});
test('jamais le même muscle principal deux jours de suite', () => {
  const group = m => ({ epaules_arriere: 'epaules', coiffe: 'epaules', grand_dorsal: 'dos', milieu_dos: 'dos', bas_dos: 'dos', trapezes: 'dos' })[m] || m;
  const of = d => new Set(PROGRAM[d].exercises.flatMap(e => e.primary.map(group)));
  // Seule exception : l'exercice des omoplates, dans une séance socle qu'on ne modifie pas.
  const omo = PROGRAM[2].exercises.find(e => e.id === 'm_omoplates');
  assert.deepEqual(PROGRAM[2].exercises.filter(e => e.primary.some(m => group(m) === 'dos')), [omo]);
  for (let n = 0; n < 17 * 7 - 1; n++) {
    const [a, b] = [n, n + 1].map(x => L.dayInfo(L.addDays(CALENDAR.start, x)));
    if (a.state !== 'train' || b.state !== 'train') continue;
    const same = [...of(a.slot)].filter(m => of(b.slot).has(m) && !(m === 'dos' && [a.slot, b.slot].includes(2)));
    assert.deepEqual(same, [], a.date);
  }
});
test('séances de base et muscu mélangées dès la semaine 2, semaine 1 inchangée', () => {
  const week = d => [0, 1, 2, 3, 4, 5].map(n => L.slotOf(L.addDays(d, n)));
  assert.deepEqual(week('2026-12-28'), [1, 2, 3, 4, 5, 6]);
  for (const d of ['2027-01-04', '2027-04-19']) {
    assert.deepEqual(week(d), [1, 5, 3, 4, 2, 6]);
    assert.deepEqual(week(d).map(k => PROGRAM[k].exercises.some(e => e.socle)), [true, false, true, false, true, false]);
  }
});
test('souplesse : même travail des deux côtés, durées raisonnables', () => {
  STRETCH.list.forEach(e => {
    assert.ok(e.photo && e.cue && e.sec >= 30 && e.sec <= 60, e.name);
    if (e.side) assert.equal(e.holds.filter(x => x === 'Côté gauche').length, e.holds.filter(x => x === 'Côté droit').length);
  });
  const b = { app: 'fitlight', version: 1, sessions: [], body: [], photos: [] };
  assert.ok(L.checkBackup({ ...b, stretch: ['2026-12-31'] })); assert.throws(() => L.checkBackup({ ...b, stretch: ['x'] }));
});
test('sauvegarde abîmée refusée', () => {
  assert.throws(() => L.checkBackup({}));
  assert.throws(() => L.checkBackup({ app: 'fitlight', version: 1, sessions: [{ id: 'x' }], body: [], photos: [] }));
  assert.ok(L.checkBackup({ app: 'fitlight', version: 1, sessions: [], body: [], photos: [], program: null }));
});

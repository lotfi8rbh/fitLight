import { PROGRAM, VARIANTS, CALENDAR, STRETCH } from './program.js';
import * as L from './logic.js';
import * as db from './db.js';
import { photoUrl, loadDb, downloadAll } from './photos.js';
import { bodyMap } from './body-map.js';
import { drawing } from './drawings.js';

const $ = s => document.querySelector(s);
const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const DAYS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
const POSES = { face: 'Face', profil: 'Profil', dos: 'Dos' };
const FIELDS = { weight: ['Poids', 'kg'], waist: ['Taille (tour de ventre)', 'cm'], chest: ['Poitrine', 'cm'], arm: ['Bras', 'cm'], thigh: ['Cuisse', 'cm'] };

const S = { sessions: [], body: [], photos: [], program: PROGRAM, custom: false, origin: null, stretch: [], hold: 0, sim: null, lastBackup: null,
  cur: null, setIdx: 0, timer: null, progEx: null, editDay: 1, bodyDate: null, cmp: { pose: 'face', a: null, b: null } };
const today = () => S.sim || L.localDate();
const sessionOf = d => S.sessions.find(s => s.id === d);

// ---------- Petits outils d'interface ----------
let toastT;
function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 3800); }
function sheet(html) { const d = $('#sheet'); d.innerHTML = `<div class="sheet-in">${html}</div><button class="btn ghost" data-act="close">Fermer</button>`; if (!d.open) d.showModal(); d.scrollTop = 0; }
const closeSheet = () => $('#sheet').open && $('#sheet').close();
function ask(title, text, yes, danger) {
  const d = $('#confirm');
  d.innerHTML = `<h2>${h(title)}</h2><p>${h(text)}</p><button class="btn ${danger ? 'danger' : ''}" value="1">${h(yes)}</button><button class="btn ghost" value="0" autofocus>Annuler</button>`;
  d.returnValue = '';
  d.showModal();
  return new Promise(ok => {
    d.onclick = e => { const b = e.target.closest('button'); if (b) d.close(b.value); };
    d.onclose = () => ok(d.returnValue === '1');
  });
}
const urls = [];
const blobUrl = b => { const u = URL.createObjectURL(b); urls.push(u); return u; };
const muscleNames = l => l.map(m => L.MUSCLES[m]).join(', ');
const chips = ex => `<div class="chips">${ex.primary.map(m => `<span class="chip main">${L.MUSCLES[m]}</span>`).join('')}${ex.secondary.map(m => `<span class="chip">${L.MUSCLES[m]}</span>`).join('')}</div>`;
const top = (title, sub = '', back = '') => `${back ? `<a class="back" href="#/${back}">‹ Retour</a>` : ''}<header class="top"><h1>${title}</h1>${sub ? `<p class="sub">${sub}</p>` : ''}</header>`;
const phasePill = p => `<span class="pill ${p}">${L.PHASES[p].name}</span>`;
// Origine des exercices socle : choisie dans l'appli, gardée seulement dans le téléphone.
const ORIGINS = ['Kiné', 'Coach', 'Moi'];
const socleTag = () => `<span class="tag base">${h(!S.origin || S.origin === 'Moi' ? 'base' : S.origin.toLowerCase())}</span>`;
const isBase = d => S.program[d].exercises.some(e => e.socle);
// Les jours de base : seuls les exercices socle font la séance, les ajouts sont un bonus facultatif.
const mainOf = l => (l.some(e => e.socle) ? l.filter(e => e.socle) : l);
const bonusOf = l => (l.some(e => e.socle) ? l.filter(e => !e.socle) : []);
const thumb = ex => `<span class="thumb">${ex.photo ? `<img loading="lazy" src="${photoUrl(ex.photo, 0)}" crossorigin="anonymous" alt="">` : drawing(ex.id, 1)}</span>`;
const exLine = (ex, info) => `<li>${thumb(ex)}<div><b>${h(ex.name)}</b><span class="muted">${info}</span></div></li>`;
const sugFor = (ex, phase, skipId) => L.suggest(ex, L.historyOf(S.sessions, ex.id, today(), skipId), phase, today());

function dayMuscles(exs) {
  const p = [...new Set(exs.flatMap(e => e.primary))];
  return [p, [...new Set(exs.flatMap(e => e.secondary))].filter(m => !p.includes(m))];
}
const mapCard = exs => { const [p, s] = dayMuscles(exs); return `<section class="card"><h2>Muscles du jour</h2>${bodyMap(p, s)}
  <p class="legend"><i class="dot m1"></i>Principal : ${muscleNames(p) || 'aucun'}</p>${s.length ? `<p class="legend muted"><i class="dot m2"></i>Secondaire : ${muscleNames(s)}</p>` : ''}</section>`; };

// ---------- Séance du jour ----------
function notices(t) {
  const act = S.sessions.find(x => x.status === 'active' && x.id !== t && L.diffDays(x.doneOn, t) <= 7);
  if (act) return `<a class="line" href="#/seance/${act.id}"><b>Séance en cours : ${h(act.name)}</b><span>Reprendre ›</span></a>`;
  if (L.measureDue(t, [...S.body.map(b => b.id), ...S.photos.map(p => p.date)])) return '<a class="line" href="#/corps"><b>Mesures et photos à faire</b><span>Ouvrir ›</span></a>';
  const done = S.sessions.some(x => x.status === 'done' && L.diffDays(x.doneOn, t) >= 14);
  if (done && (!S.lastBackup || L.diffDays(S.lastBackup, L.localDate()) >= 14)) return '<a class="line" href="#/reglages"><b>Pense à sauvegarder tes données</b><span>Ouvrir ›</span></a>';
  return '';
}
function startBtn(d, s) {
  if (!s) return `<button class="btn xl" data-act="start" data-d="${d}">▶ Commencer la séance</button>`;
  return s.status === 'active' ? `<a class="btn xl" href="#/seance/${d}">▶ Reprendre la séance</a>` : '<p class="big ok">✓ Séance faite</p>';
}
function exList(d, s) {
  const i = L.dayInfo(d), l = S.program[i.slot].exercises;
  if (s) return `<ol class="list">${s.entries.map(e => exLine(e.ex, e.sets.filter(y => y.done).map(y => setLabel(e.ex, y)).join(' · ') || L.targetText(e.ex, e.sets.length))).join('')}</ol>`;
  const bonus = bonusOf(l);
  return `<ol class="list">${mainOf(l).map(e => { const g = sugFor(e, i.phase); return exLine(e, `${L.targetText(e, L.targetSets(e, i.phase))}${g.weight ? `, ${L.kg(g.weight)} kg` : ''}`); }).join('')}</ol>${bonus.length ? `<p class="muted pad">Bonus à la fin, si tu veux : ${h(bonus.map(e => e.name).join(', '))}.</p>` : ''}`;
}
const allPrograms = '<a class="btn ghost" href="#/programme">Voir toutes mes séances</a>';
function viewToday() {
  const t = today(), i = L.dayInfo(t), s = sessionOf(t), date = cap(L.fmt(t));
  if (i.state === 'before') return top('Bientôt le départ', date) + `<p class="big">Ton programme commence ${i.daysLeft === 1 ? 'demain' : `dans ${i.daysLeft} jours`}.</p>${allPrograms}`;
  if (i.state === 'after') return top('Programme terminé', date) + '<p class="big">17 semaines, bravo.</p><a class="btn" href="#/corps">Voir mon avant / après</a>';
  if (i.state === 'rest') return top('Repos', `${date}, semaine ${i.week}`) + `${notices(t)}<section class="card"><p class="big">Marche 30 à 45 min</p><p>Pas de musculation aujourd’hui.</p></section>${stretchCard()}${allPrograms}`;
  const d = S.program[i.slot];
  return top(h(s?.name || d.name), `semaine ${i.week}, ${L.PHASES[i.phase].name.toLowerCase()}`)
    + `<p class="focus">${isBase(i.slot) ? socleTag() : ''}${h(cap(d.focus))}</p>${i.holiday && !s ? '<p class="muted">Jour férié : tu peux sauter cette séance.</p>' : ''}${startBtn(t, s)}${notices(t)}${exList(t, s)}${stretchCard()}${allPrograms}`;
}

// ---------- Programme : les séances de la semaine ----------
function weekStart() {
  const i = L.dayInfo(today());
  return L.addDays(CALENDAR.start, ((i.week || (i.state === 'after' ? CALENDAR.weeks : 1)) - 1) * 7);
}
// Les séances dans l'ordre des jours de la semaine affichée.
const slots = () => [0, 1, 2, 3, 4, 5].map(n => L.slotOf(L.addDays(weekStart(), n)));
const slotDay = k => DAYS[slots().indexOf(k) + 1];
function viewProgram() {
  const a = weekStart(), t = today(), w = L.dayInfo(a);
  const row = k => {
    const d = L.addDays(a, k - 1), n = L.slotOf(d), p = S.program[n], st = L.dayStatus(d, t, sessionOf(d)), x = mainOf(p.exercises);
    return `<a class="sess ${d === t ? 'now' : ''}" href="#/jour/${d}">${x[0] ? thumb(x.find(y => y.photo) || x[0]) : '<span class="thumb"></span>'}<div><b>${DAYS[k]}${d === t ? ', aujourd’hui' : ''}</b><span>${h(cap(p.focus))}</span><span class="muted">${isBase(n) ? socleTag() : ''}${h(p.name)}, ${x.length} exercices</span></div><i class="${st}">${st === 'done' ? '✓' : '›'}</i></a>`;
  };
  return top('Mon programme', `semaine ${w.week} sur ${CALENDAR.weeks}`) + `<p>Touche une séance pour l’ouvrir.</p>${[1, 2, 3, 4, 5, 6].map(row).join('')}${stretchCard()}<p class="muted pad">Dimanche : repos, marche de 30 à 45 min.</p>`;
}
function viewDay(d) {
  if (!L.isDate(d)) return viewProgram();
  const i = L.dayInfo(d), s = sessionOf(d), st = L.dayStatus(d, today(), s), back = d >= weekStart() && d <= L.addDays(weekStart(), 6) ? 'programme' : 'calendrier';
  if (i.state !== 'train') return top(i.state === 'rest' ? 'Repos' : 'Hors programme', cap(L.fmt(d)), back) + (i.state === 'rest' ? '<p class="big">Marche 30 à 45 min</p>' : '') + (i.measure ? '<p class="muted pad">Jour de mesures et de photos.</p>' : '');
  const p = S.program[i.slot], can = s || d <= L.addDays(weekStart(), 6);
  let x = top(h(s?.name || p.name), `${cap(L.fmt(d))}, semaine ${i.week}`, back) + `<p class="focus">${isBase(i.slot) ? socleTag() : ''}${h(cap(p.focus))}</p>${can ? startBtn(d, s) : ''}`;
  if (st === 'missed') x += '<p class="muted">Séance sautée : tu peux la rattraper.</p>';
  if (i.holiday) x += '<p class="muted">Jour férié : tu peux la sauter sans pénalité.</p>';
  if (s?.warmup?.min) x += `<p>Échauffement : ${h(s.warmup.type.toLowerCase())}, ${L.kg(s.warmup.min)} min</p>`;
  x += exList(d, s) + mapCard(s ? s.entries.map(e => e.ex) : mainOf(p.exercises));
  if (s) x += `${s.status === 'done' ? `<a class="btn ghost" href="#/seance/${d}">Corriger cette séance</a>` : ''}<button class="btn ghost" data-act="del-session" data-d="${d}">Supprimer cette séance</button>`;
  return x;
}
const viewMore = () => top('Suivi') + [['calendrier', 'Calendrier', 'Les 17 semaines'], ['progression', 'Progression', 'Mes charges et mes records'], ['corps', 'Corps', 'Poids, mesures, photos'], ['reglages', 'Réglages', 'Programme, photos, sauvegarde']]
  .map(([k, n, t]) => `<a class="menu" href="#/${k}"><div><b>${n}</b><span class="muted">${t}</span></div><i>›</i></a>`).join('') + '<button class="menu" data-act="glossary"><div><b>Les mots expliqués</b><span class="muted">Série, charge, décharge…</span></div><i>›</i></button>';

// ---------- Souplesse : une routine à part ----------
const stretchCount = () => { const a = L.addDays(today(), -((L.weekday(today()) + 6) % 7)); return S.stretch.filter(d => d >= a && d <= today()).length; };
const stretchMin = Math.ceil(STRETCH.list.reduce((n, e) => n + e.holds.length * (e.sec + 8), 0) / 60);
const stretchGoal = () => `${stretchCount()} fois cette semaine, vise ${STRETCH.goal}`;
const stretchCard = () => `<a class="sess" href="#/souplesse">${thumb(STRETCH.list.at(-1))}<div><b>Souplesse</b><span>${stretchMin} min, quand tu veux</span><span class="muted">${stretchGoal()}</span></div><i class="${S.stretch.includes(today()) ? 'done' : ''}">${S.stretch.includes(today()) ? '✓' : '›'}</i></a>`;
const holdText = e => (e.side ? `${e.holds.length / 2 > 1 ? `${e.holds.length / 2} x ` : ''}${e.sec} s par côté` : `${e.holds.length > 1 ? `${e.holds.length} x ` : ''}${e.sec} s`);
function viewStretch() {
  return top('Souplesse', `${stretchMin} min, ${stretchGoal()}`, 'programme')
    + `<a class="btn xl" href="#/etirement/1">▶ Commencer</a>${S.stretch.includes(today()) ? '<p class="big ok">✓ Fait aujourd’hui</p>' : ''}
    <p>Après la muscu, le soir ou un jour de repos, le corps chaud. Ça doit tirer, jamais faire mal.</p>
    <ol class="list">${STRETCH.list.map(e => `<li>${thumb(e)}<div><b>${h(e.name)}</b><span class="muted">${holdText(e)}</span></div></li>`).join('')}</ol>
    <p class="muted pad">Si quelqu’un te suit pour ton dos, montre-lui cette liste avant de commencer. Arrête en cas de douleur vive ou de fourmillements.</p>`;
}
const stretchAt = () => +location.hash.split('/')[2] - 1;
function viewHold(arg) {
  const k = +arg - 1, e = STRETCH.list[k], n = STRETCH.list.length;
  if (!e) return viewStretch();
  return `<header class="sbar"><a class="quit" href="#/souplesse">‹ Quitter</a><b class="count">Étirement ${k + 1} sur ${n}</b></header>
  <section class="exo">${photosHtml(e)}<h1>${h(e.name)}</h1><p class="goal"><b>${holdText(e)}</b></p><p>${h(e.cue)}</p>
  <div class="row2">${k ? `<a class="btn ghost" href="#/etirement/${k}">Précédent</a>` : '<span></span>'}${k < n - 1 ? `<a class="btn ghost" href="#/etirement/${k + 2}">Suivant</a>` : ''}</div></section><div class="dock"><div id="timer"></div><div id="main"></div></div>`;
}
function drawHold() {
  const k = stretchAt(), e = STRETCH.list[k], el = $('#main');
  if (!e || !el) return;
  const label = e.holds[S.hold] || (e.holds.length > 1 ? `Fois ${S.hold + 1} sur ${e.holds.length}` : '');
  el.innerHTML = S.timer?.st ? `<p class="big hold">${label || 'Tiens et respire'}</p>`
    : S.hold < e.holds.length ? `<button class="btn xl" data-act="hold">▶ ${label ? `${label}, ` : 'Tenir '}${e.sec} s</button>`
      : k < STRETCH.list.length - 1 ? `<a class="btn xl ok" href="#/etirement/${k + 2}">Étirement suivant</a>` : '<button class="btn xl ok" data-act="stretch-end">Terminer</button>';
}
async function endStretch() {
  const d = today();
  if (!S.stretch.includes(d)) { S.stretch = [...S.stretch, d].sort(); await db.put('settings', { id: 'stretch', value: S.stretch }); }
  go('souplesse'); toast('Souplesse faite, bravo !');
}

// ---------- Séance ----------
async function start(d) {
  if (sessionOf(d)) return go(`seance/${d}`);
  const i = L.dayInfo(d);
  if (i.state !== 'train') return;
  const day = S.program[i.slot];
  if (!day.exercises.length) return toast('Cette séance est vide. Ajoute des exercices dans les Réglages.');
  const s = { id: d, name: day.name, week: i.week, phase: i.phase, status: 'active', doneOn: today(), idx: 0, entries: mainOf(day.exercises).map(e => newEntry(e, i.phase, d)) };
  await db.put('sessions', s);
  S.sessions.push(s);
  navigator.storage?.persist?.().catch(() => {});
  go(`seance/${d}`);
}
function newEntry(ex, phase, id) {
  const { sets, ...sug } = sugFor(ex, phase, id);
  return { ex: structuredClone(ex), sug, sets: sets.map(x => ({ ...x, done: false })) };
}
const WARM = ['Footing', 'Marche rapide', 'Vélo', 'Rameur', 'Autre'];
const saveCur = () => db.put('sessions', S.cur);
const entry = () => S.cur.entries[S.cur.idx];
const nextUndone = e => e.sets.findIndex(x => !x.done);

function photosHtml(ex) {
  const pic = n => (ex.photo ? `<img src="${photoUrl(ex.photo, n)}" crossorigin="anonymous" alt="">` : drawing(ex.id, n));
  if (!pic(0)) return '';
  return `<button class="shots" data-act="shot" aria-label="Photos de l’exercice, départ et arrivée. Touche pour arrêter sur une photo.">${['Départ', 'Arrivée'].map((l, n) => `<span class="shot">${pic(n)}<em>${l}</em></span>`).join('')}</button>`;
}
function viewSession(d) {
  const s = sessionOf(d);
  if (!s) { go(''); return ''; }
  if (S.cur !== s) S.cur = s;
  s.idx = Math.min(Math.max(s.idx || 0, 0), s.entries.length - 1);
  const e = entry(), ex = e.ex, n = s.entries.length, u = nextUndone(e), g = e.sug;
  S.setIdx = u < 0 ? e.sets.length - 1 : u;
  return `<header class="sbar"><a class="quit" href="#/">‹ Quitter</a><b class="count">Exercice ${s.idx + 1} sur ${n}</b></header>
  <div class="dots">${s.entries.map((x, k) => `<button data-act="goto" data-k="${k}" aria-label="Exercice ${k + 1}" class="${k === s.idx ? 'cur' : ''} ${nextUndone(x) < 0 ? 'full' : x.sets.some(y => y.done) ? 'part' : ''}"></button>`).join('')}</div>
  <section class="exo">${photosHtml(ex)}
    <h1>${h(ex.name)}</h1>
    <p class="goal"><b>${L.targetText(ex, e.sets.length)}</b> <span class="sug ${g.kind}">${h(g.text)}</span></p>
    ${g.plateau ? '<p class="warn">Même charge depuis 3 semaines : essaie une variante.</p>' : ''}
    <div id="sets"></div>
    <details class="card"><summary>Aide</summary><p>${h(ex.cue)}</p>${g.help ? `<p>${h(g.help)}</p>` : ''}${ex.hint ? `<p>Charge : ${h(ex.hint)}.</p>` : ''}<p>Repos entre les séries : ${ex.rest} s.</p><p>Effort : ${ex.socle ? 'comme d’habitude, sans forcer' : L.PHASES[s.phase].rir}.</p>${chips(ex)}
      ${ex.socle ? '' : ex.variants.length || e.origin ? '<button class="btn ghost" data-act="variants">Remplacer par une variante</button>' : ''}</details>
    ${s.idx ? '' : `<details class="card" ${s.warmup ? 'open' : ''}><summary>Noter mon échauffement</summary><div class="row2"><label class="field">Type<select data-ch="warm-type">${WARM.map(w => `<option ${s.warmup?.type === w ? 'selected' : ''}>${w}</option>`).join('')}</select></label><label class="field">Minutes<input data-ch="warm-min" type="text" inputmode="numeric" autocomplete="off" placeholder="10" value="${s.warmup?.min ?? ''}"></label></div></details>`}
    <div class="row2">${s.idx ? `<button class="btn ghost" data-act="goto" data-k="${s.idx - 1}">Précédent</button>` : '<span></span>'}<button class="btn ghost" data-act="${s.idx < n - 1 ? 'goto' : 'finish'}" data-k="${s.idx + 1}">${s.idx < n - 1 ? 'Suivant' : 'Terminer'}</button></div>
  </section><div class="dock"><div id="timer"></div><div id="main"></div></div>`;
}
const bonusLeft = () => { const k = L.dayInfo(S.cur.id).slot, have = S.cur.entries.map(e => (e.origin || e.ex).id); return S.cur.status === 'active' && S.cur.entries.some(e => e.ex.socle) ? bonusOf(S.program[k].exercises).filter(e => !have.includes(e.id)) : []; };
async function addBonus() {
  const k = S.cur.entries.length;
  S.cur.entries.push(...bonusLeft().map(e => newEntry(e, S.cur.phase, S.cur.id)));
  S.cur.idx = k; await saveCur(); render();
}
const setLabel = (ex, x) => `${x.w ? `${L.kg(x.w)} kg` : x.w === 0 ? (ex.body ? 'corps' : '0 kg') : '? kg'} x ${x.r ?? '?'}${ex.unit === 's' ? ' s' : ''}`;
function drawSets() {
  const e = entry(), ex = e.ex, unit = ex.unit === 's' ? 'secondes' : ex.unit === 'tours' ? 'rép. par tour' : 'répétitions';
  const step = (f, v, label, by) => `<div class="step"><label for="i-${f}">${label}</label><div><button data-act="step" data-f="${f}" data-by="-${by}" aria-label="Moins">−</button><input id="i-${f}" data-f="${f}" type="text" inputmode="decimal" autocomplete="off" value="${v == null ? '' : L.kg(v)}" placeholder="?"><button data-act="step" data-f="${f}" data-by="${by}" aria-label="Plus">+</button></div></div>`;
  const x = e.sets[S.setIdx], word = ex.unit === 'tours' ? 'Tour' : 'Série';
  $('#sets').innerHTML = `<div class="set on ${x.done ? 'done' : ''}"><p><b>${word} ${S.setIdx + 1} sur ${e.sets.length}</b>${x.done ? '<button class="link" data-act="undo">Annuler</button>' : ''}</p><div class="steps">${step('w', x.w, ex.body ? 'kg ajoutés' : 'charge (kg)', 1)}${step('r', x.r, unit, ex.unit === 's' ? 5 : 1)}</div></div>
    <div class="pills">${e.sets.map((y, k) => `<button class="set ${y.done ? 'done' : ''} ${k === S.setIdx ? 'cur' : ''}" data-act="pick" data-k="${k}" aria-label="${word} ${k + 1}, ${y.done ? 'faite' : 'à faire'}"><b>${y.done ? '✓' : k + 1}</b><span>${setLabel(ex, y)}</span></button>`).join('')}</div>`;
  const last = S.cur.idx === S.cur.entries.length - 1, bonus = last ? bonusLeft().length : 0;
  $('#main').innerHTML = nextUndone(e) < 0
    ? `<button class="btn xl ok" data-act="${last ? 'finish' : 'goto'}" data-k="${S.cur.idx + 1}">${last ? 'Terminer la séance' : 'Exercice suivant'}</button>${bonus ? `<button class="btn ghost" data-act="bonus">Faire le bonus (${bonus} exercices)</button>` : ''}`
    : `<button class="btn xl" data-act="done-set">Série faite</button>`;
  const dot = document.querySelectorAll('.dots button')[S.cur.idx];
  dot?.classList.toggle('full', nextUndone(e) < 0); dot?.classList.toggle('part', nextUndone(e) >= 0 && e.sets.some(y => y.done));
}
function setVal(f, v) {
  const e = entry(), cur = e.sets[S.setIdx];
  cur[f] = v;
  if (f === 'w') e.sets.forEach((x, k) => { if (k > S.setIdx && !x.done) x.w = v; }); // la charge suit sur les séries suivantes
  saveCur();
}
const parse = (t, f) => { const v = parseFloat(String(t).replace(',', '.')); return isFinite(v) && v >= 0 ? Math.min(f === 'r' ? Math.round(v) : Math.round(v * 100) / 100, 999) : null; };

async function finish() {
  const s = S.cur, done = s.entries.flatMap(e => e.sets.filter(x => x.done)).length, all = s.entries.flatMap(e => e.sets).length;
  if (!done) { if (await ask('Aucune série notée', 'Veux-tu abandonner cette séance ? Elle redeviendra « à faire ».', 'Abandonner', true)) await removeSession(s.id); return; }
  if (done < all && !await ask('Terminer maintenant ?', `Il reste ${all - done} série${all - done > 1 ? 's' : ''} non faite${all - done > 1 ? 's' : ''}. Ce que tu as noté est gardé.`, 'Terminer')) return;
  const prs = s.entries.filter(e => {
    const before = L.records(L.historyOf(S.sessions, e.ex.id, s.doneOn, s.id)).weight;
    return before && Math.max(0, ...e.sets.filter(x => x.done).map(x => x.w ?? 0)) > before.w;
  });
  s.status = 'done';
  await saveCur();
  stopTimer();
  await new Promise(ok => { addEventListener('hashchange', ok, { once: true }); go(''); }); // changer d'écran ferme les fenêtres : on attend
  sheet(`<h2>Séance terminée</h2><p class="big ok">${done} série${done > 1 ? 's' : ''} faite${done > 1 ? 's' : ''}</p>${prs.length ? `<p><b>Nouveau record de charge :</b></p><ul>${prs.map(e => `<li>${h(e.ex.name)} : ${L.kg(Math.max(...e.sets.filter(x => x.done).map(x => x.w ?? 0)))} kg</li>`).join('')}</ul>` : ''}<p>Bois, mange des protéines (viande, œufs, poisson, légumes secs), dors bien.</p>`);
}
async function removeSession(id) { await db.del('sessions', id); S.sessions = S.sessions.filter(x => x.id !== id); stopTimer(); location.hash.startsWith('#/seance') ? go('') : render(); }

function variantsSheet() {
  const e = entry();
  if (e.sets.some(x => x.done)) return toast('Tu as déjà noté une série ici. Annule-la d’abord pour changer d’exercice.');
  const base = e.origin || e.ex;
  const opts = base.variants.map(v => VARIANTS[v]).filter(v => v && v.id !== e.ex.id && !L.isBanned(v.name));
  sheet(`<h2>Remplacer pour aujourd’hui</h2><p class="muted">Si la machine est prise, ou si le mouvement te gêne. Ton programme ne change pas.</p>
    ${e.origin ? `<button class="opt" data-act="swap" data-v=""><b>${h(base.name)}</b><span>Revenir à l’exercice prévu</span></button>` : ''}
    ${opts.map(v => `<button class="opt" data-act="swap" data-v="${v.id}"><b>${h(v.name)}</b><span>${muscleNames(v.primary)}</span></button>`).join('')}`);
}
async function swap(vid) {
  const old = entry(), base = old.origin || old.ex, v = VARIANTS[vid];
  let ne;
  if (!v) ne = newEntry(base, S.cur.phase, S.cur.id);
  else {
    const ex = { ...base, ...v, start: null, hint: '', cue: 'Regarde les deux photos : départ, puis arrivée. Mouvement lent et contrôlé.', side: '', unit: 'reps', socle: false, variants: base.variants };
    if (base.unit === 's') { ex.min = 8; ex.max = 12; }
    ne = { ...newEntry(ex, S.cur.phase, S.cur.id), origin: base };
  }
  S.cur.entries[S.cur.idx] = ne;
  await saveCur(); closeSheet(); render();
}

// ---------- Minuteur de repos ----------
let audio, tick, wake;
function beep() {
  try { [0, .25, .5].forEach(t => { const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = 880; g.gain.value = .25; o.connect(g).connect(audio.destination); o.start(audio.currentTime + t); o.stop(audio.currentTime + t + .14); }); } catch { /* son indisponible */ }
}
function startTimer(sec, st = false) {
  if (!sec) return;
  try { audio ||= new AudioContext(); audio.resume(); } catch { /* son indisponible */ }
  S.timer = { end: Date.now() + sec * 1000, total: sec, st }; keepTimer();
}
function keepTimer() { localStorage.setItem('fitlight-timer', JSON.stringify(S.timer)); clearInterval(tick); tick = setInterval(drawTimer, 250); drawTimer(); }
function stopTimer() { const st = S.timer?.st; S.timer = null; clearInterval(tick); localStorage.removeItem('fitlight-timer'); const el = $('#timer'); if (el) el.innerHTML = ''; if (st) { S.hold++; drawHold(); } }
function drawTimer() {
  if (!S.timer) return;
  const left = Math.ceil((S.timer.end - Date.now()) / 1000), el = $('#timer');
  if (left <= 0) {
    const late = left < -5; // l'écran était éteint : on prévient quand même au retour
    navigator.vibrate?.([400, 150, 400, 150, 600]); if (!late) beep();
    const st = S.timer.st; stopTimer(); if (!st) toast('Repos terminé, à toi !'); return;
  }
  if (!el) return;
  if (!el.firstChild) el.innerHTML = `<div class="timer"><div class="bar"><i></i></div><b></b>${S.timer.st ? '' : '<button data-act="plus">+15 s</button>'}<button data-act="skip">Passer</button></div>`;
  el.querySelector('b').textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  el.querySelector('i').style.width = `${Math.min(100, left / S.timer.total * 100)}%`;
}
async function keepAwake(on) {
  try {
    if (on && !wake && document.visibilityState === 'visible') { wake = await navigator.wakeLock?.request('screen'); wake?.addEventListener('release', () => { wake = null; }); }
    if (!on && wake) { await wake.release(); wake = null; }
  } catch { wake = null; }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  if (/^#\/(seance|etirement)/.test(location.hash)) keepAwake(true);
  drawTimer();
  if (S.shown !== today() && !/^#\/(seance|etirement)/.test(location.hash) && !$('#sheet').open) render(); // minuit est passé
});

// ---------- Calendrier ----------
const STATUS = { done: 'faite', active: 'en cours', missed: 'sautée', free: 'férié, sans pénalité', todo: 'à venir', today: 'aujourd’hui', rest: 'repos' };
const MARK = { done: '✓', active: '…', missed: '✕', free: 'F', todo: '', today: '', rest: '·' };
function viewCalendar() {
  const t = today(), now = L.dayInfo(t).week;
  const count = { done: 0, missed: 0 };
  const weeks = Array.from({ length: CALENDAR.weeks }, (_, w) => {
    const a = L.addDays(CALENDAR.start, w * 7), ph = L.phaseOf(w + 1), o = { day: 'numeric', month: 'short' };
    const days = Array.from({ length: 7 }, (_, k) => {
      const d = L.addDays(a, k), st = L.dayStatus(d, t, sessionOf(d)), i = L.dayInfo(d);
      if (st in count) count[st]++;
      return `<a class="day ${st} ${d === t ? 'now' : ''}" href="#/jour/${d}" data-d="${d}" aria-label="${L.fmt(d)}, ${STATUS[st]}${i.measure ? ', mesures' : ''}"><span>${+d.slice(8)}</span><b>${MARK[st]}</b>${i.measure ? '<i></i>' : ''}</a>`;
    }).join('');
    return `<section class="week ${now === w + 1 ? 'now' : ''}" id="w${w + 1}"><p><b>S${w + 1}</b><span class="muted">${L.fmt(a, o)} au ${L.fmt(L.addDays(a, 6), o)}</span>${phasePill(ph)}</p><div class="days">${days}</div></section>`;
  }).join('');
  return top('Calendrier', `${count.done} faite${count.done > 1 ? 's' : ''}, ${count.missed} sautée${count.missed > 1 ? 's' : ''}`, 'suivi') + `<p class="key">${[['done', '✓', 'faite'], ['missed', '✕', 'sautée'], ['free', 'F', 'férié'], ['todo', '', 'à venir'], ['mes', '', 'mesures']].map(([c, m, t]) => `<span class="kk"><span class="k ${c}">${m}</span>${t}</span>`).join(' ')}</p>
  <div class="days heads">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(x => `<span>${x}</span>`).join('')}</div>${weeks}`;
}

// ---------- Progression ----------
function lineChart(pts, unit, title) {
  const W = 340, H = 150, l = 36, r = 12, t = 12, b = 24, vals = pts.map(p => p.v);
  let lo = Math.min(...vals), hi = Math.max(...vals);
  if (hi - lo < 2) { lo = Math.max(0, lo - 1); hi = lo + 2; }
  const span = L.diffDays(pts[0].date, pts.at(-1).date) || 1;
  const X = p => pts.length === 1 ? (l + W - r) / 2 : l + 6 + L.diffDays(pts[0].date, p.date) / span * (W - l - r - 12), Y = v => t + (hi - v) / (hi - lo) * (H - t - b);
  const o = { day: 'numeric', month: 'short' };
  return `<figure class="chart"><figcaption>${title}</figcaption><p class="tip muted">Touche un point pour voir le détail.</p><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${title}, valeurs dans le tableau plus bas">
    ${[lo, (lo + hi) / 2, hi].map(v => `<line x1="${l}" x2="${W - r}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${l - 6}" y="${Y(v) + 4}" text-anchor="end">${L.kg(Math.round(v * 10) / 10)}</text>`).join('')}
    <polyline points="${pts.map(p => `${X(p)},${Y(p.v)}`).join(' ')}"/>
    ${pts.map(p => `<circle class="pt ${p.phase === 'decharge' ? 'off' : ''}" cx="${X(p)}" cy="${Y(p.v)}" r="4.5"/><circle class="hit" cx="${X(p)}" cy="${Y(p.v)}" r="15" data-act="tip" data-t="${L.fmt(p.date, o)} : ${L.kg(Math.round(p.v * 10) / 10)} ${unit}${p.phase === 'decharge' ? ' (décharge)' : ''}"/>`).join('')}
    <text x="${l}" y="${H - 5}">${L.fmt(pts[0].date, o)}</text>${pts.length > 1 ? `<text x="${W - r}" y="${H - 5}" text-anchor="end">${L.fmt(pts.at(-1).date, o)}</text>` : ''}</svg></figure>`;
}
function viewProgress() {
  const known = new Map(), groups = [];
  for (const k of slots()) { groups.push([`${slotDay(k)} : ${S.program[k].name}`, S.program[k].exercises]); S.program[k].exercises.forEach(e => known.set(e.id, e)); }
  const others = [];
  S.sessions.forEach(s => s.entries.forEach(e => { if (!known.has(e.ex.id) && e.sets.some(x => x.done)) { known.set(e.ex.id, e.ex); others.push(e.ex); } }));
  if (others.length) groups.push(['Variantes et anciens exercices', others]);
  if (!known.has(S.progEx)) {
    const recent = [...S.sessions].sort((a, b) => a.doneOn.localeCompare(b.doneOn)).at(-1)?.entries.find(e => e.sets.some(x => x.done));
    S.progEx = known.has(recent?.ex.id) ? recent.ex.id : known.keys().next().value;
  }
  const ex = known.get(S.progEx);
  let x = top('Progression', '', 'suivi') + `<label class="field">Exercice<select data-ch="prog">${groups.map(([n, l]) => `<optgroup label="${h(n)}">${l.map(e => `<option value="${h(e.id)}" ${e.id === S.progEx ? 'selected' : ''}>${h(e.name)}</option>`).join('')}</optgroup>`).join('')}</select></label>`;
  if (!ex) return x + '<p class="card">Ton programme est vide.</p>';
  const hist = L.historyOf(S.sessions, ex.id, today()), g = sugFor(ex, L.dayInfo(today()).phase || 'construction'), rec = L.records(hist);
  x += `<section class="card sug ${g.kind}"><b>${h(g.text)}</b>${g.help ? `<p>${h(g.help)}</p>` : ''}${ex.socle ? '<p class="muted">Exercice socle : l’appli ne propose jamais d’augmenter. C’est toi qui décides.</p>' : ''}${g.plateau ? '<p class="warn">Plateau : même charge depuis 3 semaines.</p>' : ''}</section>`;
  if (!hist.length) return x + '<section class="card"><p>Pas encore de données. La courbe apparaîtra après ta première séance avec cet exercice.</p></section>';
  const u = ex.unit === 's' ? 'secondes' : 'répétitions', us = ex.unit === 's' ? 's' : 'rép.';
  x += `<section class="tiles"><div><span>Record de charge</span><b>${rec.weight ? `${L.kg(rec.weight.w)} kg` : 'aucun'}</b><small>${rec.weight ? `x ${rec.weight.r} ${us}, le ${L.fmt(rec.weight.date, { day: 'numeric', month: 'short' })}` : 'poids du corps'}</small></div><div><span>Record de ${u}</span><b>${rec.reps ? rec.reps.r : 'aucun'}</b><small>${rec.reps ? `à ${L.kg(rec.reps.w)} kg, le ${L.fmt(rec.reps.date, { day: 'numeric', month: 'short' })}` : ''}</small></div></section>`;
  const avg = hist.map(p => { const r = p.sets.filter(s => s.r != null); return { ...p, v: r.length ? r.reduce((m, s) => m + s.r, 0) / r.length : null }; }).filter(p => p.v != null);
  x += `<section class="card">${lineChart(hist.map(p => ({ ...p, v: L.topWeight(p) })), 'kg', 'Charge (kg)')}${avg.length ? lineChart(avg, us, `${cap(u)} par série, en moyenne`) : ''}${hist.some(p => p.phase === 'decharge') ? '<p class="muted">Rond vide : semaine de décharge, la baisse est voulue.</p>' : ''}</section>`;
  x += `<section class="card"><h2>Détail</h2><table><thead><tr><th>Date</th><th>Séries</th></tr></thead><tbody>${[...hist].reverse().map(p => `<tr><td>${L.fmt(p.date, { day: 'numeric', month: 'short' })}</td><td>${p.sets.map(s => setLabel(ex, s)).join('<br>')}</td></tr>`).join('')}</tbody></table></section>`;
  return x;
}

// ---------- Corps ----------
function viewBody() {
  const t = today(), d = S.bodyDate || t, cur = S.body.find(b => b.id === d) || {};
  const due = L.measureDue(t, [...S.body.map(b => b.id), ...S.photos.map(p => p.date)]), next = L.nextMeasure(t);
  let x = top('Corps', due ? 'Mesures et photos à faire' : next ? `Prochaines mesures : ${L.fmt(next)}` : '', 'suivi');
  if (due) x += `<section class="card note"><b>C’est le moment</b><span>Le matin, à jeun, même lumière, même distance. Mètre ruban à plat, sans serrer.</span></section>`;
  x += `<section class="card"><label class="field">Date<input type="date" data-ch="bodydate" value="${d}" max="${t}"></label>
    <form id="bodyform">${Object.entries(FIELDS).map(([k, [n, u]]) => `<label class="field inline"><span>${n}</span><span><input name="${k}" type="text" inputmode="decimal" autocomplete="off" value="${cur[k] == null ? '' : L.kg(cur[k])}" placeholder="–"> ${u}</span></label>`).join('')}<button class="btn">Enregistrer les mesures</button></form></section>`;
  const pic = (date, pose) => S.photos.find(p => p.id === `${date}_${pose}`);
  x += `<section class="card"><h2>Photos du ${L.fmt(d, { day: 'numeric', month: 'long' })}</h2><div class="poses">${Object.entries(POSES).map(([k, n]) => { const p = pic(d, k);
    return `<div><label class="pose">${p ? `<img src="${blobUrl(p.blob)}" alt="${n}">` : '<b>+</b>'}<span>${n}</span><input type="file" accept="image/*" data-ch="photo" data-p="${k}"></label>${p ? `<button class="link" data-act="del-photo" data-id="${p.id}">Supprimer</button>` : ''}</div>`; }).join('')}</div><p class="muted">Elles restent dans ce téléphone, jamais envoyées.</p></section>`;
  const dates = [...new Set(S.photos.map(p => p.date))].sort();
  if (dates.length > 1) {
    const c = S.cmp; if (!dates.includes(c.a)) c.a = dates[0]; if (!dates.includes(c.b)) c.b = dates.at(-1);
    const sel = (k, n) => `<label class="field">${n}<select data-ch="cmp" data-k="${k}">${dates.map(v => `<option value="${v}" ${v === c[k] ? 'selected' : ''}>${L.fmt(v, { day: 'numeric', month: 'short', year: 'numeric' })}</option>`).join('')}</select></label>`;
    const im = v => { const p = pic(v, c.pose); return p ? `<img src="${blobUrl(p.blob)}" alt="${POSES[c.pose]}, ${v}">` : '<div class="nopic">Pas de photo</div>'; };
    x += `<section class="card"><h2>Avant / après</h2><div class="seg">${Object.entries(POSES).map(([k, n]) => `<button data-act="pose" data-p="${k}" class="${k === c.pose ? 'on' : ''}">${n}</button>`).join('')}</div><div class="row2">${sel('a', 'Avant')}${sel('b', 'Après')}</div><div class="cmp">${im(c.a)}${im(c.b)}</div></section>`;
  }
  const list = [...S.body].sort((a, b) => a.id.localeCompare(b.id)), w = list.filter(b => b.weight != null);
  if (w.length) x += `<section class="card">${lineChart(w.map(b => ({ date: b.id, v: b.weight })), 'kg', 'Poids (kg)')}</section>`;
  if (list.length) x += `<section class="card"><h2>Historique</h2><div class="scroll"><table><thead><tr><th>Date</th><th>Poids</th><th>Taille</th><th>Poitr.</th><th>Bras</th><th>Cuisse</th></tr></thead><tbody>${list.reverse().map(b => `<tr><td>${L.fmt(b.id, { day: 'numeric', month: 'short' })}</td>${Object.keys(FIELDS).map(k => `<td>${b[k] == null ? '–' : L.kg(b[k])}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>`;
  return x;
}
async function addPhoto(file, pose) {
  const date = S.bodyDate || today();
  let bmp;
  try { bmp = await createImageBitmap(file); } catch { return toast('Cette image ne peut pas être lue. Essaie une photo JPEG.'); }
  const k = Math.min(1, 1280 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .85));
  const p = { id: `${date}_${pose}`, date, pose, blob };
  await db.put('photos', p);
  S.photos = [...S.photos.filter(y => y.id !== p.id), p];
  navigator.storage?.persist?.().catch(() => {});
  render(); toast('Photo enregistrée dans le téléphone');
}

// ---------- Réglages ----------
function viewSettings() {
  const day = S.program[S.editDay];
  return top('Réglages', '', 'suivi') + `<section class="card"><h2>Mon programme</h2><div class="seg">${slots().map(k => `<button data-act="edit-day" data-k="${k}" class="${k === S.editDay ? 'on' : ''}" aria-label="${slotDay(k)}">${slotDay(k).slice(0, 3)}</button>`).join('')}</div>
    <p><b>${h(day.name)}</b> <span class="muted">${h(day.focus)}</span></p>
    ${isBase(S.editDay) ? `<label class="field">Qui m’a donné ces exercices<select data-ch="origin"><option value="">non précisé</option>${ORIGINS.map(o => `<option ${o === S.origin ? 'selected' : ''}>${o}</option>`).join('')}</select></label>` : ''}
    <ul class="edit">${day.exercises.map((e, n) => `<li><button class="name" data-act="edit-ex" data-n="${n}"><b>${h(e.name)}</b><span class="muted">${L.targetText(e)}, repos ${e.rest} s</span>${e.socle ? socleTag() : ''}</button><button class="mv" data-act="move" data-n="${n}" data-by="-1" ${n ? '' : 'disabled'} aria-label="Monter ${h(e.name)}">↑</button><button class="mv" data-act="move" data-n="${n}" data-by="1" ${n < day.exercises.length - 1 ? '' : 'disabled'} aria-label="Descendre ${h(e.name)}">↓</button></li>`).join('')}</ul>
    <button class="btn" data-act="add-ex">Ajouter un exercice</button>${S.custom ? '<button class="btn ghost" data-act="reset-prog">Remettre le programme d’origine</button>' : ''}</section>
  <section class="card"><h2>Photos des exercices</h2><p>À faire une fois en Wi-Fi (environ 10 Mo) : ensuite, les photos marchent sans réseau.</p><button class="btn" data-act="dl-photos">Télécharger toutes les photos du programme</button><p id="dl" class="muted"></p></section>
  <section class="card"><h2>Sauvegarde</h2><p>Un seul fichier avec tout : séances, mesures, photos, programme. Garde-le ailleurs que dans ce téléphone. Il contient tes photos : ne le partage pas.</p><p class="muted">Dernière sauvegarde : ${S.lastBackup ? L.fmt(S.lastBackup) : 'jamais'}</p>
    <button class="btn" data-act="export">Exporter</button><label class="btn ghost">Importer<input type="file" accept=".json,application/json" data-ch="import" hidden></label></section>
  <section class="card"><h2>Date simulée</h2><p>Pour voir l’appli à une autre date. Ce que tu notes pendant ce temps est vraiment enregistré, à cette date.</p><label class="field">Date<input type="date" data-ch="sim" value="${S.sim || ''}"></label>${S.sim ? '<button class="btn ghost" data-act="sim-off">Revenir à la vraie date</button>' : ''}</section>
  <section class="card"><h2>Effacer</h2><p>Supprime séances, mesures, photos et programme modifié de ce téléphone.</p><button class="btn danger" data-act="wipe">Effacer toutes mes données</button></section>
  <p class="muted pad">Photos d’exercices : Free Exercise DB, usage personnel. Cette appli ne remplace pas un avis médical : en cas de douleur, arrête et parles-en à un professionnel.</p>`;
}
async function saveOrigin(o) { S.origin = ORIGINS.includes(o) ? o : null; await db.put('settings', { id: 'origin', value: S.origin }); render(); }
async function saveProgram(p) { await db.put('settings', { id: 'program', value: p }); S.program = p; S.custom = true; }

let draft; // exercice en cours d'édition
function exForm(ex, n = null) {
  draft = { ex, n };
  const opt = (sel, none) => (none ? '<option value="">aucun</option>' : '') + Object.entries(L.MUSCLES).map(([k, v]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${v}</option>`).join('');
  const num = (k, l, v) => `<label class="field">${l}<input name="${k}" type="text" inputmode="decimal" autocomplete="off" value="${v == null ? '' : L.kg(v)}"></label>`;
  sheet(`<h2>${n == null ? 'Ajouter' : 'Modifier'}, ${slotDay(S.editDay).toLowerCase()}</h2>${ex.socle ? '<p class="warn">Exercice socle. Ne le change que si tu l’as décidé avec la personne qui te suit.</p>' : ''}
  <form id="exform"><label class="field">Nom<input name="name" required maxlength="80" value="${h(ex.name)}"></label>
  <label class="field">Muscle principal<select name="p">${opt(ex.primary[0])}</select></label><label class="field">Muscle secondaire<select name="s">${opt(ex.secondary[0], true)}</select></label>
  <div class="row2">${num('sets', 'Séries', ex.sets)}${num('rest', 'Repos (secondes)', ex.rest)}</div>
  <div class="row2">${num('min', ex.unit === 's' ? 'Secondes, minimum' : 'Répétitions, minimum', ex.min)}${num('max', ex.unit === 's' ? 'Secondes, maximum' : 'Répétitions, maximum', ex.max)}</div>
  <div class="row2">${num('start', 'Charge de départ (kg)', ex.start)}<label class="field">Compté en<select name="unit"><option value="reps">répétitions</option><option value="s" ${ex.unit === 's' ? 'selected' : ''}>secondes</option><option value="tours" ${ex.unit === 'tours' ? 'selected' : ''}>tours</option></select></label></div>
  <label class="check"><input type="checkbox" name="body" ${ex.body ? 'checked' : ''}>Se fait au poids du corps</label>
  <label class="check"><input type="checkbox" name="socle" ${ex.socle ? 'checked' : ''}>Exercice socle (l’appli n’y touche jamais)</label>
  <p class="err" id="exerr" role="alert"></p><button class="btn">Enregistrer</button></form>${n == null ? '' : `<button class="btn danger" data-act="del-ex" data-n="${n}">Supprimer du programme</button>`}`);
}
async function submitEx(form) {
  const f = Object.fromEntries(new FormData(form)), { ex, n } = draft, day = S.editDay;
  const v = k => parse(f[k], 'w'), int = k => (v(k) == null ? null : Math.round(v(k)));
  const e = { ...ex, name: f.name.trim(), sets: int('sets'), rest: int('rest') ?? 60, min: int('min'), max: int('max'), start: v('start'), unit: f.unit, body: !!f.body, socle: !!f.socle };
  e.primary = f.p === ex.primary[0] ? ex.primary : [f.p];
  e.secondary = (f.s || undefined) === ex.secondary[0] ? ex.secondary : f.s ? [f.s] : [];
  e.secondary = e.secondary.filter(m => !e.primary.includes(m));
  if (e.min == null) e.min = e.max; if (e.max == null) e.max = e.min;
  const err = !e.name ? 'Donne un nom à l’exercice.' : !(e.sets >= 1 && e.sets <= 10) ? 'Mets entre 1 et 10 séries.' : e.min == null && e.unit !== 'tours' ? 'Indique le nombre de répétitions.' : e.min > e.max ? 'Le minimum doit être plus petit que le maximum.' : '';
  if (err) { $('#exerr').textContent = err; return; }
  if ((n == null || e.name !== ex.name) && (L.loadsSpine(e.name, ex.equipment) || L.isBanned(e.name, ex.equipment))) {
    if (!await ask('Attention à ton dos', L.isBanned(e.name, ex.equipment) ? 'Ce mouvement charge fortement la colonne. Il est déconseillé dans ton cas. Demande un avis avant de l’ajouter.' : 'Cet exercice fait appuyer le poids sur la colonne, de haut en bas. Demande un avis avant, et commence très léger.', 'Ajouter quand même', true)) return;
  }
  const p = structuredClone(S.program), l = p[day].exercises;
  n == null ? l.push(e) : l[n] = e;
  await saveProgram(p); closeSheet(); render(); toast('Programme enregistré');
}
async function addSheet() {
  sheet(`<h2>Ajouter, ${slotDay(S.editDay).toLowerCase()}</h2><label class="field">Chercher<input id="q" type="search" placeholder="curl, tirage, mollets…" autocomplete="off"></label><label class="field">Muscle<select id="qm"><option value="">tous</option>${[...new Set(Object.values(L.DB_MUSCLES))].map(m => `<option value="${m}">${L.MUSCLES[m]}</option>`).join('')}</select></label><button class="btn ghost" data-act="manual">Créer un exercice à la main</button><div id="res" class="muted">Chargement de la liste…</div>`);
  try { await loadDb(); drawResults(); } catch { if ($('#res')) $('#res').textContent = 'La liste se télécharge une première fois avec du réseau. En attendant, crée l’exercice à la main.'; }
}
let found = [];
async function drawResults() {
  const list = await loadDb(), box = $('#res'); if (!box) return;
  const { results, hidden } = L.searchDb(list, $('#q').value, $('#qm').value);
  found = results.slice(0, 40);
  box.innerHTML = `<p>${results.length} exercice${results.length > 1 ? 's' : ''}${results.length > 40 ? ', les 40 premiers' : ''}. Les noms sont en anglais, tu pourras les changer.</p>${hidden ? `<p class="warn">${hidden} masqué${hidden > 1 ? 's' : ''} pour protéger ton dos (squat lourd, soulevé de terre).</p>` : ''}
    ${found.map((e, k) => `<button class="opt pic" data-act="pick-db" data-k="${k}"><img loading="lazy" crossorigin="anonymous" src="${photoUrl(folderOf(e), 0)}" alt="" width="75" height="50"><span><b>${h(e.name)}</b><span>${e.primaryMuscles.map(m => L.MUSCLES[L.DB_MUSCLES[m]]).join(', ')}, ${L.EQUIPMENT[e.equipment] || 'sans matériel'}</span></span></button>`).join('')}`;
}
const folderOf = e => e.images[0].replace(/\/0\.jpg$/, '');
const newEx = o => ({ id: `perso_${Date.now().toString(36)}`, name: '', primary: ['pecs'], secondary: [], sets: 3, min: 10, max: 12, rest: 90, photo: '', cue: '', start: null, hint: '', unit: 'reps', body: false, side: '', socle: false, variants: [], ...o });

const readBlob = b => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => ko(r.error); r.readAsDataURL(b); });
async function exportAll() {
  const photos = await Promise.all(S.photos.map(async ({ blob, ...p }) => ({ ...p, data: await readBlob(blob) })));
  const data = { app: 'fitlight', version: 1, exportedAt: new Date().toISOString(), program: S.custom ? S.program : null, origin: S.origin, stretch: S.stretch, sessions: S.sessions, body: S.body, photos };
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
  a.download = `fitlight-sauvegarde-${L.localDate()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  S.lastBackup = L.localDate(); await db.put('settings', { id: 'lastBackup', value: S.lastBackup });
  render(); toast('Fichier enregistré dans Téléchargements');
}
async function importAll(file) {
  let b;
  try { b = L.checkBackup(JSON.parse(await file.text())); } catch (e) { return toast(e instanceof SyntaxError ? 'Ce fichier n’est pas une sauvegarde fitLight.' : e.message); }
  if (!await ask('Remplacer tes données ?', `La sauvegarde contient ${b.sessions.length} séance(s), ${b.body.length} mesure(s) et ${b.photos.length} photo(s). Elle remplace tout ce qui est dans l’appli.`, 'Importer', true)) return;
  const photos = b.photos.map(({ data, ...p }) => { const [m, s] = data.split(','), bin = atob(s); return { ...p, blob: new Blob([Uint8Array.from(bin, c => c.charCodeAt(0))], { type: m.slice(5, m.indexOf(';')) }) }; });
  const settings = [{ id: 'lastBackup', value: isFinite(Date.parse(b.exportedAt)) ? b.exportedAt.slice(0, 10) : L.localDate() }];
  if (b.program) settings.push({ id: 'program', value: b.program });
  settings.push({ id: 'origin', value: ORIGINS.includes(b.origin) ? b.origin : null });
  settings.push({ id: 'stretch', value: b.stretch || [] });
  await db.replaceAll({ sessions: b.sessions, body: b.body, photos, settings });
  stopTimer(); await load(); render(); toast('Sauvegarde importée');
}

// ---------- Lexique ----------
const WORDS = [
  ['Série', 'Un groupe de répétitions faites à la suite, avant de se reposer.'],
  ['Répétition', 'Un mouvement complet : aller et retour.'],
  ['3 x 12', '3 séries de 12 répétitions.'],
  ['Charge', 'Le poids que tu soulèves, en kg. Aux haltères, note le poids d’un seul haltère.'],
  ['Répétitions en réserve', 'Combien de répétitions tu aurais encore pu faire en t’arrêtant. « 2 en réserve » : tu t’arrêtes quand tu sens qu’il t’en reste 2.'],
  ['Double progression', 'Tu gardes la même charge et tu ajoutes des répétitions. Quand toutes les séries sont en haut de la fourchette, tu ajoutes un peu de poids et tu repars du bas.'],
  ['Fourchette', 'Le minimum et le maximum de répétitions visés. « 8-12 » : au moins 8, au plus 12.'],
  ['Adaptation', 'Les 2 premières semaines, pour apprendre les gestes sans forcer.'],
  ['Construction', 'Les semaines où tu travailles pour prendre du muscle.'],
  ['Décharge', 'Une semaine plus légère, exprès, pour récupérer.'],
  ['Séance de base (socle)', 'Les exercices de tes 3 séances de base. L’appli ne les change jamais.'],
  ['Bonus', 'Quelques exercices en plus, à faire seulement si tu as encore de l’énergie.'],
  ['Départ, arrivée', 'Les deux positions du mouvement. Les photos alternent ; touche-les pour les arrêter.'],
  ['Plateau', 'Ta charge n’a pas bougé depuis 3 semaines. C’est normal de temps en temps.'],
  ['Poulie', 'Machine avec un câble. On règle le poids avec une goupille.'],
  ['Coiffe des rotateurs', 'Petits muscles profonds qui stabilisent l’épaule.'],
  ['Ischios', 'Les muscles à l’arrière de la cuisse.'],
  ['Omoplates', 'Les deux os plats en haut du dos.'],
];
const glossary = () => sheet(`<h2>Les mots de la musculation</h2><dl>${WORDS.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>`);

// ---------- Navigation ----------
const TABS = [['', 'Ma séance', 'M6 4v16M18 4v16M3 8v8M21 8v8M6 12h12'], ['programme', 'Programme', 'M4 6h2M10 6h10M4 12h2M10 12h10M4 18h2M10 18h10'], ['suivi', 'Suivi', 'M4 19l5-6 4 3 7-10M15 6h5v5']];
const TAB_OF = { jour: 'programme', souplesse: 'programme', calendrier: 'suivi', progression: 'suivi', corps: 'suivi', reglages: 'suivi' };
const go = r => { const n = `#/${r}`; if (location.hash === n || (!r && !location.hash)) render(); else location.hash = n; };
let lastRoute;
function render() {
  const [r = '', arg] = location.hash.replace(/^#\/?/, '').split('/');
  const route = `${r}/${arg || ''}`, ses = r === 'seance', hold = r === 'etirement';
  if (route !== lastRoute) { if (S.timer && (hold || S.timer.st)) { S.timer.st = false; stopTimer(); } S.hold = 0; }
  urls.splice(0).forEach(URL.revokeObjectURL);
  S.shown = today();
  const y = scrollY;
  const html = ses ? viewSession(arg) : ({ programme: viewProgram, jour: viewDay, suivi: viewMore, calendrier: viewCalendar, progression: viewProgress, corps: viewBody, reglages: viewSettings, souplesse: viewStretch, etirement: viewHold }[r] || viewToday)(arg);
  if (ses && !html) return;
  $('#view').innerHTML = html;
  document.body.classList.toggle('in-session', ses || hold);
  $('#nav').innerHTML = TABS.map(([k, n, p]) => `<a href="#/${k}" ${k === (TAB_OF[r] || r) ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg>${n}</a>`).join('');
  $('#sim').hidden = !S.sim; $('#sim').textContent = S.sim ? `Date simulée : ${L.fmt(S.sim, { day: 'numeric', month: 'long', year: 'numeric' })}` : '';
  if (ses) { drawSets(); drawTimer(); } else S.cur = null;
  if (hold) drawHold();
  keepAwake(ses || hold);
  scrollTo(0, route === lastRoute && !ses ? y : 0);
  if (r === 'calendrier' && route !== lastRoute) $('.week.now')?.scrollIntoView({ block: 'center' });
  lastRoute = route;
}

const ACT = {
  hold: () => { startTimer(STRETCH.list[stretchAt()].sec, true); drawHold(); }, 'stretch-end': endStretch,
  close: closeSheet, glossary, origin: b => saveOrigin(b.dataset.o), start: b => { closeSheet(); return start(b.dataset.d); }, bonus: addBonus, shot: b => { b.className = `shots ${{ 'shots ': 'a', 'shots': 'a', 'shots a': 'b', 'shots b': '' }[b.className]}`; }, variants: variantsSheet, swap: b => swap(b.dataset.v), finish,
  goto: async b => { const k = +b.dataset.k; if (k < 0 || k >= S.cur.entries.length) return; S.cur.idx = k; await saveCur(); render(); },
  pick: b => { S.setIdx = +b.dataset.k; drawSets(); },
  step: b => { const f = b.dataset.f, x = entry().sets[S.setIdx]; setVal(f, Math.max(0, Math.round(((x[f] ?? 0) + +b.dataset.by) * 100) / 100)); drawSets(); },
  undo: async () => { entry().sets[S.setIdx].done = false; await saveCur(); drawSets(); },
  'done-set': async () => {
    const e = entry(); if (e.sets[S.setIdx].done) S.setIdx = nextUndone(e);
    const x = e.sets[S.setIdx];
    if (x.w == null) { drawSets(); $('#i-w').focus(); return toast('Note d’abord la charge (0 si aucune) : elle servira la prochaine fois.'); }
    $('#toast').classList.remove('on');
    x.done = true; await saveCur(); startTimer(e.ex.rest);
    const n = nextUndone(e); if (n >= 0) S.setIdx = n;
    drawSets(); $('.pills').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  },
  plus: () => { S.timer.end += 15000; S.timer.total += 15; keepTimer(); }, skip: stopTimer,
  tip: b => { b.closest('.chart').querySelector('.tip').textContent = b.dataset.t; },
  'del-session': async b => { if (await ask('Supprimer cette séance ?', 'Les charges et répétitions notées ce jour-là seront perdues.', 'Supprimer', true)) { closeSheet(); await removeSession(b.dataset.d); } },
  pose: b => { S.cmp.pose = b.dataset.p; render(); },
  'del-photo': async b => { if (await ask('Supprimer cette photo ?', 'Elle sera effacée du téléphone.', 'Supprimer', true)) { await db.del('photos', b.dataset.id); S.photos = S.photos.filter(p => p.id !== b.dataset.id); render(); } },
  'edit-day': b => { S.editDay = +b.dataset.k; render(); }, 'edit-ex': b => exForm(S.program[S.editDay].exercises[+b.dataset.n], +b.dataset.n),
  move: async b => { const p = structuredClone(S.program), l = p[S.editDay].exercises, n = +b.dataset.n, m = n + +b.dataset.by; [l[n], l[m]] = [l[m], l[n]]; await saveProgram(p); render(); },
  'add-ex': addSheet, manual: () => exForm(newEx()),
  'pick-db': b => { const e = found[+b.dataset.k], p = [...new Set(e.primaryMuscles.map(m => L.DB_MUSCLES[m]))]; exForm(newEx({ name: e.name, photo: folderOf(e), equipment: e.equipment, primary: p, secondary: [...new Set(e.secondaryMuscles.map(m => L.DB_MUSCLES[m]))].filter(m => !p.includes(m)), body: e.equipment === 'body only' })); },
  'del-ex': async b => { const p = structuredClone(S.program), l = p[S.editDay].exercises, e = l[+b.dataset.n]; if (!await ask('Supprimer cet exercice ?', `${e.name} sort de ton programme. Son historique est gardé.`, 'Supprimer', true)) return; l.splice(+b.dataset.n, 1); await saveProgram(p); closeSheet(); render(); },
  'reset-prog': async () => { if (await ask('Remettre le programme d’origine ?', 'Tes modifications d’exercices seront perdues. Ton historique est gardé.', 'Remettre', true)) { await db.del('settings', 'program'); S.program = PROGRAM; S.custom = false; render(); } },
  'dl-photos': async b => { b.disabled = true; const say = t => { const el = $('#dl'); if (el) el.textContent = t; };
    try { const r = await downloadAll(S.program, (n, t) => say(`${n} sur ${t}…`)); say(r.failed ? `${r.failed} fichier(s) sur ${r.total} n’ont pas pu être téléchargés. Vérifie le Wi-Fi et recommence.` : 'Tout est téléchargé : les photos marchent sans réseau.'); } finally { b.disabled = false; } },
  export: exportAll, 'sim-off': async () => { await db.del('settings', 'sim'); S.sim = null; S.bodyDate = null; render(); },
  wipe: async () => { if (!await ask('Tout effacer ?', 'Séances, mesures et photos seront supprimées de ce téléphone.', 'Continuer', true) || !await ask('Dernière confirmation', 'C’est définitif. As-tu exporté une sauvegarde ?', 'Effacer définitivement', true)) return; await db.clearAll(); stopTimer(); await load(); render(); toast('Données effacées'); },
};
document.addEventListener('click', async e => {
  if (e.target.id === 'sheet') return closeSheet();
  if (e.target.closest('#sheet a')) closeSheet();
  const b = e.target.closest('[data-act]');
  if (b && !b.disabled) await ACT[b.dataset.act]?.(b);
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.matches('.step input')) {
    setVal(t.dataset.f, parse(t.value, t.dataset.f));
    // On ne redessine pas les champs pendant la saisie, seulement les autres lignes.
    document.querySelectorAll('#sets button.set').forEach(b => { b.querySelector('span').textContent = setLabel(entry().ex, entry().sets[+b.dataset.k]); });
  }
  if (t.id === 'q' || t.id === 'qm') loadDb().then(drawResults, () => {});
});
document.addEventListener('change', async e => {
  const t = e.target, k = t.dataset.ch;
  if (k === 'origin') return saveOrigin(t.value);
  if (k?.startsWith('warm-') && S.cur) {
    const min = parse($('[data-ch=warm-min]').value, 'r');
    S.cur.warmup = min ? { type: $('[data-ch=warm-type]').value, min } : null;
    await saveCur();
  }
  if (k === 'prog') { S.progEx = t.value; render(); }
  if (k === 'bodydate') { S.bodyDate = L.isDate(t.value) ? t.value : null; render(); }
  if (k === 'cmp') { S.cmp[t.dataset.k] = t.value; render(); }
  if (k === 'photo' && t.files[0]) await addPhoto(t.files[0], t.dataset.p);
  if (k === 'import' && t.files[0]) { const f = t.files[0]; t.value = ''; await importAll(f); }
  if (k === 'sim') { if (!L.isDate(t.value)) return ACT['sim-off'](); S.sim = t.value; S.bodyDate = null; await db.put('settings', { id: 'sim', value: S.sim }); render(); }
});
document.addEventListener('submit', async e => {
  e.preventDefault();
  if (e.target.id === 'exform') return submitEx(e.target);
  if (e.target.id === 'bodyform') {
    const b = { id: S.bodyDate || today() };
    for (const [k, v] of new FormData(e.target)) b[k] = parse(v, 'w');
    if (Object.keys(FIELDS).every(k => b[k] == null)) return toast('Remplis au moins une mesure.');
    await db.put('body', b); S.body = [...S.body.filter(x => x.id !== b.id), b]; render(); toast('Mesures enregistrées');
  }
});
// Photo d'exercice introuvable (jamais vue et pas de réseau)
document.addEventListener('error', e => {
  if (e.target.tagName !== 'IMG' || !e.target.closest('.shots, .opt, .thumb')) return;
  const f = e.target.closest('.shot'); e.target.remove();
  if (f) f.insertAdjacentHTML('afterbegin', '<span class="nopic">Photo pas encore téléchargée. Elle s’affichera avec du réseau.</span>');
}, true);
addEventListener('hashchange', () => { closeSheet(); render(); });
addEventListener('unhandledrejection', e => { console.error(e.reason); toast(e.reason?.name === 'QuotaExceededError' ? 'Le téléphone n’a plus de place. Libère de l’espace puis recommence.' : 'Un problème est survenu. Ferme puis rouvre l’appli.'); });

async function load() {
  const [sessions, body, photos, settings] = await Promise.all(['sessions', 'body', 'photos', 'settings'].map(db.all));
  const set = Object.fromEntries(settings.map(x => [x.id, x.value]));
  Object.assign(S, { sessions, body, photos, program: set.program || PROGRAM, custom: !!set.program, origin: set.origin || null, stretch: set.stretch || [], hold: 0, sim: set.sim || null, lastBackup: set.lastBackup || null, cur: null, bodyDate: null });
}
await load();
try { const t = JSON.parse(localStorage.getItem('fitlight-timer')); if (t && !t.st && t.end > Date.now()) { S.timer = t; keepTimer(); } else localStorage.removeItem('fitlight-timer'); } catch { /* minuteur illisible */ }
render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(console.error);

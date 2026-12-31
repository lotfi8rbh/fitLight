// Test complet dans un vrai Chromium, fenêtre 390 x 844. Lancer : npm run e2e
// Les photos sont remplacées par une image de test, ou lues dans FIXTURES si défini.
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = path.resolve(import.meta.dirname, '..'), FIX = process.env.FIXTURES, SHOTS = process.env.SHOTS;
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', webmanifest: 'application/manifest+json' };
// Servi dans un sous-dossier, comme sur GitHub Pages.
const server = http.createServer((q, r) => {
  const p = decodeURIComponent(q.url.split('?')[0]).replace(/^\/fitLight\//, ''), f = path.join(ROOT, p || 'index.html');
  if (!q.url.startsWith('/fitLight/') || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TYPES[f.split('.').pop()] || 'text/plain' }); r.end(fs.readFileSync(f));
});
await new Promise(ok => server.listen(0, ok));
const URL_ = `http://localhost:${server.address().port}/fitLight/`;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fitlight-'));
let ctx, page, cdn = 0; const errors = [];
async function open() {
  ctx = await chromium.launchPersistentContext(dir, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, acceptDownloads: true, locale: 'fr-FR' });
  await ctx.route('https://cdn.jsdelivr.net/**', async r => {
    cdn++;
    const f = FIX && path.join(FIX, new URL(r.request().url()).pathname.split('@v1.1.0/')[1]), headers = { 'access-control-allow-origin': '*' };
    if (f && fs.existsSync(f)) return r.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith('json') ? 'application/json' : 'image/jpeg', headers });
    if (r.request().url().endsWith('.json')) return r.fulfill({ json: [['Barbell Squat', 'barbell', 'quadriceps'], ['Standing Military Press', 'barbell', 'shoulders'], ['Leg Press', 'machine', 'quadriceps']].map(([name, equipment, m]) => ({ name, equipment, primaryMuscles: [m], secondaryMuscles: [], images: [0, 1].map(i => `${name.replaceAll(' ', '_')}/${i}.jpg`) })), headers });
    r.fulfill({ body: PNG, contentType: 'image/png', headers });
  });
  page = ctx.pages()[0]; page.setDefaultTimeout(8000);
  await page.addInitScript(() => { window.vib = 0; navigator.vibrate = () => { window.vib++; return true; }; });
  page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  await page.goto(URL_); await page.locator('h1').waitFor();
}
const go = async r => { await page.evaluate(x => { location.hash = '#/' + x; }, r); await page.waitForTimeout(150); };
const act = (a, x = '') => page.locator(`[data-act="${a}"]${x}`).first();
const sim = async d => { await go('reglages'); await page.locator('[data-ch=sim]').fill(d); await page.locator('#sim').waitFor(); await go(''); };
const text = s => page.locator(s).first().innerText();
const shot = async n => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${n}.png` }); const w = await page.evaluate(() => document.documentElement.scrollWidth); assert.ok(w <= 390, `${n} déborde : ${w}`); };
const yes = () => page.locator('#confirm button[value="1"]').click();
const ok = m => console.log('ok  ' + m);
const dump = () => page.evaluate(async () => { const db = await import('./js/db.js'); const o = {}; for (const s of ['sessions', 'body', 'photos']) o[s] = await db.all(s); o.photos = await Promise.all(o.photos.map(async p => ({ id: p.id, size: p.blob.size, type: p.blob.type }))); o.program = (await db.get('settings', 'program'))?.value || null; o.set = [(await db.get('settings', 'origin'))?.value, (await db.get('settings', 'stretch'))?.value]; return JSON.stringify(o); });

try {
  await open();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await sim('2026-12-28'); assert.ok(await act('start').isVisible()); const box = await act('start').boundingBox(); assert.ok(box.y + box.height < 500, 'bouton visible sans défiler');
  assert.equal(await page.locator('#view .list li').count(), 6); ok('lundi : 6 exercices, bouton Commencer visible sans défiler');
  await act('start').click(); await page.locator('summary', { hasText: 'échauffement' }).click(); await page.locator('[data-ch=warm-min]').fill('15'); await page.locator('[data-ch=warm-min]').press('Tab'); await page.evaluate(() => scrollTo(0, 0)); await page.waitForFunction(() => document.querySelector('.shots img').naturalWidth); await shot('0-kine');
  assert.equal(await page.locator('.count').innerText(), 'Exercice 1 sur 6'); for (let k = 0; k < 3; k++) { await act('done-set').click(); await act('skip').click(); }
  await act('goto', '[data-k="1"]').click(); await page.locator('.shots svg').first().waitFor(); await act('shot').click(); await act('shot').click(); await shot('0b-dessin');
  await act('goto', '[data-k="5"]').click(); for (let k = 0; k < 3; k++) { await act('done-set').click(); await act('skip').click(); }
  await act('bonus').click(); await page.waitForFunction(() => /7 sur 8/.test(document.querySelector('.count').textContent)); ok('bonus facultatif proposé à la fin');
  await go('jour/2026-12-28'); assert.match(await text('#view'), /footing, 15 min/); await act('del-session').click(); await yes(); await act('start').waitFor(); ok('échauffement noté, séance supprimée');
  await go('programme'); assert.equal(await page.locator('.sess').count(), 7); await page.waitForTimeout(300); await shot('0c-programme'); await page.locator('.sess').nth(3).click(); await act('start').waitFor(); await page.waitForTimeout(300); await shot('0d-jour'); await go('suivi'); await shot('0e-suivi'); assert.equal(await page.locator('h2.sec').count(), 0); await go(''); ok('programme : 6 séances, chacune avec son bouton');
  assert.equal(await text('h1'), 'Tirage A'); assert.equal(await text('.sub'), 'semaine 1, adaptation'); await shot('1-aujourdhui'); ok('28/12/2026 : Tirage A, semaine 1, adaptation');
  await sim('2027-01-03'); assert.equal(await text('h1'), 'Repos'); assert.match(await text('.card'), /30 à 45 min/); await shot('2-repos'); ok('dimanche : repos et marche');
  await page.locator('a[href="#/souplesse"]').click(); await page.locator('.list li').nth(9).waitFor(); await page.waitForTimeout(300); await shot('2c-souplesse'); await page.locator('.btn.xl').click();
  await act('hold').click(); await page.locator('.timer').waitFor(); assert.equal(await page.locator('[data-act=plus]').count(), 0); await act('skip').click(); await page.locator('.dock a.btn.xl').waitFor();
  await go('etirement/3'); assert.match(await text('#main'), /Côté gauche, 30 s/); await page.waitForFunction(() => document.querySelector('.shots img').naturalWidth); await act('hold').click(); await shot('2d-etirement');
  const v0 = await page.evaluate(() => { const o = Date.now; Date.now = () => o() + 31000; window.realNow = o; return window.vib; }); await page.waitForFunction(() => /Côté droit/.test(document.querySelector('#main').textContent) && document.querySelector('[data-act=hold]')); await page.evaluate(() => { Date.now = window.realNow; }); assert.ok(await page.evaluate(() => window.vib) > v0);
  await act('hold').click(); await go('etirement/10'); assert.equal(await page.locator('.timer').count(), 0); for (let k = 0; k < 2; k++) { assert.match(await text('#main'), new RegExp(`Fois ${k + 1} sur 2`)); await act('hold').click(); await act('skip').click(); }
  await act('stretch-end').click(); await page.waitForFunction(() => /1 fois cette semaine/.test(document.querySelector('.sub')?.textContent)); ok('souplesse : minuteur, deux côtés, comptée dans la semaine');
  await sim('2027-01-05'); assert.equal(await text('h1'), 'Poussée B'); assert.match(await text('.sess'), /0 fois/); await go('programme'); await page.waitForTimeout(300); await shot('2b-melange');
  assert.deepEqual(await page.locator('.sess').evaluateAll(l => l.map(x => !!x.querySelector('.tag.base'))), [true, false, true, false, true, false, false]);
  await go('reglages'); await act('edit-day', '[aria-label="Vendredi"]').click(); assert.match(await text('#view'), /Overhead press/); await sim('2027-01-08'); assert.equal(await text('h1'), 'Poussée A'); ok('semaine 2 : séances de base et muscu mélangées');

  // Séance du jeudi, sans socle
  await sim('2026-12-31');
  await act('start').click(); await page.locator('.set').first().waitFor();
  assert.equal(await page.locator('.pills .set').count(), 2);
  await act('done-set').click(); assert.equal(await page.locator('.timer').count(), 0); // charge demandée d'abord
  await page.locator('#i-w').fill('30,5'); await page.locator('#i-r').fill('12');
  await act('done-set').click(); await page.locator('.timer b').waitFor(); assert.match(await text('.timer b'), /^(2:00|1:59)$/);
  assert.equal(await page.locator('#i-w').inputValue(), '30,5'); await page.waitForTimeout(500); await shot('3-seance'); ok('série faite, minuteur lancé, charge reportée');
  await page.reload(); await page.locator('.timer b').waitFor(); assert.match(await text('.pills .done'), /30,5 kg x 12/); ok('rechargement : série et minuteur gardés');
  await page.evaluate(() => { const t = JSON.parse(localStorage['fitlight-timer']); t.end = Date.now() + 1500; localStorage['fitlight-timer'] = JSON.stringify(t); });
  await page.reload(); await page.waitForFunction(() => window.vib === 1); ok('vibration à la fin du repos');
  await page.locator('#i-r').fill('12'); await act('done-set').click(); await act('skip').click();
  await page.locator('#main button').click(); await page.waitForFunction(() => document.querySelector('.count').textContent === 'Exercice 2 sur 6');
  await page.locator('summary').first().click(); await act('variants').click(); await shot('4-variantes'); await page.locator('#sheet [data-v=v_rowing_machine]').click();
  await page.waitForFunction(() => document.querySelector('h1').textContent === 'Rowing à la machine'); ok('variante');
  await act('goto', '[data-k="5"]').click(); await page.waitForFunction(() => document.querySelector('.count').textContent === 'Exercice 6 sur 6');
  await act('finish').click(); await yes(); await page.locator('#sheet .ok').waitFor(); await act('close').click(); ok('séance terminée');
  await sim('2027-01-07'); await act('start').click(); await page.locator('.sug').waitFor();
  assert.match(await text('.sug'), /essaie 33 kg/); assert.equal(await page.locator('#i-r').inputValue(), '8'); ok('double progression : 30,5 devient 33 kg');

  // Séance socle
  await sim('2027-01-04'); await act('start').click(); await page.locator('.set').first().waitFor();
  assert.equal(await page.locator('.pills .set').count(), 3); assert.equal(await act('variants').count(), 0); assert.equal(await page.locator('#i-w').inputValue(), '12'); ok('socle : 3 x 12 même en adaptation, pas de variante');

  await go('calendrier'); assert.equal(await page.locator('.week').count(), 17); await page.evaluate(() => scrollTo(0, 0)); await shot('5-calendrier'); await page.locator('[data-d="2026-12-31"]').click(); await page.locator('#view .list').waitFor(); assert.match(await text('#view'), /30,5 kg x 12/); await shot('5b-jour'); ok('calendrier : 17 semaines, détail d’un jour');
  await go('progression'); await page.locator('[data-ch=prog]').selectOption('j_tirage_vertical'); await page.locator('.chart').first().waitFor(); await page.locator('.hit').first().click(); assert.match(await text('.tip'), /30,5 kg/); await shot('6-progression'); ok('courbes et records');

  await go('corps'); await page.locator('[name=weight]').fill('72,4'); await page.locator('[name=waist]').fill('84'); await page.locator('#bodyform button').click(); await page.locator('table').waitFor();
  const jpg = (await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 1800; c.height = 2400; const x = c.getContext('2d'); x.fillStyle = '#557'; x.fillRect(0, 0, 1800, 2400); return c.toDataURL('image/jpeg'); })).split(',')[1];
  const file = { name: 'p.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpg, 'base64') };
  await page.locator('[data-ch=photo][data-p=face]').setInputFiles(file); await page.locator('.pose img').waitFor();
  await page.locator('[data-ch=bodydate]').fill('2026-12-27'); await page.locator('[data-ch=photo][data-p=face]').setInputFiles(file); await page.locator('.cmp img').nth(1).waitFor(); await shot('7-corps'); ok('mesures, photos, avant / après');

  await go('reglages'); await shot('8-reglages'); await act('dl-photos').click(); await page.waitForFunction(() => /Tout est/.test(document.querySelector('#dl').textContent), null, { timeout: 60000 }); ok('photos du programme téléchargées');
  await act('add-ex').click(); await page.locator('#q').fill('squat'); await page.waitForFunction(() => /masqué/.test(document.querySelector('#res').textContent)); assert.equal(await page.getByText('Barbell Squat', { exact: true }).count(), 0);
  await page.locator('#q').fill('military'); await page.locator('.opt.pic', { hasText: 'Standing Military Press' }).click(); await shot('9-ajout'); await page.locator('#exform .btn').click(); await page.locator('#confirm[open]').waitFor(); assert.match(await text('#confirm'), /dos/); await shot('10-alerte'); await yes();
  await page.waitForFunction(() => document.querySelectorAll('.edit li').length === 9); ok('recherche filtrée et alerte dos');
  await act('move', '[data-n="8"][data-by="-1"]').click(); await page.waitForFunction(() => /Military/.test(document.querySelectorAll('.edit li')[7].textContent)); ok('réordonner');

  // Export, effacement, import
  const before = await dump(); const dl = page.waitForEvent('download'); await act('export').click(); const saved = path.join(dir, 'save.json'); await (await dl).saveAs(saved);
  await act('wipe').click(); await yes(); await page.locator('#confirm', { hasText: 'Dernière' }).waitFor(); await yes(); await page.waitForFunction(() => /effacées/.test(document.querySelector('#toast').textContent));
  assert.equal(JSON.parse(await dump()).sessions.length, 0);
  await page.locator('[data-ch=import]').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') }); await page.waitForFunction(() => /pas une sauvegarde/.test(document.querySelector('#toast').textContent));
  await page.locator('[data-ch=import]').setInputFiles(saved); await yes(); await page.waitForFunction(() => /importée/.test(document.querySelector('#toast').textContent));
  assert.equal(await dump(), before); ok('export, effacement, import : tout est revenu à l’identique');

  // Fermeture complète, serveur éteint, réseau coupé
  await ctx.close(); server.closeAllConnections(); await new Promise(r => server.close(r));
  const n = cdn; await open(); await ctx.setOffline(true); await page.reload(); await page.locator('h1').waitFor();
  assert.equal(await dump(), before); await sim('2027-01-07'); await act('goto', '').count(); await page.locator('.btn.xl').click();
  await page.waitForFunction(() => document.querySelector('.shots img')?.naturalWidth > 0); assert.equal(cdn, n); await shot('11-hors-ligne'); ok('fermé, rouvert hors ligne : appli, données et photos présentes');
  assert.deepEqual(errors, []); ok('aucune erreur dans la console');
} catch (e) { console.error('ÉCHEC', e, errors); if (SHOTS) await page.screenshot({ path: `${SHOTS}/echec.png` }); process.exitCode = 1; } finally { await ctx.close(); server.close(); fs.rmSync(dir, { recursive: true, force: true }); }

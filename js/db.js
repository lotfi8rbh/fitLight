// Stockage dans le téléphone (IndexedDB). Rien ne part sur internet.
const STORES = ['sessions', 'body', 'photos', 'settings'];
let opening;
function open() {
  return opening ||= new Promise((ok, ko) => {
    const r = indexedDB.open('fitlight', 1);
    r.onupgradeneeded = () => STORES.forEach(s => r.result.createObjectStore(s, { keyPath: 'id' }));
    r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); opening = null; }; ok(r.result); };
    r.onerror = () => { opening = null; ko(r.error); };
  });
}
async function tx(stores, mode, fn) {
  const db = await open();
  return new Promise((ok, ko) => {
    const t = db.transaction(stores, mode);
    const out = fn(t);
    t.oncomplete = () => ok(out?.result);
    t.onerror = t.onabort = () => ko(t.error || new Error('Écriture impossible'));
  });
}
export const all = s => tx([s], 'readonly', t => t.objectStore(s).getAll());
export const get = (s, id) => tx([s], 'readonly', t => t.objectStore(s).get(id));
export const put = (s, v) => tx([s], 'readwrite', t => t.objectStore(s).put(v));
export const del = (s, id) => tx([s], 'readwrite', t => t.objectStore(s).delete(id));
export const putMany = data => tx(Object.keys(data), 'readwrite', t => {
  for (const [s, list] of Object.entries(data)) list.forEach(v => t.objectStore(s).put(v));
});
// Remplace tout en une seule opération : si elle échoue, les anciennes données restent.
export const replaceAll = data => tx(STORES, 'readwrite', t => {
  for (const s of STORES) { t.objectStore(s).clear(); (data[s] || []).forEach(v => t.objectStore(s).put(v)); }
});
export const clearAll = () => replaceAll({});

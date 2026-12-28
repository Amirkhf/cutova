/**
 * Fautes possibles d'un CV, cherchées sur l'appareil : un mot absent du dictionnaire est signalé seulement si un mot très proche existe.
 * Dictionnaires : public/app/editeur/mots-*.txt (voir LICENSES.md), triés, chaque mot écrit après le nombre de lettres communes avec le précédent.
 */
const lus = {}, lire = l => lus[l] ||= fetch(`/app/editeur/mots-${l}.txt`).then(r => { if (!r.ok) throw Error(l); return r.text() }).then(decoder).catch(e => { delete lus[l]; throw e });
export function decoder(t) { let w = ''; const o = []; for (const l of t.split('\n')) if (l) o.push(w = w.slice(0, l.charCodeAt(0) - 48) + l.slice(1)); return { a: o } }
/** Recherche par moitiés : la liste est triée par code de caractère. */
const a = (d, m) => { let i = 0, j = d.a.length - 1; while (i <= j) { const k = i + j >> 1, w = d.a[k]; if (w === m) return true; if (w < m) i = k + 1; else j = k - 1 } return false };
const CONNUS = new Set('excel word powerpoint outlook photoshop illustrator indesign figma canva notion slack trello jira github javascript typescript python linkedin instagram facebook tiktok youtube whatsapp wordpress shopify salesforce hubspot google microsoft autocad solidworks revit sage ciel cegid bts bac cap bep dut but cdi cdd mba toeic toefl rgpd crm erp seo html css sql php web internet email emails mail marketing management manager merchandising reporting planning leadership networking freelance startup online onboarding coaching community business digital design designer podcast blog webinaire babysitting running trail fitness caces ssiap psc sst haccp bafa bafd km'.split(' '));
const PHRASES = [[/\bdeux nouveau (?=\p{L}+s\b)/giu, 'deux nouveaux '], [/(?<!\p{L})biensur(?!\p{L})/giu, 'bien sûr'], [/(?<!\p{L})langages étrangers(?!\p{L})/giu, 'langues étrangères'], [/(?<!\p{L})connections?(?!\p{L})/giu, m => m.replace('nec', 'ne').replace(/tion/, 'xion')], [/(?<!\p{L})malgrés(?!\p{L})/giu, 'malgré'], [/(?<!\p{L})parmis(?!\p{L})/giu, 'parmi']];
const ACC = { a: 'àâä', e: 'éèêë', i: 'îï', o: 'ôö', u: 'ùûü', c: 'ç', à: 'aâ', é: 'eèê', è: 'eéê', ê: 'eéè', î: 'i', ô: 'o', û: 'u', ù: 'u', ç: 'c', â: 'a' }, ABC = 'abcdefghijklmnopqrstuvwxyzéèàçê';
/** Mots à une faute près, du plus sûr au moins sûr : accents, lettres inversées, lettre doublée ; puis, si `tout`, une lettre en trop, en moins ou changée. */
export function proches(d, m, tout) {
  const ok = w => w !== m && a(d, w), n = m.length, acc = (w, i, q) => { for (let j = i; j < n; j++) for (const c of ACC[w[j]] || '') { const x = w.slice(0, j) + c + w.slice(j + 1); if (ok(x)) return x; if (q) { const y = acc(x, j + 1, q - 1); if (y) return y } } };
  let r = acc(m, 0, n < 14 ? 1 : 0); if (r) return r;
  for (let i = 0; i < n - 1; i++) { r = m.slice(0, i) + m[i + 1] + m[i] + m.slice(i + 2); if (ok(r)) return r; for (const c of ACC[m[i]] || '') { r = m.slice(0, i) + c + m.slice(i + 1); r = r.slice(0, i) + r[i + 1] + r[i] + r.slice(i + 2); if (ok(r)) return r } }
  for (let i = 0; i < n; i++) { r = m.slice(0, i) + m[i] + m.slice(i); if (ok(r)) return r; if (m[i] === m[i + 1]) { r = m.slice(0, i) + m.slice(i + 1); if (ok(r)) return r } }
  if (!tout || n < 5) return null;
  for (let i = 1; i < n; i++) { r = m.slice(0, i) + m.slice(i + 1); if (ok(r)) return r } for (let i = 1; i <= n; i++) for (const c of ABC) { r = m.slice(0, i) + c + m.slice(i); if (ok(r)) return r } for (let i = 1; i < n; i++) for (const c of ABC) { r = m.slice(0, i) + c + m.slice(i + 1); if (ok(r)) return r }
  return null
}
const maj = (m, j) => m[0] !== m[0].toLowerCase() ? j[0].toUpperCase() + j.slice(1) : j;
/** `textes` : [chemin, texte][]. Rend { m: mot écrit, j: mot proposé, re } sans doublon. Les noms propres et les sigles sont laissés tranquilles. */
export function trouver(textes, d, en) {
  const l = [], vus = new Set(), dire = (m, j) => { if (vus.has(m)) return; vus.add(m); l.push({ m, j, re: new RegExp(`(?<!\\p{L})${m.replace(/[^\p{L}\s]/gu, '\\$&')}(?!\\p{L})`, 'gu') }) };
  for (const [, x] of textes) {
    if (!en) for (const [re, j] of PHRASES) for (const [m] of x.matchAll(re)) dire(m.trim(), maj(m, (typeof j === 'function' ? j(m) : j).trim()));
    for (const { 0: m, index } of x.matchAll(/\p{L}+/gu)) {
      const w = m.toLowerCase(), cap = w !== m; if (m.length < 4 || cap && m.slice(1) !== w.slice(1) || vus.has(m) || CONNUS.has(w) || a(d, w) || a(d, m) || /[\d@./]/.test(x[index - 1] || '') || /[\d@/]/.test(x[index + m.length] || '')) continue;
      if (cap && index && !/[.!?\n]\s*$/.test(x.slice(0, index))) continue; if (/œ|oe/.test(w) && a(d, w.replace('oe', 'œ'))) { if (/oe/.test(w)) dire(m, maj(m, w.replace('oe', 'œ'))); continue }
      const j = proches(d, w, !cap); if (j) dire(m, maj(m, j))
    }
  }
  return l
}
export const chercher = async (textes, en) => trouver(textes, await lire(en ? 'en' : 'fr'), en);

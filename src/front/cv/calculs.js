/** Calculs de la facture et lecture de ce que l'on écrit sur la page. Fonctions pures, sans DOM. */
export const r2 = v => Math.round((v + Number.EPSILON) * 100) / 100;
export const iso = d => { const x = new Date(d), n = v => String(v).padStart(2, '0'); return `${x.getFullYear()}-${n(x.getMonth() + 1)}-${n(x.getDate())}` };
/** « 1 250,50 € » ou « £1,250.50 » vers 1250.5 ; null si ce n'est pas un nombre. */
export const lireNombre = (x, en) => { let s = String(x).replace(/[^\d.,-]/g, ''); s = en ? s.replace(/,/g, '') : s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s; return /\d/.test(s) && Number.isFinite(+s) ? +s : null };
/** « 31/12/2026 » vers « 2026-12-31 » ; null si la date n'existe pas. */
export const lireDate = x => { const m = /^\s*(\d{1,2})[/. -](\d{1,2})[/. -](\d{4})\s*$/.exec(x); if (!m) return null; const [, j, mo, a] = m.map(Number), d = new Date(a, mo - 1, j); return d.getMonth() === mo - 1 && d.getDate() === j ? iso(d) : null };
/** Totaux : arrondis au centime, taxe calculée par taux après la remise. */
export function sommes(d) {
  const by = {}; let ht = 0; for (const r of d.rows) { const a = r2((+r.q || 0) * (+r.p || 0)), v = d.vat ? +r.v || 0 : 0; ht = r2(ht + a); by[v] = r2((by[v] || 0) + a) }
  const k = 1 - (+d.disc || 0) / 100, rem = r2(ht - ht * k), tv = Object.entries(by).map(([v, a]) => [+v, r2(a * k), r2(a * k * v / 100)]).filter(x => x[0]), ttc = r2(r2(ht - rem) + tv.reduce((s, x) => s + x[2], 0)), paid = Math.min(ttc, Math.max(0, r2(+d.paid || 0))); return { ht, rem, tv, ttc, paid, left: r2(ttc - paid) }
}

/** Description pdfmake sans ses blocs vides : dans le PDF, un texte vide prendrait la hauteur d'une ligne. */
export function sansVide(n) {
  if (!n || typeof n !== 'object') return n;
  const plein = l => l.filter(x => x !== '' && x != null).map(sansVide);
  if (Array.isArray(n)) return plein(n);
  if (n.text === '' && n.margin) return { stack: [], margin: n.margin, ...(n.width === undefined ? {} : { width: n.width }) };
  const r = { ...n };
  for (const k of ['content', 'stack']) if (r[k]) r[k] = Array.isArray(r[k]) ? plein(r[k]) : sansVide(r[k]);
  for (const k of ['columns', 'ul']) if (r[k]) r[k] = r[k].map(sansVide);
  if (r.table) r.table = { ...r.table, body: r.table.body.map(l => l.map(sansVide)) };
  return r;
}

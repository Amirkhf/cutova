/**
 * Un document en ligne peut venir de quelqu'un d'autre : chaque champ est remis au type attendu avant d'arriver dans l'outil.
 * Les champs inconnus ne passent que s'ils sont simples (texte, nombre, oui ou non). À appliquer après `safeData`.
 */
const S = v => v == null ? '' : typeof v === 'object' ? '' : String(v), N = d => v => Number.isFinite(+v) && typeof v !== 'object' ? +v : d, B = v => !!v, own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const HEX = d => v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : d, ONE = (...l) => v => l.includes(v) ? v : l[0], FONT = d => v => typeof v === 'string' && /^[A-Za-z]\w{0,40}$/.test(v) ? v : d;
const IMG = v => { if (typeof v !== 'string') return null; const m = /^data:image\/(png|jpeg|webp|gif);base64,/.exec(v); return m && !/[^\w+/=]/.test(v.slice(m[0].length)) ? v : null };
const obj = shape => v => { const o = {}, s = v && typeof v === 'object' && !Array.isArray(v) ? v : {}; for (const [k, x] of Object.entries(s)) if (own(shape, k)) o[k] = shape[k](x); else if (/^\w{1,30}$/.test(k) && ['string', 'number', 'boolean'].includes(typeof x)) o[k] = x; return o };
const must = (shape, keys) => v => { const o = obj(shape)(v); for (const k of keys) if (!own(o, k)) o[k] = shape[k](undefined); return o }, list = (f, max) => v => (Array.isArray(v) ? v : []).slice(0, max).map(f);
const words = (...l) => Object.fromEntries(l.map(k => [k, S])), full = shape => must(shape, Object.keys(shape));

const ENTRY = obj(words('role', 'place', 'dates', 'text')), CV_D = { ...words('name', 'title', 'email', 'phone', 'city', 'link', 'profile', 'skills', 'langs', 'hobbies', 'certs'), exp: list(ENTRY, 200), edu: list(ENTRY, 200) };
const shapes = clean => ({
  'resume-builder': full({ own: () => true, d: must({ ...CV_D, photo: IMG, round: IMG }, Object.keys(CV_D)), s: must({ tpl: v => typeof v === 'string' && /^[a-z]{2,20}$/.test(v) ? v : N(0)(v), photo: B, one: B, zoom: v => Math.min(1.2, Math.max(.8, N(1)(v))), col: HEX(null), f: FONT(''), hf: FONT(''), ad: S }, ['tpl', 'photo', 'one']) }),
  'cover-letter': full({ ...words('name', 'title', 'email', 'phone', 'city', 'to', 'date', 'subj', 'body'), tpl: ONE('band', 'line', 'plain'), col: HEX('#5f6b51'), font: FONT('Schibsted'), size: v => Math.min(13, Math.max(9, N(11)(v))), sig: IMG, one: v => v !== false }),
  'invoice-generator': must({ type: ONE('inv', 'quo'), ...words('no', 'date', 'due', 'from', 'to', 'note', 'iban', 'bic'), rows: list(full({ d: S, q: N(0), p: N(0), v: N(0) }), 500), vat: B, cur: ONE('EUR', 'CHF', 'GBP', 'USD', 'CAD'), disc: N(0), paid: N(0), col: HEX('#5f6b51'), logo: IMG }, ['type', 'no', 'date', 'due', 'from', 'to', 'note', 'rows', 'vat', 'cur', 'disc', 'col', 'logo']),
  'write-document': must({ html: v => clean(S(v)), ...words('title', 'sub', 'by', 'info'), col: HEX('#5f6b51'), font: FONT('Lora'), logo: IMG }, ['html', 'title', 'sub', 'by', 'info']),
  'qr-code-generator': full({ kind: ONE('url', 'txt', 'wifi', 'vc', 'mail', 'tel', 'sms', 'wa', 'map', 'ev'), ...words('url', 'txt', 'ssid', 'pw', 'name', 'tel', 'mail', 'org', 'to', 'sub', 'msg', 'ev', 'at', 'on', 'off', 'cap', 'web', 'job', 'place'), sec: ONE('WPA', 'WEP', 'nopass'), fg: HEX('#131113'), bg: HEX('#fefefb'), shape: ONE('sq', 'dot'), logo: IMG, font: FONT('Schibsted') }),
  'chart-maker': full({ type: ONE('bar', 'hbar', 'line', 'stack', 'area', 'pie', 'full'), ...words('title', 'data', 'unit'), pal: ONE(0, 1, 2), vals: B, bg: HEX('#fefefb'), size: ONE('1200x750', '1600x900', '1080x1080', '1080x1350'), custom: list(HEX(null), 6), font: FONT('Schibsted') }),
});
/** Pages d'un design : images contenues dans le document, ou images des modèles servies par ce site. Jamais une autre adresse. */
const PIC = v => { const d = IMG(v); if (d || typeof v !== 'string' || !v) return d || ''; try { const u = new URL(v, location.origin); return u.origin === location.origin && /^\/(?!api\/)[\w./-]+\.(webp|png|jpe?g)$/.test(u.pathname) ? u.pathname : '' } catch { return '' } };
const blank = y => y && typeof y === 'object' && /^image$/i.test(y.type) && !PIC(y.src);
const page = v => { const o = {}; for (const [k, x] of Object.entries(v)) o[k] = /^(src|source|href|xlink:href)$/.test(k) ? PIC(x) : Array.isArray(x) ? x.filter(y => !blank(y)).map(y => y && typeof y === 'object' && !Array.isArray(y) ? page(y) : y) : x && typeof x === 'object' ? page(x) : x; return o };
const design = v => { const side = x => Math.min(8000, Math.max(16, N(1080)(x))), pages = (Array.isArray(v.pages) ? v.pages : []).filter(p => p && typeof p === 'object' && Array.isArray(p.objects)).slice(0, 200).map(page); if (!pages.length) throw Error('unsafe'); return { W: side(v.W), H: side(v.H), mm: Array.isArray(v.mm) && v.mm.length === 2 && v.mm.every(x => x > 0) ? v.mm.map(N(100)) : null, pages } };
export const safeState = (k, v, clean) => { const f = shapes(clean); return own(f, k) ? f[k](v) : design(v) };

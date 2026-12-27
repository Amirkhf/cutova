import * as C from './core.js';
const { h, t, I, btn, ibtn, work, range, select, seg, color, check, text, group, layout, dropzone, toCanvas, canvas, scaled, fit, toBlob, EXT, save, busy, compare, crop, alphaBox, base, size, zip, drag, clamp, fail, toast } = C;
const IMG = 'image/*,.heic,.heif', one = (root, o, on) => { const z = dropzone({ accept: IMG, title: t('Déposez une photo', 'Drop a photo'), ...o }, async f => { try { await on(f) } catch (e) { fail(e) } }); root.replaceChildren(z); if (o.doc?.blob?.type.startsWith('image/')) z.take([new File([o.doc.blob], o.doc.name, { type: o.doc.blob.type })]) };
const again = f => btn(t('Autre photo', 'Another photo'), f, '.alt');
const fmt = (v, on, l = ['image/png', 'image/jpeg', 'image/webp']) => seg(t('Format', 'Format'), l.map(x => [x, EXT[x].toUpperCase()]), v, on);
const steps = (b, label) => (p, s) => b.set(p, s === 'load' ? t('Première fois : chargement du modèle', 'First time: loading the model') : label);

/* ---------- supprimer le fond ---------- */
function removeBg(root, { k, doc }) {
  let kill;
  const start = () => { kill?.(); one(root, { sample: C.sample('person.webp'), doc }, async ([f]) => { doc = null; await edit(f) }) };
  async function edit(f) {
    const src = await toCanvas(f), { stage, side } = layout(root), pv = canvas(1, 1), view = h('div.view.chk', pv), b = busy(stage, t('Détourage en cours', 'Removing the background')); stage.prepend(view);
    const small = fit(src, 1400); pv.width = small.width; pv.height = small.height; pv.getContext('2d').drawImage(small, 0, 0); b.signal.onabort = () => { C.stopAi('cut'); start() };
    const r = await C.cutout(src, steps(b, t('Détourage en cours', 'Removing the background'))); b.done();
    const auto = canvas(r.mask.width, r.mask.height); auto.getContext('2d').drawImage(r.mask, 0, 0);
    let bg = { white: '#ffffff', blur: 'blur' }[new URLSearchParams(location.search).get('bg')] || 'none', photo = null, blur = 18, shadow = false, tight = false, mode = 'none', sz = 40, type = 'image/png', cut = r.cut, undo = [], dirty = true;
    const scene = max => { // rendu final, taille réelle ou aperçu
      if (dirty) { cut = C.compose(src, r.mask, r.fg); dirty = false }
      const K = max ? Math.min(1, max / Math.max(src.width, src.height)) : 1, w = Math.round(src.width * K), H = Math.round(src.height * K), o = canvas(w, H), x = o.getContext('2d'); x.imageSmoothingQuality = 'high';
      if (bg === 'blur') { x.filter = `blur(${blur * w / 900}px)`; const m = blur * w / 450; x.drawImage(src, -m, -m, w + 2 * m, H + 2 * m); x.filter = 'none' } else if (bg === 'photo' && photo) { const q = Math.max(w / photo.width, H / photo.height); x.drawImage(photo, (w - photo.width * q) / 2, (H - photo.height * q) / 2, photo.width * q, photo.height * q) } else if (bg !== 'none') { x.fillStyle = bg; x.fillRect(0, 0, w, H) }
      if (shadow) { x.shadowColor = '#00000073'; x.shadowBlur = w * .035; x.shadowOffsetY = w * .016 } x.drawImage(cut, 0, 0, w, H); x.shadowColor = 'transparent';
      if (!tight) return o; const bx = alphaBox(fit(cut, 900)), q = w / fit(cut, 900).width, p = Math.round(Math.max(w, H) * .02), X = Math.max(0, bx.x * q - p), Y = Math.max(0, bx.y * q - p); return crop(o, { x: X, y: Y, w: Math.min(w - X, bx.w * q + 2 * p), h: Math.min(H - Y, bx.h * q + 2 * p) });
    };
    const paint = () => { const s = scene(1400); pv.width = s.width; pv.height = s.height; pv.getContext('2d').drawImage(s, 0, 0); view.classList.toggle('chk', bg === 'none') }; paint();
    // gomme et pinceau, sur le masque
    const ring = h('i', { style: { position: 'absolute', borderRadius: '50%', border: '2px solid #131113', boxShadow: '0 0 0 1.5px #fff', pointerEvents: 'none', display: 'none', transform: 'translate(-50%,-50%)' } }); view.append(ring);
    const at = e => { const q = pv.getBoundingClientRect(); return [(e.clientX - q.left) / q.width * r.mask.width, (e.clientY - q.top) / q.height * r.mask.height, r.mask.width / q.width] };
    const dab = (a, b, w) => { const x = r.mask.getContext('2d'); x.save(); x.globalCompositeOperation = mode === 'erase' ? 'destination-out' : 'source-over'; x.lineCap = 'round'; x.lineWidth = w; x.filter = `blur(${w * .06}px)`; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0] + .01, b[1]); x.stroke(); x.restore(); const g = r.fg.getContext('2d'); g.save(); g.globalCompositeOperation = 'destination-out'; if (mode === 'keep') { g.lineCap = 'round'; g.lineWidth = w; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0] + .01, b[1]); g.stroke() } g.restore(); dirty = true };
    let raf; const soon = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(paint) };
    pv.style.touchAction = 'none'; pv.onpointermove = e => { if (mode === 'none') return; const q = view.getBoundingClientRect(); Object.assign(ring.style, { display: 'block', left: e.clientX - q.left + 'px', top: e.clientY - q.top + 'px', width: sz + 'px', height: sz + 'px' }) }; pv.onpointerleave = () => ring.style.display = 'none';
    drag(pv, e => { if (mode === 'none' || tight) { if (tight && mode !== 'none') toast(t('Désactivez « Recadrer » pour retoucher.', 'Turn off “Crop” to retouch.')); return } const s = canvas(r.mask.width, r.mask.height); s.getContext('2d').drawImage(r.mask, 0, 0); undo.push(s); if (undo.length > 15) undo.shift(); ub.disabled = false; let p = at(e); dab(p, p, sz * p[2]); soon(); return { move: m => { const q = at(m); dab(p, q, sz * q[2]); p = q; soon() } } });
    const back = m => { const x = r.mask.getContext('2d'); x.clearRect(0, 0, r.mask.width, r.mask.height); x.drawImage(m, 0, 0); dirty = true; paint() };
    const ub = ibtn(I.undo, t('Annuler', 'Undo'), () => { const m = undo.pop(); if (m) back(m); ub.disabled = !undo.length }); ub.disabled = true;
    const key = e => { if ((e.ctrlKey || e.metaKey) && e.key === 'z' && undo.length) { e.preventDefault(); ub.click() } }; addEventListener('keydown', key); kill = () => removeEventListener('keydown', key);
    const bl = range(t('Flou', 'Blur'), { min: 4, max: 60, value: blur }, v => { blur = v; soon() }); bl.hidden = true;
    const setBg = v => { bg = v; bl.hidden = v !== 'blur'; cs.set(v); paint() }, cs = color(t('Couleur', 'Colour'), bg, setBg, ['#fefefb', '#131113', '#e7eacb', '#8f9b7e', '#2545f0', '#f2b632'], 'none');
    side.append(group(t('Fond', 'Background'), cs, h('div.seg', h('button', { type: 'button', onclick: () => setBg('blur') }, t('Flouter', 'Blur')), h('button', { type: 'button', onclick: async () => { const [p] = await C.pick(IMG); if (p) { photo = await toCanvas(p, 3000).catch(fail); if (photo) setBg('photo') } } }, t('Mettre une photo', 'Use a photo'))), bl, check(t('Ombre', 'Shadow'), false, v => { shadow = v; paint() }), check(t('Recadrer sur le sujet', 'Crop to subject'), false, v => { tight = v; paint() })),
      group(t('Retoucher', 'Retouch'), seg(t('Pinceau', 'Brush'), [['none', t('Aucun', 'None')], ['erase', t('Effacer', 'Erase')], ['keep', t('Restaurer', 'Restore')]], mode, v => { mode = v; pv.style.cursor = v === 'none' ? '' : 'crosshair' }), range(t('Taille', 'Size'), { min: 8, max: 160, value: sz, unit: ' px' }, v => sz = v), h('div.row', ub, btn(t('Tout recommencer', 'Start over'), () => { undo.push(copyOf(r.mask)); ub.disabled = false; back(auto) }, '.alt'))),
      group(null, fmt(type, v => type = v), again(start)), work(t('Télécharger', 'Download'), async () => { const o = scene(); await save(await toBlob(o, type, .93), `${base(f.name)} ${t('sans fond', 'cutout')}.${EXT[type]}`, { tool: k, thumb: o }) }, '.main'));
  }
  start(); return () => kill?.();
}
const copyOf = c => { const o = canvas(c.width, c.height); o.getContext('2d').drawImage(c, 0, 0); return o };

/* ---------- agrandir ---------- */
function upscale(root, { k, doc }) {
  const start = () => one(root, { sample: async () => { const c = scaled(await toCanvas((await C.sample('animal.webp')())[0]), 320, 213); return [new File([await toBlob(c, 'image/jpeg', .8)], 'chat.jpg', { type: 'image/jpeg' })] }, doc }, async ([f]) => { doc = null; edit(f, await toCanvas(f)) });
  function edit(f, src) {
    const { stage, side } = layout(root); let z = 4, type = f.type === 'image/png' ? 'image/png' : 'image/jpeg', out = null; const lim = 2200;
    if (Math.max(src.width, src.height) > lim) { src = fit(src, lim); toast(t('Photo déjà grande : elle est ramenée à 2200 px avant l’agrandissement.', 'Already large: reduced to 2200 px before upscaling.')) }
    const view = h('div.view', copyOf(src)), dim = h('p.hint'); stage.append(view); const say = () => dim.textContent = `${src.width} × ${src.height} → ${src.width * z} × ${src.height * z} px`; say();
    const go = work(t('Agrandir', 'Upscale'), async () => {
      const b = busy(stage, t('Préparation', 'Getting ready')); b.signal.onabort = () => C.stopAi('up');
      try {
        const d = src.getContext('2d').getImageData(0, 0, src.width, src.height), on = (p, s) => b.set(p, s === 'load' ? t('Première fois : chargement du modèle', 'First time: loading the model') : s > 1 ? t(`Encore ${s > 90 ? Math.round(s / 60) + ' min' : s + ' s'} environ`, `About ${s > 90 ? Math.round(s / 60) + ' min' : s + ' s'} left`) : t('Presque fini', 'Almost done'));
        const r = await C.upscale(src, on);
        let o = canvas(r.width, r.height); o.getContext('2d').putImageData(new ImageData(r.data, r.width, r.height), 0, 0);
        let tr = false; for (let i = 3; i < d.data.length; i += 4) if (d.data[i] < 250) { tr = true; break } if (tr) { const x = o.getContext('2d'); x.globalCompositeOperation = 'destination-in'; x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, o.width, o.height) }
        out = o; show()
      } finally { b.done() }
    }, '.main');
    const show = () => { const p = fit(out, 1800), a = scaled(src, src.width, src.height), q = canvas(p.width, p.height), x = q.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'low'; x.drawImage(a, 0, 0, q.width, q.height); view.replaceChildren(compare(q, p)); view.classList.add('chk'); go.replaceWith(dl) };
    const dl = work(t('Télécharger', 'Download'), async () => { const o = z === 4 ? out : scaled(out, src.width * z, src.height * z); await save(await toBlob(o, type, .93), `${base(f.name)} x${z}.${EXT[type]}`, { tool: k, thumb: o }) }, '.main');
    side.append(group(t('Taille finale', 'Final size'), seg(t('Agrandissement', 'Scale'), [[2, '×2'], [3, '×3'], [4, '×4']], z, v => { z = +v; say() }), dim), group(null, fmt(type, v => type = v), h('p.hint', t('Le calcul se fait sur votre appareil. Une carte graphique récente va bien plus vite.', 'This runs on your device. A recent graphics card is much faster.')), again(start)), go);
  }
  start(); return () => C.stopAi('up');
}

/* ---------- lots : compresser et convertir ---------- */
function batch(root, { k, doc }, o) {
  let items = [], run = 0; const start = () => { items = []; one(root, { multiple: true, title: t('Déposez vos photos', 'Drop your photos'), doc, sample: async () => [...await C.sample('person.webp')(), ...await C.sample('car.webp')(), ...await C.sample('product.webp')()] }, async fs => { doc = null; open(); await add(fs) }) }; let list, sum, dl;
  function open() { const l = layout(root); l.stage.style.placeItems = 'start stretch'; list = h('div.files'); l.stage.append(list); sum = h('p.hint'); dl = work(t('Télécharger', 'Download'), out, '.main'); dl.disabled = true; l.side.append(...o.controls(redo), group(null, sum, h('div.row', btn(t('Ajouter', 'Add'), async () => add(await C.pick(IMG, true)), '.alt'), btn(t('Vider', 'Clear'), start, '.alt'))), dl) }
  async function add(fs) { for (const f of fs) { try { const c = await toCanvas(f); items.push({ f, c, th: fit(c, 160) }) } catch (e) { toast(`${f.name} : ${e.message}`, true) } } if (!items.length) return start(); redo() }
  const redo = () => { run++; dl.disabled = true; for (const it of items) it.out = it.err = null; later() }, later = C.debounce(async () => { const me = ++run; draw(); for (const it of items) { try { it.out = await o.make(it) } catch (e) { it.err = e.message } if (me !== run) return; draw() } }, 180);
  const draw = () => { list.replaceChildren(...items.map((it, i) => h('div.file.nh', h('span.im', it.th), h('div', h('b', it.f.name), h('small', it.out ? `${it.out.w} × ${it.out.h}, ${size(it.f.size)} → ${size(it.out.b.size)}` : t('Calcul…', 'Working…'), it.out && it.out.b.size < it.f.size ? h('strong', ` −${Math.round(100 - it.out.b.size / it.f.size * 100)} %`) : null)), h('div.row', { style: { flexWrap: 'nowrap' } }, ibtn(I.down, t('Télécharger', 'Download'), () => it.out && one1(it).catch(fail)), ibtn(I.x, t('Retirer', 'Remove'), () => { items.splice(i, 1); items.length ? draw() : start() }))))); const ok = items.every(i => i.out); dl.disabled = !ok; dl.textContent = items.length > 1 ? t(`Tout télécharger (${items.length})`, `Download all (${items.length})`) : t('Télécharger', 'Download'); const a = items.reduce((s, i) => s + i.f.size, 0), b = items.reduce((s, i) => s + (i.out?.b.size || 0), 0); sum.textContent = ok ? `${size(a)} → ${size(b)}` : '' };
  const nm = it => `${base(it.f.name)}${o.suffix || ''}.${EXT[it.out.b.type] || 'png'}`, one1 = it => save(it.out.b, nm(it), { tool: k });
  const out = async () => { for (let bad; items.some(i => !i.out); await new Promise(r => setTimeout(r, 60))) if (bad = items.find(i => i.err)) throw Error(`${bad.f.name} : ${bad.err}`); if (items.length === 1) return one1(items[0]); await save(await zip(items.map(i => [nm(i), i.out.b])), t('photos', 'photos') + '.zip', { tool: k, thumb: items[0].th }) };
  start(); return () => { run++ };
}
function compressImg(root, ctx) {
  let mode = 'q', q = .72, kb = 200, type = 'auto', max = 0;
  const enc = async (c, ty, q) => { const b = await toBlob(c, ty, q); if (b.type !== ty) throw Error(t('Ce navigateur ne sait pas écrire ce format.', 'This browser cannot write this format.')); return b };
  return batch(root, ctx, {
    suffix: t(' léger', ' light'), async make({ f, c }) {
      let s = max && Math.max(c.width, c.height) > max ? fit(c, max) : c; let ty = type; if (ty === 'auto') { ty = f.type === 'image/png' && hasAlpha(s) || f.type === 'image/webp' ? 'image/webp' : 'image/jpeg' } if (ty === 'image/webp') { const p = await toBlob(canvas(2, 2), ty); if (p.type !== ty) ty = f.type === 'image/png' ? 'image/png' : 'image/jpeg' }
      if (mode === 'q') { const b = await enc(s, ty, q); return !max && b.size >= f.size && f.type === b.type ? { b: f, w: c.width, h: c.height } : { b, w: s.width, h: s.height } }
      const goal = kb * 1024; if (!max && f.size <= goal && (type === 'auto' ? /^image\/(jpeg|png|webp)$/ : RegExp(`^${type}$`)).test(f.type)) return { b: f, w: c.width, h: c.height }; // déjà assez légère : ne pas l'alourdir
      for (let g = 0; g < 9; g++) { let lo = .2, hi = .95, best = null; for (let i = 0; i < 7; i++) { const m = (lo + hi) / 2, b = await enc(s, ty, m); if (b.size <= goal) { best = b; lo = m } else hi = m } if (best) return { b: best, w: s.width, h: s.height }; s = scaled(s, s.width * .78, s.height * .78) } throw Error(t('Impossible de descendre aussi bas.', 'Cannot go that low.'))
    }, controls: re => {
      const a = range(t('Qualité', 'Quality'), { min: 20, max: 95, value: 72, unit: ' %' }, v => { q = v / 100; re() }), b = text(t('Taille maximale en Ko', 'Maximum size in KB'), kb, v => { if (v >= 5) { kb = v; quick.set(v); re() } }, { type: 'number', min: 5, mode: 'numeric' }); b.hidden = true;
      const KB = t('Ko', 'KB'), quick = seg(t('Poids maximum', 'Maximum weight'), [50, 100, 200, 500].map(v => [v, `${v} ${KB}`]), 0, v => { kb = v; b.input.value = v; by.set('kb'); way('kb') });
      const way = v => { mode = v; a.hidden = v !== 'q'; b.hidden = v === 'q'; quick.set(v === 'q' ? 0 : kb); re() }, by = seg(t('Régler par', 'Set by'), [['q', t('Qualité', 'Quality')], ['kb', t('Taille maximale', 'Maximum size')]], mode, way);
      return [group(t('Compression', 'Compression'), quick, by, a, b, select(t('Format', 'Format'), [['auto', t('Automatique', 'Automatic')], ['image/jpeg', 'JPG'], ['image/webp', 'WebP']], type, v => { type = v; re() }), select(t('Côté le plus long', 'Longest side'), [[0, t('Garder', 'Keep')], [3000, '3000 px'], [2000, '2000 px'], [1600, '1600 px'], [1080, '1080 px']], 0, v => { max = +v; re() }))]
    }
  });
}
const hasAlpha = c => { const d = fit(c, 300).getContext('2d').getImageData(0, 0, Math.min(300, c.width), Math.min(300, c.height)).data; for (let i = 3; i < d.length; i += 4) if (d[i] < 250) return true; return false };
function convertImg(root, ctx) {
  let type = 'image/jpeg', q = .9, mode = 'keep', w = 1080, H = 1080, pc = 50, cover = 'cover', bg = '#fefefb';
  return batch(root, ctx, {
    async make({ c }) {
      let s = c; if (mode === 'max') s = fit(c, w); else if (mode === 'pct') s = scaled(c, c.width * pc / 100, c.height * pc / 100); else if (mode === 'exact') { s = canvas(w, H); const x = s.getContext('2d'), k = cover === 'cover' ? Math.max(w / c.width, H / c.height) : Math.min(w / c.width, H / c.height); if (cover !== 'cover') { x.fillStyle = bg; x.fillRect(0, 0, w, H) } const p = scaled(c, c.width * k, c.height * k); x.drawImage(p, (w - p.width) / 2, (H - p.height) / 2) }
      const b = await toBlob(s, type, q); if (b.type !== type) throw Error(t('Format non pris en charge ici.', 'Format not supported here.')); return { b, w: s.width, h: s.height }
    }, controls: re => {
      const num = (l, v, f) => text(l, v, x => { if (x > 0 && x <= 12000) { f(Math.round(x)); re() } }, { type: 'number', min: 1, mode: 'numeric' }), A = num(t('Largeur', 'Width'), w, v => w = v), B = num(t('Hauteur', 'Height'), H, v => H = v), P = range(t('Échelle', 'Scale'), { min: 5, max: 200, value: pc, unit: ' %' }, v => { pc = v; re() }), F = seg(t('Cadrage', 'Framing'), [['cover', t('Remplir', 'Fill')], ['contain', t('Tout garder', 'Keep all')]], cover, v => { cover = v; re() }), Q = range(t('Qualité', 'Quality'), { min: 30, max: 100, value: 90, unit: ' %' }, v => { q = v / 100; re() });
      const sync = () => { A.hidden = !['max', 'exact'].includes(mode); A.querySelector('label').firstChild.textContent = mode === 'max' ? t('Côté le plus long', 'Longest side') : t('Largeur', 'Width'); B.hidden = F.hidden = mode !== 'exact'; P.hidden = mode !== 'pct'; Q.hidden = type === 'image/png' }; sync();
      return [group(t('Convertir en', 'Convert to'), fmt(type, v => { type = v; sync(); re() }, ['image/jpeg', 'image/png', 'image/webp']), Q), group(t('Taille', 'Size'), select(t('Redimensionner', 'Resize'), [['keep', t('Garder la taille', 'Keep size')], ['max', t('Limiter le côté le plus long', 'Limit the longest side')], ['exact', t('Taille exacte', 'Exact size')], ['pct', t('Pourcentage', 'Percentage')]], mode, v => { mode = v; sync(); re() }), A, B, P, F)]
    }
  });
}

/* ---------- flouter ---------- */
function blurPhoto(root, { k, doc }) {
  const start = () => one(root, { sample: C.sample('car.webp'), doc }, async ([f]) => { doc = null; edit(f, await toCanvas(f)) });
  function edit(f, src) {
    const { stage, side } = layout(root), prev = fit(src, 1600), pv = copyOf(prev), sf = h('div', pv), view = h('div.view', sf); stage.append(view); let style = 'blur', force = 50, shape = 'rect', type = f.type === 'image/png' ? 'image/png' : 'image/jpeg', raf;
    const render = c => {
      const o = copyOf(c), x = o.getContext('2d'), W = o.width, H = o.height;
      for (const b of B.items) {
        const X = Math.max(0, b.x * W), Y = Math.max(0, b.y * H), w = Math.min(W, (b.x + b.w) * W) - X, hh = Math.min(H, (b.y + b.h) * H) - Y; if (w < 1 || hh < 1) continue; x.save(); x.beginPath(); b.shape === 'round' ? x.ellipse((b.x + b.w / 2) * W, (b.y + b.h / 2) * H, b.w * W / 2, b.h * H / 2, 0, 0, 7) : x.rect(X, Y, w, hh); x.clip();
        if (style === 'solid') { x.fillStyle = '#131113'; x.fillRect(X, Y, w, hh) } else { const n = clamp(Math.round(26 - force * .23), 3, 24), lo = canvas(Math.max(2, w >= hh ? n : n * w / hh), Math.max(2, hh > w ? n : n * hh / w)), y = lo.getContext('2d'); y.imageSmoothingQuality = 'high'; y.drawImage(scaled(crop(c, { x: X, y: Y, w, h: hh }), lo.width, lo.height), 0, 0); if (style === 'pixel') x.imageSmoothingEnabled = false; else { x.imageSmoothingQuality = 'high'; x.filter = `blur(${Math.max(w, hh) / n * .55}px)` } const e = style === 'pixel' ? 0 : Math.max(w, hh) / n; x.drawImage(lo, X - e, Y - e, w + 2 * e, hh + 2 * e) } x.restore()
      } return o
    };
    const paint = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => pv.getContext('2d').drawImage(render(prev), 0, 0)) }, B = new C.Boxes(sf, { onchange: paint });
    const mk = (x, y, w, hh) => { const el = h('div', { style: { position: 'absolute', inset: 0, borderRadius: shape === 'round' ? '50%' : 0, boxShadow: '0 0 0 1.5px #fefefbcc' } }); return B.add({ x, y, w, h: hh, el, shape }) };
    drag(sf, e => { const R = sf.getBoundingClientRect(), x = (e.clientX - R.left) / R.width, y = (e.clientY - R.top) / R.height; let b; return { move(m) { const X = clamp((m.clientX - R.left) / R.width, 0, 1), Y = clamp((m.clientY - R.top) / R.height, 0, 1); if (!b) { if (Math.hypot(X - x, Y - y) < .01) return; b = mk(x, y, .01, .01) } b.x = Math.min(x, X); b.y = Math.min(y, Y); b.w = Math.max(.01, Math.abs(X - x)); b.h = Math.max(.01, Math.abs(Y - y)); B.place(b); paint() }, up() { if (!b) B.select(null) } } });
    sf.style.cursor = 'crosshair'; mk(.36, .4, .28, .2);
    side.append(group(t('Zones', 'Areas'), h('p.hint', t('Tracez un cadre sur ce qu’il faut cacher.', 'Draw a box over what to hide.')), seg(t('Forme', 'Shape'), [['rect', t('Rectangle', 'Rectangle')], ['round', t('Ovale', 'Oval')]], shape, v => shape = v), btn(t('Ajouter une zone', 'Add an area'), () => mk(.4, .4, .2, .15), '.alt')), group(t('Effet', 'Effect'), seg(t('Style', 'Style'), [['blur', t('Flou', 'Blur')], ['pixel', t('Pixels', 'Pixels')], ['solid', t('Noir', 'Black')]], style, v => { style = v; fo.hidden = v === 'solid'; paint() }), fo()), group(null, fmt(type, v => type = v), again(start)), work(t('Télécharger', 'Download'), async () => { if (!B.items.length) throw Error(t('Ajoutez d’abord une zone.', 'Add an area first.')); const o = render(src); await save(await toBlob(o, type, .93), `${base(f.name)} ${t('flouté', 'blurred')}.${EXT[type]}`, { tool: k, thumb: o }) }, '.main'));
    function fo() { return fo = range(t('Force', 'Strength'), { min: 0, max: 100, value: force }, v => { force = v; paint() }) }
  }
  start();
}

/* ---------- améliorer ---------- */
function enhance(root, { k, doc }) {
  const start = () => one(root, { sample: C.sample('car.webp'), doc }, async ([f]) => { doc = null; edit(f, await toCanvas(f)) });
  const Z = { exp: 0, con: 0, hi: 0, sh: 0, sat: 0, temp: 0, sharp: 0, vig: 0 };
  const apply = (c, v) => {
    const w = c.width, H = c.height, o = canvas(w, H), x = o.getContext('2d', { willReadFrequently: true }); x.drawImage(c, 0, 0); const lut = new Float32Array(256), g = 2 ** (v.exp / 60), con = v.con / 100;
    for (let i = 0; i < 256; i++) { let a = i / 255 * g; a = a > 1 ? 1 : a; const lo = (1 - a) ** 2 * a * 2.6, hi = a * a * (1 - a) * 2.6; a += v.sh / 100 * lo * .55 + v.hi / 100 * hi * .55; const s = a * a * (3 - 2 * a); a = con >= 0 ? a + (s - a) * con * 1.3 : a + (.5 + (a - .5) * .5 - a) * -con; lut[i] = Math.min(1, Math.max(0, a)) * 255 }
    const sat = 1 + v.sat / 100, tr = 1 + v.temp / 420, tb = 1 - v.temp / 420, R2 = (w * w + H * H) / 4;
    for (let y0 = 0; y0 < H; y0 += 512) {
      const n = Math.min(512, H - y0), im = x.getImageData(0, y0, w, n), d = im.data; for (let y = 0, i = 0; y < n; y++) { const dy = y + y0 - H / 2; for (let X = 0; X < w; X++, i += 4) { let r = lut[d[i]] * tr, gg = lut[d[i + 1]], b = lut[d[i + 2]] * tb; const l = r * .299 + gg * .587 + b * .114; r = l + (r - l) * sat; gg = l + (gg - l) * sat; b = l + (b - l) * sat; if (v.vig) { const q = 1 - v.vig / 100 * .85 * Math.pow((dy * dy + (X - w / 2) ** 2) / R2, 1.4); r *= q; gg *= q; b *= q } d[i] = r; d[i + 1] = gg; d[i + 2] = b } } x.putImageData(im, 0, y0)
    }
    if (v.sharp) { const b = canvas(w, H), y = b.getContext('2d', { willReadFrequently: true }), rad = Math.max(.7, Math.max(w, H) / 1500); y.filter = `blur(${rad}px)`; y.drawImage(o, 0, 0); const a = v.sharp / 45; for (let y0 = 0; y0 < H; y0 += 512) { const n = Math.min(512, H - y0), A = x.getImageData(0, y0, w, n), B = y.getImageData(0, y0, w, n).data, d = A.data; for (let i = 0; i < d.length; i++) if (i % 4 !== 3) { const e = d[i] - B[i]; d[i] += Math.abs(e) < 2 ? 0 : e * a } x.putImageData(A, 0, y0) } } return o
  };
  const auto = c => { const s = fit(c, 260), d = s.getContext('2d').getImageData(0, 0, s.width, s.height).data, hist = new Uint32Array(256); let n = 0, S = 0, rs = 0, bs = 0, sum = 0; for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 128) continue; const l = d[i] * .299 + d[i + 1] * .587 + d[i + 2] * .114 | 0; hist[l]++; n++; sum += l; S += Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]); rs += d[i]; bs += d[i + 2] } const pct = p => { let a = 0; for (let i = 0; i < 256; i++) { a += hist[i]; if (a >= n * p) return i } return 255 }, hi = pct(.985), lo = pct(.015), mean = sum / n; return { ...Z, exp: Math.round(clamp(Math.log2(clamp(236 / Math.max(hi, 40), .8, 1.9)) * 60 * .8 + (112 - mean) * .16, -25, 55)), con: Math.round(clamp((200 - (hi - lo)) * .3 + 10, 5, 45)), sh: Math.round(clamp((95 - mean) * .7, 0, 55)), hi: mean > 150 ? -22 : 0, sat: Math.round(clamp((62 - S / n) * .55, 4, 30)), temp: Math.round(clamp((bs - rs) / n * .35, -14, 14)), sharp: 26 } };
  function edit(f, src) {
    const { stage, side } = layout(root), prev = fit(src, 1300), pv = copyOf(prev), view = h('div.view', compare(copyOf(prev), pv)); stage.append(view); let v = auto(prev), type = f.type === 'image/png' ? 'image/png' : 'image/jpeg', raf; const paint = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { const x = pv.getContext('2d'); x.clearRect(0, 0, pv.width, pv.height); x.drawImage(apply(prev, v), 0, 0) }) };
    const N = { exp: [t('Lumière', 'Light'), -100], con: [t('Contraste', 'Contrast'), -100], sh: [t('Ombres', 'Shadows'), -100], hi: [t('Hautes lumières', 'Highlights'), -100], sat: [t('Couleurs', 'Colours'), -100], temp: [t('Chaleur', 'Warmth'), -100], sharp: [t('Netteté', 'Sharpness'), 0], vig: [t('Bords sombres', 'Dark edges'), 0] }, R = {};
    for (const [a, [l, m]] of Object.entries(N)) R[a] = range(l, { min: m, max: 100, value: v[a] }, x => { v[a] = x; paint() }); const put = n => { v = n; for (const a in R) R[a].set(v[a]); paint() }; paint();
    side.append(group(t('Réglages', 'Adjustments'), h('div.row', btn(t('Automatique', 'Automatic'), () => put(auto(prev))), btn(t('Zéro', 'Reset'), () => put({ ...Z }), '.alt')), ...Object.values(R)), group(null, fmt(type, x => type = x), again(start)), work(t('Télécharger', 'Download'), async () => { await C.sleep(30); const o = apply(src, v); await save(await toBlob(o, type, .94), `${base(f.name)} ${t('amélioré', 'enhanced')}.${EXT[type]}`, { tool: k, thumb: o }) }, '.main'));
  }
  start();
}

/* ---------- logo transparent ---------- */
function logo(root, { k, doc }) {
  const start = () => one(root, { title: t('Déposez votre logo', 'Drop your logo'), doc, sample: async () => { const c = canvas(900, 600), x = c.getContext('2d'); x.fillStyle = '#f7f7f2'; x.fillRect(0, 0, 900, 600); x.fillStyle = '#0b6b4f'; x.beginPath(); x.arc(450, 300, 200, 0, 7); x.fill(); x.fillStyle = '#f2b632'; x.beginPath(); x.moveTo(450, 420); x.quadraticCurveTo(300, 330, 340, 210); x.quadraticCurveTo(450, 230, 450, 420); x.quadraticCurveTo(440, 200, 570, 190); x.quadraticCurveTo(600, 330, 450, 420); x.fill(); return [new File([await toBlob(c, 'image/jpeg', .9)], 'logo.jpg', { type: 'image/jpeg' })] } }, async ([f]) => { doc = null; edit(f, await toCanvas(f, 4000)) });
  function edit(f, src) {
    const { stage, side } = layout(root), pv = canvas(1, 1), view = h('div.view.chk', pv); stage.append(view); let tol = 22, soft = 14, holes = true, tight = true, dark = false, bg;
    { const s = fit(src, 400), d = s.getContext('2d').getImageData(0, 0, s.width, s.height).data, m = {}; const add = (x, y) => { const i = (y * s.width + x) * 4; if (d[i + 3] < 128) return; const q = [d[i] >> 3, d[i + 1] >> 3, d[i + 2] >> 3].join(); (m[q] ||= [0, 0, 0, 0]); m[q][0]++; for (let j = 0; j < 3; j++)m[q][j + 1] += d[i + j] }; for (let x = 0; x < s.width; x++) { add(x, 0); add(x, s.height - 1) } for (let y = 0; y < s.height; y++) { add(0, y); add(s.width - 1, y) } const b = Object.values(m).sort((a, b) => b[0] - a[0])[0]; bg = b ? [b[1] / b[0], b[2] / b[0], b[3] / b[0]] : [255, 255, 255] }
    const render = c => {
      const w = c.width, H = c.height, o = copyOf(c), x = o.getContext('2d'), im = x.getImageData(0, 0, w, H), d = im.data, n = w * H, T = tol * 2.2, F = soft * 3 + 6, D = new Float32Array(n); for (let i = 0; i < n; i++) { const a = d[i * 4] - bg[0], b = d[i * 4 + 1] - bg[1], e = d[i * 4 + 2] - bg[2]; D[i] = Math.sqrt(a * a + b * b + e * e) }
      let seen = null; if (!holes) { seen = new Uint8Array(n); const st = []; const p = i => { if (!seen[i] && D[i] < T + F) { seen[i] = 1; if (D[i] < T) st.push(i) } }; for (let X = 0; X < w; X++) { p(X); p(n - 1 - X) } for (let y = 0; y < H; y++) { p(y * w); p(y * w + w - 1) } while (st.length) { const i = st.pop(), X = i % w; if (X) p(i - 1); if (X < w - 1) p(i + 1); if (i >= w) p(i - w); if (i < n - w) p(i + w) } }
      for (let i = 0; i < n; i++) { if (seen && !seen[i]) continue; const a = clamp((D[i] - T) / F, 0, 1); if (a >= 1) continue; const j = i * 4; if (a > .02) for (let q = 0; q < 3; q++)d[j + q] = clamp((d[j + q] - bg[q] * (1 - a)) / a, 0, 255); d[j + 3] *= a } x.putImageData(im, 0, 0); return tight ? crop(o, alphaBox(o)) : o
    };
    const small = fit(src, 1100), paint = C.debounce(() => { const s = render(small); pv.width = s.width; pv.height = s.height; pv.getContext('2d').drawImage(s, 0, 0); view.style.background = dark ? '#131113' : '' }, 30); paint(); pv.style.cursor = 'crosshair';
    const hex = c => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
    side.append(group(t('Fond à retirer', 'Background to remove'), color(t('Couleur du fond', 'Background colour'), hex(bg), v => { bg = [1, 3, 5].map(i => parseInt(v.slice(i, i + 2), 16)); paint() }, [hex(bg), '#ffffff', '#000000']), range(t('Tolérance', 'Tolerance'), { min: 2, max: 90, value: tol }, v => { tol = v; paint() }), range(t('Douceur des bords', 'Edge softness'), { min: 0, max: 40, value: soft }, v => { soft = v; paint() }), check(t('Vider aussi l’intérieur', 'Clear inside too'), holes, v => { holes = v; paint() }), check(t('Recadrer au plus près', 'Crop tightly'), tight, v => { tight = v; paint() }), check(t('Voir sur fond noir', 'Preview on black'), dark, v => { dark = v; paint() })), group(null, again(start)), work(t('Télécharger en PNG', 'Download PNG'), async () => { const o = render(src); await save(await toBlob(o), `${base(f.name)} transparent.png`, { tool: k, thumb: o }) }, '.main'));
  }
  start();
}

/* ---------- signature transparente ---------- */
export function inkFrom(c, { th = 50, col = null, tight = true } = {}) { // encre isolée du papier, même mal éclairé
  const s = fit(c, 1800), w = s.width, H = s.height, o = copyOf(s), x = o.getContext('2d'), im = x.getImageData(0, 0, w, H), d = im.data, lo = fit(s, 60), p = canvas(w, H), y = p.getContext('2d'); const l = lo.getContext('2d'); l.globalCompositeOperation = 'lighten'; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 2], [-2, -2], [2, -2], [-2, 2]]) l.drawImage(copyOf(lo), a, b); y.imageSmoothingQuality = 'high'; y.filter = `blur(${w / 40}px)`; y.drawImage(lo, 0, 0, w, H); const b = y.getImageData(0, 0, w, H).data, T = .06 + th / 100 * .3, rgb = col && [1, 3, 5].map(i => parseInt(col.slice(i, i + 2), 16));
  for (let i = 0; i < d.length; i += 4) { let m = 1; for (let j = 0; j < 3; j++)m = Math.min(m, d[i + j] / Math.max(b[i + j] || 255, 40)); const a = clamp((1 - m - T) / .22, 0, 1) * (d[i + 3] / 255); d[i + 3] = a * 255; if (rgb) { d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2] } else { for (let j = 0; j < 3; j++)d[i + j] *= .82 } } x.putImageData(im, 0, 0); if (!tight) return o; const bx = alphaBox(o, 60), q = 12; return crop(o, { x: Math.max(0, bx.x - q), y: Math.max(0, bx.y - q), w: bx.w + 2 * q, h: bx.h + 2 * q })
}
export function pad(on) { // zone de dessin de signature
  const c = canvas(1000, 420), x = c.getContext('2d'); let col = '#1b2a8a', strokes = [], cur; c.style.cssText = 'display:block;width:100%;aspect-ratio:1000/420;background:#fefefb;border-radius:14px;touch-action:none;cursor:crosshair;border:2px dashed #8f9b7e';
  const draw = () => { x.clearRect(0, 0, 1000, 420); x.lineCap = x.lineJoin = 'round'; for (const s of strokes) { x.strokeStyle = x.fillStyle = s.c; if (s.p.length === 1) { x.beginPath(); x.arc(s.p[0][0], s.p[0][1], 4, 0, 7); x.fill(); continue } for (let i = 1; i < s.p.length; i++) { const a = s.p[i - 1], b = s.p[i], z = s.p[i - 2] || a; x.lineWidth = b[2]; x.beginPath(); x.moveTo((z[0] + a[0]) / 2, (z[1] + a[1]) / 2); x.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); x.stroke() } } };
  const at = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 1000, (e.clientY - r.top) / r.height * 420] };
  drag(c, e => { cur = { c: col, p: [[...at(e), 7]] }; strokes.push(cur); draw(); return { move(m) { for (const q of m.getCoalescedEvents?.().length ? m.getCoalescedEvents() : [m]) { const n = at(q), l = cur.p.at(-1), v = Math.hypot(n[0] - l[0], n[1] - l[1]); if (v < 2) continue; cur.p.push([...n, l[2] * .7 + clamp(10 - v * .16, 3.2, 9) * .3]) } draw() }, up: () => on?.() } });
  return { el: c, empty: () => !strokes.length, clear() { strokes = []; draw(); on?.() }, undo() { strokes.pop(); draw(); on?.() }, color(v) { col = v; strokes.forEach(s => s.c = v); draw(); on?.() }, get: () => { const b = alphaBox(c); return crop(c, { x: Math.max(0, b.x - 8), y: Math.max(0, b.y - 8), w: b.w + 16, h: b.h + 16 }) } };
}
function signature(root, { k, doc }) {
  const start = () => {
    const z = dropzone({ accept: IMG, title: t('Photo de votre signature', 'Photo of your signature'), sample: async () => { const c = canvas(1200, 700), x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 1200, 700); g.addColorStop(0, '#efece2'); g.addColorStop(1, '#b9b4a6'); x.fillStyle = g; x.fillRect(0, 0, 1200, 700); x.translate(330, 260); x.scale(4.4, 4.4); x.lineWidth = 2.6; x.lineCap = 'round'; x.strokeStyle = '#22307e'; x.stroke(new Path2D('M0 30C14-6 26-14 24 10S6 48 20 34 42 0 46 14 40 40 54 28 66 10 70 20 74 34 88 22 106 14 124 18')); return [new File([await toBlob(c, 'image/jpeg', .9)], 'signature.jpg', { type: 'image/jpeg' })] } }, async ([f]) => { try { edit(await toCanvas(f)) } catch (e) { fail(e) } });
    root.replaceChildren(z); z.querySelector('.row').append(btn(t('Dessiner ici', 'Draw here'), draw, '.alt')); if (doc?.blob) { const d = doc; doc = null; z.take([new File([d.blob], d.name, { type: d.blob.type })]) }
  };
  const out = (g) => work(t('Télécharger en PNG', 'Download PNG'), async () => { const o = g(); await save(await toBlob(o), 'signature.png', { tool: k, thumb: o }) }, '.main');
  function draw() { const { stage, side } = layout(root), p = pad(() => dl.disabled = p.empty()), dl = out(() => p.get()); dl.disabled = true; stage.append(h('div', { style: { width: '100%', maxWidth: '820px' } }, p.el)); side.append(group(t('Signature', 'Signature'), color(t('Encre', 'Ink'), '#1b2a8a', v => p.color(v), ['#131113', '#1b2a8a', '#2545f0']), h('div.row', ibtn(I.undo, t('Annuler', 'Undo'), () => p.undo()), btn(t('Effacer', 'Clear'), () => p.clear(), '.alt'))), group(null, btn(t('Partir d’une photo', 'Use a photo'), start, '.alt')), dl) }
  function edit(src) { const { stage, side } = layout(root), pv = canvas(1, 1), view = h('div.view.chk', pv); stage.append(view); let o = { th: 40, col: null, tight: true }; const paint = C.debounce(() => { const s = inkFrom(src, o); pv.width = s.width; pv.height = s.height; pv.getContext('2d').drawImage(s, 0, 0) }, 40); paint(); side.append(group(t('Encre', 'Ink'), range(t('Nettoyage du papier', 'Paper clean-up'), { min: 0, max: 100, value: 40 }, v => { o.th = v; paint() }), seg(t('Couleur', 'Colour'), [['', t('D’origine', 'Original')], ['#131113', t('Noir', 'Black')], ['#1b2a8a', t('Bleu', 'Blue')]], '', v => { o.col = v || null; paint() }), check(t('Recadrer au plus près', 'Crop tightly'), true, v => { o.tight = v; paint() })), group(null, btn(t('Recommencer', 'Start over'), start, '.alt')), out(() => inkFrom(src, o))) }
  start();
}

/* ---------- photo de profil ---------- */
function profile(root, { k, doc }) {
  const F = { cv: [t('CV, 35 × 45 mm', 'Resume, 35 × 45 mm'), 827, 1063], li: [t('LinkedIn, carré', 'LinkedIn, square'), 800, 800], round: [t('Rond', 'Round'), 800, 800], port: [t('Portrait 4:5', 'Portrait 4:5'), 1080, 1350] };
  const start = () => one(root, { sample: C.sample('person.webp'), title: t('Déposez un portrait', 'Drop a portrait'), doc }, async ([f]) => { doc = null; await edit(await toCanvas(f, 3000)) });
  async function edit(src) {
    const { stage, side } = layout(root); let fm = 'cv', bg = 'keep', z = 1, cx, cy, type = 'image/jpeg', cut = null, box = null; const pv = canvas(1, 1), view = h('div.view.chk', pv); stage.append(view); const b = busy(stage, t('Recherche du visage', 'Finding the face')); b.signal.onabort = () => { C.stopAi('cut'); start() };
    const r = await C.cutout(src, steps(b, t('Recherche du visage', 'Finding the face'))); b.done(); cut = r.cut; box = r.box;
    // tête estimée : la largeur du sujet dans le premier tiers de sa hauteur
    let head; { const s = fit(r.mask, 300), d = s.getContext('2d').getImageData(0, 0, s.width, s.height).data, y0 = Math.round(box.y * s.height), rows = []; for (let y = y0; y < s.height; y++) { let a = s.width, e = 0; for (let x = 0; x < s.width; x++) if (d[(y * s.width + x) * 4 + 3] > 128) { a = Math.min(a, x); e = Math.max(e, x) } rows.push(e > a ? [a, e] : null) } const bh = box.h * s.height, W = Math.max(...rows.slice(0, Math.max(3, bh * .38)).map(q => q ? q[1] - q[0] : 0)), hh = Math.min(W * 1.25, bh * .72), mid = rows.slice(Math.round(hh * .15), Math.max(2, Math.round(hh * .8))).filter(Boolean), X = mid.reduce((s, q) => s + (q[0] + q[1]) / 2, 0) / (mid.length || 1); head = { x: X / s.width * src.width, y: box.y * src.height, h: hh / s.height * src.height } }
    const frame = () => { const [, w, H] = F[fm]; return { h: head.h / (fm === 'cv' ? .72 : .6) / z, ar: w / H } }, reset = () => { cx = head.x; cy = head.y + head.h * .56 }; reset();
    const render = q => { const [, W, H] = F[fm], o = canvas(W * q, H * q), x = o.getContext('2d'), f = frame(), s = o.height / f.h; x.imageSmoothingQuality = 'high'; if (fm === 'round') { x.beginPath(); x.arc(o.width / 2, o.height / 2, o.width / 2, 0, 7); x.clip() } if (bg !== 'keep') { if (bg !== 'none') { x.fillStyle = bg; x.fillRect(0, 0, o.width, o.height) } } else { x.fillStyle = '#e7eacb'; x.fillRect(0, 0, o.width, o.height) } x.drawImage(bg === 'keep' ? src : cut, o.width / 2 - cx * s, o.height * .5 - cy * s, src.width * s, src.height * s); return o };
    let raf; const paint = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { const s = render(.6); pv.width = s.width; pv.height = s.height; pv.getContext('2d').drawImage(s, 0, 0) }) }; paint(); pv.style.cssText = 'cursor:grab;touch-action:none;max-height:min(62vh,620px)';
    drag(pv, e => { const s = frame().h / pv.getBoundingClientRect().height, x = cx, y = cy; return { move(m) { cx = x - (m.clientX - e.clientX) * s; cy = y - (m.clientY - e.clientY) * s; paint() } } }); pv.addEventListener('wheel', e => { e.preventDefault(); z = clamp(z * (e.deltaY < 0 ? 1.05 : .95), .4, 3); zr.set(Math.round(z * 100)); paint() }, { passive: false });
    const zr = range('Zoom', { min: 40, max: 300, value: 100, unit: ' %' }, v => { z = v / 100; paint() }), ty = () => fm === 'round' || bg === 'none' ? 'image/png' : type;
    side.append(group(t('Format', 'Format'), select(t('Usage', 'Use'), Object.entries(F).map(([a, b]) => [a, b[0]]), fm, v => { fm = v; paint() }), zr, h('p.hint', t('Glissez la photo pour la recadrer.', 'Drag the photo to reframe it.'))), group(t('Fond', 'Background'), seg(t('Arrière-plan', 'Backdrop'), [['keep', t('D’origine', 'Original')], ['col', t('Couleur', 'Colour')]], 'keep', v => { bg = v === 'keep' ? 'keep' : '#dfe4ea'; cc.hidden = v === 'keep'; cc.set(bg); paint() }), cc()), group(null, h('div.row', btn(t('Autre photo', 'Another photo'), start, '.alt'), work(t('Planche 10 × 15', '4 × 6 in sheet'), async () => { const o = canvas(1772, 1181), x = o.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 1772, 1181); const old = fm; fm = 'cv'; const p = scaled(render(1), 413, 531); fm = old; for (let i = 0; i < 8; i++) { const X = 40 + (i % 4) * 426, Y = 50 + (i >> 2) * 550; x.drawImage(p, X, Y); x.strokeStyle = '#c9c9c0'; x.strokeRect(X - .5, Y - .5, 414, 532) } await save(await toBlob(o, 'image/jpeg', .95), t('planche photos', 'photo sheet') + '.jpg', { tool: k, thumb: o }) }, '.alt'))), work(t('Télécharger', 'Download'), async () => { const o = render(1), y = ty(); await save(await toBlob(o, y, .95), `${t('photo', 'photo')} ${fm}.${EXT[y]}`, { tool: k, thumb: o }) }, '.main'));
    function cc() { cc = color(t('Couleur', 'Colour'), '#dfe4ea', v => { bg = v; paint() }, ['#dfe4ea', '#fefefb', '#e7eacb', '#8f9b7e', '#2545f0', '#131113'], 'none'); cc.hidden = true; return cc }
  }
  start();
}
export default { 'remove-background': removeBg, 'upscale-image': upscale, 'compress-image': compressImg, 'convert-image': convertImg, 'blur-photo': blurPhoto, 'enhance-photo': enhance, 'transparent-logo': logo, 'transparent-signature': signature, 'profile-photo': profile };

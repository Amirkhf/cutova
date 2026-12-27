/**
 * Miniatures des modèles : public/app/modeles/{fr,en}/{type}-{id}.webp, dessinées par le vrai code du site.
 * Serveur de développement ouvert (npm run dev), puis : node scripts/template-thumbs.mjs [type,type…|all] [id,id…]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { ofType, TYPES } from '../src/front/templates/list.js';

const [want = 'all', ids = ''] = process.argv.slice(2), BASE = process.env.BASE ?? 'http://localhost:5173';
const SETS = { ...Object.fromEntries(Object.entries(TYPES).filter(([, t]) => !t.as).map(([k, t]) => [k, [k, t.w, t.h]])), carre: ['post', 1080, 1080] };
const width = (w, h) => w / h > 3 ? 560 : w > h ? 460 : h / w > 1.6 ? 270 : 340;
const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {});
let bytes = 0, n = 0;
for (const lang of ['fr', 'en']) {
  const dir = `public/app/modeles/${lang}`, page = await browser.newPage(); mkdirSync(dir, { recursive: true });
  page.on('pageerror', e => console.error(lang, e.message));
  await page.goto(BASE + (lang === 'fr' ? '/fr/outils/diviser-pdf/' : '/tools/split-pdf/')); await page.waitForSelector('#tool[data-ready]');
  for (const [set, [type, w, h]] of Object.entries(SETS)) {
    if (want !== 'all' && !want.split(',').includes(set)) continue;
    for (const { id } of ofType(type)) {
      if (ids && !ids.split(',').includes(id)) continue;
      const url = await page.evaluate(async ({ set, type, id, w, h, tw }) => {
        const [C, D, K, M] = await Promise.all(['core', 'docs', 'templates/kit', 'templates/index'].map(f => import(`/src/front/${f}.js`))); let big;
        if (type === 'cv') { const d = await D.sampleFor(id), b = await D.cvFit(d, { tpl: id, photo: true, one: true }), p = await C.openPdf(b); big = await C.pageCanvas(await p.getPage(1), tw * 2.83); p.destroy() }
        else { await C.lib('fabric.min.js'); await C.loadFaces(); const c = new fabric.StaticCanvas(document.createElement('canvas'), { width: w, height: h, enableRetinaScaling: false, backgroundColor: '#fefefb' }); c.add(...await K.build(M.pagesOf(set, id)[0], w, h)); c.renderAll(); big = c.lowerCanvasEl }
        return C.scaled(big, tw, tw * h / w).toDataURL('image/webp', .8);
      }, { set, type, id, w, h, tw: width(w, h) }).catch(e => { console.error(set, id, e.message); return null });
      if (!url) { process.exitCode = 1; continue } const data = Buffer.from(url.split(',')[1], 'base64'); writeFileSync(`${dir}/${set}-${id}.webp`, data); bytes += data.length; n++;
    }
  }
  await page.close();
}
await browser.close(); console.log(`${n} miniatures, ${Math.round(bytes / 1024)} Ko`);

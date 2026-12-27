/** Éditeur de design : état du projet, page à l'écran, gestes et clavier. Les panneaux sont dans panels.ts, la barre dans toolbar.ts. */
import type { MountOptions } from "../../../main.ts";
import { isFrench, tr } from "../../../i18n/tr.ts";
import { h } from "../../dom.ts";
import { createCoach } from "./coach.ts";
import { button, createPop, redraw, type Ed } from "./ed.ts";
import { appList, openApp } from "./apps/apps.ts";
import { openFinder, type Action } from "./finder.ts";
import { MOCKUPS } from "./mockups.ts";
import { downloadPanel, present } from "./output.ts";
import { applyPalette, LIVE, loadLibrary, PANELS, searchElements, stickerFile, TABS } from "./panels.ts";
import { bounds, drawDesign, fitText, FONTS, fontOf, hit, reformat, resize, settled, snap, strokeBox, type Design, type Doc, type El, type Images } from "./scene.ts";
import { allDocs, erase, get, prune, put, type Brand } from "./store.ts";
import { PALETTES } from "./styles.ts";
import { contextMenu, miniBar, toolbar } from "./toolbar.ts";
import { formatList } from "./format-picker.ts";
import { COVERED, DESIGN_FORMATS } from "./formats.ts";
import { blankDesign, element, firstFor, fromTemplate, newDoc, newId, TEMPLATES } from "./templates.ts";
import { projectBar } from "../../cloud/project-bar.ts";
import { pack, unpack, type Packed } from "./online.ts";
import "./fonts.css";
import "../../editors/studio.css";

const HANDLES: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, 0], [1, 0], [0, -1], [0, 1]];
/** Copie gardée d'un projet à l'autre, tant que l'onglet est ouvert. */
let clipboard = "";

export function mount({ mode, file }: MountOptions): HTMLElement {
  const format = DESIGN_FORMATS[mode] ? mode : "poster";
  const phone = matchMedia("(max-width: 900px)");
  let ids: string[] = [];
  let tab: string | null = phone.matches ? null : "templates";
  let zoom: number | null = null;
  let scale = 1;
  let editing: string | null = null;
  let dropAt: [number, number] | null = null;
  let past: string[] = [];
  let future: string[] = [];
  let saved = "";
  /** Lecture seule : projet d'une autre personne. */
  let locked = false;
  let playing = 0;

  const canvas = h("canvas");
  const ctx = canvas.getContext("2d")!;
  const overlay = h("div.dz-overlay");
  const inline = h("div");
  const page = h("div.dz-page", { tabIndex: 0, role: "application", aria: { label: tr("Page : cliquez sur un élément pour le choisir, flèches pour le déplacer, Entrée pour écrire, Suppr pour le retirer.", "Page: click an element to select it, arrow keys to move it, Enter to edit text, Delete to remove it.") } }, canvas, overlay, inline);
  // Cachée jusqu'à sa première mesure : rien ne saute au chargement.
  page.hidden = true;
  const view = h("div.st-view", {}, page);
  const bar = h("div.st-tools", { role: "toolbar", aria: { label: tr("Options", "Options") } });
  const panel = h("div.st-panel-body");
  const aside = h("aside.st-panel", { aria: { label: tr("Panneau", "Panel") } });
  const strip = h("div.st-strip", { role: "group", aria: { label: "Pages" } });
  const status = h("p.st-status", { role: "status" });
  const notes = h("textarea.st-notes", { hidden: true, placeholder: tr("Vos notes pour cette page. Pendant la présentation, touche N pour les voir.", "Your notes for this page. While presenting, press N to see them."), aria: { label: "Notes" }, oninput: () => { ed.page.notes = notes.value; }, onchange: () => commit() });

  const ed: Ed = {
    root: null!, doc: newDoc([blankDesign(format)]), index: 0, images: new Map() as Images, brand: { colors: [], logos: [], title: "Schibsted Grotesk", body: "Schibsted Grotesk" }, uploads: [], busy: false, pen: null, drag: null, pop: null!,
    get page() { return this.doc.pages[this.index]; },
    get sel() { return this.page.els.filter((el) => ids.includes(el.id)); },
    select(next) { ids = next; drawOverlay(); renderBar(); if (tab && LIVE.has(tab)) renderPanel(); },
    add(...els) {
      if (!els.length) return;
      const at = dropAt;
      for (const el of els) {
        fitText(ctx, el);
        if (at && els.length === 1) [el.x, el.y] = at;
        else if (!el.x) { el.x = ed.page.w / 2; el.y = ed.page.h / 2; }
        ed.page.els.push(el);
      }
      ed.pen = null;
      ids = els.map((el) => el.id);
      commit();
      // Téléphone : le panneau cache la page, on le ferme pour montrer l'ajout.
      if (phone.matches && tab) { tab = null; renderPanel(); }
      if (els.some((el) => (el.src && !ed.images.has(el.src)) || el.font)) void Promise.all([loadImages([ed.page]), loadFonts(els.map((el) => el.font ?? ""))]).then(() => { for (const el of els) fitText(ctx, el); draw(); drawOverlay(); renderStrip(true); });
    },
    patch(change, live = false) {
      const apply = () => { for (const el of ed.sel) { Object.assign(el, typeof change === "function" ? change(el) : change); fitText(ctx, el); } };
      apply();
      if (live) { draw(); drawOverlay(); return; }
      commit();
      // Nouvelle police : on remesure le texte quand elle est arrivée.
      const fonts = ed.sel.map((el) => el.font ?? "");
      if (fonts.some((f) => f && !ready.has(f))) void loadFonts(fonts).then(() => { apply(); commit(); });
    },
    commit, draw, refresh,
    say(message) { status.textContent = message; },
    async keepImage(source) {
      const image = await decode(source);
      const src = `img:${newId()}`;
      ed.images.set(src, image);
      ed.uploads.unshift(src);
      void put(src, source).then(() => put("uploads", ed.uploads)).catch(() => undefined);
      return src;
    },
    async importFiles(files, replace) {
      for (const source of files) {
        try {
          ed.placeImage(await ed.keepImage(source), replace);
        } catch { ed.say(tr("Cette image ne peut pas être lue. Essayez en JPG ou PNG.", "This image cannot be read. Try JPG or PNG.")); }
      }
      if (tab === "uploads") renderPanel();
    },
    placeImage(src, replace) {
      const point = dropAt;
      void loadImages([{ els: [{ src }] } as Design]).then(() => {
        const image = ed.images.get(src);
        if (!image) return;
        // Un cadre vide choisi (ou sous le dépôt) reçoit la photo ; s'il y a une grille, le premier cadre libre.
        const under = point && hit(ed.page, ...point);
        const frame = replace ?? (point ? (under?.type === "image" && !under.src ? under : null) : ed.sel.find((el) => el.type === "image" && !el.src));
        if (frame) { Object.assign(frame, { src, zoom: frame.zoom === undefined && !frame.d ? undefined : 1, px: 0, py: 0 }); ids = [ed.page.els.find((el) => ids.includes(el.id) && el.type === "image" && !el.src)?.id ?? frame.id]; commit(); return; }
        const k = Math.min((ed.page.w * 0.6) / image.width, (ed.page.h * 0.6) / image.height);
        dropAt = point;
        ed.add(element("image", { src, w: image.width * k, h: image.height * k }));
        dropAt = null;
      });
    },
    async forget(src) { ed.uploads = ed.uploads.filter((x) => x !== src); await put("uploads", ed.uploads).catch(() => undefined); },
    cutOut,
    remove() { const gone = ed.sel.filter((el) => !el.locked); if (!gone.length) return; ed.page.els = ed.page.els.filter((el) => !gone.includes(el)); ids = []; commit(); },
    duplicate() { insert(ed.sel); },
    copy() { if (ed.sel.length) { clipboard = JSON.stringify(ed.sel); ed.say(tr("Copié.", "Copied.")); } },
    paste() { if (clipboard) { insert(JSON.parse(clipboard) as El[]); void loadImages([ed.page]).then(draw); } },
    order(to) {
      const { els } = ed.page;
      const moving = ed.sel;
      const rest = els.filter((el) => !moving.includes(el));
      const first = els.indexOf(moving[0]);
      const i = to === "front" ? rest.length : to === "back" ? 0 : Math.max(0, Math.min(rest.length, first + (to === "up" ? 1 : -1)));
      rest.splice(i, 0, ...moving);
      ed.page.els = rest;
      commit();
    },
    align(to) {
      const b = bounds(ed.sel);
      const { w, h: height } = ed.page;
      const x = { left: b.w / 2, centerX: w / 2, right: w - b.w / 2 }[to as "left"];
      const y = { top: b.h / 2, centerY: height / 2, bottom: height - b.h / 2 }[to as "top"];
      ed.patch((el) => ({ x: el.x + (x === undefined ? 0 : x - b.x), y: el.y + (y === undefined ? 0 : y - b.y) }));
    },
    group() { const id = ed.sel[0]?.group && ed.sel.every((el) => el.group === ed.sel[0].group) ? undefined : newId(); for (const el of ed.sel) el.group = id; commit(); },
    goto(i) { stopEditing(); ed.index = Math.max(0, Math.min(ed.doc.pages.length - 1, i)); ids = []; refresh(); },
    addPage(from) {
      const base = ed.page;
      const next: Design = from ? { ...structuredClone(from), els: fresh(from.els) } : { ...blankDesign(base.format), w: base.w, h: base.h, bg: base.bg, bg2: base.bg2 };
      ed.doc.pages.splice(ed.index + 1, 0, next);
      ed.index++;
      ids = [];
      commit();
    },
    dropPage(i) { if (ed.doc.pages.length < 2) return; ed.doc.pages.splice(i, 1); ed.index = Math.min(ed.index - (i < ed.index ? 1 : 0), ed.doc.pages.length - 1); ids = []; commit(); },
    movePage(from, to) { if (to < 0 || to >= ed.doc.pages.length) return; const shownPage = ed.page; ed.doc.pages.splice(to, 0, ...ed.doc.pages.splice(from, 1)); ed.index = ed.doc.pages.indexOf(shownPage); commit(); },
    async setPages(pages) {
      await load(pages);
      const old = ed.doc.pages.length;
      ed.doc.pages = pages;
      // Des pages ajoutées à un projet déjà commencé : on montre la première nouvelle.
      if (pages.length > old && old > 1) ed.index = old;
      ed.index = Math.min(ed.index, pages.length - 1);
      ids = [];
      commit();
    },
    resizeAll(id, w, height) { ed.doc.pages = ed.doc.pages.map((p) => reformat(p, id, w, height)); zoom = null; commit(); },
    async open(doc) {
      await flush();
      const seen = await get<Doc>(`doc:${doc.id}`).catch(() => undefined);
      const pages = seen?.pages ?? doc.pages;
      await load(pages);
      Object.assign(ed, { doc: { id: doc.id, name: seen?.name ?? doc.name, pages }, index: 0 });
      [ids, past, future, zoom, saved] = [[], [], [], null, JSON.stringify(ed.doc)];
      // Un modèle seulement regardé ne remplit pas la liste des projets : il est enregistré au premier changement.
      if (seen) void put(`last:${format}`, doc.id).catch(() => undefined);
      name.value = ed.doc.name;
      commit();
      renderPanel();
    },
    saveBrand() { void put("brand", ed.brand).catch(() => undefined); },
    showTab(next, query) { if (query !== undefined) searchElements(query); tab = next; renderPanel(); },
    play() {
      cancelAnimationFrame(playing);
      const start = performance.now();
      const end = settled(ed.page);
      overlay.hidden = true;
      const tick = (now: number) => {
        const t = (now - start) / 1000;
        if (t < end) { drawDesign(ctx, ed.page, ed.images, { scale: canvas.width / ed.page.w, time: t }); playing = requestAnimationFrame(tick); } else { overlay.hidden = false; draw(); }
      };
      playing = requestAnimationFrame(tick);
    },
    spread(way) {
      const size = way === "x" ? "w" : "h";
      const list = ed.sel.map((el) => ({ el, b: bounds([el]) })).sort((a, b) => a.b[way] - b.b[way]);
      const all = bounds(ed.sel);
      const gap = (all[size] - list.reduce((sum, { b }) => sum + b[size], 0)) / (list.length - 1);
      let from = all[way] - all[size] / 2;
      for (const { el, b } of list) { el[way] += from + b[size] / 2 - b[way]; from += b[size] + gap; }
      commit();
    },
    async copyAs(id) {
      const f = DESIGN_FORMATS[id];
      const label = f.name.toLowerCase();
      await ed.open(newDoc(structuredClone(ed.doc.pages).map((p) => ({ ...reformat(p, id, f.w, f.h), els: fresh(reformat(p, id, f.w, f.h).els) })), `${ed.doc.name || tr("Sans titre", "Untitled")} ${label}`));
      schedule();
      ed.say(tr("Copie créée. L'original est dans Projets.", "Copy created. The original is in Projects."));
    },
    mock(id) {
      const { w, h: height } = ed.page;
      const k = Math.min(1, 1600 / Math.max(w, height));
      const shot = h("canvas", { width: Math.round(w * k), height: Math.round(height * k) });
      drawDesign(shot.getContext("2d")!, ed.page, ed.images, { scale: k, final: true });
      const src = `img:${newId()}`;
      ed.images.set(src, shot);
      // La maquette s'affiche tout de suite ; l'image s'enregistre derrière.
      shot.toBlob((blob) => { if (blob) void put(src, blob).catch(() => undefined); }, "image/png");
      const m = MOCKUPS.find((x) => x.id === id)!;
      const size = Math.min(w * 0.82, height * 0.82 * m.ratio);
      ed.doc.pages.splice(ed.index + 1, 0, { ...blankDesign(ed.page.format), w, h: height, bg: "#dfe7ff", bg2: "#ffe3ea", els: m.make(size, w / 2, height / 2, src) });
      ed.index++;
      ids = [];
      commit();
    },
    step(step) { coach.done(step); },
  };

  /* ── Images et polices ──────────────────────────────────────────────────── */

  async function decode(source: Blob): Promise<HTMLCanvasElement> {
    let bitmap: ImageBitmap | HTMLImageElement;
    if (source.type === "image/svg+xml") {
      bitmap = h("img", { src: URL.createObjectURL(source) });
      await bitmap.decode();
      URL.revokeObjectURL(bitmap.src);
    } else bitmap = await createImageBitmap(source);
    // 3000 px suffisent pour l'A4 à 300 points par pouce et ménagent la mémoire du téléphone.
    const [w, height] = [bitmap.width || 1024, bitmap.height || 1024];
    const k = source.type === "image/svg+xml" ? 1024 / Math.max(w, height) : Math.min(1, 3000 / Math.max(w, height));
    const out = h("canvas", { width: Math.round(w * k), height: Math.round(height * k) });
    out.getContext("2d")!.drawImage(bitmap, 0, 0, out.width, out.height);
    if (bitmap instanceof ImageBitmap) bitmap.close();
    return out;
  }

  /** Images manquantes : fichiers du site (modèles), illustrations, ou images de l'utilisateur (IndexedDB). */
  async function loadImages(pages: Design[]): Promise<void> {
    const missing = new Set(pages.flatMap((p) => p.els.map((el) => el.src)).filter((src): src is string => !!src && !ed.images.has(src)));
    await Promise.all([...missing].map(async (src) => {
      try {
        const blob = src.startsWith("img:") ? await get<Blob>(src) : src.startsWith("sticker:") ? stickerFile(Object.values((await loadLibrary()).stickers).flat().find(([k]) => k === src.slice(8))![1]) : await (await fetch(src)).blob();
        if (blob) ed.images.set(src, await decode(blob));
      } catch (error) { console.error(src, error); }
    }));
  }

  const ready = new Set<string>();
  const loadFonts = (names: Iterable<string>) => Promise.all([...new Set(names)].filter((f) => FONTS[f] && !ready.has(f)).map((f) => Promise.all([false, true].map((bold) => document.fonts.load(fontOf({ font: f, bold, size: 20 })))).then(() => ready.add(f)).catch(() => undefined)));

  async function load(pages: Design[]): Promise<void> {
    await Promise.all([loadImages(pages), loadFonts(["Schibsted Grotesk", ...pages.flatMap((p) => p.els.map((el) => el.font ?? ""))])]);
    for (const p of pages) for (const el of p.els) fitText(ctx, el);
  }

  async function cutOut(el: El): Promise<void> {
    const image = ed.images.get(el.src!) as HTMLCanvasElement | undefined;
    if (!image || ed.busy) return;
    ed.busy = true;
    renderBar();
    ed.say(tr("Détourage en cours. La première fois, le modèle d'IA se télécharge.", "Removing the background. The first time, the AI model has to download."));
    try {
      const out = await (await import("../../../core/inference/cut-out.ts")).cutOutCanvas(image);
      const src = `img:${newId()}`;
      ed.images.set(src, out);
      const blob = await new Promise<Blob | null>((ok) => out.toBlob(ok, "image/png"));
      if (blob) { await put(src, blob).catch(() => undefined); ed.uploads.unshift(src); await put("uploads", ed.uploads).catch(() => undefined); }
      const target = ed.doc.pages.flatMap((p) => p.els).find((e) => e.id === el.id);
      if (target) { target.src = src; if (!target.d) target.radius = 0; commit(); }
      ed.say(tr("Fond supprimé.", "Background removed."));
    } catch (error) {
      console.error(error);
      ed.say(tr("Le détourage a échoué. Vérifiez votre connexion, puis réessayez.", "Background removal failed. Check your connection, then try again."));
    }
    ed.busy = false;
    renderBar();
  }

  /* ── Historique et sauvegarde ───────────────────────────────────────────── */

  let saveTimer = 0;
  /** À appeler après chaque changement terminé. */
  function commit(): void {
    const next = JSON.stringify(ed.doc);
    if (locked && saved && next !== saved) { ed.doc = JSON.parse(saved) as Doc; refresh(); return; }
    if (next !== saved) { if (saved) past.push(saved); if (past.length > 80) past.shift(); future = []; saved = next; schedule(); }
    refresh();
  }
  function schedule(): void { clearTimeout(saveTimer); saveTimer = window.setTimeout(() => void flush(), 500); }
  async function flush(): Promise<void> {
    if (!saveTimer) return;
    clearTimeout(saveTimer);
    saveTimer = 0;
    // Projet en ligne : le serveur garde la seule copie, l'appareil n'en fait pas une seconde.
    if (online.remote) { online.changed(); return; }
    const doc = JSON.parse(saved || JSON.stringify(ed.doc)) as Doc;
    try {
      const first = doc.pages[0];
      const k = 480 / Math.max(first.w, first.h);
      const small = h("canvas", { width: Math.round(first.w * k), height: Math.round(first.h * k) });
      drawDesign(small.getContext("2d")!, first, ed.images, { scale: k, final: true });
      const thumb = await new Promise<Blob | null>((ok) => small.toBlob(ok, "image/webp", 0.8));
      await put(`doc:${doc.id}`, { ...doc, updated: Date.now(), thumb: thumb ?? undefined });
      await put(`last:${format}`, doc.id);
      cloud.title = tr("Enregistré sur cet appareil", "Saved on this device");
    } catch { ed.say(tr("Sauvegarde impossible sur cet appareil : téléchargez votre travail avant de quitter.", "Cannot save on this device: download your work before leaving.")); }
  }

  function travel(from: string[], to: string[]): void {
    const state = from.pop();
    if (!state) return;
    stopEditing(false);
    to.push(saved);
    saved = state;
    ed.doc = JSON.parse(state) as Doc;
    ed.index = Math.min(ed.index, ed.doc.pages.length - 1);
    name.value = ed.doc.name;
    ids = ids.filter((id) => ed.page.els.some((el) => el.id === id));
    schedule();
    refresh();
  }
  const undo = () => travel(past, future);
  const redo = () => travel(future, past);

  /** Copies avec de nouveaux identifiants ; les groupes restent des groupes. */
  function fresh(els: El[]): El[] {
    const groups = new Map<string, string>();
    return structuredClone(els).map((el) => { if (el.group) { if (!groups.has(el.group)) groups.set(el.group, newId()); el.group = groups.get(el.group); } return { ...el, id: newId() }; });
  }
  function insert(els: El[]): void {
    const d = ed.page.w * 0.03;
    const copies = fresh(els).map((el) => ({ ...el, x: el.x + d, y: el.y + d, locked: false }));
    if (!copies.length) return;
    ed.page.els.push(...copies);
    ids = copies.map((el) => el.id);
    commit();
  }

  /* ── Page : dessin et sélection ─────────────────────────────────────────── */

  function draw(): void { drawDesign(ctx, ed.page, ed.images, { scale: canvas.width / ed.page.w, skip: editing }); }

  /** 100 % = taille réelle : en millimètres pour l'imprimé, en pixels pour l'écran. */
  const real = () => { const mm = DESIGN_FORMATS[ed.page.format]?.mm; return mm ? ((mm[0] / 25.4) * 96) / ed.page.w : 1; };
  function layout(): void {
    const { w, h: height } = ed.page;
    const room = view.getBoundingClientRect();
    if (room.width < 40) return;
    const pad = phone.matches ? 24 : 72;
    scale = zoom ?? Math.min((room.width - pad) / w, (room.height - pad) / height);
    page.hidden = false;
    page.style.width = `${w * scale}px`;
    page.style.height = `${height * scale}px`;
    // Netteté de l'écran, sans dépasser 4096 px quand on zoome.
    const k = Math.min(Math.min(2, devicePixelRatio || 1) * scale, 4096 / Math.max(w, height));
    canvas.width = Math.round(w * k);
    canvas.height = Math.round(height * k);
    draw();
    drawOverlay();
    zoomText.textContent = `${Math.round((scale / real()) * 100)} %`;
    zoomer.value = String(Math.round(Math.log2(scale / real()) * 100));
  }
  function setZoom(next: number | null): void { zoom = next && Math.max(real() * 0.05, Math.min(real() * 8, next)); layout(); }

  function box(el: Pick<El, "x" | "y" | "w" | "h" | "r">, cls: string): HTMLElement {
    const frame = h("div", { className: cls });
    Object.assign(frame.style, { width: `${el.w * scale}px`, height: `${el.h * scale}px`, transform: `translate(${(el.x - el.w / 2) * scale}px, ${(el.y - el.h / 2) * scale}px) rotate(${el.r}deg)` });
    return frame;
  }
  function drawOverlay(guides: { x?: number; y?: number }[] = [], moving = false): void {
    const { sel } = ed;
    const nodes: HTMLElement[] = guides.map((g) => {
      const line = h(g.x === undefined ? "div.dz-guide.dz-guide--y" : "div.dz-guide");
      if (g.x !== undefined) line.style.left = `${g.x * scale}px`; else line.style.top = `${g.y! * scale}px`;
      return line;
    });
    // Pendant un déplacement : ce que l'application cachera en haut et en bas d'une story.
    const covered = moving && COVERED[ed.page.format];
    if (covered) covered.forEach((part, i) => { const zone = h("div.dz-covered", {}, h("span", {}, tr("Caché par les boutons de l'application", "Hidden by the app's buttons"))); Object.assign(zone.style, { height: `${part * ed.page.h * scale}px`, [i ? "bottom" : "top"]: "0" }); nodes.push(zone); });
    if (sel.length === 1 && !editing) {
      const el = sel[0];
      const frame = box(el, `dz-frame${el.locked ? " is-locked" : ""}`);
      if (!el.locked) {
        for (const [dx, dy] of HANDLES) {
          // Texte : on règle la largeur ou la taille, la hauteur suit les lignes.
          if (el.type === "text" && !dx) continue;
          const handle = h(dx && dy ? "div.dz-handle" : "div.dz-handle.dz-handle--side");
          Object.assign(handle.style, { left: `${(dx + 1) * 50}%`, top: `${(dy + 1) * 50}%`, cursor: el.r % 90 ? "pointer" : dx && dy ? (dx === dy ? "nwse-resize" : "nesw-resize") : dx ? "ew-resize" : "ns-resize" });
          handle.dataset.handle = `${dx},${dy}`;
          frame.append(handle);
        }
        const turn = h("div.dz-handle.dz-turn");
        turn.dataset.handle = "turn";
        frame.append(turn);
      }
      nodes.push(frame);
    } else if (sel.length > 1) nodes.push(...sel.map((el) => box(el, "dz-frame is-part")), box({ ...bounds(sel), r: 0 }, "dz-frame is-many"));
    if (sel.length && !moving && !editing) {
      const b = bounds(sel);
      const mini = miniBar(ed, openMenu);
      // Au-dessus de l'élément ; dessous s'il touche le haut de la page.
      const top = (b.y - b.h / 2) * scale - 52;
      Object.assign(mini.style, { left: `${Math.max(70, Math.min(ed.page.w * scale - 70, b.x * scale))}px`, top: `${top > -30 ? top : Math.min(ed.page.h * scale - 54, (b.y + b.h / 2) * scale + 40)}px` });
      nodes.push(mini);
    }
    overlay.replaceChildren(...nodes);
  }

  /* ── Écrire dans la page ────────────────────────────────────────────────── */

  function edit(el: El): void {
    if (el.locked) return;
    if (el.type === "table" || el.type === "chart") { ed.pop.open(tr("Données", "Data")); return; }
    if (el.type !== "text") return;
    stopEditing();
    editing = el.id;
    ids = [el.id];
    const area = h("textarea.dz-edit", { value: el.text ?? "", spellcheck: true, aria: { label: tr("Texte", "Text") }, oninput: () => { online.touch(); el.text = area.value; fitText(ctx, el); fit(); }, onblur: () => stopEditing(), onkeydown: (e) => { e.stopPropagation(); if (e.key === "Escape") { e.preventDefault(); stopEditing(); page.focus(); } } });
    const fit = () => {
      Object.assign(area.style, { width: `${el.w * scale + 2}px`, height: `${el.h * scale + 4}px`, transform: `translate(${(el.x - el.w / 2) * scale}px, ${(el.y - el.h / 2) * scale}px) rotate(${el.r}deg)`, font: fontOf({ ...el, size: el.size! * scale }), lineHeight: String(el.lineHeight), letterSpacing: `${el.spacing ?? 0}em`, textAlign: el.align!, color: el.fill, textTransform: el.caps ? "uppercase" : "none", background: el.fx === "box" ? (el.fxColor ?? "") : "" });
    };
    inline.replaceChildren(area);
    fit();
    draw();
    drawOverlay();
    renderBar();
    area.focus();
    area.select();
  }
  function stopEditing(keep = true): void {
    if (!editing) return;
    const el = ed.page.els.find((e) => e.id === editing);
    editing = null;
    inline.replaceChildren();
    if (!keep) return;
    if (el?.text?.trim()) ed.step("text");
    if (el && !el.text?.trim()) { ed.page.els = ed.page.els.filter((e) => e !== el); ids = []; }
    commit();
  }

  /* ── Gestes ─────────────────────────────────────────────────────────────── */

  const at = (e: { clientX: number; clientY: number }): [number, number] => { const r = page.getBoundingClientRect(); return [(e.clientX - r.left) / scale, (e.clientY - r.top) / scale]; };
  /** Suit le pointeur jusqu'à ce qu'il se lève. */
  function follow(e: PointerEvent, move: (x: number, y: number, e: PointerEvent) => void, end: () => void): void {
    page.setPointerCapture(e.pointerId);
    page.onpointermove = (m) => { if (m.pointerId === e.pointerId) move(...at(m), m); };
    page.onpointerup = page.onpointercancel = () => { page.onpointermove = page.onpointerup = page.onpointercancel = null; end(); };
  }

  function drawByHand(e: PointerEvent): void {
    const pen = ed.pen!;
    if (pen.kind === "eraser") {
      const wipe = (x: number, y: number) => { const el = hit({ ...ed.page, els: ed.page.els.filter((s) => s.type === "draw" && !s.locked) }, x, y); if (el) { ed.page.els = ed.page.els.filter((s) => s !== el); draw(); } };
      wipe(...at(e));
      follow(e, wipe, commit);
      return;
    }
    const points = [...at(e)];
    const el = element("draw", { fill: pen.color, strokeW: pen.width, opacity: pen.kind === "marker" ? 0.45 : 1 });
    follow(e, (_x, _y, m) => {
      for (const c of m.getCoalescedEvents?.() ?? [m]) { const [x, y] = at(c); if (Math.hypot(x - points.at(-2)!, y - points.at(-1)!) * scale > 1.5) points.push(x, y); }
      Object.assign(el, strokeBox(points));
      if (points.length > 2) { if (!ed.page.els.includes(el)) ed.page.els.push(el); draw(); }
    }, commit);
  }

  page.onpointerdown = (e) => {
    const target = e.target as HTMLElement;
    if (e.button || target.closest(".st-mini, .dz-edit")) return;
    stopEditing();
    closeMenu();
    page.focus({ preventScroll: true });
    if (ed.pen) { drawByHand(e); return; }
    const [px, py] = at(e);
    const handle = target.dataset.handle;
    // Un texte déjà choisi que l'on touche encore : on l'écrit (le double-clic n'existe pas sur tous les téléphones).
    const again = !handle && ids.length === 1 && !e.shiftKey && hit(ed.page, px, py)?.id === ids[0];
    if (!handle) {
      const under = hit(ed.page, px, py);
      const family = under ? (under.group ? ed.page.els.filter((el) => el.group === under.group).map((el) => el.id) : [under.id]) : [];
      if (e.shiftKey && under) ed.select(ids.includes(under.id) ? ids.filter((id) => !family.includes(id)) : [...ids, ...family]);
      else if (!under || !ids.includes(under.id)) ed.select(family);
      if (!under) {
        // Page vide sous le pointeur : cadre de sélection.
        const lasso = h("div.dz-lasso");
        follow(e, (x, y) => {
          const [x0, y0, x1, y1] = [Math.min(px, x), Math.min(py, y), Math.max(px, x), Math.max(py, y)];
          Object.assign(lasso.style, { left: `${x0 * scale}px`, top: `${y0 * scale}px`, width: `${(x1 - x0) * scale}px`, height: `${(y1 - y0) * scale}px` });
          ids = ed.page.els.filter((el) => { const b = bounds([el]); return !el.locked && b.x - b.w / 2 >= x0 && b.x + b.w / 2 <= x1 && b.y - b.h / 2 >= y0 && b.y + b.h / 2 <= y1; }).map((el) => el.id);
          drawOverlay([], true);
          overlay.append(lasso);
        }, () => ed.select(ids));
        return;
      }
    }
    const moving = ed.sel.filter((el) => !el.locked);
    const el = moving[0];
    if (!el) return;
    const from = moving.map((m) => ({ ...m }));
    const start = bounds(from);
    let moved = false;
    follow(e, (x, y, m) => {
      if (!moved && Math.hypot(x - px, y - py) * scale < 3) return;
      moved = true;
      let guides: { x?: number; y?: number }[] = [];
      if (handle === "turn") {
        const angle = (Math.atan2(y - from[0].y, x - from[0].x) * 180) / Math.PI + 90;
        const near = Math.round(angle / 45) * 45;
        el.r = (Math.round(Math.abs(angle - near) < 4 ? near : angle) + 360) % 360;
      } else if (handle) {
        const [dx, dy] = handle.split(",").map(Number);
        Object.assign(el, resize(from[0], dx, dy, x, y, ed.page.w * 0.01));
        if (el.type === "draw" && dx && dy) el.strokeW = from[0].strokeW * (el.w / from[0].w);
        if (el.type === "text") { const top = { ...el }; fitText(ctx, el); if (dy < 0) Object.assign(el, { x: top.x, y: top.y }); }
      } else {
        const whole = { ...start, id: "", r: 0, x: start.x + x - px, y: start.y + y - py };
        const s = m.altKey ? { dx: 0, dy: 0, guides: [] } : snap(whole, ed.page, 7 / scale, moving.map((k) => k.id));
        moving.forEach((k, i) => { k.x = from[i].x + x - px + s.dx; k.y = from[i].y + y - py + s.dy; });
        guides = s.guides;
      }
      draw();
      drawOverlay(guides, true);
    }, () => { if (moved) commit(); else if (again) edit(el); });
  };
  page.ondblclick = (e) => { if ((e.target as HTMLElement).closest(".st-mini, .dz-edit")) return; const under = hit(ed.page, ...at(e)); if (under) { ed.select([under.id]); edit(under); } };
  view.onpointerdown = (e) => { if (e.target === view) { stopEditing(); ed.select([]); } };
  view.addEventListener("wheel", (e) => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); setZoom(scale * Math.exp(-e.deltaY / 300)); } }, { passive: false });

  /* ── Menu du clic droit ─────────────────────────────────────────────────── */

  const menu = h("div.st-menu", { role: "menu", hidden: true, onclick: () => closeMenu() });
  function closeMenu(): void { menu.hidden = true; }
  function openMenu(x: number, y: number): void {
    menu.replaceChildren(...contextMenu(ed).filter((n): n is HTMLElement => !!n));
    menu.hidden = false;
    Object.assign(menu.style, { left: `${Math.max(8, Math.min(x, innerWidth - menu.offsetWidth - 8))}px`, top: `${Math.max(8, Math.min(y, innerHeight - menu.offsetHeight - 8))}px` });
    menu.querySelector("button")?.focus({ preventScroll: true });
  }
  view.oncontextmenu = (e) => {
    if ((e.target as HTMLElement).closest("textarea")) return;
    e.preventDefault();
    const under = hit(ed.page, ...at(e));
    if (under && !ids.includes(under.id)) ed.select([under.id]);
    if (!under) ed.select([]);
    openMenu(e.clientX, e.clientY);
  };
  menu.onkeydown = (e) => {
    e.stopPropagation();
    const items = [...menu.querySelectorAll<HTMLButtonElement>("button:enabled")];
    const i = items.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === "Escape") { closeMenu(); page.focus(); }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); items[(i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length]?.focus(); }
  };

  function onKey(e: KeyboardEvent): void {
    const target = e.target as HTMLElement;
    if (target.closest("input, textarea, select, dialog")) return;
    const command = e.ctrlKey || e.metaKey;
    const letter = e.key.toLowerCase();
    const run = (act: () => void) => { e.preventDefault(); act(); };
    if (command) {
      if (letter === "k") { run(find); return; }
      const act = ({ z: e.shiftKey ? redo : undo, y: redo, d: () => ed.duplicate(), c: () => ed.copy(), x: () => { ed.copy(); ed.remove(); }, a: () => ed.select(ed.page.els.filter((el) => !el.locked).map((el) => el.id)), g: () => ed.group(), "+": () => setZoom(scale * 1.2), "=": () => setZoom(scale * 1.2), "-": () => setZoom(scale / 1.2), "0": () => setZoom(null) } as Record<string, () => void>)[letter];
      if (act && (!["d", "c", "x", "g"].includes(letter) || ids.length)) run(act);
      return;
    }
    if (e.key === "Escape") { if (ed.pen) { ed.pen = null; renderPanel(); } ed.select([]); return; }
    if (e.key === "PageDown") { run(() => ed.goto(ed.index + 1)); return; }
    if (e.key === "PageUp") { run(() => ed.goto(ed.index - 1)); return; }
    if (target.closest("button, a")) return;
    if (letter === "t") { run(() => ed.add(element("text", { text: tr("Votre texte", "Your text"), w: ed.page.w * 0.7, align: "center", size: ed.page.w * 0.045, font: ed.brand.body }))); return; }
    if (!ids.length) return;
    if (e.key === "Enter" && ed.sel.length === 1) { run(() => edit(ed.sel[0])); return; }
    if (e.key === "Delete" || e.key === "Backspace") { run(() => ed.remove()); return; }
    const step = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[e.key];
    if (step) run(() => { const k = (e.shiftKey ? 0.05 : 0.005) * ed.page.w; ed.patch((el) => (el.locked ? {} : { x: el.x + step[0] * k, y: el.y + step[1] * k })); });
  }

  /* ── Zones autour de la page ────────────────────────────────────────────── */

  const tabs = TABS.map(([id, label, name]) => {
    const b = button(label, name, { text: true, cls: `st-tab st-tab--${id}`, onclick: () => { tab = tab === id ? null : id; if (id !== "draw" && ed.pen) ed.pen = null; renderPanel(); } });
    b.dataset.tab = id;
    return b;
  });
  const closer = button(tr("Fermer le panneau", "Close panel"), "caret-left", { cls: "st-close", onclick: () => { tab = null; renderPanel(); } });
  function renderPanel(): void {
    for (const b of tabs) b.setAttribute("aria-pressed", String(b.dataset.tab === tab));
    aside.hidden = !tab;
    if (!tab) return;
    aside.dataset.tab = tab;
    if (panel.dataset.tab !== tab) panel.scrollTop = 0;
    panel.dataset.tab = tab;
    PANELS[tab](ed, panel, { loadImages, loadFonts });
  }

  function renderBar(): void { redraw(bar, ...toolbar(ed)); tighten(); ed.pop.update(); }
  /** Barre trop longue pour l'écran : les noms laissent la place aux icônes seules, rien n'est caché. */
  function tighten(): void { bar.classList.remove("is-tight"); bar.classList.toggle("is-tight", bar.scrollWidth > bar.clientWidth + 1); }

  const find = () => openFinder(ed, actions());
  function actions(): Action[] {
    const write = (size: number, label: string) => ed.add(element("text", { text: label, w: ed.page.w * 0.8, align: "center", size: ed.page.w * size, font: ed.brand.title }));
    const photo = () => ed.sel.find((el) => el.type === "image" && el.src) ?? ed.page.els.find((el) => el.type === "image" && el.src);
    return [
      { name: tr("Ajouter un titre", "Add a title"), keys: "texte ecrire text heading", icon: "text-t", run: () => write(0.12, tr("Grand titre", "Big title")) },
      { name: tr("Ajouter une photo", "Add a photo"), keys: "image importer upload picture", icon: "image", run: () => ed.showTab("uploads") },
      { name: tr("Changer les couleurs et les polices", "Change colours and fonts"), keys: "palette style theme fond police couleur font", icon: "palette", run: () => ed.showTab("style") },
      { name: tr("Supprimer le fond d'une photo", "Remove a photo's background"), keys: "detourer arriere plan background cutout", icon: "magic-wand", run: () => { const el = photo(); if (el) { ed.select([el.id]); void ed.cutOut(el); } else ed.showTab("uploads"); } },
      { name: tr("Animer le projet", "Animate the project"), keys: "animation video gif mouvement motion", icon: "film-strip", run: () => { ed.select([]); ed.pop.open(tr("Animer", "Animate")); } },
      { name: tr("Télécharger", "Download"), keys: "enregistrer exporter pdf png jpg powerpoint pptx mp4 gif video save export", icon: "download-simple", run: () => ed.pop.open(tr("Télécharger", "Download")) },
      { name: tr("Présenter en plein écran", "Present full screen"), keys: "diaporama slide", icon: "play", run: () => present(ed) },
      { name: tr("Changer la taille", "Resize"), keys: "format dimension story instagram a4 size", icon: "resize", run: () => ed.pop.open(tr("Taille", "Resize")) },
      { name: tr("Ajouter une page", "Add a page"), keys: "nouvelle diapositive slide new", icon: "plus", run: () => ed.addPage() },
      { name: tr("Choisir un modèle", "Choose a template"), keys: "exemple template", icon: "layout", run: () => ed.showTab("templates") },
      { name: tr("Dessiner ou signer", "Draw or sign"), keys: "signature crayon stylo pen", icon: "pencil-line", run: () => ed.showTab("draw") },
      { name: tr("Ouvrir un autre projet", "Open another project"), keys: "nouveau new fichier", icon: "folder", run: () => ed.showTab("projects") },
      { name: tr("Annuler la dernière action", "Undo last action"), keys: "retour erreur undo", icon: "arrow-u-up-left", run: undo },
      ...appList().map((a): Action => ({ name: a.name, keys: `${a.keys} appli app`, icon: a.icon, run: () => { openApp(a.id); ed.showTab("apps"); } })),
      ...PALETTES.map(([label, list]): Action => ({ name: `${tr("Couleurs", "Colours")} ${label}`, keys: "palette style theme", icon: "palette", run: () => applyPalette(ed, list) })),
    ];
  }

  let views = new Map<string, HTMLCanvasElement>();
  /** Vignettes des pages : on ne redessine que celles qui ont changé. */
  function renderStrip(force = false): void {
    const next = new Map<string, HTMLCanvasElement>();
    const many = ed.doc.pages.length;
    const cards = ed.doc.pages.map((p, i) => {
      const key = `${i}${JSON.stringify(p)}`;
      let small = force ? undefined : views.get(key);
      if (!small) {
        const k = (56 * 2) / p.h;
        small = h("canvas", { width: Math.round(Math.min(p.w * k, 220)), height: 112 });
        drawDesign(small.getContext("2d")!, p, ed.images, { scale: Math.min(k, 220 / p.w) });
      }
      next.set(key, small);
      const b = h("button.st-pagecard", { type: "button", draggable: many > 1, aria: { label: `Page ${i + 1}`, current: String(i === ed.index) }, onclick: () => ed.goto(i), ondragstart: (e) => { e.dataTransfer!.setData("application/x-page", String(i)); }, ondragover: (e) => { if (e.dataTransfer!.types.includes("application/x-page")) e.preventDefault(); }, ondrop: (e) => { const from = e.dataTransfer!.getData("application/x-page"); if (from) { e.preventDefault(); e.stopPropagation(); ed.movePage(Number(from), i); } } }, small, h("span", {}, String(i + 1)));
      b.dataset.k = `page${i}`;
      return b;
    });
    views = next;
    redraw(strip, ...cards, button(tr("Ajouter une page", "Add a page"), "plus", { cls: "st-addpage", onclick: () => ed.addPage() }),
      ed.pop.button(tr("Actions sur la page", "Page actions"), "dots-three", () => [button(tr("Dupliquer la page", "Duplicate page"), "copy", { text: true, onclick: () => ed.addPage(ed.page) }), button(tr("Avancer d'un rang", "Move left"), "arrow-left", { text: true, disabled: !ed.index, onclick: () => ed.movePage(ed.index, ed.index - 1) }), button(tr("Reculer d'un rang", "Move right"), "caret-right", { text: true, disabled: ed.index === many - 1, onclick: () => ed.movePage(ed.index, ed.index + 1) }), button(tr("Supprimer la page", "Delete page"), "trash", { text: true, disabled: many < 2, onclick: () => ed.dropPage(ed.index) })]));
    const current = cards[ed.index];
    if (current) strip.scrollLeft = Math.max(0, current.offsetLeft - strip.clientWidth / 2);
    count.textContent = `${ed.index + 1} / ${many}`;
  }

  function refresh(): void {
    undoButton.disabled = !past.length;
    redoButton.disabled = !future.length;
    if (document.activeElement !== notes) notes.value = ed.page.notes ?? "";
    layout();
    renderBar();
    renderStrip();
    if (tab && LIVE.has(tab)) renderPanel();
  }

  function sizes(): Node[] {
    const field = (label: string, value: number) => { const i = h("input", { type: "number", min: "50", max: "6000", value: String(Math.round(value)) }); i.dataset.k = label; return [h("label.st-field", {}, label, i), i] as const; };
    const [wl, wi] = field(tr("Largeur (px)", "Width (px)"), ed.page.w);
    const [hl, hi] = field(tr("Hauteur (px)", "Height (px)"), ed.page.h);
    return [h("p.st-small", {}, tr("Le contenu s'adapte à la nouvelle taille. Gratuit.", "Content adapts to the new size. Free.")), ...formatList(ed.page.format, (id) => ed.resizeAll(id, DESIGN_FORMATS[id].w, DESIGN_FORMATS[id].h)),
      h("div.st-grid2", {}, wl, hl), button(tr("Appliquer cette taille", "Apply this size"), null, { onclick: () => { const [w, height] = [wi, hi].map((i) => Math.max(50, Math.min(6000, Number(i.value) || 1080))); ed.resizeAll("custom", w, height); } })];
  }

  const root: HTMLElement = h("div.dz", {
    onkeydown: onKey,
    ondragover: (e) => { if (!e.dataTransfer?.types.includes("application/x-page")) e.preventDefault(); },
    ondrop: (e) => {
      e.preventDefault();
      dropAt = view.contains(e.target as Node) ? at(e) : null;
      const files = [...(e.dataTransfer?.files ?? [])].filter((f) => f.type.startsWith("image/"));
      if (ed.drag) ed.add(...ed.drag());
      else if (files.length) void ed.importFiles(files);
      ed.drag = null;
      // L'ajout d'une photo lit la position tout de suite, avant son chargement.
      setTimeout(() => { dropAt = null; });
    },
    onpaste: (e) => {
      if ((e.target as HTMLElement).closest("input, textarea")) return;
      const files = [...(e.clipboardData?.files ?? [])].filter((f) => f.type.startsWith("image/"));
      const text = e.clipboardData?.getData("text/plain").trim();
      e.preventDefault();
      if (files.length) void ed.importFiles(files);
      else if (clipboard) ed.paste();
      else if (text) ed.add(element("text", { text, w: ed.page.w * 0.8, size: ed.page.w * 0.035, bold: false, lineHeight: 1.4 }));
    },
  });
  ed.root = root;
  ed.pop = createPop(root);
  root.addEventListener("pointerdown", (e) => { if (!menu.contains(e.target as Node)) closeMenu(); });

  const coach = createCoach((step) => {
    if (step === "text") { const el = ed.page.els.filter((e) => e.type === "text" && !e.locked).sort((a, b) => b.size! - a.size!)[0]; if (el) { ed.select([el.id]); edit(el); } else ed.showTab("text"); }
    if (step === "look") ed.showTab("style");
    if (step === "save") ed.pop.open(tr("Télécharger", "Download"));
  });
  const undoButton = button(tr("Annuler", "Undo"), "arrow-u-up-left", { onclick: undo });
  const redoButton = button(tr("Rétablir", "Redo"), "arrow-u-up-right", { onclick: redo });
  const cloud = h("span.st-cloud", { title: tr("Enregistré sur cet appareil", "Saved on this device") }, button("", "cloud-check").firstChild);
  const name = h("input.st-name", { placeholder: tr("Donnez un nom au projet", "Name your project"), maxLength: 80, aria: { label: tr("Nom du projet", "Project name") }, onchange: () => { ed.doc.name = name.value.trim(); commit(); } });
  const online = projectBar<Packed>({
    kind: "design", title: () => ed.doc.name || tr("Mon design", "My design"), read: () => pack(ed.doc),
    write: async (data) => { const doc = await unpack(data); await load(doc.pages); const at = Math.min(ed.index, doc.pages.length - 1); ed.doc = doc; ed.index = at; [ids, past, future, saved] = [[], [], [], JSON.stringify(doc)]; name.value = doc.name; refresh(); renderPanel(); },
    readonly: (on) => { locked = on; name.disabled = on; for (const zone of [aside, bar, page, root.querySelector<HTMLElement>(".st-rail")!]) zone.inert = on; },
  });
  const zoomText = h("span");
  const count = h("span.st-count");
  const zoomer = h("input.st-zoom", { type: "range", min: "-430", max: "300", aria: { label: "Zoom" }, oninput: () => setZoom(real() * 2 ** (Number(zoomer.value) / 100)) });
  const print = !!DESIGN_FORMATS[format].mm || format === "presentation";
  const logo = h("a.st-logo", { href: isFrench ? "/fr/" : "/", title: tr("Accueil de Cutova", "Cutova home"), aria: { label: tr("Accueil de Cutova", "Cutova home") } }, h("img", { src: "/favicon.svg", alt: "", width: 28, height: 28 }));
  root.append(
    h("div.st-top", {}, logo, name, cloud, undoButton, redoButton, button(tr("Rechercher", "Search"), "magnifying-glass", { text: true, cls: "st-soft st-find", onclick: find }), status,
      h("div.st-actions", {}, ...online.nodes, ed.pop.button(tr("Taille", "Resize"), "resize", sizes, { text: true, cls: "st-soft st-resize" }), button(tr("Présenter", "Present"), "play", { text: true, cls: "st-soft", onclick: () => { stopEditing(); present(ed); } }), ed.pop.button(tr("Télécharger", "Download"), "download-simple", () => { stopEditing(); return downloadPanel(ed, format === "presentation" ? "pptx" : print ? "pdf" : "png"); }, { text: true, cls: "st-key" }))),
    h("nav.st-rail", { aria: { label: tr("Outils de l'éditeur", "Editor tools") } }, ...tabs),
    aside,
    h("div.st-main", {}, online.banner, bar, h("div.st-stage", {}, view, phone.matches ? coach.el : null), notes, strip, h("div.st-foot", {}, button("Notes", "note", { text: true, onclick: (e) => { notes.hidden = !notes.hidden; (e.currentTarget as HTMLElement).setAttribute("aria-pressed", String(!notes.hidden)); if (!notes.hidden) notes.focus(); } }), count, h("span.st-space"), zoomer, zoomText, button(tr("Ajuster à l'écran", "Fit to screen"), "frame-corners", { onclick: () => setZoom(null) }), button(tr("Plein écran", "Full screen"), "corners-out", { onclick: () => { if (document.fullscreenElement) void document.exitFullscreen(); else void root.requestFullscreen?.().catch(() => undefined); } }))),
    ed.pop.el, menu);
  aside.append(panel, ...(phone.matches ? [] : [coach.el]), closer);

  new ResizeObserver(() => { layout(); tighten(); }).observe(view);
  addEventListener("pagehide", () => void flush());
  document.addEventListener("visibilitychange", () => { if (document.hidden) void flush(); });
  renderPanel();
  renderBar();
  void (async () => {
    const [brand, list, last, old] = await Promise.all([get<Brand>("brand"), get<string[]>("uploads"), get<string>(`last:${format}`), get<Design>(`design:${format}`)]).catch(() => []);
    if (brand) ed.brand = brand;
    ed.uploads = list ?? [];
    const query = new URLSearchParams(location.search);
    const model = TEMPLATES.find((t) => t.id === query.get("template"));
    if (online.opening) { root.dataset.ready = "1"; return; }
    const wanted = model ? undefined : (query.get("doc") ?? last);
    const doc = wanted ? await get<Doc>(`doc:${wanted}`).catch(() => undefined) : undefined;
    // Avant les projets, il y avait un seul design par format : on le reprend.
    const first = model ? newDoc(fromTemplate(model.id, format)) : doc ?? (old?.els?.length ? newDoc([old]) : newDoc(firstFor(format)));
    await ed.open(first);
    if (old?.els?.length && !doc && !model) { schedule(); await flush(); }
    if (old && !model) void erase(`design:${format}`).catch(() => undefined);
    root.dataset.ready = "1";
    if (tab) renderPanel();
    if (file) await ed.importFiles([file]);
    // Ménage : ne garder que les images encore utilisées quelque part.
    const olds = await Promise.all(Object.keys(DESIGN_FORMATS).map((id) => get<Design>(`design:${id}`).catch(() => undefined)));
    const pages = [...(await allDocs().catch(() => [])).flatMap((d) => d.pages), ...olds.filter((d): d is Design => !!d?.els), ...ed.doc.pages];
    await prune(new Set([...pages.flatMap((p) => p.els.map((el) => el.src ?? "")), ...ed.uploads, ...ed.brand.logos])).catch(() => undefined);
  })();
  return root;
}

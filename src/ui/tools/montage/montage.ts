/** Montage vidéo : plans, textes, sous-titres, images et sons sur une ligne de temps. Tout se passe dans le navigateur. */
import type { MountOptions } from "../../../main.ts";
import { isFrench, tr } from "../../../i18n/tr.ts";
import { dropZone, filePicker, h, saveFile } from "../../dom.ts";
import type { IconName } from "../../editors/icons.ts";
import { photoPanel } from "../../editors/photo-search.ts";
import { button, range, redraw, swatch, title } from "../../editors/studio.ts";
import { loadLibrary, stickerFile } from "../design-maker/panels.ts";
import { fontOf, FONTS, type El, type Images } from "../design-maker/scene.ts";
import { element, newId } from "../design-maker/templates.ts";
import { exportVideo, FPS } from "./export-video.ts";
import { copy, EMPTY, ENTRIES, FILTERS, FORMATS, gainAt, LOOKS, newClip, PASS, soundLength, total, TRANSITIONS, type Clip, type Cue, type Layer, type Sound, type State, type Transition } from "./model.ts";
import { CUE_LOOKS, layersAt, PAGE, paintAll, paintClip, placed } from "./paint.ts";
import { forgetMontage, loadMontage, saveMontage } from "./store.ts";
import { parseCues, spread, toSrt } from "./subtitles.ts";
import { clipAt, lengthOf, slotAt, splitAt } from "./timeline.ts";
import { VIDEO_TEMPLATES, type VideoTemplate } from "./video-templates.ts";
import { recordVoice } from "./voice.ts";
import "../design-maker/fonts.css";
import "../../editors/studio.css";
import "./montage.css";

type Tab = "models" | "media" | "text" | "cues" | "sounds" | "voice" | "images" | "effects" | "format";
const TABS: [Tab, string, IconName, string][] = [
  ["models", tr("Modèles", "Templates"), "layout", ""], ["media", tr("Vidéos", "Videos"), "film-strip", "st-tab--uploads"], ["text", tr("Texte", "Text"), "text-t", "st-tab--text"], ["cues", tr("Sous-titres", "Captions"), "subtitles", "st-tab--apps"], ["sounds", tr("Sons", "Sounds"), "music-notes", "st-tab--elements"],
  ["voice", tr("Voix", "Voice"), "microphone", "st-tab--draw"], ["images", "Images", "images-square", "st-tab--projects"], ["effects", tr("Effets", "Effects"), "sparkle", "st-tab--style"], ["format", "Format", "device-mobile", "st-tab--layers"],
];
type Bank = { music: [id: string, fr: string, en: string, noteFr: string, noteEn: string][]; sfx: { id: string; fr: string; en: string; items: [id: string, fr: string, en: string][] }[] };
let bank: Promise<Bank> | null = null;
const loadBank = () => (bank ??= fetch("/sounds/sounds.json").then((r) => r.json() as Promise<Bank>));

const clock = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;
const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);
const hasFilter = "filter" in CanvasRenderingContext2D.prototype;

export function mount({ file: first }: MountOptions): HTMLElement {
  let state: State = copy(EMPTY);
  let chosen: string | null = null;
  let tab: Tab = "models";
  let now = 0;
  let playing = false;
  let zoom = 60;
  let fitted = true;
  let height = 1080;
  let guides = false;
  let cancel: (() => void) | null = null;
  const images: Images = new Map();
  const past: State[] = [];
  let future: State[] = [];
  const all = () => total(state);

  const canvas = h("canvas.mt-screen", { aria: { label: tr("Aperçu de la vidéo", "Video preview") } });
  canvas.setAttribute("role", "img");
  const ctx = canvas.getContext("2d")!;
  const base = h("canvas").getContext("2d")!;
  const before = h("canvas").getContext("2d")!;
  const status = h("p.st-status", { role: "status" });
  const say = (m: string) => { status.textContent = m; };
  const rail = h("nav.st-rail", { aria: { label: tr("Outils du montage", "Video tools") } });
  const panel = h("div.st-panel-body");
  // Téléphone : le panneau couvre l'image, il s'ouvre et se ferme à la demande.
  const phone = matchMedia("(max-width: 900px)");
  const aside = h("aside.st-panel", { hidden: phone.matches, aria: { label: tr("Réglages", "Settings") } }, panel, button(tr("Fermer le panneau", "Close panel"), "caret-left", { cls: "st-close", onclick: () => { aside.hidden = true; chosen = null; refresh(); } }));
  const frame = h("div.mt-frame", { hidden: true }, h("i.mt-grip"));
  const safe = h("div.mt-safe", { hidden: true, aria: { hidden: "true" } }, h("span", {}, tr("Zone cachée par l'application", "Area covered by the app")));
  const picture = h("div.mt-picture", {}, canvas, safe, frame);
  const stage = h("div.mt-stage");
  const track = h("div.mt-track");
  const scroller = h("div.mt-scroll", { tabIndex: 0, role: "group", aria: { label: tr("Ligne de temps", "Timeline") } }, track);
  const time = h("span.mt-time");
  const progress = h("progress", { max: 1, value: 0, hidden: true, aria: { label: tr("Avancement de l'export", "Export progress") } });

  /* ── Historique et enregistrement ───────────────────────────────────────── */
  let kept = copy(state);
  let saveTimer = 0;
  const persist = () => { clearTimeout(saveTimer); saveTimer = window.setTimeout(() => void (state.clips.length || state.sounds.length ? saveMontage(state, height) : forgetMontage()).catch(() => say(tr("Ce montage est trop lourd pour être gardé sur cet appareil : exportez avant de partir.", "This edit is too heavy to keep on this device: export before you leave."))), 900); };
  function commit(): void { past.push(kept); if (past.length > 60) past.shift(); future = []; kept = copy(state); now = Math.min(now, all()); refresh(); persist(); }
  function travel(from: State[], to: State[]): void { const s = from.pop(); if (!s) return; for (const x of state.sounds) x.audio.pause(); to.push(kept); state = copy(s); kept = copy(s); now = Math.min(now, all()); refresh(); persist(); }

  /* ── Dessin d'un instant ────────────────────────────────────────────────── */
  const size = (tall = height): [number, number] => { const r = FORMATS[state.format]?.[1] ?? 1; return r < 1 ? [even(tall), even(tall / r)] : [even(tall * r), even(tall)]; };
  let lastOf = -1;
  let haveBefore = false;
  function draw(): void {
    const hit = clipAt(state.clips, now);
    if (!hit) return;
    // Dernière image du plan précédent, gardée pour le passage.
    if (playing && hit.index !== lastOf) { haveBefore = lastOf >= 0; if (haveBefore) before.drawImage(base.canvas, 0, 0); }
    lastOf = hit.index;
    const m = hit.clip.media;
    paintAll(ctx, base, canvas.width, canvas.height, state, m instanceof HTMLImageElement || m.readyState > 1 ? m : null, now, playing && haveBefore ? before.canvas : null, images);
    time.textContent = `${clock(now)} / ${clock(all())}`;
    head.style.left = `${now * zoom}px`;
    drawFrameBox();
  }

  /* ── Déplacer sur l'image ───────────────────────────────────────────────── */
  const tallPage = () => (PAGE * canvas.height) / canvas.width;
  const boxOf = (l: Layer) => { const e = placed(l.el, tallPage()); return { x: e.x, y: e.y, w: e.w, h: e.h }; };
  function drawFrameBox(): void {
    const l = state.layers.find((x) => x.id === chosen);
    frame.hidden = !l || playing || now < l.start || now >= l.end;
    if (frame.hidden || !l) return;
    const b = boxOf(l);
    const k = canvas.clientWidth / PAGE;
    Object.assign(frame.style, { left: `${(b.x - b.w / 2) * k}px`, top: `${(b.y - b.h / 2) * k}px`, width: `${b.w * k}px`, height: `${b.h * k}px` });
  }
  picture.onpointerdown = (e) => {
    if (playing) return;
    const r = canvas.getBoundingClientRect();
    const k = PAGE / r.width;
    const [x, y] = [(e.clientX - r.left) * k, (e.clientY - r.top) * k];
    const grip = (e.target as HTMLElement).classList.contains("mt-grip");
    const layer = grip ? state.layers.find((l) => l.id === chosen) : layersAt(state, now).findLast((l) => { const b = boxOf(l); return Math.abs(x - b.x) < b.w / 2 && Math.abs(y - b.y) < b.h / 2; });
    if (!layer) { if (chosen) { chosen = null; refresh(); } return; }
    if (chosen !== layer.id) { chosen = layer.id; refresh(); }
    const from = { ...layer.el };
    const b = boxOf(layer);
    const far = Math.hypot(x - b.x, y - b.y);
    let moved = false;
    picture.setPointerCapture(e.pointerId);
    picture.onpointermove = (m) => {
      const [mx, my] = [(m.clientX - r.left) * k, (m.clientY - r.top) * k];
      if (!moved && Math.hypot(mx - x, my - y) < 6) return;
      moved = true;
      const el = state.layers.find((l) => l.id === layer.id)!.el;
      if (grip) { const s = Math.max(0.15, Math.min(8, Math.hypot(mx - b.x, my - b.y) / far)); if (el.type === "text") el.size = Math.max(16, Math.min(400, from.size! * s)); else { el.w = from.w * s; el.h = from.h * s; } }
      else { const snap = (v: number) => (Math.abs(v - 0.5) < 0.018 ? 0.5 : v); el.x = snap(Math.max(0, Math.min(1, from.x + (mx - x) / PAGE))); el.y = snap(Math.max(0, Math.min(1, from.y + (my - y) / tallPage()))); }
      draw();
    };
    picture.onpointerup = picture.onpointercancel = () => { picture.onpointermove = picture.onpointerup = picture.onpointercancel = null; if (moved) commit(); };
  };

  /* ── Lecture ────────────────────────────────────────────────────────────── */
  let mute = false;
  function sync(): void {
    const hit = clipAt(state.clips, now);
    for (const m of new Set(state.clips.map((x) => x.media))) if (m instanceof HTMLVideoElement && m !== hit?.clip.media) m.pause();
    if (hit?.clip.media instanceof HTMLVideoElement) {
      const v = hit.clip.media;
      const want = hit.clip.from + (now - hit.start) * hit.clip.speed;
      v.playbackRate = hit.clip.speed;
      v.volume = mute ? 0 : Math.min(1, hit.clip.volume);
      if (Math.abs(v.currentTime - want) > (playing ? 0.25 : 0.02)) v.currentTime = Math.min(want, hit.clip.length - 0.03);
      if (playing && v.paused) void v.play().catch(() => undefined);
      if (!playing) v.pause();
    }
    for (const s of state.sounds) {
      const at = now - s.start;
      const on = playing && !mute && at >= 0 && at < soundLength(s, all());
      if (!on) { s.audio.pause(); continue; }
      s.audio.volume = Math.max(0, Math.min(1, gainAt(s, now, state)));
      const want = s.loop ? s.from + (at % Math.max(0.1, s.length - s.from)) : s.from + at;
      if (Math.abs(s.audio.currentTime - want) > 0.3) s.audio.currentTime = want;
      if (s.audio.paused) void s.audio.play().catch(() => undefined);
    }
  }
  let clockAt = 0;
  function loop(at: number): void {
    if (!playing) return;
    now += Math.min(0.2, (at - clockAt) / 1000);
    clockAt = at;
    if (now >= all()) { now = all(); play(false); return; }
    sync();
    draw();
    // Le curseur reste visible pendant la lecture.
    const x = now * zoom;
    if (x > scroller.scrollLeft + scroller.clientWidth - 40) scroller.scrollLeft = x - 60;
    requestAnimationFrame(loop);
  }
  function play(on = !playing): void {
    if (on && now >= all() - 0.05) now = 0;
    playing = on && all() > 0;
    lastOf = -1;
    haveBefore = false;
    hush();
    sync();
    playButton.replaceChildren(button("", playing ? "pause" : "play").firstChild!);
    playButton.setAttribute("aria-label", playing ? "Pause" : tr("Lire", "Play"));
    if (playing) { clockAt = performance.now(); requestAnimationFrame(loop); } else draw();
  }
  function seek(t: number): void { now = Math.max(0, Math.min(all(), t)); if (playing) play(false); sync(); draw(); }

  /* ── Ajouter ────────────────────────────────────────────────────────────── */
  async function openClip(file: Blob): Promise<Pick<Clip, "kind" | "media" | "w" | "h" | "length" | "file">> {
    const url = URL.createObjectURL(file);
    if (file.type.startsWith("image/")) {
      const media = h("img", { src: url });
      await media.decode();
      return { kind: "image", file: file as File, media, w: media.naturalWidth, h: media.naturalHeight, length: Infinity };
    }
    const media = h("video", { src: url, playsInline: true, preload: "auto" });
    await new Promise((ok, ko) => { media.onloadeddata = ok; media.onerror = ko; });
    media.onseeked = () => { if (!playing) draw(); };
    return { kind: "video", file: file as File, media, w: media.videoWidth, h: media.videoHeight, length: media.duration };
  }
  async function openSound(file: Blob): Promise<Pick<Sound, "file" | "audio" | "length">> {
    const audio = h("audio", { src: URL.createObjectURL(file), preload: "auto" });
    await new Promise((ok, ko) => { audio.onloadedmetadata = ok; audio.onerror = ko; });
    return { file, audio, length: audio.duration };
  }
  const failed = (name: string) => say(`${name} : ${tr("votre navigateur ne sait pas lire ce fichier. Essayez MP4, WebM, JPG, PNG ou MP3.", "your browser cannot read this file. Try MP4, WebM, JPG, PNG or MP3.")}`);
  async function addFiles(files: File[]): Promise<void> {
    for (const file of files) {
      try {
        if (/\.(srt|vtt)$/i.test(file.name)) { await addCueFile(file); continue; }
        if (file.type.startsWith("audio/")) { await addSound(file, file.name.replace(/\.\w+$/, ""), "music", { quiet: files.length > 1 }); continue; }
        const got = await openClip(file);
        if (!state.clips.length && got.kind === "video" && got.w > got.h) state.format = "wide";
        state.clips.push({ id: newId(), ...newClip, ...got, to: got.kind === "image" ? 4 : got.length, volume: got.kind === "image" ? 0 : 1 });
        say("");
      } catch { failed(file.name); }
    }
    if (tab === "models") tab = "media";
    commit();
    scroller.focus({ preventScroll: true });
  }
  async function addSound(file: Blob, name: string, kind: Sound["kind"], { quiet = false, start }: { quiet?: boolean; start?: number } = {}): Promise<void> {
    const got = await openSound(file);
    // Une musique couvre la vidéo ; un bruitage ou une voix se place sous le curseur.
    state.sounds.push({ id: newId(), ...got, name, from: 0, start: start ?? (kind === "music" ? 0 : Math.min(now, Math.max(0, all() - 0.2))), volume: kind === "music" ? 0.45 : 1, loop: kind === "music" && got.length < 60, fadeIn: 0, fadeOut: kind === "music" ? 1.5 : 0, kind });
    if (!quiet) chosen = kind === "sfx" ? null : state.sounds.at(-1)!.id;
    commit();
  }
  async function replaceClip(file: File): Promise<void> {
    const clip = state.clips.find((c) => c.id === chosen);
    if (!clip) return;
    try {
      const long = lengthOf(clip) * clip.speed;
      const got = await openClip(file);
      Object.assign(clip, got, { from: 0, to: got.kind === "image" ? long : Math.min(got.length, long), volume: got.kind === "image" ? 0 : clip.volume || 1 });
      commit();
    } catch { failed(file.name); }
  }
  const loadFont = (font: string) => Promise.all([false, true].map((bold) => document.fonts.load(fontOf({ font, bold, size: 20 }))));
  const makeText = (look: (typeof LOOKS)[number], text: string, y: number, anim: El["anim"] = "pop"): El => { const { size: s = 0.07, ...props } = look[1]; return element("text", { text, align: "center", x: 0.5, y, w: 960, ...props, size: s * PAGE, anim }); };
  function addLayer(el: El, length = 3, extra: Partial<Layer> = {}): void {
    const start = Math.min(now, Math.max(0, all() - 1));
    state.layers.push({ id: el.id, el, start, end: Math.min(start + length, Math.max(all(), start + 1)), ...extra });
    chosen = el.id;
    commit();
  }
  function addTitle(look: (typeof LOOKS)[number]): void {
    const el = makeText(look, tr("Votre texte", "Your text"), 0.5);
    void loadFont(el.font!).then(draw);
    addLayer(el);
    panel.querySelector<HTMLTextAreaElement>("textarea")?.select();
  }
  async function addPicture(blob: Blob, name: string): Promise<void> {
    try {
      const image = h("img", { src: URL.createObjectURL(blob) });
      await image.decode();
      const id = newId();
      images.set(id, image);
      const k = Math.min(1, 460 / Math.max(image.naturalWidth, image.naturalHeight));
      addLayer({ ...element("image", { x: 0.5, y: 0.35, w: image.naturalWidth * k, h: image.naturalHeight * k, src: id, anim: "pop" }), id }, 4, { name, blob });
    } catch { failed(name); }
  }
  async function addCueFile(file: File): Promise<void> {
    const cues = parseCues(await file.text(), newId);
    if (!cues.length) { say(tr("Aucun sous-titre trouvé dans ce fichier. Il faut un .srt ou un .vtt.", "No captions found in this file. Use an .srt or .vtt.")); return; }
    state.cues = cues;
    tab = "cues";
    chosen = null;
    commit();
  }
  async function useTemplate(t: VideoTemplate): Promise<void> {
    say(tr("Préparation du modèle…", "Preparing the template…"));
    try {
      const own = state.clips.length > 0;
      if (!own) for (const photo of t.photos) {
        const blob = await (await fetch(`/${photo}.webp`)).blob();
        state.clips.push({ id: newId(), ...newClip, ...(await openClip(blob)), to: t.seconds, volume: 0, drift: true });
      }
      Object.assign(state, { format: t.format, cueLook: t.cueLook });
      state.clips.forEach((c, i) => { c.enter = i ? t.pass : ""; c.filter = t.filter; });
      const end = all();
      state.layers = t.texts.map(([look, text, y, start, length, anim]) => { const el = makeText(LOOKS[look], text, y, anim); const s = Math.max(0, Math.min(end - 0.6, start < 0 ? end + start : start)); return { id: el.id, el, start: s, end: Math.min(end, s + length) }; });
      state.sounds = state.sounds.filter((s) => { if (s.kind !== "music") return true; s.audio.pause(); return false; });
      await Promise.all(state.layers.map((l) => loadFont(l.el.font!)));
      const [, fr, en] = (await loadBank()).music.find(([id]) => id === t.music)!;
      chosen = null;
      now = 0;
      tab = "media";
      if (phone.matches) aside.hidden = true;
      await addSound(await (await fetch(`/sounds/music/${t.music}.mp3`)).blob(), tr(fr, en), "music", { quiet: true, start: 0 });
      say(own ? tr("Le modèle est appliqué à vos plans.", "The template is applied to your clips.") : tr("Cliquez sur un plan, puis « Remplacer » pour mettre votre vidéo ou votre photo.", "Click a clip, then “Replace” to use your own video or photo."));
    } catch (error) { console.error(error); say(tr("Ce modèle n'a pas pu se charger. Vérifiez votre connexion.", "This template could not load. Check your connection.")); }
  }
  function remove(): void {
    if (!chosen) return;
    state.clips = state.clips.filter((x) => x.id !== chosen);
    state.layers = state.layers.filter((x) => x.id !== chosen);
    state.cues = state.cues.filter((x) => x.id !== chosen);
    state.sounds = state.sounds.filter((x) => { if (x.id === chosen) x.audio.pause(); return x.id !== chosen; });
    chosen = null;
    commit();
  }
  function split(): void { const next = splitAt(state.clips, now, newId()); if (next === state.clips) { say(tr("Placez le curseur au milieu d'un plan pour le couper.", "Put the cursor in the middle of a clip to split it.")); return; } state.clips = next; const cut = clipAt(next, now + 0.01)!.clip; cut.enter = ""; chosen = cut.id; commit(); }
  function twin(): void {
    const i = state.clips.findIndex((c) => c.id === chosen);
    if (i >= 0) state.clips.splice(i + 1, 0, { ...state.clips[i], id: newId() });
    const s = state.layers.find((x) => x.id === chosen);
    if (s) { const id = newId(); state.layers.push({ ...s, id, el: { ...s.el, id }, start: s.end, end: s.end + s.end - s.start }); chosen = id; }
    commit();
  }

  /* ── Ligne de temps ─────────────────────────────────────────────────────── */
  const head = h("div.mt-head");
  const thumbs = new WeakMap<object, string>();
  function thumb(c: Clip): string {
    let known = thumbs.get(c.media);
    if (!known) {
      const small = h("canvas", { width: 96, height: 54 });
      paintClip(small.getContext("2d")!, 96, 54, { ...c, ...newClip }, c.media, 0);
      thumbs.set(c.media, (known = small.toDataURL("image/jpeg", 0.7)));
    }
    return known;
  }
  /** Bloc à déplacer (au milieu) ou à raccourcir (par les bords). */
  function block(id: string, cls: string, label: string, start: number, length: number, move: (part: "left" | "right" | "all", d: number) => void, drop?: (d: number) => void): HTMLElement {
    const el = h("button.mt-block", { type: "button", className: `mt-block ${cls}`, aria: { pressed: String(id === chosen), label: `${label}, ${clock(length)}` }, onclick: () => { if (chosen !== id) { chosen = id; refresh(); } } }, h("span", {}, label), h("i.mt-edge.mt-edge--left"), h("i.mt-edge.mt-edge--right"));
    Object.assign(el.style, { left: `${start * zoom}px`, width: `${Math.max(10, length * zoom - 2)}px` });
    el.dataset.k = id;
    el.onpointerdown = (e) => {
      const target = e.target as HTMLElement;
      const part = target.classList.contains("mt-edge--left") ? "left" : target.classList.contains("mt-edge--right") ? "right" : "all";
      const x = e.clientX;
      const origin = copy(state);
      let moved = false;
      el.setPointerCapture(e.pointerId);
      el.onpointermove = (m) => {
        const d = (m.clientX - x) / zoom;
        if (!moved && Math.abs(m.clientX - x) < 4) return;
        moved = true;
        chosen = id;
        if (part === "all" && drop) { el.style.transform = `translateX(${m.clientX - x}px)`; el.classList.add("is-moving"); return; }
        state = copy(origin);
        move(part, d);
        const fresh = layoutOf(id);
        if (fresh) Object.assign(el.style, { left: `${fresh[0] * zoom}px`, width: `${Math.max(10, fresh[1] * zoom - 2)}px` });
        if (part !== "all") say(clock(fresh?.[1] ?? 0));
      };
      el.onpointerup = el.onpointercancel = (u) => { el.onpointermove = el.onpointerup = el.onpointercancel = null; if (!moved) return; if (part === "all") drop?.((u.clientX - x) / zoom); say(""); commit(); };
    };
    return el;
  }
  function layoutOf(id: string): [number, number] | null {
    let start = 0;
    for (const c of state.clips) { if (c.id === id) return [start, lengthOf(c)]; start += lengthOf(c); }
    const s = state.layers.find((x) => x.id === id) ?? state.cues.find((x) => x.id === id);
    if (s) return [s.start, s.end - s.start];
    const m = state.sounds.find((x) => x.id === id);
    return m ? [m.start, soundLength(m, all())] : null;
  }
  /** Déplace ou raccourcit un élément qui a un début et une fin. */
  const slide = (x: { start: number; end: number }, part: "left" | "right" | "all", d: number) => {
    if (part === "left") x.start = Math.max(0, Math.min(x.end - 0.3, x.start + d));
    else if (part === "right") x.end = Math.max(x.start + 0.3, x.end + d);
    else { const shift = Math.max(-x.start, d); x.start += shift; x.end += shift; }
  };
  function renderTrack(): void {
    if (fitted && all()) zoom = Math.max(6, Math.min(160, (scroller.clientWidth - 60) / all()));
    let start = 0;
    const clips = state.clips.map((c, i) => {
      const at = start;
      start += lengthOf(c);
      const el = block(c.id, "mt-clip", `${tr("Plan", "Clip")} ${i + 1}`, at, lengthOf(c), (part, d) => {
        const x = state.clips.find((y) => y.id === c.id)!;
        if (part === "left") { if (x.kind === "image") x.to = Math.max(0.3, x.to - d); else x.from = Math.max(0, Math.min(x.to - 0.2, x.from + d * x.speed)); } else if (part === "right") x.to = Math.max(x.from + 0.2, Math.min(x.length, x.to + d * x.speed));
      }, (d) => { const [moving] = state.clips.splice(state.clips.findIndex((y) => y.id === c.id), 1); state.clips.splice(slotAt(state.clips, at + d + lengthOf(c) / 2), 0, moving); });
      el.style.backgroundImage = `linear-gradient(rgba(19,26,51,.28), rgba(19,26,51,.28)), url(${thumb(c)})`;
      return el;
    });
    const joins = state.clips.slice(1).map((c, i) => {
      const at = state.clips.slice(0, i + 1).reduce((n, x) => n + lengthOf(x), 0);
      const b = button(`${tr("Passage vers le plan", "Transition to clip")} ${i + 2} : ${TRANSITIONS[c.enter]}`, c.enter ? "swap" : "plus", { cls: c.enter ? "mt-join is-on" : "mt-join", onclick: () => { chosen = null; tab = "effects"; now = Math.min(at + 0.01, all()); refresh(); } });
      b.style.left = `${at * zoom}px`;
      return b;
    });
    const layers = state.layers.map((s) => block(s.id, s.el.type === "text" ? "mt-title" : "mt-image", s.el.type === "text" ? (s.el.text ?? "").replace(/\n/g, " ") || tr("Texte", "Text") : (s.name ?? "Image"), s.start, s.end - s.start, (part, d) => slide(state.layers.find((y) => y.id === s.id)!, part, d)));
    const cues = state.cues.map((s) => block(s.id, "mt-cue", s.text || "…", s.start, s.end - s.start, (part, d) => slide(state.cues.find((y) => y.id === s.id)!, part, d)));
    const sounds = state.sounds.map((s) => block(s.id, `mt-sound mt-sound--${s.kind}`, s.name, s.start, soundLength(s, all()), (part, d) => {
      const x = state.sounds.find((y) => y.id === s.id)!;
      if (part === "all") x.start = Math.max(0, Math.min(all() - 0.1, x.start + d));
      else if (part === "left") { const cut = Math.max(-x.from, Math.min(x.length - x.from - 0.2, Math.max(-x.start, d))); x.from += cut; x.start += cut; }
    }));
    const step = [0.5, 1, 2, 5, 10, 15, 30, 60, 120].find((s) => s * zoom > 54) ?? 300;
    const ruler = h("div.mt-ruler", {}, ...Array.from({ length: Math.floor(all() / step) + 1 }, (_, i) => { const m = h("span", {}, `${i * step}s`); m.style.left = `${i * step * zoom}px`; return m; }));
    ruler.onpointerdown = (e) => { const go = (x: number) => seek((x - track.getBoundingClientRect().left) / zoom); ruler.setPointerCapture(e.pointerId); go(e.clientX); ruler.onpointermove = (m) => go(m.clientX); ruler.onpointerup = ruler.onpointercancel = () => { ruler.onpointermove = null; }; };
    // Une piste vide reste visible et cliquable : on voit tout ce qu'on peut ajouter.
    const lane = (cls: string, blocks: HTMLElement[], hint: string, to: Tab, spans: [number, number][] = []) => {
      const rows: number[] = [];
      blocks.forEach((el, i) => { if (!spans[i]) return; const [s, e] = spans[i]; let row = rows.findIndex((end) => end <= s + 0.01); if (row < 0) row = rows.push(0) - 1; rows[row] = e; el.style.top = `${row * 34}px`; });
      const el = h("div", { className: `mt-lane ${cls}` }, ...(blocks.length ? blocks : [button(hint, "plus", { text: true, cls: "mt-add", onclick: () => { chosen = null; tab = to; refresh(); } })]));
      if (spans.length) el.style.height = `${Math.max(1, rows.length) * 34}px`;
      return el;
    };
    track.style.width = `${Math.max(all() * zoom + 40, scroller.clientWidth - 30)}px`;
    redraw(track, ruler,
      lane("mt-lane--layer", layers, tr("Ajouter un texte ou une image", "Add text or an image"), "text", state.layers.map((s) => [s.start, s.end])),
      lane("mt-lane--clip", [...clips, ...joins], "", "media"),
      lane("mt-lane--cue", cues, tr("Ajouter des sous-titres", "Add captions"), "cues", state.cues.map((s) => [s.start, s.end])),
      lane("mt-lane--sound", sounds, tr("Ajouter une musique, un bruitage ou une voix", "Add music, a sound effect or a voice"), "sounds", state.sounds.map((s) => [s.start, s.start + soundLength(s, all())])), head);
  }

  /* ── Panneaux ───────────────────────────────────────────────────────────── */
  const files = (label: string, main = false) => filePicker(label, "video/*,image/*", (list) => void addFiles(list), { multiple: true, main });
  const need = () => (state.clips.length ? null : h("p.mt-need", {}, tr("Ajoutez d'abord une vidéo ou une photo.", "Add a video or a photo first."), files(tr("Choisir", "Choose"))));

  /** Écoute d'un son avant de l'ajouter. */
  const listen = h("audio", { preload: "none" });
  let hearing = "";
  function hush(): void { listen.pause(); hearing = ""; for (const b of panel.querySelectorAll(".mt-hear[aria-pressed=true]")) b.setAttribute("aria-pressed", "false"); }
  function soundRow(id: string, name: string, note: string, kind: "music" | "sfx"): HTMLElement {
    const src = `/sounds/${kind}/${id}.mp3`;
    const hear = button(`${tr("Écouter", "Listen")} : ${name}`, "play", { cls: "mt-hear", pressed: hearing === id, onclick: () => { const on = hearing !== id; hush(); if (!on) return; if (playing) play(false); hearing = id; listen.src = src; listen.onended = hush; hear.setAttribute("aria-pressed", "true"); void listen.play().catch(hush); } });
    const add = button(`${tr("Ajouter", "Add")} : ${name}`, "plus", { cls: "st-soft", disabled: !state.clips.length, onclick: () => { hush(); void fetch(src).then((r) => r.blob()).then((b) => addSound(b, name, kind)).catch(() => say(tr("Ce son n'a pas pu se charger.", "This sound could not load."))); } });
    return h("div.mt-row", {}, hear, h("span", {}, h("strong", {}, name), note ? h("small", {}, note) : null), add);
  }

  let recorder: Awaited<ReturnType<typeof recordVoice>> | null = null;
  async function record(): Promise<void> {
    if (recorder) {
      const r = recorder;
      recorder = null;
      play(false);
      mute = false;
      say(tr("Enregistrement de la voix…", "Saving your voice…"));
      try { await addSound(await r.stop(), tr("Ma voix", "My voice"), "voice", { start: voiceAt }); say(""); } catch { say(tr("La voix n'a pas pu être enregistrée.", "The voice could not be recorded.")); }
      refresh();
      return;
    }
    try { recorder = await recordVoice(); } catch { say(tr("Le micro n'est pas accessible. Autorisez-le dans la barre d'adresse, ou importez un fichier audio.", "The microphone is not available. Allow it in the address bar, or import an audio file.")); return; }
    // La vidéo défile sans le son, pour parler dessus.
    if (now >= all() - 0.3) now = 0;
    voiceAt = now;
    mute = true;
    chosen = null;
    renderPanel();
    if (all()) play(true);
  }
  let voiceAt = 0;

  let sfxOpen = "";
  let stickerQuery = "fetes";
  const PANELS: Record<Tab, () => (Node | null | false)[] | Promise<(Node | null | false)[]>> = {
    models: () => [h("h2", {}, tr("Modèles de vidéo", "Video templates")), h("p.st-small", {}, state.clips.length ? tr("Le modèle règle le format, la musique, les passages et les textes de vos plans.", "The template sets the format, music, transitions and text of your clips.") : tr("Choisissez-en un : il s'ouvre avec des photos d'exemple à remplacer.", "Pick one: it opens with sample photos to replace.")),
      h("div.mt-models", {}, ...VIDEO_TEMPLATES.map((t) => { const b = h("button.mt-model", { type: "button", onclick: () => void useTemplate(t) }, h("img", { src: `/${t.photos[0].startsWith("back") ? `${t.photos[0]}-thumb` : t.photos[0]}.webp`, alt: "", loading: "lazy" as const, width: 150, height: 100 }), h("strong", {}, t.name), h("small", {}, `${t.note}. ${FORMATS[t.format][0]}`)); b.dataset.k = t.id; return b; }))],
    media: () => [h("h2", {}, tr("Vidéos et photos", "Videos and photos")), files(tr("Ajouter des vidéos ou des photos", "Add videos or photos"), true), h("p.st-small", {}, tr("Vous pouvez aussi les déposer n'importe où. Elles restent sur votre appareil.", "You can also drop them anywhere. They stay on your device.")), title(tr("Photos libres", "Free photos")), ...photoPanel((blob, name) => void addFiles([new File([blob], name, { type: blob.type })]))],
    text: () => [h("h2", {}, tr("Ajouter un texte", "Add text")), need(), h("div.st-grid2", {}, ...LOOKS.map((look) => { const b = button(look[0], null, { cls: "mt-look", k: `add-${look[0]}`, disabled: !state.clips.length, onclick: () => addTitle(look) }); Object.assign(b.style, { fontFamily: `"${look[1].font}"`, ...(look[1].fx === "box" ? { background: look[1].fxColor, color: look[1].fill } : { background: "#26335f", color: look[1].fill }) }); return b; })), h("p.st-small", {}, tr("Faites glisser le texte sur l'image pour le placer. Le coin change sa taille.", "Drag the text on the picture to place it. The corner changes its size."))],
    cues: () => {
      const paste = h("textarea", { rows: 4, placeholder: tr("Collez ici tout ce qui est dit dans la vidéo", "Paste here everything said in the video"), aria: { label: tr("Texte à découper en sous-titres", "Text to split into captions") } });
      const voice = state.sounds.find((s) => s.kind === "voice");
      return [h("h2", {}, tr("Sous-titres", "Captions")), need(),
        button(tr("Ajouter un sous-titre", "Add a caption"), "plus", { text: true, cls: "st-key", disabled: !state.clips.length, onclick: () => { const c: Cue = { id: newId(), start: now, end: Math.min(now + 2.5, Math.max(all(), now + 1)), text: "" }; state.cues.push(c); chosen = c.id; commit(); panel.querySelector("textarea")?.focus(); } }), filePicker(tr("Ouvrir un .srt", "Open an .srt"), ".srt,.vtt", ([f]) => void addCueFile(f)),
        title(tr("Découper un texte tout seul", "Split a text automatically")), paste, button(tr("Créer les sous-titres", "Create captions"), "magic-wand", { text: true, cls: "st-soft", disabled: !state.clips.length, onclick: () => { if (!paste.value.trim()) { paste.focus(); return; } const [a, b] = voice ? [voice.start, voice.start + soundLength(voice, all())] : [0, all()]; state.cues = spread(paste.value, a, b, newId); chosen = null; commit(); } }), h("p.st-small", {}, voice ? tr("Répartis sur votre voix, selon la longueur des phrases. Ajustez ensuite sur la ligne de temps.", "Spread over your voice, by sentence length. Then adjust on the timeline.") : tr("Répartis sur toute la vidéo. Ajustez ensuite sur la ligne de temps.", "Spread over the whole video. Then adjust on the timeline.")),
        title("Style"), h("div.st-grid2", {}, ...Object.entries(CUE_LOOKS).map(([id, look]) => button(look.name, null, { pressed: state.cueLook === id, onclick: () => { state.cueLook = id; void document.fonts.load(look.font.replace("$", "20px")).then(commit); } }))),
        range(tr("Hauteur", "Height"), state.cueY, 0.08, 0.94, (v) => { state.cueY = v; draw(); }, commit), range(tr("Taille", "Size"), state.cueSize, 0.6, 1.8, (v) => { state.cueSize = v; draw(); }, commit),
        state.cues.length > 0 && h("div.mt-cues", {}, ...[...state.cues].sort((a, b) => a.start - b.start).map((c) => { const f = h("textarea", { rows: 1, value: c.text, onfocus: () => seek(c.start + 0.01), oninput: () => { c.text = f.value; draw(); }, onchange: commit, aria: { label: `${tr("Sous-titre à", "Caption at")} ${clock(c.start)}` } }); f.dataset.k = `cue-${c.id}`; return h("div", {}, h("small", {}, clock(c.start)), f); })),
        state.cues.length > 0 && h("div.st-grid2", {}, button(tr("Télécharger .srt", "Download .srt"), "download-simple", { text: true, onclick: () => saveFile(toSrt(state.cues), "sous-titres.srt", "text/plain") }), button(tr("Tout effacer", "Clear all"), "trash", { text: true, onclick: () => { state.cues = []; commit(); } }))];
    },
    sounds: async () => {
      const b = await loadBank();
      return [h("h2", {}, tr("Musiques et bruitages", "Music and sounds")), need(), filePicker(tr("Importer un son", "Import a sound"), "audio/*", (list) => void addFiles(list), { multiple: true }),
        title(tr("Musiques", "Music")), h("p.st-small", {}, tr("Libres : vous pouvez publier vos vidéos partout, même pour vendre.", "Free to use: publish your videos anywhere, even to sell.")), ...b.music.map(([id, fr, en, nf, ne]) => soundRow(id, tr(fr, en), tr(nf, ne), "music")),
        title(tr("Bruitages", "Sound effects")), h("p.st-small", {}, tr("Le bruitage se place sous le curseur rouge.", "The effect is placed at the red cursor.")), ...b.sfx.map((g) => { const d = h("details.mt-group", { open: sfxOpen === g.id, ontoggle: () => { if (d.open) sfxOpen = g.id; else if (sfxOpen === g.id) sfxOpen = ""; } }, h("summary", {}, `${tr(g.fr, g.en)} (${g.items.length})`), ...g.items.map(([id, fr, en]) => soundRow(id, tr(fr, en), "", "sfx"))); return d; }),
        h("label.st-check", {}, h("input", { type: "checkbox", checked: state.duck, onchange: (e) => { state.duck = (e.target as HTMLInputElement).checked; commit(); } }), tr("Baisser la musique quand une voix parle", "Lower the music when a voice speaks"))];
    },
    voice: () => [h("h2", {}, tr("Votre voix", "Your voice")), need(), button(recorder ? tr("Arrêter", "Stop") : tr("Enregistrer ma voix", "Record my voice"), recorder ? "stop" : "microphone", { text: true, cls: recorder ? "st-key mt-rec" : "st-key", disabled: !state.clips.length, onclick: () => void record() }),
      h("p.st-small", {}, recorder ? tr("Parlez : la vidéo défile en silence.", "Speak: the video plays silently.") : tr("L'enregistrement commence sous le curseur rouge. La vidéo défile pendant que vous parlez, et la musique baisse toute seule.", "Recording starts at the red cursor. The video plays while you speak, and the music lowers by itself.")), filePicker(tr("Importer une voix", "Import a voice"), "audio/*", ([f]) => void addSound(f, f.name.replace(/\.\w+$/, ""), "voice").catch(() => failed(f.name)))],
    images: async () => {
      const lib = await loadLibrary();
      const groups: Record<string, string> = { fetes: tr("Fêtes", "Party"), visages: tr("Visages", "Faces"), animaux: tr("Animaux", "Animals"), nourriture: tr("Cuisine", "Food"), nature: "Nature", objets: tr("Objets", "Objects") };
      return [h("h2", {}, tr("Images par-dessus", "Images on top")), need(), filePicker(tr("Importer un logo ou une image", "Import a logo or image"), "image/*", (list) => { for (const f of list) void addPicture(f, f.name.replace(/\.\w+$/, "")); }, { multiple: true }),
        title(tr("Autocollants", "Stickers")), h("div.st-chips", {}, ...Object.entries(groups).filter(([g]) => lib.stickers[g]).map(([g, n]) => button(n, null, { pressed: stickerQuery === g, onclick: () => { stickerQuery = g; renderPanel(); } }))),
        h("div.st-tiles", {}, ...lib.stickers[stickerQuery].map(([id, markup]) => { const file = stickerFile(markup); const b = h("button.st-tile", { type: "button", title: id, disabled: !state.clips.length, aria: { label: id }, onclick: () => void addPicture(file, id) }, h("img", { src: URL.createObjectURL(file), alt: "", loading: "lazy" as const })); return b; })),
        title(tr("Photos", "Photos")), ...photoPanel((blob, name) => void addPicture(blob, name))];
    },
    effects: () => {
      const hit = clipAt(state.clips, now);
      if (!hit) return [h("h2", {}, tr("Effets", "Effects")), need()];
      const { clip, index } = hit;
      const many = (label: string, run: () => void) => button(label, null, { cls: "st-soft", onclick: () => { run(); commit(); } });
      return [h("h2", {}, tr("Effets", "Effects")), h("p.st-small", {}, tr(`Pour le plan ${index + 1}, sous le curseur.`, `For clip ${index + 1}, under the cursor.`)),
        title(tr("Passage depuis le plan précédent", "Transition from the previous clip")), index ? h("div.st-grid3", {}, ...(Object.entries(TRANSITIONS) as [Transition | "", string][]).map(([id, n]) => button(n, null, { pressed: clip.enter === id, k: `pass-${id}`, onclick: () => { clip.enter = id; commit(); if (id) { now = Math.max(0, hit.start - 0.6); play(true); setTimeout(() => { if (playing) { play(false); seek(hit.start + PASS + 0.05); } }, 1700); } } }))) : h("p.st-small", {}, tr("Le premier plan n'en a pas. Avancez le curseur.", "The first clip has none. Move the cursor forward.")),
        state.clips.length > 1 && many(tr("Même passage partout", "Same transition everywhere"), () => { const e = clip.enter || "fade"; state.clips.forEach((c, i) => { c.enter = i ? e : ""; }); }),
        hasFilter && title(tr("Ambiance", "Look")), hasFilter && h("div.st-filters", {}, ...Object.entries(FILTERS).map(([id, [n]]) => { const c = h("canvas", { width: 96, height: 72 }); paintClip(c.getContext("2d")!, 96, 72, { ...clip, filter: id, turn: clip.turn }, clip.media, 0); const b = h("button.st-filter", { type: "button", aria: { pressed: String(clip.filter === id) }, onclick: () => { clip.filter = id; commit(); } }, c, n); b.dataset.k = `f-${id}`; return b; })),
        hasFilter && state.clips.length > 1 && many(tr("Même ambiance partout", "Same look everywhere"), () => { for (const c of state.clips) c.filter = clip.filter; }),
        title(tr("Mouvement", "Motion")), h("label.st-check", {}, h("input", { type: "checkbox", checked: clip.drift, onchange: () => { clip.drift = !clip.drift; commit(); } }), tr("Zoom lent", "Slow zoom"))];
    },
    format: () => [h("h2", {}, "Format"), ...Object.entries(FORMATS).map(([id, [name, , use]]) => { const b = h("button.st-download", { type: "button", aria: { pressed: String(state.format === id) }, onclick: () => { state.format = id; commit(); } }, h("strong", {}, name), h("span", {}, use)); b.dataset.k = `fmt-${id}`; return b; }),
      h("label.st-check", {}, h("input", { type: "checkbox", checked: guides, onchange: () => { guides = !guides; refresh(); } }), tr("Montrer les zones cachées par TikTok et Instagram", "Show the areas covered by TikTok and Instagram")), title(tr("Qualité", "Quality")), h("div.st-chips", {}, ...[1080, 720].map((v) => button(`${v}p`, null, { pressed: height === v, onclick: () => { height = v; refresh(); persist(); } })))],
  };

  /* ── Réglages de l'élément choisi ──────────────────────────────────────── */
  function inspector(): Node[] | null {
    const clip = state.clips.find((c) => c.id === chosen);
    const layer = state.layers.find((t) => t.id === chosen);
    const sound = state.sounds.find((s) => s.id === chosen);
    const cue = state.cues.find((c) => c.id === chosen);
    if (!clip && !layer && !sound && !cue) return null;
    const live = () => { sync(); draw(); };
    const back = (name: string) => h("div.st-back", {}, button(tr("Retour", "Back"), "arrow-left", { onclick: () => { chosen = null; refresh(); } }), h("h2", {}, name));
    const tools = h("div.st-grid2", {}, button(tr("Dupliquer", "Duplicate"), "copy", { text: true, disabled: !!sound || !!cue, onclick: twin }), button(tr("Supprimer", "Delete"), "trash", { text: true, onclick: remove }));
    if (clip) {
      const pace = (value: number) => button(`${String(value).replace(".", isFrench ? "," : ".")} ×`, null, { pressed: clip.speed === value, onclick: () => { clip.speed = value; commit(); } });
      return [back(`${tr("Plan", "Clip")} ${state.clips.indexOf(clip) + 1}`), filePicker(tr("Remplacer", "Replace"), "video/*,image/*", ([f]) => void replaceClip(f)), tools, title(tr("Durée", "Length")), clip.kind === "image" ? range(tr("Secondes à l'écran", "Seconds on screen"), clip.to, 0.5, 15, (v) => { clip.to = v; draw(); }, commit) : h("p.st-small", {}, `${tr("Passage gardé :", "Kept part:")} ${clock(clip.from)} → ${clock(clip.to)}. ${tr("Tirez les bords du plan sur la ligne de temps.", "Drag the clip's edges on the timeline.")}`),
        ...(clip.kind === "video" ? [title(tr("Vitesse", "Speed")), h("div.st-chips", {}, ...[0.25, 0.5, 1, 1.5, 2, 4].map(pace)), range(tr("Volume", "Volume"), clip.volume, 0, 1, (v) => { clip.volume = v; live(); }, commit)] : []),
        title(tr("Cadrage", "Framing")), range("Zoom", clip.zoom, 1, 4, (v) => { clip.zoom = v; draw(); }, commit), range(tr("Gauche et droite", "Left and right"), clip.px, 0, 1, (v) => { clip.px = v; draw(); }, commit), range(tr("Haut et bas", "Up and down"), clip.py, 0, 1, (v) => { clip.py = v; draw(); }, commit),
        h("div.st-grid2", {}, button(tr("Tourner", "Rotate"), "arrow-clockwise", { text: true, onclick: () => { clip.turn = ((clip.turn + 90) % 360) as Clip["turn"]; commit(); } }), button(tr("Miroir", "Mirror"), "flip-horizontal", { text: true, pressed: clip.flip, onclick: () => { clip.flip = !clip.flip; commit(); } })),
        h("label.st-check", {}, h("input", { type: "checkbox", checked: clip.whole, onchange: (e) => { clip.whole = (e.target as HTMLInputElement).checked; commit(); } }), tr("Image entière, bords flous", "Whole picture, blurred edges")), button(tr("Passages et ambiances", "Transitions and looks"), "sparkle", { text: true, cls: "st-soft", onclick: () => { const at = layoutOf(clip.id)![0]; chosen = null; tab = "effects"; seek(at + 0.02); refresh(); } })];
    }
    if (cue) {
      const area = h("textarea", { rows: 3, value: cue.text, oninput: () => { cue.text = area.value; draw(); }, onchange: commit });
      area.dataset.k = "cue";
      return [back(tr("Sous-titre", "Caption")), h("label.st-field", {}, tr("Ce qui est dit", "What is said"), area), h("p.st-small", {}, `${clock(cue.start)} → ${clock(cue.end)}. ${tr("Déplacez-le sur la ligne de temps.", "Move it on the timeline.")}`), button(tr("Style des sous-titres", "Caption style"), "subtitles", { text: true, cls: "st-soft", onclick: () => { chosen = null; tab = "cues"; refresh(); } }), tools];
    }
    if (sound) {
      return [back(sound.kind === "voice" ? tr("Voix", "Voice") : sound.kind === "sfx" ? tr("Bruitage", "Sound effect") : tr("Musique", "Music")), h("p.st-small", {}, sound.name), range(tr("Volume", "Volume"), sound.volume, 0, 1, (v) => { sound.volume = v; live(); }, commit), range(tr("Entrée douce (secondes)", "Fade in (seconds)"), sound.fadeIn, 0, 5, (v) => { sound.fadeIn = v; }, commit), range(tr("Sortie douce (secondes)", "Fade out (seconds)"), sound.fadeOut, 0, 5, (v) => { sound.fadeOut = v; }, commit),
        h("label.st-check", {}, h("input", { type: "checkbox", checked: sound.loop, onchange: (e) => { sound.loop = (e.target as HTMLInputElement).checked; commit(); } }), tr("Répéter jusqu'à la fin", "Repeat until the end")), h("p.st-small", {}, tr("Faites glisser le bloc sur la ligne de temps pour choisir quand il commence ; son bord gauche coupe le début.", "Drag the block on the timeline to choose when it starts; its left edge trims the beginning.")), tools];
    }
    const { el } = layer!;
    const arrive = [title(tr("Arrivée", "Entrance")), h("div.st-chips", {}, ...ENTRIES.filter(([id]) => id !== "type" || el.type === "text").map(([id, name]) => button(name, null, { pressed: (el.anim ?? "") === id, onclick: () => { el.anim = id || undefined; commit(); now = layer!.start; play(true); } })))];
    const turn = range(tr("Inclinaison", "Tilt"), el.r, -45, 45, (v) => { el.r = Math.abs(v) < 2 ? 0 : v; draw(); }, commit);
    const alpha = range(tr("Opacité", "Opacity"), el.opacity, 0.1, 1, (v) => { el.opacity = v; draw(); }, commit);
    const again = button(tr("Garder jusqu'à la fin", "Keep until the end"), "arrow-right", { text: true, cls: "st-soft", onclick: () => { layer!.end = Math.max(layer!.start + 0.3, all()); commit(); } });
    if (el.type !== "text") return [back(layer!.name ?? "Image"), range(tr("Taille", "Size"), el.w, 60, 1600, (v) => { el.h *= v / el.w; el.w = v; draw(); }, commit), turn, alpha, again, ...arrive, tools];
    const area = h("textarea", { rows: 3, value: el.text ?? "", oninput: () => { el.text = area.value; draw(); }, onchange: commit });
    area.dataset.k = "text";
    const color = h("input", { type: "color", value: el.fill, oninput: () => { el.fill = color.value; draw(); }, onchange: commit, aria: { label: tr("Autre couleur", "Other colour") } });
    const font = h("select", { onchange: () => { el.font = font.value; void loadFont(el.font).then(commit); } }, ...Object.keys(FONTS).map((f) => h("option", { value: f, selected: f === el.font }, f)));
    return [back(tr("Texte", "Text")), h("label.st-field", {}, tr("Votre texte", "Your text"), area), title("Style"), h("div.st-grid3", {}, ...LOOKS.map(([name, { size: s = 0.07, ...props }]) => button(name, null, { pressed: el.font === props.font && el.fx === props.fx && el.fxColor === props.fxColor && el.fill === props.fill, onclick: () => { Object.assign(el, { fxColor: undefined, fx: undefined, bold: undefined, caps: undefined, spacing: undefined, lineHeight: 1.15, ...props, size: s * PAGE }); void loadFont(el.font!).then(commit); } }))),
      h("label.st-field", {}, tr("Police", "Font"), font), h("div.st-swatches", {}, ...["#ffffff", "#131a33", "#ffd23f", "#ff5a45", "#ff4fa3", "#7dffb0", "#6cc7ff", "#b79bff"].map((c) => swatch(c, tr("Couleur", "Colour"), () => { el.fill = c; commit(); }, el.fill === c)), color),
      range(tr("Taille", "Size"), el.size!, 24, 320, (v) => { el.size = v; draw(); }, commit), range(tr("Largeur du texte", "Text width"), el.w, 200, 1060, (v) => { el.w = v; draw(); }, commit), turn, again, ...arrive, tools];
  }

  let turnOf = 0;
  function renderPanel(): void {
    redraw(rail, ...TABS.map(([id, label, icon, cls]) => button(label, icon, { text: true, cls: `st-tab ${cls}`, pressed: tab === id && !chosen && !aside.hidden, onclick: () => { aside.hidden = tab === id && !chosen && !aside.hidden; hush(); tab = id; chosen = null; refresh(); panel.scrollTop = 0; } })));
    const own = inspector();
    if (own) { redraw(panel, ...own); return; }
    const mine = ++turnOf;
    const nodes = PANELS[tab]();
    if (nodes instanceof Promise) void nodes.then((list) => { if (mine === turnOf && !chosen) redraw(panel, ...list); }, () => say(tr("Ce panneau n'a pas pu se charger. Vérifiez votre connexion.", "This panel could not load. Check your connection.")));
    else redraw(panel, ...nodes);
  }

  function refresh(): void {
    const empty = !state.clips.length;
    root.classList.toggle("is-empty", empty);
    exportButton.disabled = empty;
    undo.disabled = !past.length;
    redo.disabled = !future.length;
    if (chosen && phone.matches) aside.hidden = false;
    renderPanel();
    if (empty) { if (playing) play(false); if (!stage.querySelector(".ed-drop")) stage.replaceChildren(dropZone(tr("Déposez vos vidéos et vos photos ici", "Drop your videos and photos here"), tr("Ou commencez par un modèle. Tout reste sur votre appareil.", "Or start from a template. Everything stays on your device."), files(tr("Choisir des fichiers", "Choose files"), true))); return; }
    const [w, tall] = size(720);
    if (canvas.width !== w || canvas.height !== tall) for (const c of [canvas, base.canvas, before.canvas]) { c.width = w; c.height = tall; }
    picture.style.aspectRatio = `${w} / ${tall}`;
    picture.style.setProperty("--r", String(w / tall));
    safe.hidden = !guides || w >= tall;
    if (!stage.contains(picture)) stage.replaceChildren(picture);
    renderTrack();
    sync();
    draw();
  }

  /* ── Export ─────────────────────────────────────────────────────────────── */
  async function exporting(): Promise<void> {
    if (cancel) { cancel(); return; }
    play(false);
    let stopped = false;
    cancel = () => { stopped = true; };
    exportButton.replaceChildren(tr("Annuler", "Cancel"));
    exportButton.ariaLabel = tr("Annuler", "Cancel");
    progress.hidden = false;
    progress.value = 0;
    aside.inert = rail.inert = track.inert = picture.inert = true;
    say(tr("Création de la vidéo… Gardez cet onglet ouvert.", "Making your video… Keep this tab open."));
    try {
      const [w, tall] = size();
      const done = await exportVideo(copy(state), [w, tall], images, (p) => { progress.value = p; }, () => stopped);
      if (!done) say(tr("Export annulé.", "Export cancelled."));
      else {
        saveFile(done.data, "montage-cutova.mp4", "video/mp4");
        say(`${tr("C'est prêt, bravo !", "All done, nice work!")} ${w} × ${tall}, ${clock(all())}, ${(done.data.byteLength / 1e6).toFixed(1)} ${tr("Mo", "MB")}.${done.silent ? tr(" Attention : votre navigateur n'a pas pu garder le son.", " Warning: your browser could not keep the sound.") : ""}`);
      }
    } catch (error) {
      console.error(error);
      say(tr("L'export a échoué. Essayez en 720p, ou avec Chrome, Edge ou Safari à jour.", "Export failed. Try 720p, or an up-to-date Chrome, Edge or Safari."));
    }
    cancel = null;
    progress.hidden = true;
    aside.inert = rail.inert = track.inert = picture.inert = false;
    exportButton.replaceChildren(...button(tr("Exporter la vidéo", "Export video"), "download-simple", { text: true }).childNodes);
    exportButton.ariaLabel = tr("Exporter la vidéo", "Export video");
    draw();
  }

  /* ── Reprise ────────────────────────────────────────────────────────────── */
  async function resume(): Promise<void> {
    const got = await loadMontage().catch(() => null);
    if (!got) return;
    const { saved, files: blobs } = got;
    const back: State = { ...EMPTY, ...saved.state, clips: [], sounds: [], layers: [] };
    for (const c of saved.state.clips) { const f = blobs.get(c.id); if (f) try { back.clips.push({ ...c, ...(await openClip(f)), length: c.kind === "image" ? Infinity : c.length } as Clip); } catch { /* fichier illisible : on garde le reste */ } }
    for (const s of saved.state.sounds) { const f = blobs.get(s.id); if (f) try { back.sounds.push({ ...s, ...(await openSound(f)) } as Sound); } catch { /* idem */ } }
    for (const l of saved.state.layers) {
      const blob = blobs.get(l.id);
      if (l.el.type === "image") { if (!blob) continue; const image = h("img", { src: URL.createObjectURL(blob) }); try { await image.decode(); } catch { continue; } images.set(l.el.src!, image); }
      back.layers.push({ ...l, blob });
    }
    await Promise.all(back.layers.map((l) => l.el.font && loadFont(l.el.font)));
    if (state.clips.length) return;
    state = back;
    kept = copy(back);
    height = saved.height;
    tab = "media";
    refresh();
    say(tr("Votre dernier montage est de retour.", "Your last edit is back."));
  }
  function fresh(): void {
    if (state.clips.length && !confirm(tr("Commencer un nouveau montage ? Celui-ci sera effacé de cet appareil.", "Start a new edit? This one will be erased from this device."))) return;
    for (const s of state.sounds) s.audio.pause();
    state = copy(EMPTY);
    tab = "models";
    chosen = null;
    now = 0;
    commit();
  }

  const undo = button(tr("Annuler", "Undo"), "arrow-u-up-left", { onclick: () => travel(past, future) });
  const redo = button(tr("Rétablir", "Redo"), "arrow-u-up-right", { onclick: () => travel(future, past) });
  const exportButton = button(tr("Exporter la vidéo", "Export video"), "download-simple", { text: true, cls: "st-key", onclick: () => void exporting() });
  const playButton = button(tr("Lire", "Play"), "play", { cls: "st-key mt-play", onclick: () => play() });
  const scale = (f: number) => { fitted = false; zoom = Math.max(6, Math.min(400, zoom * f)); renderTrack(); draw(); };
  const root: HTMLElement = h("div.dz.mt", {
    ondragover: (e) => e.preventDefault(),
    ondrop: (e) => { e.preventDefault(); void addFiles([...(e.dataTransfer?.files ?? [])]); },
    onkeydown: (e) => {
      if ((e.target as HTMLElement).closest("input, textarea, select")) return;
      const key = e.key.toLowerCase();
      const run = (act: () => void) => { e.preventDefault(); act(); };
      if (e.ctrlKey || e.metaKey) { if (key === "z") run(() => (e.shiftKey ? travel(future, past) : travel(past, future))); return; }
      if (key === " " && !(e.target as HTMLElement).closest("button:not(.mt-block), summary")) run(() => play());
      else if (key === "s") run(split);
      else if (key === "delete" || key === "backspace") run(remove);
      else if (key === "arrowleft" || key === "arrowright") run(() => seek(now + (key === "arrowleft" ? -1 : 1) * (e.shiftKey ? 1 : 1 / FPS)));
      else if (key === "escape") { chosen = null; refresh(); }
    },
  }, h("div.st-top", {}, h("a.st-logo", { href: isFrench ? "/fr/" : "/", aria: { label: tr("Accueil de Cutova", "Cutova home") } }, h("img", { src: "/favicon.svg", alt: "", width: 28, height: 28 })), h("strong.mt-name", {}, tr("Montage vidéo", "Video editor")), undo, redo, button(tr("Nouveau montage", "New edit"), "note-blank", { onclick: fresh }), status, h("div.st-actions", {}, exportButton)),
  rail, aside,
  h("div.st-main", {}, stage, progress, h("div.mt-controls", {}, playButton, time, button(tr("Couper ici", "Split here"), "scissors", { text: true, onclick: split }), h("span.st-space"), button(tr("Dézoomer", "Zoom out"), "minus", { onclick: () => scale(1 / 1.4) }), button(tr("Zoomer", "Zoom in"), "plus", { onclick: () => scale(1.4) }), button(tr("Tout voir", "Fit"), "frame-corners", { onclick: () => { fitted = true; renderTrack(); draw(); } })), scroller));
  new ResizeObserver(() => { if (state.clips.length) { renderTrack(); draw(); } }).observe(scroller);
  void loadFont("Schibsted Grotesk");
  addEventListener("pagehide", () => { recorder = null; hush(); });
  refresh();
  if (first) void addFiles([first]);
  else {
    const wanted = VIDEO_TEMPLATES.find((t) => t.id === new URLSearchParams(location.search).get("template"));
    if (wanted) void useTemplate(wanted); else void resume();
  }
  return root;
}

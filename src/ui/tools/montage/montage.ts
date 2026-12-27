/** Montage vidéo : plusieurs plans, textes et sons sur une ligne de temps. Tout se passe dans le navigateur. */
import type { MountOptions } from "../../../main.ts";
import { isFrench, tr } from "../../../i18n/tr.ts";
import { dropZone, filePicker, h, saveFile } from "../../dom.ts";
import { button, range, redraw, title } from "../design-maker/ed.ts";
import { drawElement, fitText, FONTS, fontOf, type Anim, type El, type Images } from "../design-maker/scene.ts";
import { element, newId } from "../design-maker/templates.ts";
import { drawFrame } from "../video-trimmer/video-trimmer.ts";
import { clipAt, lengthOf, slotAt, splitAt, totalOf, type Clip } from "./timeline.ts";
import "../design-maker/design-maker.css";
import "./montage.css";

interface Title { id: string; el: El; start: number; end: number }
interface Sound { id: string; file: File; audio: HTMLAudioElement; length: number; start: number; volume: number; loop: boolean }
interface State { clips: Clip[]; titles: Title[]; sounds: Sound[]; format: string; fade: boolean }

const FORMATS: Record<string, [name: string, ratio: number]> = { vertical: ["Vertical 9:16", 9 / 16], wide: [tr("Paysage 16:9", "Landscape 16:9"), 16 / 9], square: [tr("Carré", "Square"), 1], portrait: ["Portrait 4:5", 4 / 5] };
const LOOKS: [name: string, props: Partial<El>][] = [
  [tr("Simple", "Simple"), { font: "Schibsted Grotesk", fill: "#ffffff", fx: "lift", size: 0.07 }],
  [tr("Sous-titre", "Caption"), { font: "Schibsted Grotesk", fill: "#ffffff", fx: "box", fxColor: "#131a33", size: 0.055, lineHeight: 1.4 }],
  [tr("Titre choc", "Bold title"), { font: "Anton", fill: "#ffd23f", fx: "shadow", fxColor: "#131a33", size: 0.14 }],
  [tr("Néon", "Neon"), { font: "Pacifico", fill: "#ffffff", fx: "neon", fxColor: "#ff4fa3", size: 0.11 }],
  [tr("Doux", "Soft"), { font: "Playfair Display", fill: "#ffffff", fx: "lift", size: 0.085 }],
  [tr("Surligné", "Highlighted"), { font: "Poppins", fill: "#131a33", fx: "box", fxColor: "#ffd23f", size: 0.065, lineHeight: 1.4 }],
];
const ENTRIES: [Anim | "", string][] = [["", tr("Aucune", "None")], ["fade", tr("Fondu", "Fade")], ["rise", tr("Monter", "Rise")], ["pop", tr("Rebond", "Pop")], ["type", tr("Écriture", "Typing")]];
const FADE = 0.4;
const FPS = 30;
const clock = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;
const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);
const none: Images = new Map();

export function mount({ file: first }: MountOptions): HTMLElement {
  let state: State = { clips: [], titles: [], sounds: [], format: "vertical", fade: false };
  let chosen: string | null = null;
  let now = 0;
  let playing = false;
  let zoom = 60;
  let fitted = true;
  let height = 1080;
  let cancel: (() => void) | null = null;
  const past: State[] = [];
  let future: State[] = [];
  const copy = (s: State): State => ({ ...s, clips: s.clips.map((c) => ({ ...c })), titles: s.titles.map((t) => ({ ...t, el: { ...t.el } })), sounds: s.sounds.map((x) => ({ ...x })) });
  const total = () => totalOf(state.clips);

  const canvas = h("canvas.mt-screen", { aria: { label: tr("Aperçu de la vidéo", "Video preview") } });
  canvas.setAttribute("role", "img");
  const ctx = canvas.getContext("2d")!;
  const status = h("p.st-status", { role: "status" });
  const panel = h("div.st-panel-body");
  const stage = h("div.mt-stage");
  const track = h("div.mt-track");
  const scroller = h("div.mt-scroll", { tabIndex: 0, role: "group", aria: { label: tr("Ligne de temps", "Timeline") } }, track);
  const time = h("span.mt-time");
  const progress = h("progress", { max: 1, value: 0, hidden: true, aria: { label: tr("Avancement de l'export", "Export progress") } });

  /* ── Historique ─────────────────────────────────────────────────────────── */
  let kept = copy(state);
  function commit(): void { past.push(kept); if (past.length > 60) past.shift(); future = []; kept = copy(state); now = Math.min(now, total()); refresh(); }
  function travel(from: State[], to: State[]): void { const s = from.pop(); if (!s) return; to.push(kept); state = copy(s); kept = copy(s); now = Math.min(now, total()); refresh(); }

  /* ── Dessin d'un instant ────────────────────────────────────────────────── */
  const size = (tall = height): [number, number] => { const r = FORMATS[state.format][1]; return r < 1 ? [even(tall), even(tall / r)] : [even(tall * r), even(tall)]; };
  function paint(c: CanvasRenderingContext2D, w: number, tall: number, clip: Clip | undefined, picture: CanvasImageSource | null, t: number, before: CanvasImageSource | null): void {
    c.fillStyle = "#000";
    c.fillRect(0, 0, w, tall);
    if (clip && picture) drawFrame(c as unknown as OffscreenCanvasRenderingContext2D, w, tall, clip.w, clip.h, 0.5, clip.whole, (sx, sy, sw, sh, dx, dy, dw, dh, to) => to.drawImage(picture, sx, sy, sw, sh, dx, dy, dw, dh));
    const hit = clipAt(state.clips, t);
    if (state.fade && before && hit && hit.index && t - hit.start < FADE) { c.globalAlpha = 1 - (t - hit.start) / FADE; c.drawImage(before, 0, 0, w, tall); c.globalAlpha = 1; }
    for (const s of state.titles) if (t >= s.start && t < s.end) {
      // Les textes sont réglés pour une page de 1080 de large.
      c.save(); c.scale(w / 1080, w / 1080); drawElement(c, place(s.el, (1080 * tall) / w), none, true, t - s.start); c.restore();
    }
  }
  /** `y` d'un texte = part de la hauteur, pour suivre le format. */
  const place = (el: El, tall: number): El => { const out = { ...el, x: 540, w: 960 }; fitText(ctx, out); out.y = Math.max(out.h / 2 + 30, Math.min(tall - out.h / 2 - 30, el.y * tall)); return out; };

  const last = h("canvas");
  let lastOf = -1;
  function draw(): void {
    const hit = clipAt(state.clips, now);
    if (!hit) return;
    // Dernière image du plan précédent, gardée pour le fondu.
    if (playing && hit.index !== lastOf && lastOf >= 0) { last.width = canvas.width; last.height = canvas.height; last.getContext("2d")!.drawImage(canvas, 0, 0); }
    lastOf = hit.index;
    const m = hit.clip.media;
    paint(ctx, canvas.width, canvas.height, hit.clip, m instanceof HTMLImageElement || m.readyState > 1 ? m : null, now, playing && last.width === canvas.width ? last : null);
    time.textContent = `${clock(now)} / ${clock(total())}`;
    head.style.left = `${now * zoom}px`;
  }

  /* ── Lecture ────────────────────────────────────────────────────────────── */
  function sync(): void {
    const hit = clipAt(state.clips, now);
    for (const c of new Set(state.clips.map((x) => x.media))) if (c instanceof HTMLVideoElement && c !== hit?.clip.media) c.pause();
    if (hit?.clip.media instanceof HTMLVideoElement) {
      const v = hit.clip.media;
      const want = hit.clip.from + (now - hit.start) * hit.clip.speed;
      v.playbackRate = hit.clip.speed;
      v.volume = Math.min(1, hit.clip.volume);
      if (Math.abs(v.currentTime - want) > (playing ? 0.25 : 0.02)) v.currentTime = Math.min(want, hit.clip.length - 0.03);
      if (playing && v.paused) void v.play().catch(() => undefined);
      if (!playing) v.pause();
    }
    for (const s of state.sounds) {
      const at = now - s.start;
      const on = playing && at >= 0 && (s.loop || at < s.length);
      s.audio.volume = Math.min(1, s.volume);
      if (!on) { s.audio.pause(); continue; }
      const want = s.loop ? at % s.length : at;
      if (Math.abs(s.audio.currentTime - want) > 0.3) s.audio.currentTime = want;
      if (s.audio.paused) void s.audio.play().catch(() => undefined);
    }
  }
  let clockAt = 0;
  function loop(at: number): void {
    if (!playing) return;
    now += Math.min(0.2, (at - clockAt) / 1000);
    clockAt = at;
    if (now >= total()) { now = total(); play(false); return; }
    sync();
    draw();
    // Le curseur reste visible pendant la lecture.
    const x = now * zoom;
    if (x > scroller.scrollLeft + scroller.clientWidth - 40) scroller.scrollLeft = x - 60;
    requestAnimationFrame(loop);
  }
  function play(on = !playing): void {
    if (on && now >= total() - 0.05) now = 0;
    playing = on && total() > 0;
    lastOf = -1;
    sync();
    playButton.replaceChildren(button("", playing ? "pause" : "play").firstChild!);
    playButton.setAttribute("aria-label", playing ? "Pause" : tr("Lire", "Play"));
    if (playing) { clockAt = performance.now(); requestAnimationFrame(loop); } else draw();
  }
  function seek(t: number): void { now = Math.max(0, Math.min(total(), t)); if (playing) play(false); sync(); draw(); }

  /* ── Ajouter ────────────────────────────────────────────────────────────── */
  async function addFiles(files: File[]): Promise<void> {
    for (const file of files) {
      try {
        const url = URL.createObjectURL(file);
        if (file.type.startsWith("audio/")) {
          const audio = h("audio", { src: url, preload: "auto" });
          await new Promise((ok, ko) => { audio.onloadedmetadata = ok; audio.onerror = ko; });
          state.sounds.push({ id: newId(), file, audio, length: audio.duration, start: 0, volume: 0.6, loop: false });
          chosen = files.length === 1 ? state.sounds.at(-1)!.id : null;
        } else if (file.type.startsWith("image/")) {
          const media = h("img", { src: url });
          await media.decode();
          state.clips.push({ id: newId(), kind: "image", file, media, w: media.naturalWidth, h: media.naturalHeight, length: Infinity, from: 0, to: 4, speed: 1, volume: 0, whole: false });
        } else {
          const media = h("video", { src: url, playsInline: true, preload: "auto" });
          await new Promise((ok, ko) => { media.onloadeddata = ok; media.onerror = ko; });
          media.onseeked = () => { if (!playing) draw(); };
          if (!state.clips.length && media.videoWidth > media.videoHeight) state.format = "wide";
          state.clips.push({ id: newId(), kind: "video", file, media, w: media.videoWidth, h: media.videoHeight, length: media.duration, from: 0, to: media.duration, speed: 1, volume: 1, whole: false });
        }
        status.textContent = "";
      } catch { status.textContent = `${file.name} : ${tr("votre navigateur ne sait pas lire ce fichier. Essayez MP4, WebM, JPG, PNG ou MP3.", "your browser cannot read this file. Try MP4, WebM, JPG, PNG or MP3.")}`; }
    }
    commit();
    scroller.focus({ preventScroll: true });
  }
  function addTitle(look = LOOKS[0]): void {
    const { size: s = 0.07, ...props } = look[1];
    const el = element("text", { text: tr("Votre texte", "Your text"), align: "center", y: 0.5, ...props, size: s * 1080, anim: "pop" });
    const start = Math.min(now, Math.max(0, total() - 1));
    state.titles.push({ id: el.id, el, start, end: Math.min(start + 3, Math.max(total(), start + 1)) });
    chosen = el.id;
    void loadFont(el.font!).then(draw);
    commit();
    panel.querySelector<HTMLTextAreaElement>("textarea")?.select();
  }
  const loadFont = (font: string) => Promise.all([false, true].map((bold) => document.fonts.load(fontOf({ font, bold, size: 20 }))));
  function remove(): void {
    if (!chosen) return;
    state.clips = state.clips.filter((x) => x.id !== chosen);
    state.titles = state.titles.filter((x) => x.id !== chosen);
    state.sounds = state.sounds.filter((x) => { if (x.id === chosen) x.audio.pause(); return x.id !== chosen; });
    chosen = null;
    commit();
  }
  function split(): void { const next = splitAt(state.clips, now, newId()); if (next === state.clips) { status.textContent = tr("Placez le curseur au milieu d'un plan pour le couper.", "Put the cursor in the middle of a clip to split it."); return; } state.clips = next; chosen = clipAt(next, now + 0.01)!.clip.id; commit(); }
  function twin(): void {
    const i = state.clips.findIndex((c) => c.id === chosen);
    if (i >= 0) state.clips.splice(i + 1, 0, { ...state.clips[i], id: newId() });
    const s = state.titles.find((x) => x.id === chosen);
    if (s) { const id = newId(); state.titles.push({ id, el: { ...s.el, id }, start: s.end, end: s.end + s.end - s.start }); chosen = id; }
    commit();
  }

  /* ── Ligne de temps ─────────────────────────────────────────────────────── */
  const head = h("div.mt-head");
  const thumbs = new WeakMap<object, string>();
  function picture(c: Clip): string {
    let known = thumbs.get(c.media);
    if (!known) {
      const small = h("canvas", { width: 96, height: 54 });
      const k = Math.max(96 / c.w, 54 / c.h);
      small.getContext("2d")!.drawImage(c.media, 48 - (c.w * k) / 2, 27 - (c.h * k) / 2, c.w * k, c.h * k);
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
        if (part !== "all") status.textContent = clock(fresh?.[1] ?? 0);
      };
      el.onpointerup = el.onpointercancel = (u) => { el.onpointermove = el.onpointerup = el.onpointercancel = null; if (!moved) return; if (part === "all") drop?.((u.clientX - x) / zoom); status.textContent = ""; commit(); };
    };
    return el;
  }
  function layoutOf(id: string): [number, number] | null {
    let start = 0;
    for (const c of state.clips) { if (c.id === id) return [start, lengthOf(c)]; start += lengthOf(c); }
    const s = state.titles.find((x) => x.id === id);
    if (s) return [s.start, s.end - s.start];
    const m = state.sounds.find((x) => x.id === id);
    return m ? [m.start, soundLength(m)] : null;
  }
  const soundLength = (s: Sound) => Math.max(0.2, Math.min(s.loop ? Infinity : s.length, Math.max(total() - s.start, 0.2)));
  function renderTrack(): void {
    if (fitted && total()) zoom = Math.max(6, Math.min(160, (scroller.clientWidth - 60) / total()));
    let start = 0;
    const clips = state.clips.map((c, i) => {
      const at = start;
      start += lengthOf(c);
      const el = block(c.id, "mt-clip", `${tr("Plan", "Clip")} ${i + 1}`, at, lengthOf(c), (part, d) => {
        const x = state.clips.find((y) => y.id === c.id)!;
        if (part === "left") { if (x.kind === "image") x.to = Math.max(0.3, x.to - d); else x.from = Math.max(0, Math.min(x.to - 0.2, x.from + d * x.speed)); } else if (part === "right") x.to = Math.max(x.from + 0.2, Math.min(x.length, x.to + d * x.speed));
      }, (d) => { const [moving] = state.clips.splice(state.clips.findIndex((y) => y.id === c.id), 1); state.clips.splice(slotAt(state.clips, at + d + lengthOf(c) / 2), 0, moving); });
      el.style.backgroundImage = `linear-gradient(rgba(19,26,51,.28), rgba(19,26,51,.28)), url(${picture(c)})`;
      return el;
    });
    const titles = state.titles.map((s) => block(s.id, "mt-title", (s.el.text ?? "").replace(/\n/g, " ") || tr("Texte", "Text"), s.start, s.end - s.start, (part, d) => {
      const x = state.titles.find((y) => y.id === s.id)!;
      if (part === "left") x.start = Math.max(0, Math.min(x.end - 0.3, x.start + d));
      else if (part === "right") x.end = Math.max(x.start + 0.3, x.end + d);
      else { const shift = Math.max(-x.start, d); x.start += shift; x.end += shift; }
    }));
    const sounds = state.sounds.map((s) => block(s.id, "mt-sound", s.file.name, s.start, soundLength(s), (part, d) => { if (part === "all") { const x = state.sounds.find((y) => y.id === s.id)!; x.start = Math.max(0, Math.min(total() - 0.5, x.start + d)); } }));
    const step = [0.5, 1, 2, 5, 10, 15, 30, 60, 120].find((s) => s * zoom > 54) ?? 300;
    const ruler = h("div.mt-ruler", {}, ...Array.from({ length: Math.floor(total() / step) + 1 }, (_, i) => { const m = h("span", {}, `${i * step}s`); m.style.left = `${i * step * zoom}px`; return m; }));
    ruler.onpointerdown = (e) => { const go = (x: number) => seek((x - track.getBoundingClientRect().left) / zoom); ruler.setPointerCapture(e.pointerId); go(e.clientX); ruler.onpointermove = (m) => go(m.clientX); ruler.onpointerup = ruler.onpointercancel = () => { ruler.onpointermove = null; }; };
    const lane = (cls: string, blocks: HTMLElement[], hint: string) => h("div", { className: `mt-lane ${cls}` }, ...(blocks.length ? blocks : [h("p", {}, hint)]));
    // Textes qui se croisent : une ligne de plus, rien ne se cache.
    const rows: number[] = [];
    titles.forEach((el, i) => { const s = state.titles[i]; let row = rows.findIndex((end) => end <= s.start + 0.01); if (row < 0) row = rows.push(0) - 1; rows[row] = s.end; el.style.top = `${row * 34}px`; });
    sounds.forEach((el, i) => { el.style.top = `${i * 34}px`; });
    const textLane = lane("mt-lane--title", titles, tr("Vos textes apparaîtront ici", "Your text will show here"));
    textLane.style.height = `${Math.max(1, rows.length) * 34}px`;
    const soundLane = lane("mt-lane--sound", sounds, tr("Vos musiques et vos voix apparaîtront ici", "Your music and voices will show here"));
    soundLane.style.height = `${Math.max(1, sounds.length) * 34}px`;
    track.style.width = `${Math.max(total() * zoom + 40, scroller.clientWidth - 30)}px`;
    redraw(track, ruler, textLane, lane("mt-lane--clip", clips, ""), soundLane, head);
  }

  /* ── Panneau ────────────────────────────────────────────────────────────── */
  const files = (label: string, main = false) => filePicker(label, "video/*,image/*", (list) => void addFiles(list), { multiple: true, main });
  function renderPanel(): void {
    const clip = state.clips.find((c) => c.id === chosen);
    const text = state.titles.find((t) => t.id === chosen);
    const sound = state.sounds.find((s) => s.id === chosen);
    const live = () => { sync(); draw(); };
    const tools = h("div.st-grid2", {}, button(tr("Dupliquer", "Duplicate"), "copy", { text: true, disabled: !!sound, onclick: twin }), button(tr("Supprimer", "Delete"), "trash", { text: true, onclick: remove }));
    const back = h("div.st-back", {}, button(tr("Retour", "Back"), "arrow-left", { onclick: () => { chosen = null; refresh(); } }), h("h2", {}, clip ? `${tr("Plan", "Clip")} ${state.clips.indexOf(clip) + 1}` : text ? tr("Texte", "Text") : tr("Son", "Sound")));
    if (clip) {
      const pace = (value: number) => button(`${String(value).replace(".", isFrench ? "," : ".")} ×`, null, { pressed: clip.speed === value, onclick: () => { clip.speed = value; commit(); } });
      redraw(panel, back, tools, title(tr("Durée", "Length")), clip.kind === "image" ? range(tr("Secondes à l'écran", "Seconds on screen"), clip.to, 0.5, 15, (v) => { clip.to = v; draw(); }, commit) : h("p.st-small", {}, `${tr("Passage gardé :", "Kept part:")} ${clock(clip.from)} → ${clock(clip.to)}. ${tr("Tirez les bords du plan sur la ligne de temps.", "Drag the clip's edges on the timeline.")}`),
        ...(clip.kind === "video" ? [title(tr("Vitesse", "Speed")), h("div.st-chips", {}, ...[0.5, 0.75, 1, 1.5, 2].map(pace)), range(tr("Volume", "Volume"), clip.volume, 0, 1, (v) => { clip.volume = v; live(); }, commit)] : []),
        h("label.st-check", {}, h("input", { type: "checkbox", checked: clip.whole, onchange: (e) => { clip.whole = (e.target as HTMLInputElement).checked; commit(); } }), tr("Image entière, bords flous", "Whole picture, blurred edges")));
    } else if (text) {
      const { el } = text;
      const area = h("textarea", { rows: 3, value: el.text ?? "", oninput: () => { el.text = area.value; draw(); }, onchange: commit });
      area.dataset.k = "text";
      const color = h("input", { type: "color", value: el.fill, oninput: () => { el.fill = color.value; draw(); }, onchange: commit });
      const font = h("select", { onchange: () => { el.font = font.value; void loadFont(el.font).then(commit); } }, ...Object.keys(FONTS).map((f) => h("option", { value: f, selected: f === el.font }, f)));
      redraw(panel, back, h("label.st-field", {}, tr("Votre texte", "Your text"), area), title("Style"), h("div.st-grid2", {}, ...LOOKS.map(([name, { size: s = 0.07, ...props }]) => button(name, null, { pressed: el.font === props.font && el.fx === props.fx && el.fxColor === props.fxColor, onclick: () => { Object.assign(el, { fxColor: undefined, lineHeight: 1.15, ...props, size: s * 1080 }); void loadFont(el.font!).then(commit); } }))),
        h("div.st-grid2", {}, h("label.st-field", {}, tr("Police", "Font"), font), h("label.st-field.mt-color", {}, tr("Couleur", "Colour"), color)),
        range(tr("Taille", "Size"), el.size!, 30, 260, (v) => { el.size = v; draw(); }, commit), range(tr("Hauteur dans l'image", "Height in the picture"), el.y, 0.05, 0.95, (v) => { el.y = v; draw(); }, commit),
        title(tr("Arrivée", "Entrance")), h("div.st-chips", {}, ...ENTRIES.map(([id, name]) => button(name, null, { pressed: (el.anim ?? "") === id, onclick: () => { el.anim = id || undefined; commit(); now = text.start; play(true); } }))), tools);
    } else if (sound) {
      redraw(panel, back, h("p.st-small", {}, sound.file.name), range(tr("Volume", "Volume"), sound.volume, 0, 1, (v) => { sound.volume = v; live(); }, commit),
        h("label.st-check", {}, h("input", { type: "checkbox", checked: sound.loop, onchange: (e) => { sound.loop = (e.target as HTMLInputElement).checked; commit(); } }), tr("Répéter jusqu'à la fin", "Repeat until the end")), h("p.st-small", {}, tr("Le son baisse doucement à la fin de la vidéo.", "Sound fades out at the end of the video.")), tools);
    } else {
      redraw(panel, files(tr("Ajouter des vidéos ou des photos", "Add videos or photos"), true), filePicker(tr("Ajouter une musique ou une voix", "Add music or a voice"), "audio/*", (list) => void addFiles(list), { multiple: true }),
        title(tr("Ajouter un texte", "Add text")), h("div.st-grid2", {}, ...LOOKS.map((look) => button(look[0], null, { k: `add-${look[0]}`, onclick: () => addTitle(look) }))),
        title("Format"), h("div.st-grid2", {}, ...Object.entries(FORMATS).map(([id, [name]]) => button(name, null, { pressed: state.format === id, onclick: () => { state.format = id; commit(); } }))),
        title(tr("Entre les plans", "Between clips")), h("label.st-check", {}, h("input", { type: "checkbox", checked: state.fade, onchange: (e) => { state.fade = (e.target as HTMLInputElement).checked; commit(); } }), tr("Fondu enchaîné", "Crossfade")),
        title(tr("Qualité", "Quality")), h("div.st-chips", {}, ...[1080, 720].map((v) => button(`${v}p`, null, { pressed: height === v, onclick: () => { height = v; refresh(); } }))),
        h("p.st-small", {}, tr("Le montage n'est pas gardé après la fermeture de la page : exportez avant de partir.", "The edit is not kept after closing the page: export before you leave.")));
    }
  }

  function refresh(): void {
    const empty = !state.clips.length;
    root.classList.toggle("is-empty", empty);
    exportButton.disabled = empty;
    undo.disabled = !past.length;
    redo.disabled = !future.length;
    if (empty) { if (playing) play(false); stage.replaceChildren(dropZone(tr("Déposez vos vidéos et vos photos ici", "Drop your videos and photos here"), tr("Plusieurs à la fois si vous voulez. Elles restent sur votre appareil.", "Several at once if you like. They stay on your device."), files(tr("Choisir des fichiers", "Choose files"), true))); renderPanel(); return; }
    const [w, tall] = size(720);
    if (canvas.width !== w || canvas.height !== tall) { canvas.width = w; canvas.height = tall; }
    canvas.style.aspectRatio = `${w} / ${tall}`;
    if (!stage.contains(canvas)) stage.replaceChildren(canvas);
    renderPanel();
    renderTrack();
    sync();
    draw();
  }

  /* ── Export ─────────────────────────────────────────────────────────────── */
  async function mixSound(all: number, stop: () => boolean): Promise<AudioBuffer | null> {
    const { ALL_FORMATS, AudioBufferSink, BlobSource, Input } = await import("mediabunny");
    const mix = new OfflineAudioContext(2, Math.ceil(all * 48_000), 48_000);
    let heard = false;
    let at = 0;
    for (const c of state.clips) {
      const start = at;
      at += lengthOf(c);
      if (c.kind !== "video" || !c.volume) continue;
      const audio = await new Input({ source: new BlobSource(c.file), formats: ALL_FORMATS }).getPrimaryAudioTrack();
      if (!audio || !(await audio.canDecode())) continue;
      const gain = mix.createGain();
      gain.gain.value = c.volume;
      gain.connect(mix.destination);
      for await (const { buffer, timestamp } of new AudioBufferSink(audio).buffers(c.from, c.to)) {
        if (stop()) return null;
        const skip = Math.max(0, c.from - timestamp);
        const node = mix.createBufferSource();
        node.buffer = buffer;
        node.playbackRate.value = c.speed;
        node.connect(gain);
        const length = Math.min(buffer.duration - skip, c.to - Math.max(timestamp, c.from));
        if (length > 0) node.start(start + (Math.max(timestamp, c.from) - c.from) / c.speed, skip, length);
        heard = true;
      }
    }
    for (const s of state.sounds) {
      const node = mix.createBufferSource();
      node.buffer = await mix.decodeAudioData(await s.file.arrayBuffer());
      node.loop = s.loop;
      const gain = mix.createGain();
      gain.gain.setValueAtTime(s.volume, 0);
      gain.gain.setValueAtTime(s.volume, Math.max(0, all - 1.5));
      gain.gain.linearRampToValueAtTime(0, all);
      node.connect(gain).connect(mix.destination);
      node.start(s.start);
      heard = true;
    }
    return heard ? mix.startRendering() : null;
  }

  async function exportVideo(): Promise<void> {
    if (cancel) { cancel(); return; }
    play(false);
    let stopped = false;
    cancel = () => { stopped = true; };
    exportButton.replaceChildren(tr("Annuler", "Cancel"));
    progress.hidden = false;
    progress.value = 0;
    panel.inert = track.inert = true;
    status.textContent = tr("Création de la vidéo… Gardez cet onglet ouvert.", "Making your video… Keep this tab open.");
    try {
      const { ALL_FORMATS, AudioBufferSource, BlobSource, BufferTarget, CanvasSink, CanvasSource, getFirstEncodableAudioCodec, getFirstEncodableVideoCodec, Input, Mp4OutputFormat, Output, QUALITY_HIGH } = await import("mediabunny");
      const [w, tall] = size();
      const out = h("canvas", { width: w, height: tall });
      const c = out.getContext("2d")!;
      const before = h("canvas", { width: w, height: tall });
      const codec = await getFirstEncodableVideoCodec(["avc", "hevc", "vp9", "av1"], { width: w, height: tall });
      if (!codec) throw new Error("codec");
      const all = total();
      const sound = await mixSound(all, () => stopped);
      const soundCodec = sound && (await getFirstEncodableAudioCodec(["aac", "opus"], { numberOfChannels: 2, sampleRate: 48_000 }));
      const target = new BufferTarget();
      const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target });
      const video = new CanvasSource(out, { codec, quality: QUALITY_HIGH });
      output.addVideoTrack(video, { frameRate: FPS });
      const audio = soundCodec ? new AudioBufferSource({ codec: soundCodec, quality: QUALITY_HIGH }) : null;
      if (audio) output.addAudioTrack(audio);
      await output.start();
      if (audio) { await audio.add(sound!); audio.close(); }
      let frame = 0;
      let start = 0;
      for (const clip of state.clips) {
        const end = start + lengthOf(clip);
        const times: number[] = [];
        for (let f = frame; f / FPS < end - 1e-6; f++) times.push(f / FPS);
        const write = async (picture: CanvasImageSource | null) => {
          const t = frame / FPS;
          paint(c, w, tall, clip, picture, t, before);
          await video.add(t, 1 / FPS);
          frame++;
          if (frame % 5 === 0) { progress.value = t / all; await new Promise((next) => setTimeout(next)); }
        };
        if (clip.kind === "image") for (const _ of times) { if (stopped) break; await write(clip.media); }
        else {
          const track2 = await new Input({ source: new BlobSource(clip.file), formats: ALL_FORMATS }).getPrimaryVideoTrack();
          if (!track2) throw new Error("codec");
          let seen: CanvasImageSource | null = null;
          for await (const got of new CanvasSink(track2, { poolSize: 2 }).canvasesAtTimestamps(times.map((t) => clip.from + (t - start) * clip.speed))) { if (stopped) break; seen = got?.canvas ?? seen; await write(seen); }
        }
        if (stopped) break;
        before.getContext("2d")!.drawImage(out, 0, 0);
        start = end;
      }
      if (stopped) { await output.cancel(); status.textContent = tr("Export annulé.", "Export cancelled."); }
      else {
        await output.finalize();
        saveFile(target.buffer!, "montage-cutova.mp4", "video/mp4");
        status.textContent = `${tr("C'est prêt, bravo !", "All done, nice work!")} ${w} × ${tall}, ${clock(all)}, ${(target.buffer!.byteLength / 1e6).toFixed(1)} ${tr("Mo", "MB")}.${sound && !soundCodec ? tr(" Attention : votre navigateur n'a pas pu garder le son.", " Warning: your browser could not keep the sound.") : ""}`;
      }
    } catch (error) {
      console.error(error);
      status.textContent = tr("L'export a échoué. Essayez en 720p, ou avec Chrome, Edge ou Safari à jour.", "Export failed. Try 720p, or an up-to-date Chrome, Edge or Safari.");
    }
    cancel = null;
    progress.hidden = true;
    panel.inert = track.inert = false;
    exportButton.replaceChildren(...button(tr("Exporter la vidéo", "Export video"), "download-simple", { text: true }).childNodes);
    draw();
  }

  const undo = button(tr("Annuler", "Undo"), "arrow-u-up-left", { onclick: () => travel(past, future) });
  const redo = button(tr("Rétablir", "Redo"), "arrow-u-up-right", { onclick: () => travel(future, past) });
  const exportButton = button(tr("Exporter la vidéo", "Export video"), "download-simple", { text: true, cls: "st-key", onclick: () => void exportVideo() });
  exportButton.removeAttribute("aria-label");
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
      if (key === " " && !(e.target as HTMLElement).closest("button:not(.mt-block)")) run(() => play());
      else if (key === "s") run(split);
      else if (key === "delete" || key === "backspace") run(remove);
      else if (key === "arrowleft" || key === "arrowright") run(() => seek(now + (key === "arrowleft" ? -1 : 1) * (e.shiftKey ? 1 : 1 / FPS)));
      else if (key === "escape") { chosen = null; refresh(); }
    },
  }, h("div.st-top", {}, h("a.st-logo", { href: isFrench ? "/fr/" : "/", aria: { label: tr("Accueil de Cutova", "Cutova home") } }, h("img", { src: "/favicon.svg", alt: "", width: 28, height: 28 })), h("strong.mt-name", {}, tr("Montage vidéo", "Video editor")), undo, redo, status, h("div.st-actions", {}, exportButton)),
  h("aside.st-panel", { aria: { label: tr("Réglages", "Settings") } }, panel),
  h("div.st-main", {}, stage, progress, h("div.mt-controls", {}, playButton, time, button(tr("Couper ici", "Split here"), "scissors", { text: true, onclick: split }), h("span.st-space"), button(tr("Dézoomer", "Zoom out"), "minus", { onclick: () => scale(1 / 1.4) }), button(tr("Zoomer", "Zoom in"), "plus", { onclick: () => scale(1.4) }), button(tr("Tout voir", "Fit"), "frame-corners", { onclick: () => { fitted = true; renderTrack(); draw(); } })), scroller));
  new ResizeObserver(() => { if (state.clips.length) { renderTrack(); draw(); } }).observe(scroller);
  void loadFont("Schibsted Grotesk");
  addEventListener("beforeunload", (e) => { if (state.clips.length) e.preventDefault(); });
  refresh();
  if (first) void addFiles([first]);
  return root;
}

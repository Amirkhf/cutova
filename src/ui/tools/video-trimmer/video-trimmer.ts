import type { MountOptions } from "../../../main.ts";
import { tr } from "../../../i18n/tr.ts";
import { dropZone, editorBar, filePicker, h, saveFile } from "../../dom.ts";
import { choices } from "../../editors/sheet-editor.ts";
import "./video-trimmer.css";

interface Subtitle {
  start: number;
  end: number;
  text: string;
}

/** Largeur / hauteur ; 0 = format d'origine. */
const FORMATS: Record<string, number> = { original: 0, vertical: 9 / 16, square: 1, wide: 16 / 9 };
const FORMAT_NAMES = { original: tr("D'origine", "Original"), vertical: "Vertical 9:16", square: tr("Carré", "Square"), wide: tr("Paysage 16:9", "Landscape 16:9") };
const clock = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;
/** Les codecs vidéo veulent des dimensions paires. */
const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);

/** Taille de sortie : recadrée au ratio demandé, puis réduite pour que le petit côté ne dépasse pas `short` (0 = pas de limite). */
export function outputSize(width: number, height: number, ratio: number, short = 0): [number, number] {
  let [w, h0] = [width, height];
  if (ratio) {
    const long = Math.min(1920, Math.max(width, height));
    [w, h0] = ratio >= 1 ? [long, long / ratio] : [long * ratio, long];
  }
  const k = short ? Math.min(1, short / Math.min(w, h0)) : 1;
  return [even(w * k), even(h0 * k)];
}

function drawSubtitle(ctx: OffscreenCanvasRenderingContext2D, text: string, width: number, height: number): void {
  const size = Math.round(Math.min(width, height) * 0.06);
  ctx.font = `700 ${size}px "Schibsted Grotesk", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const word of paragraph.split(" ")) {
      const next = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(next).width > width * 0.86) { lines.push(line); line = word; } else line = next;
    }
    lines.push(line);
  }
  lines.forEach((line, i) => {
    const y = height * 0.9 - (lines.length - 1 - i) * size * 1.35;
    const w = ctx.measureText(line).width + size * 0.7;
    ctx.fillStyle = "rgba(0, 0, 0, 0.7)";
    ctx.fillRect((width - w) / 2, y - size * 0.68, w, size * 1.36);
    ctx.fillStyle = "#fff";
    ctx.fillText(line, width / 2, y);
  });
}

/** Dessine une image de la vidéo dans le format demandé : recadrée autour de `at` (0 à 1), ou entière sur des bords flous. */
type Draw = (sx: number, sy: number, sw: number, sh: number, dx: number, dy: number, dw: number, dh: number, to: OffscreenCanvasRenderingContext2D) => void;
let tiny: OffscreenCanvasRenderingContext2D | null = null;
export function drawFrame(ctx: OffscreenCanvasRenderingContext2D, w: number, h: number, sw: number, sh: number, at: number, whole: boolean, draw: Draw): void {
  const k = Math.max(w / sw, h / sh);
  const [cw, ch] = [w / k, h / k];
  if (!whole) { draw((sw - cw) * at, (sh - ch) * at, cw, ch, 0, 0, w, h, ctx); return; }
  // Une image de 24 pixels agrandie donne un flou doux, dans tous les navigateurs.
  tiny ??= new OffscreenCanvas(24, 24).getContext("2d")!;
  draw((sw - cw) / 2, (sh - ch) / 2, cw, ch, 0, 0, 24, 24, tiny);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(tiny.canvas, 1, 1, 22, 22, 0, 0, w, h);
  const fit = Math.min(w / sw, h / sh);
  draw(0, 0, sw, sh, (w - sw * fit) / 2, (h - sh * fit) / 2, sw * fit, sh * fit, ctx);
}

/** Vidéo : couper, recadrer, sous-titrer, exporter en MP4, avec l'encodeur du navigateur (rien n'est envoyé). */
export function mount({ mode, file: firstFile }: MountOptions): HTMLElement {
  let file: File | null = null;
  let start = 0;
  let end = 0;
  let format = mode === "vertical" ? "vertical" : "original";
  let short = mode === "compress" ? 720 : mode === "gif" ? 320 : 0;
  let quality = mode === "compress" ? "light" : "good";
  let mute = false;
  let at = 0.5;
  let whole = false;
  let subtitles: Subtitle[] = [];
  let cancel: (() => Promise<void>) | null = null;

  const video = h("video", { controls: true, playsInline: true });
  const caption = h("p.vid-caption");
  const back = h("canvas.vid-back", { width: 24, height: 24, hidden: true, aria: { hidden: "true" } });
  const frame = h("div.vid-frame", {}, back, video, caption);
  const panel = h("div.ed-panel");
  const stage = h("div");
  const status = h("p.ed-note", { role: "status" });
  const progress = h("progress", { max: 1, value: 0, hidden: true, aria: { label: tr("Avancement de l'export", "Export progress") } });
  const mainLabel = mode === "gif" ? tr("Créer le GIF", "Create GIF") : mode === "audio" ? tr("Extraire le son", "Extract audio") : tr("Exporter en MP4", "Export as MP4");
  const download = h("button.btn.btn-primary", { type: "button", disabled: true, onclick: () => void (cancel ? cancel() : mode === "gif" ? exportGif() : exportMedia(mode === "audio")) }, mainLabel);

  video.onloadedmetadata = () => { start = 0; end = video.duration; render(); };
  video.onerror = () => { if (file) { file = null; render(); status.textContent = tr("Votre navigateur ne sait pas lire cette vidéo. Essayez un fichier MP4 ou WebM.", "Your browser cannot play this video. Try an MP4 or WebM file."); } };
  video.ontimeupdate = () => {
    if (whole) back.getContext("2d")!.drawImage(video, 0, 0, 24, 24);
    if (!video.paused && video.currentTime >= end) { video.pause(); video.currentTime = start; }
    caption.textContent = subtitles.find((s) => video.currentTime >= s.start && video.currentTime < s.end)?.text ?? "";
  };

  function open(next?: File): void {
    if (!next) return;
    if (video.src) URL.revokeObjectURL(video.src);
    file = next;
    subtitles = [];
    status.textContent = "";
    video.src = URL.createObjectURL(next);
  }

  const megabytes = (bytes: number) => `${(bytes / 1e6).toFixed(1)} ${tr("Mo", "MB")}`;

  /** Cadre commun aux exports : bouton « Annuler », progression, messages. */
  async function run(task: (isCancelled: () => boolean, onCancel: (stop: () => Promise<void>) => void) => Promise<string>): Promise<void> {
    video.pause();
    status.textContent = tr("Export en cours…", "Exporting…");
    panel.inert = true;
    download.textContent = tr("Annuler", "Cancel");
    progress.hidden = false;
    progress.value = 0;
    let cancelled = false;
    cancel = async () => { cancelled = true; };
    try {
      status.textContent = await task(() => cancelled, (stop) => { cancel = async () => { cancelled = true; await stop(); }; });
    } catch (error) {
      if (!cancelled) console.error(error);
      status.textContent = cancelled ? tr("Export annulé.", "Export cancelled.") : tr("L'export a échoué : votre navigateur ne sait pas convertir cette vidéo. Essayez avec la dernière version de Chrome, Edge ou Safari.", "Export failed: your browser cannot convert this video. Try the latest version of Chrome, Edge or Safari.");
    }
    cancel = null;
    panel.inert = false;
    progress.hidden = true;
    download.textContent = mainLabel;
  }

  const baseName = () => file!.name.replace(/\.[^.]+$/, "");

  function exportMedia(audioOnly: boolean): Promise<void> {
    return run(async (_, onCancel) => {
      const { ALL_FORMATS, BlobSource, BufferTarget, Conversion, Input, Mp4OutputFormat, Output, QUALITY_HIGH, QUALITY_LOW, QUALITY_MEDIUM } = await import("mediabunny");
      await document.fonts.load('700 20px "Schibsted Grotesk"');
      const target = new BufferTarget();
      const [width, height] = outputSize(video.videoWidth, video.videoHeight, FORMATS[format], short);
      const canvas = new OffscreenCanvas(width, height);
      const ctx = canvas.getContext("2d")!;
      const wanted = subtitles.filter((s) => s.text.trim());
      const from = start;
      const conversion = await Conversion.init({
        input: new Input({ source: new BlobSource(file!), formats: ALL_FORMATS }),
        output: new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target }),
        trim: { start, end },
        video: audioOnly ? { discard: true } : {
          forceTranscode: true, quality: { light: QUALITY_LOW, medium: QUALITY_MEDIUM, good: QUALITY_HIGH }[quality],
          process: (sample) => {
            // Le temps d'une image est compté depuis le début du passage gardé.
            const text = wanted.find((s) => sample.timestamp + from >= s.start && sample.timestamp + from < s.end)?.text;
            drawFrame(ctx, width, height, sample.displayWidth, sample.displayHeight, at, whole, (sx, sy, sw, sh, dx, dy, dw, dh, to) => sample.draw(to, sx, sy, sw, sh, dx, dy, dw, dh));
            if (text) drawSubtitle(ctx, text, width, height);
            return canvas;
          },
          processedWidth: width,
          processedHeight: height,
        },
        audio: { discard: mute && !audioOnly },
      });
      if (audioOnly && !conversion.utilizedTracks.some((track) => track.isAudioTrack())) return conversion.discardedTracks.some((d) => d.track.isAudioTrack()) ? tr("Le son de ce fichier ne peut pas être converti par votre navigateur.", "Your browser cannot convert this file's sound.") : tr("Cette vidéo n'a pas de son.", "This video has no sound.");
      if (!conversion.isValid || (!audioOnly && !conversion.utilizedTracks.some((track) => track.isVideoTrack()))) throw new Error("codec");
      const lostSound = !mute && !audioOnly && conversion.discardedTracks.some((d) => d.track.isAudioTrack());
      conversion.onProgress = (value) => { progress.value = value; };
      onCancel(() => conversion.cancel());
      await conversion.execute();
      const bytes = target.buffer!;
      saveFile(bytes, `${baseName()}-cutova.${audioOnly ? "m4a" : "mp4"}`, audioOnly ? "audio/mp4" : "video/mp4");
      if (audioOnly) return `${tr("Son extrait :", "Audio extracted:")} ${megabytes(bytes.byteLength)}.`;
      return `${width} × ${height}, ${megabytes(file!.size)} → ${megabytes(bytes.byteLength)}.${lostSound ? tr(" Attention : le son n'a pas pu être converti.", " Warning: the sound could not be converted.") : ""}`;
    });
  }

  function exportGif(): Promise<void> {
    return run(async (isCancelled) => {
      const [{ ALL_FORMATS, BlobSource, CanvasSink, Input }, { GIFEncoder, quantize, applyPalette }] = await Promise.all([import("mediabunny"), import("gifenc")]);
      const track = await new Input({ source: new BlobSource(file!), formats: ALL_FORMATS }).getPrimaryVideoTrack();
      if (!track) throw new Error("codec");
      const [width, height] = outputSize(video.videoWidth, video.videoHeight, FORMATS[format], short || 480);
      const sink = new CanvasSink(track, { poolSize: 1 });
      const ctx = new OffscreenCanvas(width, height).getContext("2d", { willReadFrequently: true })!;
      const length = Math.min(10, end - start);
      const fps = 12;
      const times = Array.from({ length: Math.max(1, Math.floor(length * fps)) }, (_, i) => start + i / fps);
      const gif = GIFEncoder();
      let done = 0;
      for await (const frame of sink.canvasesAtTimestamps(times)) {
        if (isCancelled()) throw new Error("cancelled");
        done++;
        if (!frame) continue;
        drawFrame(ctx, width, height, frame.canvas.width, frame.canvas.height, at, whole, (sx, sy, sw, sh, dx, dy, dw, dh, to) => to.drawImage(frame.canvas, sx, sy, sw, sh, dx, dy, dw, dh));
        const { data } = ctx.getImageData(0, 0, width, height);
        const palette = quantize(data, 256);
        gif.writeFrame(applyPalette(data, palette), width, height, { palette, delay: 1000 / fps });
        progress.value = done / times.length;
        // Laisse respirer la page : bouton « Annuler » et barre de progression.
        await new Promise((next) => setTimeout(next));
      }
      gif.finish();
      const bytes = gif.bytes();
      saveFile(bytes as BlobPart, `${baseName()}.gif`, "image/gif");
      return `GIF ${width} × ${height}, ${megabytes(bytes.length)}.${end - start > 10 ? tr(" Seules les 10 premières secondes sont gardées.", " Only the first 10 seconds are kept.") : ""}`;
    });
  }

  function bound(label: string, get: () => number, set: (v: number) => void): HTMLElement {
    const value = h("span", {}, clock(get()));
    return h("label.ed-wide", {}, h("span", {}, `${label} : `, value), h("input", {
      type: "range", min: "0", max: String(video.duration), step: "0.1", value: String(get()),
      oninput: (e) => { const input = e.target as HTMLInputElement; set(Number(input.value)); input.value = String(get()); value.textContent = clock(get()); video.currentTime = Math.min(get(), video.duration - 0.05); },
    }));
  }

  const picker = (label: string, main = false) => filePicker(label, "video/*", ([next]) => open(next), { main });

  function render(): void {
    download.disabled = !file;
    root.classList.toggle("ed--empty", !file);
    if (!file) {
      panel.replaceChildren();
      stage.replaceChildren(dropZone(tr("Déposez votre vidéo ici", "Drop your video here"), tr("MP4, MOV ou WebM. Elle reste sur votre appareil.", "MP4, MOV or WebM. It stays on your device."), picker(tr("Choisir une vidéo", "Choose a video"), true)));
      return;
    }
    frame.style.setProperty("--ratio", String(FORMATS[format] || video.videoWidth / video.videoHeight));
    const cropped = Math.abs((FORMATS[format] || 0) * video.videoHeight - video.videoWidth) > 2 && !!FORMATS[format];
    back.hidden = !whole;
    video.style.objectFit = whole ? "contain" : "cover";
    video.style.objectPosition = whole ? "50% 50%" : `${at * 100}% ${at * 100}%`;
    if (whole) back.getContext("2d")!.drawImage(video, 0, 0, 24, 24);
    if (!stage.contains(frame)) stage.replaceChildren(frame);
    panel.replaceChildren(
      h("fieldset", {}, h("legend", {}, tr("Couper", "Trim")), h("div.ed-grid", {},
        bound(tr("Début", "Start"), () => start, (v) => { start = Math.min(v, end - 0.2); }),
        bound(tr("Fin", "End"), () => end, (v) => { end = Math.max(v, start + 0.2); }))),
      mode === "audio" ? "" : h("fieldset", {}, h("legend", {}, "Format"), choices(FORMAT_NAMES, format, (v) => { format = v; render(); }),
        cropped ? h("label.ed-check", {}, h("input", { type: "checkbox", checked: whole, onchange: (e) => { whole = (e.target as HTMLInputElement).checked; render(); } }), tr("Garder l'image entière, bords flous", "Keep the whole picture, blurred edges")) : null,
        cropped && !whole ? h("label", {}, tr("Position du cadre", "Frame position"), h("input", { type: "range", min: "0", max: "1", step: "0.01", value: String(at), oninput: (e) => { at = Number((e.target as HTMLInputElement).value); video.style.objectPosition = `${at * 100}% ${at * 100}%`; } })) : null),
      mode === "audio" ? "" : h("fieldset", {}, h("legend", {}, tr("Taille et poids", "Size and weight")), choices({ 0: tr("Pleine taille", "Full size"), 1080: "1080p", 720: "720p", 480: "480p", ...(mode === "gif" ? { 320: "320p" } : {}) }, String(short), (v) => { short = Number(v); render(); }),
        mode === "gif" ? null : choices({ good: tr("Bonne qualité", "Good quality"), medium: tr("Moyenne", "Medium"), light: tr("Légère", "Light") }, quality, (v) => { quality = v; render(); })),
      ...(mode === "audio" || mode === "gif" ? [] : [
      h("fieldset", {}, h("legend", {}, tr("Sous-titres", "Subtitles")),
        ...subtitles.map((s, i) => h("div.ed-row", {}, h("div.ed-grid", {},
          h("label.ed-wide", {}, `${tr("Sous-titre", "Subtitle")} ${i + 1}`, h("textarea", { rows: 2, value: s.text, oninput: (e) => { s.text = (e.target as HTMLTextAreaElement).value; video.ontimeupdate!(e); } })),
          ...(["start", "end"] as const).map((key) => h("label", {}, key === "start" ? tr("Début (s)", "Start (s)") : tr("Fin (s)", "End (s)"), h("input", { type: "number", min: "0", step: "0.1", value: s[key].toFixed(1), oninput: (e) => { s[key] = Number((e.target as HTMLInputElement).value); } })))),
          h("button.ed-small", { type: "button", onclick: () => { subtitles.splice(i, 1); render(); } }, tr("Supprimer", "Delete")))),
        h("button.ed-small", { type: "button", onclick: () => { const t = video.currentTime; subtitles.push({ start: t, end: Math.min(t + 3, video.duration), text: "" }); render(); panel.querySelectorAll("textarea").item(subtitles.length - 1).focus(); } }, tr("+ Ajouter un sous-titre à cet instant", "+ Add a subtitle at this moment"))),
      h("fieldset", {}, h("legend", {}, tr("Son", "Sound")), h("label.ed-check", {}, h("input", { type: "checkbox", checked: mute, onchange: (e) => { mute = video.muted = (e.target as HTMLInputElement).checked; } }), tr("Retirer le son", "Remove sound"))),
      ]),
      picker(tr("Changer de vidéo", "Change video")),
    );
  }

  const root: HTMLElement = h("div.ed", {
    ondragover: (e) => e.preventDefault(),
    ondrop: (e) => { e.preventDefault(); open(e.dataTransfer?.files[0]); },
  }, editorBar(status, download), h("div.ed-body", {}, panel, h("div.ed-view", {}, progress, stage)));
  render();
  if (firstFile) open(firstFile);
  return root;
}

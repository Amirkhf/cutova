import { editorBar, h, saveFile } from "../../dom.ts";

interface Subtitle {
  start: number;
  end: number;
  text: string;
}

/** Largeur / hauteur ; 0 = format d'origine. */
const FORMATS: Record<string, number> = { "D'origine": 0, "Vertical 9:16": 9 / 16, "Carré": 1, "Paysage 16:9": 16 / 9 };
const clock = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;
/** Les codecs vidéo veulent des dimensions paires. */
const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);

/** Taille de sortie : on recadre l'image d'origine au ratio demandé, sans l'agrandir au-delà de sa plus grande dimension. */
export function outputSize(width: number, height: number, ratio: number): [number, number] {
  if (!ratio) return [even(width), even(height)];
  const long = Math.min(1920, Math.max(width, height));
  return ratio >= 1 ? [even(long), even(long / ratio)] : [even(long * ratio), even(long)];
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

/** Vidéo : couper, recadrer, sous-titrer, exporter en MP4, avec l'encodeur du navigateur (rien n'est envoyé). */
export function renderVideoTrimmer(onBack: () => void): HTMLElement {
  let file: File | null = null;
  let start = 0;
  let end = 0;
  let format = "D'origine";
  let mute = false;
  let subtitles: Subtitle[] = [];
  let cancel: (() => Promise<void>) | null = null;

  const video = h("video", { controls: true, playsInline: true });
  const caption = h("p.vid-caption");
  const frame = h("div.vid-frame", {}, video, caption);
  const panel = h("div.ed-panel");
  const stage = h("div");
  const status = h("p.ed-note", { role: "status" });
  const progress = h("progress", { max: 1, value: 0, hidden: true, aria: { label: "Avancement de l'export" } });
  const download = h("button.btn.btn-primary", { type: "button", disabled: true, onclick: () => void (cancel ? cancel() : exportVideo()) }, "Exporter en MP4");

  video.onloadedmetadata = () => { start = 0; end = video.duration; render(); };
  video.onerror = () => { if (file) { file = null; render(); status.textContent = "Votre navigateur ne sait pas lire cette vidéo. Essayez un fichier MP4 ou WebM."; } };
  video.ontimeupdate = () => {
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

  async function exportVideo(): Promise<void> {
    if (!file) return;
    video.pause();
    status.textContent = "Export en cours…";
    panel.inert = true;
    download.textContent = "Annuler";
    progress.hidden = false;
    progress.value = 0;
    let cancelled = false;
    try {
      const { ALL_FORMATS, BlobSource, BufferTarget, Conversion, Input, Mp4OutputFormat, Output } = await import("mediabunny");
      await document.fonts.load('700 20px "Schibsted Grotesk"');
      const target = new BufferTarget();
      const [width, height] = outputSize(video.videoWidth, video.videoHeight, FORMATS[format]);
      const canvas = new OffscreenCanvas(width, height);
      const ctx = canvas.getContext("2d")!;
      const wanted = subtitles.filter((s) => s.text.trim());
      const from = start;
      const conversion = await Conversion.init({
        input: new Input({ source: new BlobSource(file), formats: ALL_FORMATS }),
        output: new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target }),
        trim: { start, end },
        video: {
          width, height, fit: "cover", forceTranscode: true,
          process: wanted.length === 0 ? undefined : (sample) => {
            // Le temps d'une image est compté depuis le début du passage gardé.
            const text = wanted.find((s) => sample.timestamp + from >= s.start && sample.timestamp + from < s.end)?.text;
            sample.draw(ctx, 0, 0, width, height);
            if (text) drawSubtitle(ctx, text, width, height);
            return canvas;
          },
          processedWidth: width,
          processedHeight: height,
        },
        audio: { discard: mute },
      });
      if (!conversion.isValid || !conversion.utilizedTracks.some((t) => t.isVideoTrack())) throw new Error("codec");
      const lostSound = !mute && conversion.discardedTracks.some((d) => d.track.isAudioTrack());
      conversion.onProgress = (value) => { progress.value = value; };
      cancel = async () => { cancelled = true; await conversion.cancel(); };
      await conversion.execute();
      saveFile(target.buffer!, `${file.name.replace(/\.[^.]+$/, "")}-cutova.mp4`, "video/mp4");
      status.textContent = `Vidéo exportée : ${width} × ${height}, ${(target.buffer!.byteLength / 1e6).toFixed(1)} Mo.${lostSound ? " Attention : le son de ce fichier n'a pas pu être converti." : ""}`;
    } catch (error) {
      if (!cancelled) console.error(error);
      status.textContent = cancelled ? "Export annulé." : "L'export a échoué : votre navigateur ne sait pas convertir cette vidéo. Essayez avec la dernière version de Chrome, Edge ou Safari.";
    }
    cancel = null;
    panel.inert = false;
    progress.hidden = true;
    download.textContent = "Exporter en MP4";
  }

  function bound(label: string, get: () => number, set: (v: number) => void): HTMLElement {
    const value = h("span", {}, clock(get()));
    return h("label.ed-wide", {}, h("span", {}, `${label} : `, value), h("input", {
      type: "range", min: "0", max: String(video.duration), step: "0.1", value: String(get()),
      oninput: (e) => { const input = e.target as HTMLInputElement; set(Number(input.value)); input.value = String(get()); value.textContent = clock(get()); video.currentTime = Math.min(get(), video.duration - 0.05); },
    }));
  }

  const picker = (label: string, main = false) =>
    h(main ? "label.ed-file.ed-file--main" : "label.ed-file", {}, label, h("input", { type: "file", accept: "video/*", onchange: (e: Event) => open((e.target as HTMLInputElement).files?.[0]) }));

  function render(): void {
    download.disabled = !file;
    root.classList.toggle("ed--empty", !file);
    if (!file) {
      panel.replaceChildren();
      stage.replaceChildren(h("div.pdf-drop", {}, h("h2", {}, "Déposez votre vidéo ici"), picker("Choisir une vidéo", true), h("p.ed-note", {}, "Couper, passer en vertical, sous-titrer. Votre vidéo reste sur votre appareil.")));
      return;
    }
    frame.style.aspectRatio = String(FORMATS[format] || video.videoWidth / video.videoHeight);
    if (!stage.contains(frame)) stage.replaceChildren(frame);
    panel.replaceChildren(
      h("fieldset", {}, h("legend", {}, "Couper"), h("div.ed-grid", {},
        bound("Début", () => start, (v) => { start = Math.min(v, end - 0.2); }),
        bound("Fin", () => end, (v) => { end = Math.max(v, start + 0.2); }))),
      h("fieldset", {}, h("legend", {}, "Format"), h("div.ed-choices", {}, ...Object.keys(FORMATS).map((name) =>
        h("button.ed-choice", { type: "button", onclick: () => { format = name; render(); }, aria: { pressed: String(name === format) } }, name)))),
      h("fieldset", {}, h("legend", {}, "Sous-titres"),
        ...subtitles.map((s, i) => h("div.ed-row", {}, h("div.ed-grid", {},
          h("label.ed-wide", {}, `Sous-titre ${i + 1}`, h("textarea", { rows: 2, value: s.text, oninput: (e) => { s.text = (e.target as HTMLTextAreaElement).value; video.ontimeupdate!(e); } })),
          ...(["start", "end"] as const).map((key) => h("label", {}, key === "start" ? "Début (s)" : "Fin (s)", h("input", { type: "number", min: "0", step: "0.1", value: s[key].toFixed(1), oninput: (e) => { s[key] = Number((e.target as HTMLInputElement).value); } })))),
          h("button.ed-small", { type: "button", onclick: () => { subtitles.splice(i, 1); render(); } }, "Supprimer"))),
        h("button.ed-small", { type: "button", onclick: () => { const t = video.currentTime; subtitles.push({ start: t, end: Math.min(t + 3, video.duration), text: "" }); render(); panel.querySelectorAll("textarea").item(subtitles.length - 1).focus(); } }, "+ Ajouter un sous-titre à cet instant")),
      h("fieldset", {}, h("legend", {}, "Son"), h("label.ed-check", {}, h("input", { type: "checkbox", checked: mute, onchange: (e) => { mute = video.muted = (e.target as HTMLInputElement).checked; } }), "Retirer le son")),
      picker("Changer de vidéo"),
    );
  }

  const root: HTMLElement = h("div.ed", {
    ondragover: (e) => e.preventDefault(),
    ondrop: (e) => { e.preventDefault(); open(e.dataTransfer?.files[0]); },
  }, editorBar("Vidéo", () => { video.pause(); void cancel?.(); if (video.src) URL.revokeObjectURL(video.src); onBack(); }, download), h("main.ed-body", { id: "home-main" }, panel, h("div.ed-view", {}, status, progress, stage)));
  render();
  return root;
}

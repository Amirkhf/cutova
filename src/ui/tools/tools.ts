/**
 * Outils image « vague 2 » sur la page d'accueil : logo/signature transparents, photo CV/identité,
 * compresser/convertir, flouter des zones, texte + badge prix, améliorer, upscaling IA 4×.
 * Tout est local (canvas / worker), gratuit, sans compte ni envoi. Le détourage reste l'outil principal.
 */
import { applyAdjustments } from "../../core/editor/adjust.ts";
import { exportFileName, mimeFor, type ExportFormat } from "../../core/export/export.ts";
import {
  ID_FORMATS,
  autoEnhance,
  contentBounds,
  cornerColor,
  hexToRgb,
  makeColorTransparent,
  rgbToHex,
  sharpen,
  sheetLayout,
  signatureToTransparent,
} from "../../core/tools/pixels.ts";
import { button, checkboxField, colorField, fieldset, rangeField } from "../editor/controls.ts";
import { createCompareSlider } from "../result/compare-slider.ts";
import { upscaleClient } from "../../core/upscale/upscale-client.ts";
import type { UpscaleTileEvent } from "../../core/upscale/upscale-client.ts";

type ToolId = "logo" | "signature" | "id" | "compress" | "blur" | "text" | "enhance" | "upscale";

const STR = {
  fr: {
    title: "Plus d'outils photo, toujours gratuits",
    subtitle: "Sans compte, sans envoi : vos images restent dans votre navigateur.",
    choose: "Choisir une image",
    download: "Télécharger",
    sheet: "Télécharger la planche 10×15",
    quality: "Qualité",
    format: "Format",
    tolerance: "Tolérance",
    keyColor: "Couleur du fond",
    autoColor: "Détecter la couleur des coins",
    crop: "Recadrer sur le contenu",
    strength: "Intensité",
    bgColor: "Couleur du fond",
    zoom: "Zoom",
    offsetX: "Décaler ↔",
    offsetY: "Décaler ↕",
    idFormat: "Format",
    idNote: "Formats pratiques pour CV et réseaux. Ce n'est pas une photo d'identité officielle : vérifiez les règles de l'organisme. Pour un fond uni derrière la personne, détourez d'abord la photo ci-dessus puis choisissez un fond blanc.",
    maxWidth: "Largeur max (px, 0 = originale)",
    targetKb: "Poids cible max (Ko, 0 = aucun)",
    original: (kb: number, w: number, h: number) => `Original : ${kb} Ko — ${w} × ${h} px`,
    result: (kb: number, w: number, h: number) => `Résultat : ${kb} Ko — ${w} × ${h} px`,
    blurHint: "Tracez un rectangle au doigt ou à la souris sur chaque zone à cacher (visage, plaque, adresse…).",
    blurMode: "Mode",
    blurSoft: "Flou",
    blurPixel: "Pixeliser",
    undoZone: "Retirer la dernière zone",
    clearZones: "Tout effacer",
    text: "Texte (ex. taille, état…)",
    badge: "Badge (ex. -20 %)",
    textColor: "Couleur du texte",
    badgeColor: "Couleur du badge",
    textSize: "Taille du texte",
    position: "Position du texte",
    posBottom: "En bas",
    posTop: "En haut",
    brightness: "Luminosité",
    contrast: "Contraste",
    saturation: "Saturation",
    sharpness: "Netteté",
    auto: "Améliorer automatiquement",
    decodeError: "Impossible de lire cette image dans ce navigateur. Pour une photo HEIC, essayez Safari (iPhone/Mac) ou convertissez-la d'abord en JPG.",
    upscaleStart: "Lancer l'upscaling 4×",
    upscaleHint: "L'IA agrandit votre image par 4 (ex. 500×500 → 2000×2000) sans perte de netteté. Traitement 100 % local.",
    upscaleLoading: (loaded: number, total: number) =>
      total > 0 ? `Chargement du modèle… ${Math.round((loaded / total) * 100)} %` : "Chargement du modèle…",
    upscaleTiles: (done: number, total: number) => `Upscaling… tuile ${done}/${total}`,
    upscaleDone: (w: number, h: number, ms: number) => `Résultat : ${w} × ${h} px — ${ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`}`,
    upscaleError: "L'upscaling a échoué. Essayez avec une image plus petite.",
    beforeLabel: "Original",
    afterLabel: "Upscalé 4×",
    tools: {
      logo: ["Logo transparent", "Rendre le fond d'un logo transparent (PNG)."],
      signature: ["Signature transparente", "Extraire une signature sur fond transparent."],
      id: ["Photo CV / LinkedIn", "Bon format, fond uni, planche imprimable."],
      compress: ["Compresser / convertir", "HEIC, PNG, JPG, WebP — poids cible en Ko."],
      blur: ["Flouter des zones", "Cacher visages, plaques et infos sensibles."],
      text: ["Texte + badge prix", "Ajouter un prix ou -20 % sur une photo produit."],
      enhance: ["Améliorer une photo", "Lumière, contraste, couleurs et netteté."],
      upscale: ["Upscaling IA 4×", "Agrandissez vos photos par 4 avec l'IA, dans votre navigateur."],
    } as Record<ToolId, [string, string]>,
    idNames: { "id-35x45": "Identité 35×45 mm", "cv-600": "CV carré", "linkedin-800": "LinkedIn carré" } as Record<string, string>,
  },
  en: {
    title: "More photo tools, still free",
    subtitle: "No account, no upload: your images stay in your browser.",
    choose: "Choose an image",
    download: "Download",
    sheet: "Download 10×15 sheet",
    quality: "Quality",
    format: "Format",
    tolerance: "Tolerance",
    keyColor: "Background color",
    autoColor: "Detect corner color",
    crop: "Crop to content",
    strength: "Strength",
    bgColor: "Background color",
    zoom: "Zoom",
    offsetX: "Shift ↔",
    offsetY: "Shift ↕",
    idFormat: "Format",
    idNote: "Handy sizes for CVs and social profiles. This is not an official ID photo: check the organisation's rules. For a plain background behind the person, remove the background above first, then pick white.",
    maxWidth: "Max width (px, 0 = original)",
    targetKb: "Target max size (KB, 0 = none)",
    original: (kb: number, w: number, h: number) => `Original: ${kb} KB — ${w} × ${h} px`,
    result: (kb: number, w: number, h: number) => `Result: ${kb} KB — ${w} × ${h} px`,
    blurHint: "Drag a rectangle over each area to hide (face, plate, address…).",
    blurMode: "Mode",
    blurSoft: "Blur",
    blurPixel: "Pixelate",
    undoZone: "Remove last area",
    clearZones: "Clear all",
    text: "Text (e.g. size, condition…)",
    badge: "Badge (e.g. -20%)",
    textColor: "Text color",
    badgeColor: "Badge color",
    textSize: "Text size",
    position: "Text position",
    posBottom: "Bottom",
    posTop: "Top",
    brightness: "Brightness",
    contrast: "Contrast",
    saturation: "Saturation",
    sharpness: "Sharpness",
    auto: "Auto enhance",
    decodeError: "This browser could not read that image. For HEIC photos, try Safari (iPhone/Mac) or convert to JPG first.",
    upscaleStart: "Start AI upscaling 4×",
    upscaleHint: "AI upscales your image 4× (e.g. 500×500 → 2000×2000) with enhanced sharpness. 100% local processing.",
    upscaleLoading: (loaded: number, total: number) =>
      total > 0 ? `Loading model… ${Math.round((loaded / total) * 100)}%` : "Loading model…",
    upscaleTiles: (done: number, total: number) => `Upscaling… tile ${done}/${total}`,
    upscaleDone: (w: number, h: number, ms: number) => `Result: ${w} × ${h} px — ${ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`}`,
    upscaleError: "Upscaling failed. Try with a smaller image.",
    beforeLabel: "Original",
    afterLabel: "Upscaled 4×",
    tools: {
      logo: ["Transparent logo", "Make a logo background transparent (PNG)."],
      signature: ["Transparent signature", "Extract a signature on transparency."],
      id: ["CV / LinkedIn photo", "Right size, plain background, printable sheet."],
      compress: ["Compress / convert", "HEIC, PNG, JPG, WebP — target size in KB."],
      blur: ["Blur areas", "Hide faces, plates and sensitive details."],
      text: ["Text + price badge", "Add a price or -20% to a product photo."],
      enhance: ["Enhance a photo", "Light, contrast, color and sharpness."],
      upscale: ["AI Upscale 4×", "Upscale photos 4× with AI, entirely in your browser."],
    } as Record<ToolId, [string, string]>,
    idNames: { "id-35x45": "ID 35×45 mm", "cv-600": "CV square", "linkedin-800": "LinkedIn square" } as Record<string, string>,
  },
};

// Upscale en premier pour la découvrabilité (fonctionnalité IA mise en avant).
const TOOL_IDS: ToolId[] = ["upscale", "logo", "signature", "id", "compress", "blur", "text", "enhance"];
const PREVIEW_MAX = 1200;

interface Zone {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ToolsHandle {
  element: HTMLElement;
  /** Sélectionne un outil par programmation (depuis la sidebar). */
  selectTool: (id: string) => void;
}

export function renderTools(locale: string, options?: { sidebarMode?: boolean; initialTool?: string }): ToolsHandle {
  const t = locale === "fr" ? STR.fr : STR.en;
  const section = document.createElement("section");
  section.className = "tools-section";
  section.setAttribute("aria-labelledby", "tools-title");
  const title = document.createElement("h2");
  title.id = "tools-title";
  title.className = "tools-title";
  title.textContent = t.title;
  const subtitle = document.createElement("p");
  subtitle.className = "tools-subtitle";
  subtitle.textContent = t.subtitle;
  const grid = document.createElement("div");
  grid.className = "tools-grid";
  const panel = document.createElement("div");
  panel.className = "tools-panel";
  panel.hidden = true;
  section.append(title, subtitle, grid, panel);

  let tool: ToolId = "logo";
  let bitmap: ImageBitmap | null = null;
  let fileName = "image";
  let fileSize = 0;
  const zones: Zone[] = [];
  // Réglages par outil (conservés quand on change d'outil).
  const s = {
    keyColor: "#ffffff",
    tolerance: 60,
    crop: true,
    sigStrength: 50,
    idFormat: "id-35x45",
    idBg: "#ffffff",
    idZoom: 100,
    idX: 0,
    idY: 0,
    format: "png" as ExportFormat,
    quality: 85,
    maxWidth: 0,
    targetKb: 0,
    blurMode: "blur",
    blurStrength: 60,
    text: "",
    badge: "-20 %",
    textColor: "#ffffff",
    badgeColor: "#5b4bff",
    textSize: 50,
    textPos: "bottom",
    brightness: 0,
    contrast: 0,
    saturation: 0,
    sharpness: 0,
  };

  // Upscale state
  let upscaledData: { data: Uint8ClampedArray; width: number; height: number } | null = null;
  let isUpscaling = false;
  let upscaleAbort = false;
  // Snapshot de l'original capturé avant le transfert du bitmap au worker (Transferable).
  let originalForCompare: OffscreenCanvas | null = null;

  const cardButtons = new Map<ToolId, HTMLButtonElement>();
  for (const id of TOOL_IDS) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = id === "upscale" ? "tools-card tools-card--featured" : "tools-card";
    b.dataset.tool = id;
    b.setAttribute("aria-pressed", "false");
    if (id === "upscale") {
      const nameRow = document.createElement("span");
      nameRow.className = "tools-card-name-row";
      const name = document.createElement("strong");
      name.textContent = t.tools[id][0];
      const badge = document.createElement("span");
      badge.className = "tools-card-badge";
      badge.textContent = "IA";
      nameRow.append(name, badge);
      const desc = document.createElement("span");
      desc.textContent = t.tools[id][1];
      b.append(nameRow, desc);
    } else {
      const name = document.createElement("strong");
      name.textContent = t.tools[id][0];
      const desc = document.createElement("span");
      desc.textContent = t.tools[id][1];
      b.append(name, desc);
    }
    b.addEventListener("click", () => selectTool(id, true));
    grid.append(b);
    cardButtons.set(id, b);
  }

  // --- Panneau ---
  const panelTitle = document.createElement("h3");
  panelTitle.className = "tools-panel-title";
  const status = document.createElement("p");
  status.className = "tools-status";
  status.setAttribute("role", "alert");
  const chooseButton = button(t.choose, "btn btn-primary");
  const fileInput = document.createElement("input");
  fileInput.type = "file";
  fileInput.accept = "image/png,image/jpeg,image/webp,image/avif,image/gif,image/heic,image/heif,.heic,.heif";
  fileInput.className = "sr-only";
  fileInput.tabIndex = -1;
  fileInput.setAttribute("aria-hidden", "true");
  fileInput.dataset.testid = "tools-file-input";
  chooseButton.addEventListener("click", () => fileInput.click());
  fileInput.addEventListener("change", () => {
    const file = fileInput.files?.[0];
    fileInput.value = "";
    if (file) void loadFile(file);
  });

  const stage = document.createElement("div");
  stage.className = "tools-stage checkerboard";
  const canvas = document.createElement("canvas");
  canvas.className = "tools-canvas";
  const zoneOverlay = document.createElement("div");
  zoneOverlay.className = "tools-zone-overlay";
  zoneOverlay.hidden = true;

  // Compare container for upscale
  const compareContainer = document.createElement("div");
  compareContainer.className = "tools-compare-wrap";
  compareContainer.hidden = true;

  stage.append(canvas, zoneOverlay, compareContainer);

  const controls = document.createElement("div");
  controls.className = "tools-controls";
  const info = document.createElement("p");
  info.className = "tools-info";
  const downloadButton = button(t.download, "btn btn-primary tools-download");
  downloadButton.disabled = true;

  // Upscale action button
  const upscaleButton = button(t.upscaleStart, "btn btn-primary");
  upscaleButton.hidden = true;
  upscaleButton.dataset.testid = "tools-upscale-btn";

  const sheetButton = button(t.sheet, "btn btn-secondary tools-sheet");
  sheetButton.hidden = true;
  const actions = document.createElement("div");
  actions.className = "tools-actions";
  actions.append(chooseButton, upscaleButton, downloadButton, sheetButton);
  panel.append(panelTitle, status, stage, controls, info, actions, fileInput);

  function setStatus(text: string, isError = false): void {
    status.textContent = text;
    status.classList.toggle("tools-status--error", isError);
  }

  async function loadFile(file: File): Promise<void> {
    setStatus("");
    // Reset upscale state when a new file is loaded
    upscaledData = null;
    originalForCompare = null;
    upscaleAbort = true;
    isUpscaling = false;
    try {
      const next = await createImageBitmap(file);
      bitmap?.close();
      bitmap = next;
      fileName = file.name || "image";
      fileSize = file.size;
      zones.length = 0;
      // Pour le mode upscale, le téléchargement n'est possible qu'après traitement.
      downloadButton.disabled = tool === "upscale";
      if (tool === "logo") detectKeyColor();
      refreshUpscaleUI();
      refresh();
    } catch {
      setStatus(t.decodeError, true);
    }
  }

  function detectKeyColor(): void {
    if (!bitmap) return;
    const probe = drawScaled(bitmap, 200);
    const ctx = probe.getContext("2d", { willReadFrequently: true })!;
    const data = ctx.getImageData(0, 0, probe.width, probe.height);
    s.keyColor = rgbToHex(cornerColor(data.data, probe.width, probe.height));
    buildControls();
  }

  function drawScaled(source: ImageBitmap, maxSide: number): OffscreenCanvas {
    const scale = Math.min(1, maxSide / Math.max(source.width, source.height));
    const c = new OffscreenCanvas(Math.max(1, Math.round(source.width * scale)), Math.max(1, Math.round(source.height * scale)));
    c.getContext("2d")!.drawImage(source, 0, 0, c.width, c.height);
    return c;
  }

  /** Rendu complet à l'échelle demandée (1 = pleine résolution). */
  function render(scale = 1): OffscreenCanvas | null {
    if (!bitmap) return null;
    const W = Math.max(1, Math.round(bitmap.width * scale));
    const H = Math.max(1, Math.round(bitmap.height * scale));
    if (tool === "id") return renderId(scale);
    const c = new OffscreenCanvas(W, H);
    const ctx = c.getContext("2d", { willReadFrequently: true })!;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, 0, 0, W, H);
    if (tool === "logo" || tool === "signature" || tool === "enhance") {
      const img = ctx.getImageData(0, 0, W, H);
      if (tool === "logo") makeColorTransparent(img.data, hexToRgb(s.keyColor), s.tolerance);
      else if (tool === "signature") signatureToTransparent(img.data, s.sigStrength);
      else {
        applyAdjustments(img.data, { brightness: s.brightness, contrast: s.contrast, saturation: s.saturation, temperature: 0, sharpness: s.sharpness });
        if (s.sharpness > 0) sharpen(img.data, W, H, s.sharpness);
      }
      ctx.putImageData(img, 0, 0);
      if ((tool === "logo" || tool === "signature") && s.crop) {
        const bounds = contentBounds(img.data, W, H);
        if (bounds && (bounds.width < W || bounds.height < H)) {
          const pad = Math.round(Math.max(bounds.width, bounds.height) * 0.03);
          const x = Math.max(0, bounds.x - pad);
          const y = Math.max(0, bounds.y - pad);
          const w = Math.min(W - x, bounds.width + pad * 2);
          const h = Math.min(H - y, bounds.height + pad * 2);
          const out = new OffscreenCanvas(w, h);
          out.getContext("2d")!.drawImage(c, x, y, w, h, 0, 0, w, h);
          return out;
        }
      }
      return c;
    }
    if (tool === "blur") {
      for (const z of zones) applyZone(ctx, c, z);
      return c;
    }
    if (tool === "text") {
      drawTextBadge(ctx, W, H);
      return c;
    }
    return c; // compress / upscale : image telle quelle
  }

  function renderId(scale: number): OffscreenCanvas {
    const fmt = ID_FORMATS.find((f) => f.id === s.idFormat) ?? ID_FORMATS[0];
    const W = Math.max(1, Math.round(fmt.width * scale));
    const H = Math.max(1, Math.round(fmt.height * scale));
    const c = new OffscreenCanvas(W, H);
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = s.idBg;
    ctx.fillRect(0, 0, W, H);
    if (bitmap) {
      const cover = Math.max(W / bitmap.width, H / bitmap.height) * (s.idZoom / 100);
      const w = bitmap.width * cover;
      const h = bitmap.height * cover;
      const x = (W - w) / 2 + (s.idX / 100) * W;
      const y = (H - h) / 2 + (s.idY / 100) * H;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(bitmap, x, y, w, h);
    }
    return c;
  }

  function applyZone(ctx: OffscreenCanvasRenderingContext2D, source: OffscreenCanvas, z: Zone): void {
    const x = Math.round(z.x * source.width);
    const y = Math.round(z.y * source.height);
    const w = Math.max(1, Math.round(z.w * source.width));
    const h = Math.max(1, Math.round(z.h * source.height));
    const factor = 4 + (s.blurStrength / 100) * 36;
    const sw = Math.max(1, Math.round(w / factor));
    const sh = Math.max(1, Math.round(h / factor));
    const small = new OffscreenCanvas(sw, sh);
    const sctx = small.getContext("2d")!;
    sctx.drawImage(source, x, y, w, h, 0, 0, sw, sh);
    ctx.save();
    ctx.imageSmoothingEnabled = s.blurMode === "blur";
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(small, 0, 0, sw, sh, x, y, w, h);
    if (s.blurMode === "blur") ctx.drawImage(small, 0, 0, sw, sh, x, y, w, h);
    ctx.restore();
  }

  function drawTextBadge(ctx: OffscreenCanvasRenderingContext2D, W: number, H: number): void {
    const unit = Math.min(W, H) / 1000;
    if (s.badge.trim()) {
      const fontPx = Math.max(18, (s.textSize / 50) * 64 * unit * 2);
      ctx.font = `700 ${fontPx}px "Bricolage Grotesque Variable", sans-serif`;
      const tw = ctx.measureText(s.badge.trim()).width;
      const padX = fontPx * 0.55;
      const bh = fontPx * 1.55;
      const bw = tw + padX * 2;
      const bx = W - bw - 24 * unit * 2;
      const by = 24 * unit * 2;
      ctx.fillStyle = s.badgeColor;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, bh / 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(s.badge.trim(), bx + bw / 2, by + bh / 2 + 1);
    }
    if (s.text.trim()) {
      const fontPx = Math.max(16, (s.textSize / 50) * 52 * unit * 2);
      ctx.font = `700 ${fontPx}px "Bricolage Grotesque Variable", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = s.textPos === "bottom" ? "bottom" : "top";
      const y = s.textPos === "bottom" ? H - 28 * unit * 2 : 28 * unit * 2;
      ctx.lineWidth = Math.max(2, fontPx / 8);
      ctx.strokeStyle = "rgba(0,0,0,0.55)";
      ctx.strokeText(s.text.trim(), W / 2, y);
      ctx.fillStyle = s.textColor;
      ctx.fillText(s.text.trim(), W / 2, y);
    }
  }

  function refresh(): void {
    if (tool === "upscale") {
      refreshUpscaleStage();
      return;
    }
    if (!bitmap) {
      canvas.width = 0;
      canvas.height = 0;
      info.textContent = "";
      return;
    }
    const scale = tool === "id" ? Math.min(1, PREVIEW_MAX / 800) : Math.min(1, PREVIEW_MAX / Math.max(bitmap.width, bitmap.height));
    const preview = render(scale);
    if (!preview) return;
    canvas.width = preview.width;
    canvas.height = preview.height;
    canvas.getContext("2d")!.drawImage(preview, 0, 0);
    stage.classList.toggle("checkerboard", tool === "logo" || tool === "signature");
    section.dataset.tool = tool;
    section.dataset.outWidth = String(tool === "id" ? (ID_FORMATS.find((f) => f.id === s.idFormat)?.width ?? 0) : bitmap.width);
    info.textContent = t.original(Math.max(1, Math.round(fileSize / 1024)), bitmap.width, bitmap.height);
  }

  // --- Upscale UI ---
  function refreshUpscaleUI(): void {
    if (tool !== "upscale") return;
    upscaleButton.hidden = !bitmap || isUpscaling || upscaledData !== null;
    upscaleButton.disabled = !bitmap || isUpscaling;
    downloadButton.disabled = !upscaledData;
    downloadButton.hidden = !upscaledData;
  }

  function refreshUpscaleStage(): void {
    stage.classList.remove("checkerboard");
    section.dataset.tool = "upscale";

    if (upscaledData) {
      // Show compare slider
      canvas.hidden = true;
      zoneOverlay.hidden = true;
      compareContainer.hidden = false;
      if (!compareContainer.firstElementChild) {
        // Build compare slider
        const scale = Math.min(1, PREVIEW_MAX / Math.max(upscaledData.width, upscaledData.height));
        const dispW = Math.round(upscaledData.width * scale);
        const dispH = Math.round(upscaledData.height * scale);

        const beforeCanvas = document.createElement("canvas");
        beforeCanvas.className = "tools-canvas";
        const afterCanvas = document.createElement("canvas");
        afterCanvas.className = "tools-canvas";

        // Draw original (bitmap est transféré au worker → neutered ; on utilise le snapshot).
        beforeCanvas.width = dispW;
        beforeCanvas.height = dispH;
        if (originalForCompare) {
          const bCtx = beforeCanvas.getContext("2d")!;
          bCtx.imageSmoothingQuality = "high";
          bCtx.drawImage(originalForCompare, 0, 0, dispW, dispH);
        }

        // Draw upscaled result
        afterCanvas.width = dispW;
        afterCanvas.height = dispH;
        const aCtx = afterCanvas.getContext("2d")!;
        const imgData = new ImageData(new Uint8ClampedArray(upscaledData.data.buffer as ArrayBuffer), upscaledData.width, upscaledData.height);
        // Scale down from full upscaled to display size using an intermediate canvas
        const fullCanvas = new OffscreenCanvas(upscaledData.width, upscaledData.height);
        fullCanvas.getContext("2d")!.putImageData(imgData, 0, 0);
        aCtx.imageSmoothingQuality = "high";
        aCtx.drawImage(fullCanvas, 0, 0, dispW, dispH);

        const slider = createCompareSlider({
          id: "tools-upscale-compare",
          label: `${t.beforeLabel} / ${t.afterLabel}`,
          beforeLabel: t.beforeLabel,
          afterLabel: t.afterLabel,
          before: beforeCanvas,
          after: afterCanvas,
        });
        compareContainer.append(slider.element);
      }
    } else {
      // Show original preview
      compareContainer.hidden = true;
      compareContainer.replaceChildren(); // clear previous slider
      canvas.hidden = false;
      if (!bitmap) {
        canvas.width = 0;
        canvas.height = 0;
        info.textContent = "";
        return;
      }
      const scale = Math.min(1, PREVIEW_MAX / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.round(bitmap.width * scale);
      canvas.height = Math.round(bitmap.height * scale);
      canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      info.textContent = t.original(Math.max(1, Math.round(fileSize / 1024)), bitmap.width, bitmap.height);
    }
  }

  upscaleButton.addEventListener("click", () => {
    if (!bitmap || isUpscaling) return;
    isUpscaling = true;
    upscaleAbort = false;
    refreshUpscaleUI();
    setStatus(t.upscaleLoading(0, 0));

    // Snapshot de l'original avant transfert : bitmap sera neutered côté main thread.
    const snap = new OffscreenCanvas(bitmap.width, bitmap.height);
    snap.getContext("2d")!.drawImage(bitmap, 0, 0);
    originalForCompare = snap;

    const removeProgress = upscaleClient.onProgress(({ loaded, total }) => {
      if (upscaleAbort) return;
      setStatus(t.upscaleLoading(loaded, total));
    });

    upscaleClient
      .run(bitmap, (tileEvent: UpscaleTileEvent) => {
        if (upscaleAbort) return;
        setStatus(t.upscaleTiles(tileEvent.tilesDone, tileEvent.tilesTotal));
      })
      .then((result) => {
        if (upscaleAbort) return;
        upscaledData = { data: result.data, width: result.width, height: result.height };
        setStatus(t.upscaleDone(result.width, result.height, result.elapsedMs));
        section.dataset.upscaleEngine = result.engine;
        downloadButton.disabled = false;
        downloadButton.hidden = false;
        refresh();
      })
      .catch((err: Error) => {
        if (upscaleAbort) return;
        setStatus(t.upscaleError, true);
        console.error("[cutova-upscale] Échec :", err.message);
      })
      .finally(() => {
        removeProgress();
        isUpscaling = false;
        refreshUpscaleUI();
      });
  });

  // --- Contrôles par outil ---
  function textField(label: string, value: string, onInput: (v: string) => void): HTMLElement {
    const wrap = document.createElement("label");
    wrap.className = "tools-text";
    const span = document.createElement("span");
    span.textContent = label;
    const input = document.createElement("input");
    input.type = "text";
    input.value = value;
    input.addEventListener("input", () => {
      onInput(input.value);
      refresh();
    });
    wrap.append(span, input);
    return wrap;
  }
  function numberField(label: string, value: number, onInput: (v: number) => void): HTMLElement {
    const wrap = document.createElement("label");
    wrap.className = "tools-text";
    const span = document.createElement("span");
    span.textContent = label;
    const input = document.createElement("input");
    input.type = "number";
    input.min = "0";
    input.inputMode = "numeric";
    input.value = String(value);
    input.addEventListener("input", () => onInput(Math.max(0, Number(input.value) || 0)));
    wrap.append(span, input);
    return wrap;
  }
  function selectField(label: string, options: [string, string][], value: string, onChange: (v: string) => void): HTMLElement {
    const wrap = document.createElement("label");
    wrap.className = "editor-select";
    const span = document.createElement("span");
    span.textContent = label;
    const select = document.createElement("select");
    for (const [v, l] of options) {
      const o = document.createElement("option");
      o.value = v;
      o.textContent = l;
      select.append(o);
    }
    select.value = value;
    select.addEventListener("change", () => {
      onChange(select.value);
      refresh();
    });
    wrap.append(span, select);
    return wrap;
  }
  const range = (label: string, min: number, max: number, value: number, apply: (v: number) => void) =>
    rangeField(label, min, max, value, {
      onInput: (v) => {
        apply(v);
        refresh();
      },
    }).root;

  function buildControls(): void {
    controls.replaceChildren();
    sheetButton.hidden = tool !== "id";
    upscaleButton.hidden = tool !== "upscale" || !bitmap || isUpscaling || upscaledData !== null;

    if (tool === "upscale") {
      const hint = document.createElement("p");
      hint.className = "editor-note";
      hint.textContent = t.upscaleHint;
      controls.append(hint);
      return;
    }

    const fs = fieldset(t.tools[tool][0]);
    if (tool === "logo") {
      const color = colorField(t.keyColor, s.keyColor, { onInput: (v) => { s.keyColor = v; refresh(); } });
      const auto = button(t.autoColor);
      auto.addEventListener("click", detectKeyColor);
      const crop = checkboxField(t.crop, s.crop, (on) => { s.crop = on; refresh(); });
      fs.append(color.root, auto, range(t.tolerance, 0, 200, s.tolerance, (v) => (s.tolerance = v)), crop.root);
    } else if (tool === "signature") {
      const crop = checkboxField(t.crop, s.crop, (on) => { s.crop = on; refresh(); });
      fs.append(range(t.strength, 0, 100, s.sigStrength, (v) => (s.sigStrength = v)), crop.root);
    } else if (tool === "id") {
      const note = document.createElement("p");
      note.className = "editor-note";
      note.textContent = t.idNote;
      fs.append(
        selectField(t.idFormat, ID_FORMATS.map((f) => [f.id, `${t.idNames[f.id]} — ${f.width} × ${f.height}`]), s.idFormat, (v) => (s.idFormat = v)),
        colorField(t.bgColor, s.idBg, { onInput: (v) => { s.idBg = v; refresh(); } }).root,
        range(t.zoom, 50, 250, s.idZoom, (v) => (s.idZoom = v)),
        range(t.offsetX, -50, 50, s.idX, (v) => (s.idX = v)),
        range(t.offsetY, -50, 50, s.idY, (v) => (s.idY = v)),
        note,
      );
    } else if (tool === "compress") {
      fs.append(
        selectField(t.format, [["jpg", "JPG"], ["webp", "WebP"], ["png", "PNG"]], s.format === "png" ? "jpg" : s.format, (v) => (s.format = v as ExportFormat)),
        range(t.quality, 10, 100, s.quality, (v) => (s.quality = v)),
        numberField(t.maxWidth, s.maxWidth, (v) => (s.maxWidth = v)),
        numberField(t.targetKb, s.targetKb, (v) => (s.targetKb = v)),
      );
      if (s.format === "png") s.format = "jpg";
    } else if (tool === "blur") {
      const hint = document.createElement("p");
      hint.className = "editor-note";
      hint.textContent = t.blurHint;
      const undo = button(t.undoZone);
      undo.addEventListener("click", () => { zones.pop(); refresh(); });
      const clear = button(t.clearZones);
      clear.addEventListener("click", () => { zones.length = 0; refresh(); });
      fs.append(
        hint,
        selectField(t.blurMode, [["blur", t.blurSoft], ["pixel", t.blurPixel]], s.blurMode, (v) => (s.blurMode = v)),
        range(t.strength, 0, 100, s.blurStrength, (v) => (s.blurStrength = v)),
        undo,
        clear,
      );
    } else if (tool === "text") {
      fs.append(
        textField(t.badge, s.badge, (v) => (s.badge = v)),
        textField(t.text, s.text, (v) => (s.text = v)),
        selectField(t.position, [["bottom", t.posBottom], ["top", t.posTop]], s.textPos, (v) => (s.textPos = v)),
        range(t.textSize, 10, 120, s.textSize, (v) => (s.textSize = v)),
        colorField(t.badgeColor, s.badgeColor, { onInput: (v) => { s.badgeColor = v; refresh(); } }).root,
        colorField(t.textColor, s.textColor, { onInput: (v) => { s.textColor = v; refresh(); } }).root,
      );
    } else if (tool === "enhance") {
      const auto = button(t.auto, "btn btn-primary");
      auto.addEventListener("click", () => {
        if (!bitmap) return;
        const probe = drawScaled(bitmap, 400);
        const ctx = probe.getContext("2d", { willReadFrequently: true })!;
        const sug = autoEnhance(ctx.getImageData(0, 0, probe.width, probe.height).data);
        s.brightness = sug.brightness;
        s.contrast = sug.contrast;
        s.saturation = sug.saturation;
        s.sharpness = sug.sharpness;
        buildControls();
        refresh();
      });
      fs.append(
        auto,
        range(t.brightness, -100, 100, s.brightness, (v) => (s.brightness = v)),
        range(t.contrast, -100, 100, s.contrast, (v) => (s.contrast = v)),
        range(t.saturation, -100, 100, s.saturation, (v) => (s.saturation = v)),
        range(t.sharpness, 0, 100, s.sharpness, (v) => (s.sharpness = v)),
      );
    }
    // Format de sortie commun (sauf compresser, qui a le sien).
    if (tool !== "compress") {
      const out = fieldset(t.format);
      out.append(
        selectField(t.format, [["png", "PNG"], ["webp", "WebP"], ["jpg", "JPG"]], s.format, (v) => (s.format = v as ExportFormat)),
        range(t.quality, 10, 100, s.quality, (v) => (s.quality = v)),
      );
      controls.append(fs, out);
    } else {
      controls.append(fs);
    }
  }

  function selectTool(id: ToolId, scroll: boolean): void {
    // Clean up compare slider when leaving upscale
    if (tool === "upscale" && id !== "upscale") {
      upscaleAbort = true;
      isUpscaling = false;
      originalForCompare = null;
      compareContainer.hidden = true;
      compareContainer.replaceChildren();
      canvas.hidden = false;
    }
    tool = id;
    for (const [tid, b] of cardButtons) b.setAttribute("aria-pressed", String(tid === id));
    panel.hidden = false;
    panelTitle.textContent = t.tools[id][0];
    if (id === "logo" || id === "signature") s.format = "png";
    if (id === "id" || id === "blur" || id === "text" || id === "enhance") s.format = "jpg";
    if (id === "upscale") {
      s.format = "png";
      status.textContent = "";
      refreshUpscaleUI();
    }
    buildControls();
    refresh();
    if (scroll) panel.scrollIntoView({ block: "start", behavior: "smooth" });
  }

  // --- Zones de flou au doigt / à la souris ---
  let dragStart: { x: number; y: number } | null = null;
  function relPoint(event: PointerEvent): { x: number; y: number } {
    const box = canvas.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (event.clientX - box.left) / box.width)),
      y: Math.max(0, Math.min(1, (event.clientY - box.top) / box.height)),
    };
  }
  canvas.addEventListener("pointerdown", (event) => {
    if (tool !== "blur" || !bitmap) return;
    event.preventDefault();
    canvas.setPointerCapture(event.pointerId);
    dragStart = relPoint(event);
    zoneOverlay.hidden = false;
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!dragStart) return;
    const p = relPoint(event);
    const box = canvas.getBoundingClientRect();
    const stageBox = stage.getBoundingClientRect();
    const x = Math.min(dragStart.x, p.x);
    const y = Math.min(dragStart.y, p.y);
    zoneOverlay.style.left = `${box.left - stageBox.left + x * box.width}px`;
    zoneOverlay.style.top = `${box.top - stageBox.top + y * box.height}px`;
    zoneOverlay.style.width = `${Math.abs(p.x - dragStart.x) * box.width}px`;
    zoneOverlay.style.height = `${Math.abs(p.y - dragStart.y) * box.height}px`;
  });
  const endDrag = (event: PointerEvent) => {
    if (!dragStart) return;
    const p = relPoint(event);
    const zone: Zone = {
      x: Math.min(dragStart.x, p.x),
      y: Math.min(dragStart.y, p.y),
      w: Math.abs(p.x - dragStart.x),
      h: Math.abs(p.y - dragStart.y),
    };
    dragStart = null;
    zoneOverlay.hidden = true;
    if (zone.w > 0.01 && zone.h > 0.01) {
      zones.push(zone);
      section.dataset.zones = String(zones.length);
      refresh();
    }
  };
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);

  // --- Export ---
  async function encode(canvasEl: OffscreenCanvas, format: ExportFormat, quality: number): Promise<Blob> {
    // JPG : pas de transparence → fond blanc.
    let source: OffscreenCanvas = canvasEl;
    if (format === "jpg") {
      const flat = new OffscreenCanvas(canvasEl.width, canvasEl.height);
      const ctx = flat.getContext("2d")!;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, flat.width, flat.height);
      ctx.drawImage(canvasEl, 0, 0);
      source = flat;
    }
    return source.convertToBlob({ type: mimeFor(format), quality: format === "png" ? undefined : quality / 100 });
  }

  async function exportBlob(): Promise<{ blob: Blob; width: number; height: number } | null> {
    // Upscale : exporter depuis les données upscalées
    if (tool === "upscale" && upscaledData) {
      const { data, width, height } = upscaledData;
      const c = new OffscreenCanvas(width, height);
      c.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(data.buffer as ArrayBuffer), width, height), 0, 0);
      const blob = await encode(c, s.format, s.quality);
      return { blob, width, height };
    }

    if (!bitmap) return null;
    let scale = 1;
    if (tool === "compress" && s.maxWidth > 0 && bitmap.width > s.maxWidth) scale = s.maxWidth / bitmap.width;
    const full = render(scale);
    if (!full) return null;
    let blob = await encode(full, s.format, s.quality);
    // Poids cible : recherche dichotomique de la qualité (JPG/WebP uniquement).
    if (tool === "compress" && s.targetKb > 0 && s.format !== "png" && blob.size > s.targetKb * 1024) {
      let lo = 5;
      let hi = s.quality;
      for (let i = 0; i < 7 && hi - lo > 2; i++) {
        const mid = Math.round((lo + hi) / 2);
        const candidate = await encode(full, s.format, mid);
        if (candidate.size > s.targetKb * 1024) hi = mid;
        else {
          lo = mid;
          blob = candidate;
        }
      }
      if (blob.size > s.targetKb * 1024) blob = await encode(full, s.format, lo);
    }
    return { blob, width: full.width, height: full.height };
  }

  function save(blob: Blob, name: string): void {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  downloadButton.addEventListener("click", async () => {
    const out = await exportBlob();
    if (!out) return;
    save(out.blob, exportFileName(fileName, s.format));
    if (tool !== "upscale") {
      info.textContent = t.result(Math.max(1, Math.round(out.blob.size / 1024)), out.width, out.height);
    }
    section.dataset.lastExportKb = String(Math.round(out.blob.size / 1024));
  });

  sheetButton.addEventListener("click", async () => {
    const single = render(1);
    if (!single) return;
    const sheet = new OffscreenCanvas(1200, 1800);
    const ctx = sheet.getContext("2d")!;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, sheet.width, sheet.height);
    for (const cell of sheetLayout(single.width, single.height)) {
      ctx.drawImage(single, cell.x, cell.y, cell.width, cell.height);
      ctx.strokeStyle = "#cccccc";
      ctx.strokeRect(cell.x, cell.y, cell.width, cell.height);
    }
    const blob = await encode(sheet, "jpg", 92);
    save(blob, exportFileName(fileName.replace(/\.[^.]+$/, "") + "-planche", "jpg"));
    info.textContent = t.result(Math.max(1, Math.round(blob.size / 1024)), sheet.width, sheet.height);
  });

  const sidebarMode = options?.sidebarMode ?? false;
  const initialTool = options?.initialTool;

  if (sidebarMode) {
    // En mode sidebar : cacher la grille + titres (la sidebar fait la navigation).
    section.className = "tools-section tools-section--sidebar";
    title.hidden = true;
    subtitle.hidden = true;
    grid.hidden = true;
    if (initialTool && TOOL_IDS.includes(initialTool as ToolId)) {
      selectTool(initialTool as ToolId, false);
    }
  } else if (initialTool && TOOL_IDS.includes(initialTool as ToolId)) {
    requestAnimationFrame(() => selectTool(initialTool as ToolId, true));
  }

  return {
    element: section,
    selectTool: (id: string) => {
      if (TOOL_IDS.includes(id as ToolId)) selectTool(id as ToolId, false);
    },
  };
}

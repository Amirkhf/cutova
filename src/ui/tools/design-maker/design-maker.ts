/* ── Créateur de visuels — Post Instagram, Story, YouTube, Affiche ──────── */

type FormatId = "instagram" | "story" | "youtube" | "poster";
type GradientDir = "horizontal" | "vertical" | "diagonal" | "radial";
type BgType = "color" | "gradient" | "image";
type TabId = "format" | "background" | "text";

interface TextLayer {
  id: string;
  text: string;
  size: number;
  color: string;
  bold: boolean;
  italic: boolean;
  align: "left" | "center" | "right";
  x: number;
  y: number;
}

interface DesignConfig {
  format: FormatId;
  bgType: BgType;
  bgColor: string;
  gradientColor1: string;
  gradientColor2: string;
  gradientDir: GradientDir;
  bgImage: HTMLImageElement | null;
  textLayers: TextLayer[];
}

interface FormatDef {
  id: FormatId;
  label: string;
  dims: string;
  w: number;
  h: number;
  iconPath: string;
}

const FORMATS: FormatDef[] = [
  {
    id: "instagram",
    label: "Post Instagram",
    dims: "1080 × 1080",
    w: 1080,
    h: 1080,
    iconPath: '<rect x="2" y="2" width="20" height="20" rx="5"/><circle cx="12" cy="12" r="5"/><circle cx="17.5" cy="6.5" r="1.5"/>',
  },
  {
    id: "story",
    label: "Story / Réels",
    dims: "1080 × 1920",
    w: 1080,
    h: 1920,
    iconPath: '<rect x="5" y="2" width="14" height="20" rx="2"/><line x1="12" y1="18" x2="12" y2="18.01"/>',
  },
  {
    id: "youtube",
    label: "Miniature YouTube",
    dims: "1280 × 720",
    w: 1280,
    h: 720,
    iconPath: '<rect x="2" y="4" width="20" height="16" rx="3"/><polygon points="10 9 16 12 10 15"/>',
  },
  {
    id: "poster",
    label: "Affiche / Flyer",
    dims: "794 × 1123",
    w: 794,
    h: 1123,
    iconPath: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>',
  },
];

const SWATCHES = [
  "#000000", "#ffffff", "#6B7280", "#EF4444",
  "#F97316", "#EAB308", "#22C55E", "#3B82F6",
  "#5B4BFF", "#EC4899",
];

function svgIcon(path: string, size = 18): string {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
}

function uid(): string {
  return Math.random().toString(36).slice(2, 9);
}

/* ── Rendu canvas ─────────────────────────────────────────────────────────── */

function renderToCanvas(config: DesignConfig, canvas: HTMLCanvasElement): void {
  const fmt = FORMATS.find((f) => f.id === config.format)!;
  canvas.width = fmt.w;
  canvas.height = fmt.h;
  const ctx = canvas.getContext("2d")!;
  const w = fmt.w;
  const h = fmt.h;

  // Background
  if (config.bgType === "color") {
    ctx.fillStyle = config.bgColor;
    ctx.fillRect(0, 0, w, h);
  } else if (config.bgType === "gradient") {
    let grad: CanvasGradient;
    if (config.gradientDir === "radial") {
      grad = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) / 2);
    } else if (config.gradientDir === "horizontal") {
      grad = ctx.createLinearGradient(0, 0, w, 0);
    } else if (config.gradientDir === "diagonal") {
      grad = ctx.createLinearGradient(0, 0, w, h);
    } else {
      grad = ctx.createLinearGradient(0, 0, 0, h);
    }
    grad.addColorStop(0, config.gradientColor1);
    grad.addColorStop(1, config.gradientColor2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  } else if (config.bgType === "image" && config.bgImage) {
    const img = config.bgImage;
    const imgAspect = img.naturalWidth / img.naturalHeight;
    const canvasAspect = w / h;
    let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
    if (imgAspect > canvasAspect) {
      sw = img.naturalHeight * canvasAspect;
      sx = (img.naturalWidth - sw) / 2;
    } else {
      sh = img.naturalWidth / canvasAspect;
      sy = (img.naturalHeight - sh) / 2;
    }
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
  } else {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
  }

  // Text layers
  ctx.save();
  for (const layer of config.textLayers) {
    if (!layer.text.trim()) continue;
    const fontParts: string[] = [];
    if (layer.italic) fontParts.push("italic");
    if (layer.bold) fontParts.push("bold");
    fontParts.push(`${layer.size}px`);
    fontParts.push("Inter, sans-serif");
    ctx.font = fontParts.join(" ");
    ctx.fillStyle = layer.color;
    ctx.textAlign = layer.align;
    ctx.textBaseline = "middle";
    ctx.shadowColor = "rgba(0,0,0,0.3)";
    ctx.shadowBlur = 6;
    const px = layer.x * w;
    const py = layer.y * h;
    // Multi-line support: split on \n
    const lines = layer.text.split("\n");
    const lineH = layer.size * 1.2;
    const startY = py - ((lines.length - 1) * lineH) / 2;
    for (let i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], px, startY + i * lineH);
    }
  }
  ctx.restore();
}

/* ── Preview scaling ─────────────────────────────────────────────────────── */

function scalePreview(canvas: HTMLCanvasElement, area: HTMLElement): void {
  const areaW = area.clientWidth - 48;
  const areaH = area.clientHeight - 48;
  if (!areaW || !areaH) return;
  const scaleX = areaW / canvas.width;
  const scaleY = areaH / canvas.height;
  const scale = Math.min(scaleX, scaleY, 1);
  canvas.style.width = `${Math.round(canvas.width * scale)}px`;
  canvas.style.height = `${Math.round(canvas.height * scale)}px`;
}

/* ── Main render function ────────────────────────────────────────────────── */

export function renderDesignMaker(onBack: () => void): HTMLElement {
  const config: DesignConfig = {
    format: "instagram",
    bgType: "color",
    bgColor: "#5B4BFF",
    gradientColor1: "#5B4BFF",
    gradientColor2: "#EC4899",
    gradientDir: "diagonal",
    bgImage: null,
    textLayers: [],
  };

  let activeTab: TabId = "format";
  let hasRendered = false;

  /* ── Root ─────────────────────────────────────────────────────────────── */
  const root = document.createElement("div");
  root.className = "dmaker";

  /* ── Topbar ───────────────────────────────────────────────────────────── */
  const topbar = document.createElement("header");
  topbar.className = "dmaker-topbar";

  const backBtn = document.createElement("button");
  backBtn.type = "button";
  backBtn.className = "dmaker-back-btn";
  backBtn.innerHTML = `${svgIcon('<path d="M19 12H5M12 5l-7 7 7 7"/>')}<span>Accueil</span>`;
  backBtn.addEventListener("click", onBack);

  const titleEl = document.createElement("span");
  titleEl.className = "dmaker-title";

  const downloadBtn = document.createElement("button");
  downloadBtn.type = "button";
  downloadBtn.className = "dmaker-download-btn";
  downloadBtn.disabled = true;
  downloadBtn.innerHTML = `${svgIcon('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>', 16)}<span>Télécharger PNG</span>`;

  const topLeft = document.createElement("div");
  topLeft.className = "dmaker-topbar-left";
  topLeft.append(backBtn);
  const topCenter = document.createElement("div");
  topCenter.className = "dmaker-topbar-center";
  topCenter.append(titleEl);
  const topRight = document.createElement("div");
  topRight.className = "dmaker-topbar-right";
  topRight.append(downloadBtn);

  topbar.append(topLeft, topCenter, topRight);

  /* ── Body ─────────────────────────────────────────────────────────────── */
  const body = document.createElement("div");
  body.className = "dmaker-body";

  /* ── Panel ────────────────────────────────────────────────────────────── */
  const panel = document.createElement("aside");
  panel.className = "dmaker-panel";

  // Tabs
  const tabs = document.createElement("div");
  tabs.className = "dmaker-tabs";
  const tabDefs: { id: TabId; label: string }[] = [
    { id: "format", label: "Format" },
    { id: "background", label: "Fond" },
    { id: "text", label: "Texte" },
  ];
  const tabBtns = new Map<TabId, HTMLButtonElement>();
  for (const td of tabDefs) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "dmaker-tab-btn";
    btn.textContent = td.label;
    btn.addEventListener("click", () => {
      activeTab = td.id;
      renderTabContent();
      tabBtns.forEach((b, id) => b.classList.toggle("dmaker-tab-btn--active", id === activeTab));
    });
    tabBtns.set(td.id, btn);
    tabs.append(btn);
  }
  tabBtns.get("format")!.classList.add("dmaker-tab-btn--active");

  const tabContent = document.createElement("div");
  tabContent.className = "dmaker-tab-content";

  panel.append(tabs, tabContent);

  /* ── Canvas area ─────────────────────────────────────────────────────── */
  const canvasArea = document.createElement("main");
  canvasArea.className = "dmaker-canvas-area";

  const canvasWrap = document.createElement("div");
  canvasWrap.className = "dmaker-canvas-wrap";

  const canvas = document.createElement("canvas");
  canvas.className = "dmaker-canvas";
  canvasWrap.append(canvas);
  canvasArea.append(canvasWrap);

  body.append(panel, canvasArea);
  root.append(topbar, body);

  /* ── Update functions ────────────────────────────────────────────────── */

  function updateTitle(): void {
    const fmt = FORMATS.find((f) => f.id === config.format)!;
    titleEl.textContent = `${fmt.label} — ${fmt.dims}`;
  }

  function redraw(): void {
    renderToCanvas(config, canvas);
    scalePreview(canvas, canvasArea);
    hasRendered = true;
    downloadBtn.disabled = false;
  }

  /* ── Tab content ─────────────────────────────────────────────────────── */

  function renderTabContent(): void {
    tabContent.innerHTML = "";
    if (activeTab === "format") renderFormatTab();
    else if (activeTab === "background") renderBackgroundTab();
    else renderTextTab();
  }

  /* Format tab */
  function renderFormatTab(): void {
    for (const fmt of FORMATS) {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "dmaker-format-card" + (config.format === fmt.id ? " dmaker-format-card--active" : "");
      card.innerHTML = `
        <span class="dmaker-format-icon">${svgIcon(fmt.iconPath, 20)}</span>
        <span class="dmaker-format-info">
          <strong>${fmt.label}</strong>
          <small>${fmt.dims}</small>
        </span>
      `;
      card.addEventListener("click", () => {
        config.format = fmt.id;
        updateTitle();
        redraw();
        renderFormatTab();
      });
      tabContent.append(card);
    }
    // Auto-generate button
    const genBtn = document.createElement("button");
    genBtn.type = "button";
    genBtn.className = "dmaker-generate-btn";
    genBtn.textContent = "Générer l'aperçu";
    genBtn.addEventListener("click", redraw);
    tabContent.append(genBtn);
  }

  /* Background tab */
  function renderBackgroundTab(): void {
    // BgType selector
    const typeRow = document.createElement("div");
    typeRow.className = "dmaker-bg-types";
    for (const type of ["color", "gradient", "image"] as BgType[]) {
      const labels: Record<BgType, string> = { color: "Couleur", gradient: "Dégradé", image: "Image" };
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "dmaker-bgtype-btn" + (config.bgType === type ? " dmaker-bgtype-btn--active" : "");
      btn.textContent = labels[type];
      btn.addEventListener("click", () => {
        config.bgType = type;
        redraw();
        renderBackgroundTab();
      });
      typeRow.append(btn);
    }
    tabContent.append(typeRow);

    if (config.bgType === "color") {
      const label = document.createElement("label");
      label.className = "dmaker-field-label";
      label.textContent = "Couleur";
      const picker = document.createElement("input");
      picker.type = "color";
      picker.value = config.bgColor;
      picker.className = "dmaker-color-picker";
      picker.addEventListener("input", () => { config.bgColor = picker.value; redraw(); });
      tabContent.append(label, picker);

      const swatchRow = document.createElement("div");
      swatchRow.className = "dmaker-swatch-row";
      for (const col of SWATCHES) {
        const sw = document.createElement("button");
        sw.type = "button";
        sw.className = "dmaker-swatch" + (config.bgColor === col ? " dmaker-swatch--active" : "");
        sw.style.background = col;
        sw.setAttribute("title", col);
        sw.addEventListener("click", () => { config.bgColor = col; picker.value = col; redraw(); renderBackgroundTab(); });
        swatchRow.append(sw);
      }
      tabContent.append(swatchRow);

    } else if (config.bgType === "gradient") {
      const makeColorRow = (labelText: string, getVal: () => string, setVal: (v: string) => void): void => {
        const lbl = document.createElement("label");
        lbl.className = "dmaker-field-label";
        lbl.textContent = labelText;
        const picker = document.createElement("input");
        picker.type = "color";
        picker.value = getVal();
        picker.className = "dmaker-color-picker";
        picker.addEventListener("input", () => { setVal(picker.value); redraw(); });
        tabContent.append(lbl, picker);
      };
      makeColorRow("Couleur 1", () => config.gradientColor1, (v) => { config.gradientColor1 = v; });
      makeColorRow("Couleur 2", () => config.gradientColor2, (v) => { config.gradientColor2 = v; });

      const dirLabel = document.createElement("label");
      dirLabel.className = "dmaker-field-label";
      dirLabel.textContent = "Direction";
      tabContent.append(dirLabel);

      const dirRow = document.createElement("div");
      dirRow.className = "dmaker-dir-row";
      const dirs: { id: GradientDir; label: string }[] = [
        { id: "horizontal", label: "→" },
        { id: "vertical", label: "↓" },
        { id: "diagonal", label: "↘" },
        { id: "radial", label: "◎" },
      ];
      for (const d of dirs) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "dmaker-dir-btn" + (config.gradientDir === d.id ? " dmaker-dir-btn--active" : "");
        btn.textContent = d.label;
        btn.title = d.id;
        btn.addEventListener("click", () => { config.gradientDir = d.id; redraw(); renderBackgroundTab(); });
        dirRow.append(btn);
      }
      tabContent.append(dirRow);

    } else {
      const imgLabel = document.createElement("label");
      imgLabel.className = "dmaker-field-label";
      imgLabel.textContent = "Image de fond";
      tabContent.append(imgLabel);

      if (config.bgImage) {
        const preview = document.createElement("img");
        preview.className = "dmaker-bg-img-preview";
        preview.src = (config.bgImage as HTMLImageElement).src;
        const removeBtn = document.createElement("button");
        removeBtn.type = "button";
        removeBtn.className = "dmaker-remove-btn";
        removeBtn.textContent = "Supprimer l'image";
        removeBtn.addEventListener("click", () => { config.bgImage = null; redraw(); renderBackgroundTab(); });
        tabContent.append(preview, removeBtn);
      } else {
        const fileInput = document.createElement("input");
        fileInput.type = "file";
        fileInput.accept = "image/*";
        fileInput.className = "dmaker-file-input";
        fileInput.addEventListener("change", () => {
          const file = fileInput.files?.[0];
          if (!file) return;
          const url = URL.createObjectURL(file);
          const img = new Image();
          img.onload = () => { config.bgImage = img; redraw(); renderBackgroundTab(); };
          img.src = url;
        });
        tabContent.append(fileInput);
      }
    }
  }

  /* Text tab */
  function renderTextTab(): void {
    const addBtn = document.createElement("button");
    addBtn.type = "button";
    addBtn.className = "dmaker-add-text-btn";
    addBtn.disabled = config.textLayers.length >= 5;
    addBtn.innerHTML = `${svgIcon('<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>', 14)} Ajouter un texte`;
    addBtn.addEventListener("click", () => {
      if (config.textLayers.length >= 5) return;
      config.textLayers.push({ id: uid(), text: "Mon texte", size: 80, color: "#ffffff", bold: true, italic: false, align: "center", x: 0.5, y: 0.5 });
      redraw();
      renderTextTab();
    });
    tabContent.append(addBtn);

    if (config.textLayers.length === 0) {
      const hint = document.createElement("p");
      hint.className = "dmaker-text-hint";
      hint.textContent = "Ajoutez jusqu'à 5 calques texte sur votre visuel.";
      tabContent.append(hint);
    }

    for (const layer of config.textLayers) {
      tabContent.append(buildTextLayerCard(layer));
    }
  }

  function buildTextLayerCard(layer: TextLayer): HTMLElement {
    const card = document.createElement("div");
    card.className = "dmaker-text-layer";

    const makeField = (labelText: string): [HTMLElement, HTMLLabelElement] => {
      const wrap = document.createElement("div");
      wrap.className = "dmaker-field";
      const lbl = document.createElement("label");
      lbl.className = "dmaker-field-label";
      lbl.textContent = labelText;
      wrap.append(lbl);
      return [wrap, lbl];
    };

    // Text input
    const [textWrap] = makeField("Texte");
    const textInput = document.createElement("input");
    textInput.type = "text";
    textInput.className = "dmaker-input";
    textInput.value = layer.text;
    textInput.addEventListener("input", () => { layer.text = textInput.value; redraw(); });
    textWrap.append(textInput);
    card.append(textWrap);

    // Size slider
    const [sizeWrap, sizeLbl] = makeField("Taille : " + layer.size + "px");
    const sizeSlider = document.createElement("input");
    sizeSlider.type = "range";
    sizeSlider.min = "12";
    sizeSlider.max = "200";
    sizeSlider.value = String(layer.size);
    sizeSlider.className = "dmaker-slider";
    sizeSlider.addEventListener("input", () => { layer.size = Number(sizeSlider.value); sizeLbl.textContent = "Taille : " + layer.size + "px"; redraw(); });
    sizeWrap.append(sizeSlider);
    card.append(sizeWrap);

    // Color
    const [colorWrap] = makeField("Couleur");
    const colorPicker = document.createElement("input");
    colorPicker.type = "color";
    colorPicker.value = layer.color;
    colorPicker.className = "dmaker-color-picker";
    colorPicker.addEventListener("input", () => { layer.color = colorPicker.value; redraw(); });
    colorWrap.append(colorPicker);
    card.append(colorWrap);

    // Align + Bold/Italic row
    const styleRow = document.createElement("div");
    styleRow.className = "dmaker-style-row";

    for (const align of ["left", "center", "right"] as const) {
      const icons: Record<string, string> = {
        left: '<line x1="17" y1="10" x2="3" y2="10"/><line x1="21" y1="6" x2="3" y2="6"/><line x1="21" y1="14" x2="3" y2="14"/><line x1="17" y1="18" x2="3" y2="18"/>',
        center: '<line x1="21" y1="10" x2="3" y2="10"/><line x1="21" y1="6" x2="3" y2="6"/><line x1="21" y1="14" x2="3" y2="14"/><line x1="21" y1="18" x2="3" y2="18"/>',
        right: '<line x1="21" y1="10" x2="7" y2="10"/><line x1="21" y1="6" x2="3" y2="6"/><line x1="21" y1="14" x2="3" y2="14"/><line x1="21" y1="18" x2="7" y2="18"/>',
      };
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "dmaker-style-btn" + (layer.align === align ? " dmaker-style-btn--active" : "");
      btn.innerHTML = svgIcon(icons[align], 14);
      btn.setAttribute("title", align);
      btn.addEventListener("click", () => { layer.align = align; redraw(); styleRow.querySelectorAll<HTMLButtonElement>("[data-align]").forEach((b) => b.classList.toggle("dmaker-style-btn--active", b.dataset.align === align)); });
      btn.dataset.align = align;
      styleRow.append(btn);
    }

    const boldBtn = document.createElement("button");
    boldBtn.type = "button";
    boldBtn.className = "dmaker-style-btn" + (layer.bold ? " dmaker-style-btn--active" : "");
    boldBtn.innerHTML = svgIcon('<path d="M6 4h8a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z"/><path d="M6 12h9a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z"/>', 14);
    boldBtn.title = "Gras";
    boldBtn.addEventListener("click", () => { layer.bold = !layer.bold; boldBtn.classList.toggle("dmaker-style-btn--active", layer.bold); redraw(); });
    styleRow.append(boldBtn);

    const italicBtn = document.createElement("button");
    italicBtn.type = "button";
    italicBtn.className = "dmaker-style-btn" + (layer.italic ? " dmaker-style-btn--active" : "");
    italicBtn.innerHTML = svgIcon('<line x1="19" y1="4" x2="10" y2="4"/><line x1="14" y1="20" x2="5" y2="20"/><line x1="15" y1="4" x2="9" y2="20"/>', 14);
    italicBtn.title = "Italique";
    italicBtn.addEventListener("click", () => { layer.italic = !layer.italic; italicBtn.classList.toggle("dmaker-style-btn--active", layer.italic); redraw(); });
    styleRow.append(italicBtn);

    card.append(styleRow);

    // X/Y sliders
    const makeSlider = (labelText: string, getVal: () => number, setVal: (v: number) => void): void => {
      const [wrap, lbl] = makeField(labelText + " : " + Math.round(getVal() * 100) + "%");
      const slider = document.createElement("input");
      slider.type = "range";
      slider.min = "0";
      slider.max = "100";
      slider.value = String(Math.round(getVal() * 100));
      slider.className = "dmaker-slider";
      slider.addEventListener("input", () => { const v = Number(slider.value) / 100; setVal(v); lbl.textContent = labelText + " : " + Math.round(v * 100) + "%"; redraw(); });
      wrap.append(slider);
      card.append(wrap);
    };
    makeSlider("Position X", () => layer.x, (v) => { layer.x = v; });
    makeSlider("Position Y", () => layer.y, (v) => { layer.y = v; });

    // Delete button
    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "dmaker-delete-layer-btn";
    delBtn.innerHTML = `${svgIcon('<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/>', 14)} Supprimer ce calque`;
    delBtn.addEventListener("click", () => {
      const idx = config.textLayers.indexOf(layer);
      if (idx >= 0) config.textLayers.splice(idx, 1);
      redraw();
      renderTextTab();
    });
    card.append(delBtn);

    return card;
  }

  /* ── Download ─────────────────────────────────────────────────────────── */
  downloadBtn.addEventListener("click", () => {
    if (!hasRendered) redraw();
    const fmt = FORMATS.find((f) => f.id === config.format)!;
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `cutova-design-${config.format}-${Date.now()}.png`;
      a.click();
      URL.revokeObjectURL(url);
    }, "image/png");
    void fmt; // used in filename above
  });

  /* ── ResizeObserver ───────────────────────────────────────────────────── */
  const ro = new ResizeObserver(() => {
    if (hasRendered) scalePreview(canvas, canvasArea);
  });
  ro.observe(canvasArea);

  /* ── Init ─────────────────────────────────────────────────────────────── */
  updateTitle();
  renderTabContent();
  // Initial draw
  setTimeout(() => redraw(), 50);

  return root;
}

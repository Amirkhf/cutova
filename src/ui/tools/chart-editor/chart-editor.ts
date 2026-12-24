export type ChartType = "bar" | "line" | "pie";

interface DataPoint {
  label: string;
  value: number;
}

interface ChartOptions {
  type: ChartType;
  data: DataPoint[];
  title: string;
  colors: string[];
}

// ── Colour palettes ───────────────────────────────────────────────────────

const PALETTES: Record<string, string[]> = {
  bleu:        ["#4285F4", "#669DF6", "#93B8F8", "#2563EB", "#1D4ED8", "#1E40AF"],
  violet:      ["#5B4BFF", "#7B6FFF", "#9C93FF", "#4338CA", "#3730A3", "#312E81"],
  vert:        ["#34A853", "#4CAF50", "#66BB6A", "#16A34A", "#15803D", "#166534"],
  orange:      ["#F5A524", "#FB923C", "#FBBF24", "#EA580C", "#D97706", "#B45309"],
  rouge:       ["#E8445A", "#F43F5E", "#FB7185", "#DC2626", "#B91C1C", "#991B1B"],
  multicolore: ["#5B4BFF", "#34A853", "#F5A524", "#E8445A", "#4285F4", "#FB923C"],
};

const PALETTE_KEYS = Object.keys(PALETTES) as (keyof typeof PALETTES)[];

// ── CSV parser ────────────────────────────────────────────────────────────

function parseCSV(raw: string): DataPoint[] {
  return raw
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map((line) => {
      const comma = line.lastIndexOf(",");
      if (comma === -1) return { label: line, value: 0 };
      const label = line.slice(0, comma).trim();
      const val = parseFloat(line.slice(comma + 1).trim());
      return { label, value: isNaN(val) ? 0 : val };
    })
    .filter((d) => d.label.length > 0);
}

// ── Canvas drawing helpers ────────────────────────────────────────────────

const FONT = "'Inter Variable', 'Inter', system-ui, sans-serif";

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number, y: number, w: number, h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

// ── Bar chart ─────────────────────────────────────────────────────────────

function drawBar(ctx: CanvasRenderingContext2D, w: number, h: number, opts: ChartOptions): void {
  const pad = { top: 60, right: 30, bottom: opts.data.length > 5 ? 100 : 60, left: 60 };
  const chartW = w - pad.left - pad.right;
  const chartH = h - pad.top - pad.bottom;

  const maxVal = Math.max(...opts.data.map((d) => d.value), 1);
  const gridLines = 5;
  const step = Math.ceil(maxVal / gridLines);
  const scale = chartH / (step * gridLines);

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);

  // Title
  if (opts.title) {
    ctx.fillStyle = "#14161a";
    ctx.font = `bold 16px ${FONT}`;
    ctx.textAlign = "center";
    ctx.fillText(opts.title, w / 2, 36);
  }

  // Grid
  ctx.strokeStyle = "#e3e0d8";
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  for (let i = 0; i <= gridLines; i++) {
    const yPos = pad.top + chartH - i * step * scale;
    ctx.beginPath();
    ctx.moveTo(pad.left, yPos);
    ctx.lineTo(pad.left + chartW, yPos);
    ctx.stroke();
    ctx.fillStyle = "#5c6068";
    ctx.font = `11px ${FONT}`;
    ctx.textAlign = "right";
    ctx.fillText(String(i * step), pad.left - 8, yPos + 4);
  }
  ctx.setLineDash([]);

  // Axes
  ctx.strokeStyle = "#8e8a82";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(pad.left, pad.top);
  ctx.lineTo(pad.left, pad.top + chartH);
  ctx.lineTo(pad.left + chartW, pad.top + chartH);
  ctx.stroke();

  // Bars
  const barW = Math.min((chartW / opts.data.length) * 0.6, 60);
  const gap = chartW / opts.data.length;

  opts.data.forEach((d, i) => {
    const color = opts.colors[i % opts.colors.length];
    const bh = d.value * scale;
    const bx = pad.left + gap * i + (gap - barW) / 2;
    const by = pad.top + chartH - bh;

    ctx.fillStyle = color;
    roundedRect(ctx, bx, by, barW, bh, Math.min(4, bh / 2));
    ctx.fill();

    // Value label
    ctx.fillStyle = "#14161a";
    ctx.font = `bold 11px ${FONT}`;
    ctx.textAlign = "center";
    ctx.fillText(String(d.value), bx + barW / 2, by - 6);

    // X label
    ctx.fillStyle = "#5c6068";
    ctx.font = `11px ${FONT}`;
    const label = d.label.length > 10 ? d.label.slice(0, 9) + "…" : d.label;
    ctx.fillText(label, bx + barW / 2, pad.top + chartH + 18);
  });

  // Legend if many items
  if (opts.data.length > 5) {
    const legendY = pad.top + chartH + 46;
    let lx = pad.left;
    opts.data.forEach((d, i) => {
      const color = opts.colors[i % opts.colors.length];
      ctx.fillStyle = color;
      ctx.fillRect(lx, legendY, 12, 12);
      ctx.fillStyle = "#14161a";
      ctx.font = `11px ${FONT}`;
      ctx.textAlign = "left";
      ctx.fillText(d.label, lx + 16, legendY + 10);
      lx += ctx.measureText(d.label).width + 36;
      if (lx > w - pad.right) { lx = pad.left; }
    });
  }
}

// ── Line chart ────────────────────────────────────────────────────────────

function drawLine(ctx: CanvasRenderingContext2D, w: number, h: number, opts: ChartOptions): void {
  const pad = { top: 60, right: 30, bottom: 60, left: 60 };
  const chartW = w - pad.left - pad.right;
  const chartH = h - pad.top - pad.bottom;

  const maxVal = Math.max(...opts.data.map((d) => d.value), 1);
  const gridLines = 5;
  const step = Math.ceil(maxVal / gridLines);
  const scale = chartH / (step * gridLines);

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);

  if (opts.title) {
    ctx.fillStyle = "#14161a";
    ctx.font = `bold 16px ${FONT}`;
    ctx.textAlign = "center";
    ctx.fillText(opts.title, w / 2, 36);
  }

  // Grid
  ctx.strokeStyle = "#e3e0d8";
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  for (let i = 0; i <= gridLines; i++) {
    const yPos = pad.top + chartH - i * step * scale;
    ctx.beginPath();
    ctx.moveTo(pad.left, yPos);
    ctx.lineTo(pad.left + chartW, yPos);
    ctx.stroke();
    ctx.fillStyle = "#5c6068";
    ctx.font = `11px ${FONT}`;
    ctx.textAlign = "right";
    ctx.fillText(String(i * step), pad.left - 8, yPos + 4);
  }
  ctx.setLineDash([]);

  // Axes
  ctx.strokeStyle = "#8e8a82";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(pad.left, pad.top);
  ctx.lineTo(pad.left, pad.top + chartH);
  ctx.lineTo(pad.left + chartW, pad.top + chartH);
  ctx.stroke();

  if (opts.data.length === 0) return;

  const color = opts.colors[0];
  const pointX = (i: number) => pad.left + (chartW / (opts.data.length - 1 || 1)) * i;
  const pointY = (v: number) => pad.top + chartH - v * scale;

  // Fill
  ctx.beginPath();
  ctx.moveTo(pointX(0), pointY(opts.data[0].value));
  for (let i = 1; i < opts.data.length; i++) {
    const px = pointX(i);
    const py = pointY(opts.data[i].value);
    const cpx = (pointX(i - 1) + px) / 2;
    ctx.bezierCurveTo(cpx, pointY(opts.data[i - 1].value), cpx, py, px, py);
  }
  ctx.lineTo(pointX(opts.data.length - 1), pad.top + chartH);
  ctx.lineTo(pad.left, pad.top + chartH);
  ctx.closePath();
  ctx.fillStyle = color + "26";
  ctx.fill();

  // Line
  ctx.beginPath();
  ctx.moveTo(pointX(0), pointY(opts.data[0].value));
  for (let i = 1; i < opts.data.length; i++) {
    const px = pointX(i);
    const py = pointY(opts.data[i].value);
    const cpx = (pointX(i - 1) + px) / 2;
    ctx.bezierCurveTo(cpx, pointY(opts.data[i - 1].value), cpx, py, px, py);
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Points + labels
  opts.data.forEach((d, i) => {
    const px = pointX(i);
    const py = pointY(d.value);
    ctx.beginPath();
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#14161a";
    ctx.font = `bold 11px ${FONT}`;
    ctx.textAlign = "center";
    ctx.fillText(String(d.value), px, py - 12);

    ctx.fillStyle = "#5c6068";
    ctx.font = `11px ${FONT}`;
    const label = d.label.length > 8 ? d.label.slice(0, 7) + "…" : d.label;
    ctx.fillText(label, px, pad.top + chartH + 18);
  });
}

// ── Pie chart ─────────────────────────────────────────────────────────────

function drawPie(ctx: CanvasRenderingContext2D, w: number, h: number, opts: ChartOptions): void {
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);

  if (opts.title) {
    ctx.fillStyle = "#14161a";
    ctx.font = `bold 16px ${FONT}`;
    ctx.textAlign = "center";
    ctx.fillText(opts.title, w / 2, 36);
  }

  if (opts.data.length === 0) return;

  const legendH = Math.ceil(opts.data.length / 3) * 24 + 16;
  const totalVal = opts.data.reduce((s, d) => s + d.value, 0) || 1;
  const cx = w / 2;
  const cy = (h - legendH) / 2 + 20;
  const radius = Math.min(cx - 40, cy - 60, 160);

  let angle = -Math.PI / 2;
  opts.data.forEach((d, i) => {
    const slice = (d.value / totalVal) * Math.PI * 2;
    const color = opts.colors[i % opts.colors.length];

    // Gap between segments
    const gapAngle = opts.data.length > 1 ? 0.02 : 0;
    const startA = angle + gapAngle;
    const endA = angle + slice - gapAngle;

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, radius, startA, endA);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();

    // Percentage label
    if (slice > 0.2) {
      const midA = angle + slice / 2;
      const lx = cx + Math.cos(midA) * radius * 0.65;
      const ly = cy + Math.sin(midA) * radius * 0.65;
      const pct = Math.round((d.value / totalVal) * 100);
      ctx.fillStyle = "#ffffff";
      ctx.font = `bold 12px ${FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`${pct}%`, lx, ly);
    }

    angle += slice;
  });

  ctx.textBaseline = "alphabetic";

  // Legend
  const legendY = cy + radius + 24;
  const colW = w / 3;
  opts.data.forEach((d, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const lx = col * colW + 24;
    const ly = legendY + row * 24;
    const color = opts.colors[i % opts.colors.length];

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(lx + 6, ly + 6, 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#14161a";
    ctx.font = `12px ${FONT}`;
    ctx.textAlign = "left";
    const label = d.label.length > 14 ? d.label.slice(0, 13) + "…" : d.label;
    ctx.fillText(`${label} (${d.value})`, lx + 18, ly + 10);
  });
}

// ── Placeholder ───────────────────────────────────────────────────────────

function drawPlaceholder(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);

  const cx = w / 2;
  const cy = h / 2;

  // Icon: bar chart
  ctx.fillStyle = "#e3e0d8";
  [[cx - 40, cy + 10, 24, 50], [cx - 8, cy - 10, 24, 70], [cx + 24, cy - 20, 24, 80]].forEach(
    ([x, y, bw, bh]) => {
      roundedRect(ctx, x, y, bw, -bh, 4);
      ctx.fill();
    },
  );

  ctx.fillStyle = "#8e8a82";
  ctx.font = `14px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("Saisissez vos données et cliquez sur Générer", cx, cy + 60);
}

// ── Main render function ──────────────────────────────────────────────────

export function renderChartEditor(onBack: () => void): HTMLElement {
  let currentType: ChartType = "bar";
  let currentPalette = "multicolore";
  let hasChart = false;

  // ── Root ──────────────────────────────────────────────────────────────
  const root = document.createElement("div");
  root.className = "cheditor";

  // ── Top bar ───────────────────────────────────────────────────────────
  const topbar = document.createElement("header");
  topbar.className = "cheditor-topbar";

  const left = document.createElement("div");
  left.className = "cheditor-topbar-left";
  const backBtn = document.createElement("button");
  backBtn.type = "button";
  backBtn.className = "cheditor-back";
  backBtn.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M12 5l-7 7 7 7"/></svg> Accueil`;
  backBtn.addEventListener("click", onBack);
  left.append(backBtn);

  const center = document.createElement("div");
  center.className = "cheditor-topbar-center";
  center.textContent = "Éditeur graphique";

  const right = document.createElement("div");
  right.className = "cheditor-topbar-right";
  const downloadBtn = document.createElement("button");
  downloadBtn.type = "button";
  downloadBtn.className = "cheditor-download-btn";
  downloadBtn.disabled = true;
  downloadBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg> Télécharger PNG`;
  right.append(downloadBtn);

  topbar.append(left, center, right);

  // ── Body ──────────────────────────────────────────────────────────────
  const body = document.createElement("div");
  body.className = "cheditor-body";

  // ── Panel ─────────────────────────────────────────────────────────────
  const panel = document.createElement("aside");
  panel.className = "cheditor-panel";

  // Type selector
  const typeLabel = document.createElement("div");
  typeLabel.className = "cheditor-label";
  typeLabel.textContent = "Type de graphique";
  panel.append(typeLabel);

  const typeGroup = document.createElement("div");
  typeGroup.className = "cheditor-type-group";

  const types: { id: ChartType; label: string }[] = [
    { id: "bar", label: "Barres" },
    { id: "line", label: "Courbe" },
    { id: "pie", label: "Camembert" },
  ];

  const typeBtns = new Map<ChartType, HTMLButtonElement>();
  for (const t of types) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `cheditor-type-btn${t.id === currentType ? " cheditor-type-btn--active" : ""}`;
    btn.textContent = t.label;
    btn.addEventListener("click", () => {
      currentType = t.id;
      for (const [tid, b] of typeBtns) {
        b.classList.toggle("cheditor-type-btn--active", tid === currentType);
      }
    });
    typeBtns.set(t.id, btn);
    typeGroup.append(btn);
  }
  panel.append(typeGroup);

  // Données
  const dataLabel = document.createElement("div");
  dataLabel.className = "cheditor-label";
  dataLabel.textContent = "Données (nom, valeur)";

  const textarea = document.createElement("textarea");
  textarea.className = "cheditor-textarea";
  textarea.rows = 8;
  textarea.placeholder = "Pommes,42\nBananes,28\nCerises,15\nMangues,35\nRaisins,22";
  textarea.value = "Pommes,42\nBananes,28\nCerises,15\nMangues,35\nRaisins,22";

  panel.append(dataLabel, textarea);

  // Titre
  const titleLabel = document.createElement("div");
  titleLabel.className = "cheditor-label";
  titleLabel.textContent = "Titre (optionnel)";

  const titleInput = document.createElement("input");
  titleInput.type = "text";
  titleInput.className = "cheditor-input";
  titleInput.placeholder = "Mon graphique";

  panel.append(titleLabel, titleInput);

  // Palette
  const paletteLabel = document.createElement("div");
  paletteLabel.className = "cheditor-label";
  paletteLabel.textContent = "Couleurs";

  const palette = document.createElement("div");
  palette.className = "cheditor-palette";

  const SWATCH_COLORS: Record<string, string> = {
    bleu: "#4285F4",
    violet: "#5B4BFF",
    vert: "#34A853",
    orange: "#F5A524",
    rouge: "#E8445A",
    multicolore: "linear-gradient(135deg,#5B4BFF,#34A853,#F5A524,#E8445A)",
  };

  const swatchBtns = new Map<string, HTMLButtonElement>();
  for (const key of PALETTE_KEYS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `cheditor-color-swatch${key === currentPalette ? " cheditor-color-swatch--active" : ""}`;
    btn.title = key;
    btn.setAttribute("aria-label", key);
    if (key === "multicolore") {
      btn.style.background = "linear-gradient(135deg,#5B4BFF 0%,#34A853 50%,#F5A524 75%,#E8445A 100%)";
    } else {
      btn.style.background = SWATCH_COLORS[key];
    }
    btn.addEventListener("click", () => {
      currentPalette = key;
      for (const [sk, sb] of swatchBtns) {
        sb.classList.toggle("cheditor-color-swatch--active", sk === currentPalette);
      }
    });
    swatchBtns.set(key, btn);
    palette.append(btn);
  }
  panel.append(paletteLabel, palette);

  // Generate button
  const genBtn = document.createElement("button");
  genBtn.type = "button";
  genBtn.className = "cheditor-gen-btn";
  genBtn.textContent = "Générer";

  panel.append(genBtn);

  // ── Canvas area ───────────────────────────────────────────────────────
  const canvasArea = document.createElement("div");
  canvasArea.className = "cheditor-canvas-area";

  const canvasWrap = document.createElement("div");
  canvasWrap.className = "cheditor-canvas-wrap";

  const canvas = document.createElement("canvas");
  canvasWrap.append(canvas);
  canvasArea.append(canvasWrap);

  // ── Render logic ──────────────────────────────────────────────────────
  const DPR = Math.min(window.devicePixelRatio || 1, 2);

  function resizeCanvas(): void {
    const rect = canvasWrap.getBoundingClientRect();
    const w = Math.max(rect.width, 300);
    const h = Math.max(rect.height, 200);
    canvas.width = w * DPR;
    canvas.height = h * DPR;
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(DPR, DPR);
    if (hasChart) {
      renderChart(ctx, w, h);
    } else {
      drawPlaceholder(ctx, w, h);
    }
  }

  function renderChart(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const data = parseCSV(textarea.value);
    const colors = PALETTES[currentPalette];
    const opts: ChartOptions = {
      type: currentType,
      data,
      title: titleInput.value.trim(),
      colors,
    };
    if (currentType === "bar") drawBar(ctx, w, h, opts);
    else if (currentType === "line") drawLine(ctx, w, h, opts);
    else drawPie(ctx, w, h, opts);
  }

  genBtn.addEventListener("click", () => {
    const rect = canvasWrap.getBoundingClientRect();
    const w = Math.max(rect.width, 300);
    const h = Math.max(rect.height, 200);
    canvas.width = w * DPR;
    canvas.height = h * DPR;
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(DPR, DPR);
    renderChart(ctx, w, h);
    hasChart = true;
    downloadBtn.disabled = false;
  });

  downloadBtn.addEventListener("click", () => {
    if (!hasChart) return;
    const offscreen = document.createElement("canvas");
    const rect = canvasWrap.getBoundingClientRect();
    const w = Math.max(rect.width, 300);
    const h = Math.max(rect.height, 200);
    offscreen.width = w * 2;
    offscreen.height = h * 2;
    const octx = offscreen.getContext("2d");
    if (!octx) return;
    octx.scale(2, 2);
    const data = parseCSV(textarea.value);
    const opts: ChartOptions = {
      type: currentType,
      data,
      title: titleInput.value.trim(),
      colors: PALETTES[currentPalette],
    };
    if (currentType === "bar") drawBar(octx, w, h, opts);
    else if (currentType === "line") drawLine(octx, w, h, opts);
    else drawPie(octx, w, h, opts);

    offscreen.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `cutova-graphique-${currentType}-${Date.now()}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    }, "image/png");
  });

  const ro = new ResizeObserver(() => resizeCanvas());
  ro.observe(canvasWrap);

  // Initial placeholder (after layout)
  requestAnimationFrame(() => {
    resizeCanvas();
  });

  body.append(panel, canvasArea);
  root.append(topbar, body);

  // Cleanup on remove
  root.addEventListener("cheditor:destroy", () => ro.disconnect());

  return root;
}

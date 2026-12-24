export type EditorShellType = "video" | "cv" | "chart";

export interface EditorShellOptions {
  type: EditorShellType;
  onBack: () => void;
}

function icon(path: string, size = 20): string {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${path}</svg>`;
}

const SHELL_CONFIG: Record<EditorShellType, { label: string; projectName: string; panelTitle: string; iconPath: string; canvasBg: string }> = {
  video: {
    label: "Éditeur vidéo",
    projectName: "Ma vidéo",
    panelTitle: "Piste",
    iconPath: '<rect x="2" y="4" width="20" height="16" rx="3"/><polygon points="10 9 16 12 10 15"/>',
    canvasBg: "#1A1A2E",
  },
  cv: {
    label: "Éditeur CV",
    projectName: "Mon CV",
    panelTitle: "Mise en page",
    iconPath: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>',
    canvasBg: "#F0EEE9",
  },
  chart: {
    label: "Éditeur graphique",
    projectName: "Mon graphique",
    panelTitle: "Données",
    iconPath: '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/><line x1="2" y1="20" x2="22" y2="20"/>',
    canvasBg: "#F7F7F5",
  },
};

function buildTopBar(config: (typeof SHELL_CONFIG)[EditorShellType], onBack: () => void): HTMLElement {
  const bar = document.createElement("header");
  bar.className = "eshell-topbar";

  // ← Retour
  const backBtn = document.createElement("button");
  backBtn.type = "button";
  backBtn.className = "eshell-back";
  backBtn.setAttribute("aria-label", "Retour à l'accueil");
  backBtn.innerHTML = `${icon('<path d="M19 12H5M12 5l-7 7 7 7"/>')}<span>Accueil</span>`;
  backBtn.addEventListener("click", onBack);

  // Nom du projet
  const projectName = document.createElement("span");
  projectName.className = "eshell-project-name";
  projectName.textContent = config.projectName;

  // Enregistré
  const saved = document.createElement("span");
  saved.className = "eshell-saved";
  saved.innerHTML = `${icon('<path d="M20 6L9 17l-5-5"/>', 14)}<span>Enregistré</span>`;

  const left = document.createElement("div");
  left.className = "eshell-topbar-left";
  left.append(backBtn);

  const center = document.createElement("div");
  center.className = "eshell-topbar-center";
  center.append(projectName, saved);

  // Actions
  const undoBtn = document.createElement("button");
  undoBtn.type = "button";
  undoBtn.className = "eshell-action-btn";
  undoBtn.setAttribute("aria-label", "Annuler");
  undoBtn.setAttribute("disabled", "");
  undoBtn.innerHTML = icon('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>');

  const redoBtn = document.createElement("button");
  redoBtn.type = "button";
  redoBtn.className = "eshell-action-btn";
  redoBtn.setAttribute("aria-label", "Rétablir");
  redoBtn.setAttribute("disabled", "");
  redoBtn.innerHTML = icon('<path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>');

  const downloadBtn = document.createElement("button");
  downloadBtn.type = "button";
  downloadBtn.className = "eshell-download-btn";
  downloadBtn.setAttribute("disabled", "");
  downloadBtn.innerHTML = `${icon('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>', 18)}<span>Télécharger</span>`;

  const right = document.createElement("div");
  right.className = "eshell-topbar-right";
  right.append(undoBtn, redoBtn, downloadBtn);

  bar.append(left, center, right);
  return bar;
}

function buildPanel(config: (typeof SHELL_CONFIG)[EditorShellType]): HTMLElement {
  const panel = document.createElement("aside");
  panel.className = "eshell-panel";

  const panelTitle = document.createElement("div");
  panelTitle.className = "eshell-panel-title";
  panelTitle.textContent = config.panelTitle;

  const placeholder = document.createElement("div");
  placeholder.className = "eshell-panel-placeholder";

  for (let i = 0; i < 5; i++) {
    const row = document.createElement("div");
    row.className = "eshell-panel-row";
    placeholder.append(row);
  }

  panel.append(panelTitle, placeholder);
  return panel;
}

function buildCanvas(config: (typeof SHELL_CONFIG)[EditorShellType]): HTMLElement {
  const area = document.createElement("main");
  area.className = "eshell-canvas-area";

  const canvas = document.createElement("div");
  canvas.className = "eshell-canvas";
  canvas.style.background = config.canvasBg;

  const msg = document.createElement("div");
  msg.className = "eshell-coming-soon";
  msg.innerHTML = `
    <span class="eshell-cs-icon">${icon(config.iconPath, 40)}</span>
    <strong class="eshell-cs-title">${config.label}</strong>
    <p class="eshell-cs-text">Cette fonctionnalité arrive bientôt.<br>Revenez dans quelques semaines !</p>
  `;

  if (config.canvasBg === "#1A1A2E") canvas.classList.add("eshell-canvas--dark");
  canvas.append(msg);
  area.append(canvas);
  return area;
}

export function renderEditorShell({ type, onBack }: EditorShellOptions): HTMLElement {
  const config = SHELL_CONFIG[type];

  const shell = document.createElement("div");
  shell.className = "eshell";

  const topBar = buildTopBar(config, onBack);
  const body = document.createElement("div");
  body.className = "eshell-body";

  const panel = buildPanel(config);
  const canvas = buildCanvas(config);

  body.append(panel, canvas);
  shell.append(topBar, body);

  return shell;
}

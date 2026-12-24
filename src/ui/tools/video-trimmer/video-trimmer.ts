export function renderVideoTrimmer(onBack: () => void): HTMLElement {
  // State
  let videoFile: File | null = null;
  let videoUrl: string | null = null;
  let trimStart = 0;
  let trimEnd = 0;
  let duration = 0;
  let exportedBlob: Blob | null = null;
  let exportedUrl: string | null = null;
  let cancelExport = false;
  let animFrameId = 0;

  const wrapper = document.createElement("div");
  wrapper.className = "vtrimmer";

  // ── Top bar ───────────────────────────────────────────────────────────────
  const topbar = document.createElement("header");
  topbar.className = "vtrimmer-topbar";

  const backBtn = document.createElement("button");
  backBtn.type = "button";
  backBtn.className = "vtrimmer-back-btn";
  backBtn.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M12 5l-7 7 7 7"/></svg><span>Accueil</span>`;
  backBtn.addEventListener("click", () => {
    cleanup();
    onBack();
  });

  const topTitle = document.createElement("span");
  topTitle.className = "vtrimmer-top-title";
  topTitle.textContent = "Couper une vidéo";

  const downloadBtn = document.createElement("button");
  downloadBtn.type = "button";
  downloadBtn.className = "vtrimmer-download-btn";
  downloadBtn.disabled = true;
  downloadBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg><span>Télécharger</span>`;
  downloadBtn.addEventListener("click", triggerDownload);

  topbar.append(backBtn, topTitle, downloadBtn);

  // ── Body ──────────────────────────────────────────────────────────────────
  const body = document.createElement("div");
  body.className = "vtrimmer-body";

  // Drop zone (state 1)
  const dropZone = document.createElement("div");
  dropZone.className = "vtrimmer-drop-zone";
  dropZone.innerHTML = `
    <svg class="vtrimmer-drop-icon" width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <rect x="2" y="4" width="20" height="16" rx="3"/>
      <polygon points="10 9 16 12 10 15"/>
    </svg>
    <p class="vtrimmer-drop-title">Glissez votre vidéo ici ou cliquez pour choisir</p>
    <p class="vtrimmer-drop-hint">MP4, WebM, MOV, AVI — taille illimitée</p>
  `;

  const fileInput = document.createElement("input");
  fileInput.type = "file";
  fileInput.accept = "video/*";
  fileInput.style.display = "none";
  fileInput.addEventListener("change", () => {
    if (fileInput.files?.[0]) loadVideo(fileInput.files[0]);
    fileInput.value = "";
  });

  const chooseBtn = document.createElement("button");
  chooseBtn.type = "button";
  chooseBtn.className = "vtrimmer-choose-btn";
  chooseBtn.textContent = "Choisir une vidéo";
  chooseBtn.addEventListener("click", () => fileInput.click());

  dropZone.append(fileInput, chooseBtn);

  dropZone.addEventListener("click", (e) => {
    if (e.target !== chooseBtn) fileInput.click();
  });
  dropZone.addEventListener("dragover", (e) => {
    e.preventDefault();
    dropZone.classList.add("vtrimmer-drop-zone--active");
  });
  dropZone.addEventListener("dragleave", () => dropZone.classList.remove("vtrimmer-drop-zone--active"));
  dropZone.addEventListener("drop", (e) => {
    e.preventDefault();
    dropZone.classList.remove("vtrimmer-drop-zone--active");
    const file = e.dataTransfer?.files[0];
    if (file && file.type.startsWith("video/")) loadVideo(file);
  });

  // Player area (state 2)
  const playerArea = document.createElement("div");
  playerArea.className = "vtrimmer-player";
  playerArea.hidden = true;

  const videoWrap = document.createElement("div");
  videoWrap.className = "vtrimmer-video-wrap";

  const video = document.createElement("video");
  video.className = "vtrimmer-video";
  video.playsInline = true;
  video.preload = "metadata";

  videoWrap.append(video);

  // Custom controls
  const controls = document.createElement("div");
  controls.className = "vtrimmer-controls";

  const playBtn = document.createElement("button");
  playBtn.type = "button";
  playBtn.className = "vtrimmer-play-btn";
  playBtn.setAttribute("aria-label", "Lecture");
  playBtn.innerHTML = playIcon();

  const timeDisplay = document.createElement("span");
  timeDisplay.className = "vtrimmer-time";
  timeDisplay.textContent = "0:00 / 0:00";

  const speedLabel = document.createElement("span");
  speedLabel.className = "vtrimmer-speed-label";
  speedLabel.textContent = "Vitesse :";

  const speedBtns = document.createElement("div");
  speedBtns.className = "vtrimmer-speed-btns";
  for (const rate of [1, 1.5, 2]) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `vtrimmer-speed-btn${rate === 1 ? " vtrimmer-speed-btn--active" : ""}`;
    btn.textContent = `×${rate}`;
    btn.dataset.rate = String(rate);
    btn.addEventListener("click", () => {
      video.playbackRate = rate;
      speedBtns.querySelectorAll(".vtrimmer-speed-btn").forEach((b) => b.classList.remove("vtrimmer-speed-btn--active"));
      btn.classList.add("vtrimmer-speed-btn--active");
    });
    speedBtns.append(btn);
  }

  controls.append(playBtn, timeDisplay, speedLabel, speedBtns);

  // Progress bar
  const progressWrap = document.createElement("div");
  progressWrap.className = "vtrimmer-progress";

  const progressFill = document.createElement("div");
  progressFill.className = "vtrimmer-progress-fill";
  progressWrap.append(progressFill);

  progressWrap.addEventListener("click", (e) => {
    const rect = progressWrap.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    video.currentTime = ratio * duration;
  });

  // Thumbnail row
  const thumbnailRow = document.createElement("div");
  thumbnailRow.className = "vtrimmer-thumbnail-row";

  // Range / trim area
  const rangeWrap = document.createElement("div");
  rangeWrap.className = "vtrimmer-range";

  const rangeTrack = document.createElement("div");
  rangeTrack.className = "vtrimmer-range-track";

  const rangeSelected = document.createElement("div");
  rangeSelected.className = "vtrimmer-range-selected";

  const handleStart = document.createElement("div");
  handleStart.className = "vtrimmer-handle vtrimmer-handle--start";
  handleStart.setAttribute("aria-label", "Début de la sélection");

  const handleEnd = document.createElement("div");
  handleEnd.className = "vtrimmer-handle vtrimmer-handle--end";
  handleEnd.setAttribute("aria-label", "Fin de la sélection");

  rangeTrack.append(rangeSelected, handleStart, handleEnd);
  rangeWrap.append(rangeTrack);

  makeDraggable(handleStart, rangeTrack, (ratio) => {
    trimStart = Math.min(ratio * duration, trimEnd - 0.5);
    trimStart = Math.max(0, trimStart);
    updateRangeUI();
    video.currentTime = trimStart;
    updateTimeDisplay();
  });

  makeDraggable(handleEnd, rangeTrack, (ratio) => {
    trimEnd = Math.max(ratio * duration, trimStart + 0.5);
    trimEnd = Math.min(duration, trimEnd);
    updateRangeUI();
    video.currentTime = trimEnd;
    updateTimeDisplay();
  });

  // Info bar
  const infoBar = document.createElement("div");
  infoBar.className = "vtrimmer-info";

  const infoStart = document.createElement("span");
  const infoEnd = document.createElement("span");
  const infoDuration = document.createElement("span");
  const infoFile = document.createElement("span");

  infoBar.append(infoStart, infoEnd, infoDuration, infoFile);

  const timeline = document.createElement("div");
  timeline.className = "vtrimmer-timeline";
  timeline.append(thumbnailRow, progressWrap, rangeWrap, infoBar);

  // Export button
  const exportBtn = document.createElement("button");
  exportBtn.type = "button";
  exportBtn.className = "vtrimmer-export-btn";
  exportBtn.textContent = "Couper et exporter";
  exportBtn.addEventListener("click", startExport);

  playerArea.append(videoWrap, controls, timeline, exportBtn);

  // Export progress (state 3)
  const exportArea = document.createElement("div");
  exportArea.className = "vtrimmer-export-area";
  exportArea.hidden = true;

  const exportMsg = document.createElement("p");
  exportMsg.className = "vtrimmer-export-msg";
  exportMsg.textContent = "Export en cours…";

  const exportBar = document.createElement("div");
  exportBar.className = "vtrimmer-export-progress-wrap";
  const exportBarFill = document.createElement("div");
  exportBarFill.className = "vtrimmer-export-progress-fill";
  exportBar.append(exportBarFill);

  const cancelBtn = document.createElement("button");
  cancelBtn.type = "button";
  cancelBtn.className = "vtrimmer-cancel-btn";
  cancelBtn.textContent = "Annuler";
  cancelBtn.addEventListener("click", () => {
    cancelExport = true;
    showState("player");
  });

  exportArea.append(exportMsg, exportBar, cancelBtn);

  // Result area (state 4)
  const resultArea = document.createElement("div");
  resultArea.className = "vtrimmer-result-area";
  resultArea.hidden = true;

  const resultVideo = document.createElement("video");
  resultVideo.className = "vtrimmer-result-video";
  resultVideo.controls = true;

  const resultActions = document.createElement("div");
  resultActions.className = "vtrimmer-result-actions";

  const dlBtn2 = document.createElement("button");
  dlBtn2.type = "button";
  dlBtn2.className = "vtrimmer-download-btn vtrimmer-download-btn--large";
  dlBtn2.textContent = "Télécharger";
  dlBtn2.addEventListener("click", triggerDownload);

  const restartBtn = document.createElement("button");
  restartBtn.type = "button";
  restartBtn.className = "vtrimmer-restart-btn";
  restartBtn.textContent = "Recommencer";
  restartBtn.addEventListener("click", () => showState("drop"));

  resultActions.append(dlBtn2, restartBtn);
  resultArea.append(resultVideo, resultActions);

  body.append(dropZone, playerArea, exportArea, resultArea);
  wrapper.append(topbar, body);

  // ── Video events ──────────────────────────────────────────────────────────
  playBtn.addEventListener("click", togglePlay);

  video.addEventListener("loadedmetadata", () => {
    duration = video.duration;
    trimStart = 0;
    trimEnd = duration;
    updateRangeUI();
    updateTimeDisplay();
    updateInfoBar();
    captureThumbnails(video, 10).then((urls) => {
      thumbnailRow.innerHTML = "";
      urls.forEach((url) => {
        const img = document.createElement("img");
        img.src = url;
        img.className = "vtrimmer-thumb";
        thumbnailRow.append(img);
      });
    });
  });

  video.addEventListener("timeupdate", () => {
    if (!duration) return;
    progressFill.style.width = `${(video.currentTime / duration) * 100}%`;
    updateTimeDisplay();
    if (video.currentTime >= trimEnd) {
      video.pause();
      video.currentTime = trimStart;
      playBtn.innerHTML = playIcon();
    }
  });

  video.addEventListener("play", () => { playBtn.innerHTML = pauseIcon(); });
  video.addEventListener("pause", () => { playBtn.innerHTML = playIcon(); });
  video.addEventListener("ended", () => { playBtn.innerHTML = playIcon(); });

  // ── Helpers ───────────────────────────────────────────────────────────────
  function loadVideo(file: File): void {
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    videoFile = file;
    videoUrl = URL.createObjectURL(file);
    video.src = videoUrl;
    video.load();
    showState("player");
  }

  function showState(state: "drop" | "player" | "export" | "result"): void {
    dropZone.hidden = state !== "drop";
    playerArea.hidden = state !== "player";
    exportArea.hidden = state !== "export";
    resultArea.hidden = state !== "result";
    downloadBtn.disabled = state !== "result";
    if (state === "drop") {
      if (videoUrl) { URL.revokeObjectURL(videoUrl); videoUrl = null; }
      if (exportedUrl) { URL.revokeObjectURL(exportedUrl); exportedUrl = null; }
      exportedBlob = null;
      video.src = "";
    }
  }

  function togglePlay(): void {
    if (video.paused) {
      if (video.currentTime >= trimEnd) video.currentTime = trimStart;
      video.play();
    } else {
      video.pause();
    }
  }

  function updateTimeDisplay(): void {
    timeDisplay.textContent = `${formatTime(video.currentTime)} / ${formatTime(duration)}`;
  }

  function updateInfoBar(): void {
    infoStart.textContent = `Début : ${formatTime(trimStart)}`;
    infoEnd.textContent = `Fin : ${formatTime(trimEnd)}`;
    infoDuration.textContent = `Durée sélectionnée : ${formatTime(trimEnd - trimStart)}`;
    if (videoFile) {
      const kb = Math.round(videoFile.size / 1024);
      infoFile.textContent = kb > 1024 ? `${(kb / 1024).toFixed(1)} Mo` : `${kb} Ko`;
    }
  }

  function updateRangeUI(): void {
    if (!duration) return;
    const startPct = (trimStart / duration) * 100;
    const endPct = (trimEnd / duration) * 100;
    handleStart.style.left = `${startPct}%`;
    handleEnd.style.left = `${endPct}%`;
    rangeSelected.style.left = `${startPct}%`;
    rangeSelected.style.width = `${endPct - startPct}%`;
    updateInfoBar();
  }

  async function startExport(): Promise<void> {
    if (!("MediaRecorder" in window)) {
      alert("Votre navigateur ne supporte pas l'export vidéo direct. Essayez Chrome ou Firefox.");
      return;
    }
    cancelExport = false;
    showState("export");
    exportMsg.textContent = "Préparation de l'export…";
    exportBarFill.style.width = "0%";

    try {
      const blob = await exportTrimmed(video, trimStart, trimEnd, (pct) => {
        if (cancelExport) return;
        exportMsg.textContent = `Export en cours… ${Math.round(pct)}%`;
        exportBarFill.style.width = `${pct}%`;
      });

      if (cancelExport) return;

      exportedBlob = blob;
      if (exportedUrl) URL.revokeObjectURL(exportedUrl);
      exportedUrl = URL.createObjectURL(blob);
      resultVideo.src = exportedUrl;
      showState("result");
      downloadBtn.disabled = false;
    } catch (err) {
      console.error("Export failed:", err);
      showState("player");
      alert("L'export a échoué. Essayez avec un fichier plus court.");
    }
  }

  function triggerDownload(): void {
    if (!exportedBlob) return;
    const a = document.createElement("a");
    a.href = exportedUrl!;
    a.download = `cutova-video-${Date.now()}.webm`;
    a.click();
  }

  function cleanup(): void {
    cancelExport = true;
    if (animFrameId) cancelAnimationFrame(animFrameId);
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    if (exportedUrl) URL.revokeObjectURL(exportedUrl);
  }

  return wrapper;
}

// ── Utilities ─────────────────────────────────────────────────────────────

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60).toString().padStart(2, "0");
  const s = Math.floor(seconds % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

function playIcon(): string {
  return `<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" stroke="none" aria-hidden="true"><polygon points="5 3 19 12 5 21 5 3"/></svg>`;
}

function pauseIcon(): string {
  return `<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" stroke="none" aria-hidden="true"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>`;
}

function makeDraggable(
  handle: HTMLElement,
  track: HTMLElement,
  onMove: (ratio: number) => void,
): void {
  let dragging = false;

  handle.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    dragging = true;
    handle.setPointerCapture(e.pointerId);
  });

  handle.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const rect = track.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    onMove(ratio);
  });

  handle.addEventListener("pointerup", () => { dragging = false; });
  handle.addEventListener("pointercancel", () => { dragging = false; });
}

async function captureThumbnails(video: HTMLVideoElement, count: number): Promise<string[]> {
  const duration = video.duration;
  if (!duration || !isFinite(duration)) return [];

  const canvas = document.createElement("canvas");
  canvas.width = 160;
  canvas.height = 90;
  const ctx = canvas.getContext("2d");
  if (!ctx) return [];

  const urls: string[] = [];
  const originalTime = video.currentTime;
  const wasPaused = video.paused;

  for (let i = 0; i < count; i++) {
    const t = (i / (count - 1)) * duration;
    await seekTo(video, t);
    ctx.drawImage(video, 0, 0, 160, 90);
    urls.push(canvas.toDataURL("image/jpeg", 0.6));
  }

  // Restore
  await seekTo(video, originalTime);
  if (wasPaused) video.pause();

  return urls;
}

function seekTo(video: HTMLVideoElement, time: number): Promise<void> {
  return new Promise((resolve) => {
    if (Math.abs(video.currentTime - time) < 0.01) { resolve(); return; }
    const handler = () => { video.removeEventListener("seeked", handler); resolve(); };
    video.addEventListener("seeked", handler);
    video.currentTime = time;
  });
}

async function exportTrimmed(
  video: HTMLVideoElement,
  start: number,
  end: number,
  onProgress: (pct: number) => void,
): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = video.videoWidth || 1280;
  canvas.height = video.videoHeight || 720;
  const ctx = canvas.getContext("2d")!;

  // Pick best supported mimeType
  const mimeType = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"].find((m) =>
    MediaRecorder.isTypeSupported(m),
  ) ?? "video/webm";

  const stream = canvas.captureStream(30);
  const mr = new MediaRecorder(stream, { mimeType });
  const chunks: BlobPart[] = [];

  mr.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };

  const trimDuration = end - start;

  return new Promise((resolve, reject) => {
    mr.onstop = () => resolve(new Blob(chunks, { type: mimeType.split(";")[0] }));
    mr.onerror = () => reject(new Error("MediaRecorder error"));

    mr.start(100); // collect data every 100ms

    video.pause();
    video.currentTime = start;

    video.onseeked = () => {
      video.onseeked = null;
      video.play().catch(reject);

      let rafId = 0;

      function drawFrame() {
        if (video.currentTime >= end) {
          video.pause();
          cancelAnimationFrame(rafId);
          mr.stop();
          return;
        }
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const pct = Math.min(100, ((video.currentTime - start) / trimDuration) * 100);
        onProgress(pct);
        rafId = requestAnimationFrame(drawFrame);
      }

      rafId = requestAnimationFrame(drawFrame);
    };
  });
}

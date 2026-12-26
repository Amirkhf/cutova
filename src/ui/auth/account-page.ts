import "./account-page.css";
import type { User } from "../../../edge/types.ts";

export interface AccountPageOptions {
  user: User;
  onBack: () => void;
  onLogout: () => void;
}

interface SessionRow {
  id: string;
  created_at: string;
  last_seen_at: string;
  ip: string;
  user_agent: string;
}

function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat("fr-FR", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function uaShort(ua: string): string {
  if (!ua) return "Appareil inconnu";
  if (/iphone/i.test(ua)) return "iPhone / Safari";
  if (/ipad/i.test(ua)) return "iPad / Safari";
  if (/android/i.test(ua) && /chrome/i.test(ua)) return "Android / Chrome";
  if (/android/i.test(ua)) return "Android";
  if (/macintosh/i.test(ua) && /safari/i.test(ua) && !/chrome/i.test(ua)) return "Mac / Safari";
  if (/macintosh/i.test(ua)) return "Mac / Chrome";
  if (/windows/i.test(ua)) return "Windows";
  if (/linux/i.test(ua)) return "Linux";
  return "Navigateur inconnu";
}

export function renderAccountPage({ user, onBack, onLogout }: AccountPageOptions): HTMLElement {
  const page = document.createElement("div");
  page.className = "acc-page";

  // Header
  const header = document.createElement("header");
  header.className = "acc-header";

  const backBtn = document.createElement("button");
  backBtn.type = "button";
  backBtn.className = "acc-back";
  backBtn.setAttribute("aria-label", "Retour");
  backBtn.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg><span>Retour</span>`;
  backBtn.addEventListener("click", onBack);

  const title = document.createElement("h1");
  title.className = "acc-title";
  title.textContent = "Mon compte";

  header.append(backBtn, title);

  // Main
  const main = document.createElement("main");
  main.className = "acc-main";

  // Section profil
  const profil = buildSection("Profil");
  const avatar = document.createElement("div");
  avatar.className = "acc-avatar";
  avatar.textContent = (user.name || user.email).slice(0, 1).toUpperCase();

  const profilInfo = document.createElement("div");
  profilInfo.className = "acc-profil-info";

  const emailEl = document.createElement("p");
  emailEl.className = "acc-email";
  emailEl.textContent = user.email;

  const nameForm = document.createElement("form");
  nameForm.className = "acc-name-form";

  const nameLabel = document.createElement("label");
  nameLabel.htmlFor = "acc-name-input";
  nameLabel.className = "acc-label";
  nameLabel.textContent = "Nom affiché";

  const nameInput = document.createElement("input");
  nameInput.type = "text";
  nameInput.id = "acc-name-input";
  nameInput.className = "acc-input";
  nameInput.value = user.name;
  nameInput.placeholder = "Votre nom";
  nameInput.maxLength = 100;

  const saveNameBtn = document.createElement("button");
  saveNameBtn.type = "submit";
  saveNameBtn.className = "acc-btn acc-btn--primary";
  saveNameBtn.textContent = "Enregistrer";

  const nameStatus = document.createElement("span");
  nameStatus.className = "acc-status";
  nameStatus.setAttribute("aria-live", "polite");

  nameForm.append(nameLabel, nameInput, saveNameBtn, nameStatus);
  nameForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = nameInput.value.trim();
    saveNameBtn.disabled = true;
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      nameStatus.textContent = res.ok ? "Enregistré ✓" : "Erreur, réessayez.";
    } catch {
      nameStatus.textContent = "Erreur réseau.";
    }
    saveNameBtn.disabled = false;
    setTimeout(() => { nameStatus.textContent = ""; }, 3000);
  });

  const memberSince = document.createElement("p");
  memberSince.className = "acc-since";
  memberSince.textContent = `Membre depuis le ${formatDate(new Date(user.created_at).toISOString())}`;

  profilInfo.append(emailEl, nameForm, memberSince);
  profil.content.append(avatar, profilInfo);

  // Section sessions
  const sessionsSection = buildSection("Sessions actives");
  const sessionsList = document.createElement("div");
  sessionsList.className = "acc-sessions";
  sessionsList.textContent = "Chargement…";
  sessionsSection.content.append(sessionsList);

  void (async () => {
    try {
      const res = await fetch("/api/auth/export");
      if (!res.ok) throw new Error();
      const data = (await res.json()) as { active_sessions: SessionRow[] };
      sessionsList.innerHTML = "";
      if (!data.active_sessions.length) {
        sessionsList.textContent = "Aucune session active.";
        return;
      }
      for (const s of data.active_sessions) {
        const row = document.createElement("div");
        row.className = "acc-session-row";

        const info = document.createElement("div");
        info.className = "acc-session-info";

        const device = document.createElement("span");
        device.className = "acc-session-device";
        device.textContent = uaShort(s.user_agent);

        const meta = document.createElement("span");
        meta.className = "acc-session-meta";
        meta.textContent = `Dernière activité ${formatDate(s.last_seen_at)} · ${s.ip || "IP inconnue"}`;

        info.append(device, meta);

        const revokeBtn = document.createElement("button");
        revokeBtn.type = "button";
        revokeBtn.className = "acc-btn acc-btn--danger-sm";
        revokeBtn.textContent = "Révoquer";
        revokeBtn.addEventListener("click", async () => {
          revokeBtn.disabled = true;
          try {
            await fetch(`/api/auth/session/${s.id}`, { method: "DELETE" });
            row.remove();
          } catch {
            revokeBtn.disabled = false;
          }
        });

        row.append(info, revokeBtn);
        sessionsList.append(row);
      }
    } catch {
      sessionsList.textContent = "Impossible de charger les sessions.";
    }
  })();

  // Section données / RGPD
  const dataSection = buildSection("Mes données");

  const exportBtn = document.createElement("button");
  exportBtn.type = "button";
  exportBtn.className = "acc-btn acc-btn--secondary";
  exportBtn.textContent = "Exporter mes données";
  exportBtn.addEventListener("click", () => {
    window.location.href = "/api/auth/export";
  });

  const logoutBtn = document.createElement("button");
  logoutBtn.type = "button";
  logoutBtn.className = "acc-btn acc-btn--secondary";
  logoutBtn.textContent = "Se déconnecter";
  logoutBtn.addEventListener("click", async () => {
    logoutBtn.disabled = true;
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    onLogout();
  });

  const deleteZone = document.createElement("div");
  deleteZone.className = "acc-delete-zone";

  const deleteTitle = document.createElement("p");
  deleteTitle.className = "acc-delete-title";
  deleteTitle.textContent = "Zone dangereuse";

  const deleteBtn = document.createElement("button");
  deleteBtn.type = "button";
  deleteBtn.className = "acc-btn acc-btn--danger";
  deleteBtn.textContent = "Supprimer mon compte";

  let confirming = false;
  deleteBtn.addEventListener("click", async () => {
    if (!confirming) {
      confirming = true;
      deleteBtn.textContent = "Confirmer la suppression ?";
      deleteBtn.className = "acc-btn acc-btn--danger-confirm";
      return;
    }
    deleteBtn.disabled = true;
    try {
      const res = await fetch("/api/auth/delete", { method: "POST" });
      if (res.ok) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "cutova-data-deleted.json";
        a.click();
        URL.revokeObjectURL(url);
        onLogout();
      }
    } catch {
      deleteBtn.disabled = false;
      deleteBtn.textContent = "Supprimer mon compte";
      confirming = false;
    }
  });

  deleteZone.append(deleteTitle, deleteBtn);
  dataSection.content.append(exportBtn, logoutBtn, deleteZone);

  main.append(profil.section, sessionsSection.section, dataSection.section);
  page.append(header, main);
  return page;
}

function buildSection(title: string): { section: HTMLElement; content: HTMLElement } {
  const section = document.createElement("section");
  section.className = "acc-section";

  const h2 = document.createElement("h2");
  h2.className = "acc-section-title";
  h2.textContent = title;

  const content = document.createElement("div");
  content.className = "acc-section-content";

  section.append(h2, content);
  return { section, content };
}

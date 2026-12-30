import { api, ApiError, me } from "../../core/cloud/api.ts";
import { isFrench, tr } from "../../i18n/tr.ts";
import { button } from "../editors/studio.ts";
import { icon } from "../editors/icons.ts";
import { h } from "../dom.ts";
import { modal, needPlus, RETURN_HASH, signIn } from "./account.ts";
import { safeData } from "./safe-data.ts";
import "./cloud.css";

/** `app:` suivi de l'outil : projet fait avec les outils actuels du site. Les autres viennent des anciens éditeurs. */
export type Kind = "design" | "cv" | "letter" | "invoice" | "doc" | `app:${string}`;
interface Info { id: string; kind: Kind; title: string; version: number; updated: number; role: "owner" | "edit" | "view"; upgrade: boolean; owner: string; by: string; editor: string | null; signedIn?: boolean }

export interface ProjectOptions<T> {
  kind: Kind;
  title: () => string;
  /** Contenu à envoyer, prêt pour JSON. */
  read: () => T | Promise<T>;
  /** Contenu reçu, déjà nettoyé : à afficher. */
  write: (data: T) => void | Promise<void>;
  readonly: (on: boolean) => void;
  /** Nom du projet dans l'adresse (« p » par défaut) et lettre du lien de partage (« s » par défaut). */
  param?: string;
  hash?: string;
  /** Le projet demandé n'a pas pu s'ouvrir. */
  failed?: () => void;
}

export interface ProjectBar {
  nodes: HTMLElement[];
  /** Message au-dessus de la page (lecture seule, quelqu'un modifie…). */
  banner: HTMLElement;
  /** À appeler dès la première frappe : la page sait qu'il reste quelque chose à enregistrer. */
  touch: () => void;
  /** À appeler quand une modification est terminée. */
  changed: () => void;
  readonly remote: boolean;
  /** Un projet en ligne est en train de s'ouvrir. */
  readonly opening: boolean;
}

const time = (ms: number) => new Date(ms).toLocaleString(isFrench ? "fr-FR" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const SAVE_AFTER = 1500;
const LOOK_EVERY = 4000;

/**
 * Enregistrement en ligne et partage, communs à tous les éditeurs. Rien ne part tant que la personne n'a pas cliqué sur
 * « Enregistrer en ligne » ou « Partager » : avant, le projet vit sur l'appareil.
 */
export function projectBar<T extends object>(o: ProjectOptions<T>): ProjectBar {
  const { param = "p", hash = "s" } = o;
  const params = new URLSearchParams(location.search);
  // Le jeton est après « # » : il n'est envoyé ni au serveur du site, ni dans l'adresse d'origine d'un lien.
  let kept = "";
  try { kept = sessionStorage.getItem(RETURN_HASH) ?? ""; sessionStorage.removeItem(RETURN_HASH); } catch { /* stockage fermé */ }
  if (!location.hash && kept.startsWith(`${location.pathname}#${hash}=`)) history.replaceState(null, "", location.pathname + location.search + kept.slice(location.pathname.length));
  const token = new RegExp(`^#${hash}=([\\w-]{20,100})$`).exec(location.hash)?.[1];
  const wanted = params.get(param);
  let info: Info | null = null;
  let opening = !!(token || wanted);
  let dirty = false;
  let saving = false;
  let timer = 0;
  let edits = 0;
  let shown = "";
  /** Dernier contenu enregistré ou reçu : un contenu identique ne repart pas. */
  let known = "";
  let editable = true;

  const banner = h("div.cl-banner", { hidden: true, role: "status" });
  const saveButton = button(tr("Enregistrer en ligne", "Save online"), "cloud-arrow-up", { text: true, cls: "cl-save", onclick: () => void saveOnline() });
  const shareButton = button(tr("Partager", "Share"), "share-network", { text: true, cls: "st-soft cl-share", onclick: () => void share() });
  const nodes = [saveButton, shareButton];

  const canEdit = () => !info || (info.role !== "view" && !info.editor);
  const state = (label: string, name: "cloud-check" | "cloud-arrow-up" | "cloud" | "warning-circle") => { saveButton.replaceChildren(icon(name) as unknown as Node, h("span", {}, label)); saveButton.title = label; saveButton.setAttribute("aria-label", label); };
  function show(): void {
    if (!info) return;
    saveButton.hidden = info.role === "view";
    if (!saving) state(dirty ? tr("À enregistrer", "Unsaved") : tr("Enregistré en ligne", "Saved online"), dirty ? "cloud-arrow-up" : "cloud-check");
    const parts: (Node | string)[] = [];
    if (info.editor && info.role !== "view") parts.push(tr(`${info.editor} modifie en ce moment. Vous voyez ses changements ; vous pourrez modifier dès que la page est libre.`, `${info.editor} is editing now. You see the changes; you can edit as soon as the page is free.`));
    else if (info.role === "view") {
      parts.push(tr(`Projet de ${info.owner}, en lecture.`, `Project by ${info.owner}, view only.`), info.editor ? tr(`${info.editor} modifie en ce moment.`, `${info.editor} is editing now.`) : "");
      if (info.upgrade) parts.push(button(tr("Modifier ce projet", "Edit this project"), "pencil-simple", { text: true, cls: "st-key", onclick: () => void upgrade() }));
      if (info.signedIn === false) parts.push(button(tr("Commenter", "Comment"), "chat-circle", { text: true, cls: "st-soft", onclick: () => void signIn(tr("Connectez-vous pour laisser un commentaire. C'est gratuit.", "Sign in to leave a comment. It is free.")).then((ok) => { if (ok) location.reload(); }) }));
    } else if (info.by && info.by !== info.owner && info.role === "owner") parts.push(tr(`Dernière modification : ${info.by}, ${time(info.updated)}.`, `Last change: ${info.by}, ${time(info.updated)}.`));
    const now = parts.map((x) => (typeof x === "string" ? x : x.textContent)).join(" ");
    // Pas de réécriture si rien n'a changé : un lecteur d'écran ne répète pas, un bouton garde le focus.
    if (now !== shown) banner.replaceChildren(...parts.flatMap((x) => (typeof x === "string" ? (x ? [h("span", {}, x)] : []) : [x])));
    shown = now;
    banner.hidden = !now.trim();
    if (canEdit() !== editable) { editable = canEdit(); o.readonly(!editable); }
  }

  /* ── Lire ──────────────────────────────────────────────────────────── */
  const post = <R>(path: string) => api<R>(path, { method: "POST", body: { token } });
  const viaLink = () => !!token && info?.signedIn !== true;
  const fetchInfo = () => (info && !viaLink() ? api<Info>(`/projects/${info.id}`) : token ? post<Info>("/shared") : api<Info>(`/projects/${encodeURIComponent(wanted ?? info!.id)}`));
  async function load(next: Info): Promise<void> {
    const raw = await (token && next.signedIn === false ? post<unknown>("/shared/content") : api<unknown>(`/projects/${next.id}/content`));
    info = next;
    dirty = false;
    await o.write(safeData(raw) as T);
    known = JSON.stringify(await o.read()) + o.title();
    dirty = false;
    clearTimeout(timer);
    show();
  }
  async function open(): Promise<void> {
    try {
      const next = await fetchInfo();
      if (next.kind !== o.kind) throw new ApiError(404, "not_found");
      await load(next);
    } catch (error) {
      const { code } = error as ApiError;
      if (code === "sign_in_to_open" || code === "unauthenticated") {
        if (await signIn(code === "sign_in_to_open" ? tr("Ce projet est réservé à une adresse e-mail. Connectez-vous avec elle.", "This project is reserved for one email address. Sign in with it.") : tr("Connectez-vous pour ouvrir ce projet.", "Sign in to open this project."))) { await open(); return; }
      }
      banner.hidden = false;
      shown = banner.textContent = code === "wrong_account" ? tr("Ce projet est réservé à une autre adresse e-mail que celle de votre compte.", "This project is reserved for a different email address than your account's.")
        : code === "not_found" ? tr("Ce projet n'existe plus, ou son partage a été arrêté.", "This project no longer exists, or sharing was stopped.")
          : tr("Le projet n'a pas pu s'ouvrir. Vérifiez votre connexion, puis rechargez la page.", "The project could not open. Check your connection, then reload the page.");
      o.failed?.();
    }
    opening = false;
  }

  /** Regarde régulièrement si quelqu'un d'autre a modifié le projet. */
  async function look(): Promise<void> {
    if (!info || saving || document.visibilityState !== "visible") return;
    try {
      const next = await fetchInfo();
      if (saving) return;
      const newer = next.version !== info.version;
      if (newer && !dirty) { await load(next); return; }
      info = { ...next, version: newer ? info.version : next.version };
      if (newer && dirty) await conflict(next);
      show();
    } catch (error) {
      if ((error as ApiError).status === 404) { banner.hidden = false; shown = banner.textContent = tr("Le partage de ce projet a été arrêté.", "Sharing of this project was stopped."); clearInterval(looker); editable = false; o.readonly(true); }
    }
  }
  const looker = window.setInterval(() => void look(), LOOK_EVERY);

  /* ── Enregistrer ───────────────────────────────────────────────────── */
  const head = () => `?version=${info!.version}`;
  async function put(): Promise<void> {
    if (!info || saving || !canEdit()) return;
    saving = true;
    const mark = edits;
    state(tr("Enregistrement…", "Saving…"), "cloud");
    try {
      const { version } = await send(`/projects/${info.id}${head()}`, "PUT");
      info.version = version;
      dirty = edits !== mark;
    } catch (error) {
      const e = error as ApiError;
      if (e.status === 409 || e.status === 423) { saving = false; await look(); return; }
      if (e.code === "plan_required") void upgrade();
      banner.hidden = false;
      shown = banner.textContent = e.code === "storage_full" ? tr("Votre espace en ligne est plein. Supprimez un ancien projet pour continuer.", "Your online space is full. Delete an old project to continue.")
        : e.code === "too_large" ? tr("Ce projet est trop lourd pour être enregistré en ligne. Retirez quelques images.", "This project is too heavy to save online. Remove a few images.")
          : tr("Pas enregistré en ligne. Nouvel essai dans quelques secondes ; gardez cette page ouverte.", "Not saved online. Trying again in a few seconds; keep this page open.");
      saving = false;
      state(tr("Pas enregistré", "Not saved"), "warning-circle");
      if (e.status === 0 || e.status >= 500) { clearTimeout(timer); timer = window.setTimeout(() => void put(), 8000); }
      return;
    }
    saving = false;
    show();
    if (dirty) schedule();
  }
  async function send(path: string, method: string): Promise<{ id: string; version: number }> {
    const raw = JSON.stringify(await o.read());
    const now = raw + o.title();
    if (method === "PUT" && now === known) return { id: info!.id, version: info!.version };
    const res = await fetch(`/api${path}`, { method, credentials: "same-origin", headers: { "Content-Type": "application/json", "X-Cutova": "1", "X-Title": encodeURIComponent(o.title().slice(0, 120)) }, body: raw }).catch(() => { throw new ApiError(0, "offline"); });
    const isJson = res.headers.get("Content-Type")?.includes("json");
    const data = isJson ? await res.json() : {};
    if (!res.ok) throw new ApiError(res.status, String(data.error ?? "server"), data);
    if (!isJson) throw new ApiError(503, "no_server");
    known = now;
    return data;
  }
  function schedule(): void { clearTimeout(timer); timer = window.setTimeout(() => void put(), SAVE_AFTER); }

  async function conflict(next: Info): Promise<void> {
    const keep = await modal<"mine" | "theirs">(tr("Deux versions", "Two versions"), (done) => [
      h("h2", {}, tr(`${next.by || tr("Quelqu'un", "Someone")} a modifié ce projet en même temps`, `${next.by || "Someone"} changed this project at the same time`)),
      h("p", {}, tr("Choisissez la version à garder. L'autre reste dans l'historique.", "Choose the version to keep. The other one stays in the history.")),
      h("div.cl-row", {}, h("button.btn.btn-primary", { type: "button", onclick: () => done("mine") }, tr("Garder la mienne", "Keep mine")), h("button.btn.btn-secondary", { type: "button", onclick: () => done("theirs") }, tr("Prendre l'autre", "Take the other"))),
    ], "mine");
    if (keep === "theirs") { await load(next); return; }
    info!.version = next.version;
    schedule();
  }

  /** Premier enregistrement en ligne ; vrai si le projet est en ligne à la fin. */
  async function saveOnline(): Promise<boolean> {
    if (info) { if (dirty) { clearTimeout(timer); await put(); } return true; }
    if (!(await signIn(tr("Un compte gratuit garde vos projets et permet de les partager.", "A free account keeps your projects and lets you share them.")))) return false;
    saving = true;
    state(tr("Enregistrement…", "Saving…"), "cloud");
    try {
      const { id, version } = await send(`/projects?kind=${o.kind}`, "POST");
      const account = await me();
      info = { id, kind: o.kind, title: o.title(), version, updated: Date.now(), role: "owner", upgrade: false, owner: account?.name ?? "", by: "", editor: null };
      dirty = false;
      const url = new URL(location.href);
      url.searchParams.set(param, id);
      for (const k of ["doc", "template", "open"]) url.searchParams.delete(k);
      history.replaceState(null, "", url);
      return true;
    } catch (error) {
      const { code } = error as ApiError;
      state(tr("Enregistrer en ligne", "Save online"), "cloud-arrow-up");
      banner.hidden = false;
      shown = banner.textContent = code === "storage_full" ? tr("Votre espace en ligne est plein. Supprimez un ancien projet dans « Mon compte ».", "Your online space is full. Delete an old project in “My account”.") : code === "too_large" ? tr("Ce projet est trop lourd pour être enregistré en ligne.", "This project is too heavy to save online.") : tr("L'enregistrement en ligne n'est pas disponible pour l'instant. Votre projet reste sur cet appareil.", "Online saving is not available right now. Your project stays on this device.");
      return false;
    } finally { saving = false; show(); }
  }

  /** La personne invitée veut modifier : on vérifie d'abord si sa formule le permet déjà. */
  async function upgrade(): Promise<void> {
    if (!(await signIn(tr("Connectez-vous pour modifier ce projet.", "Sign in to edit this project.")))) return;
    if ((await me(true))?.plan !== "plus") await needPlus(tr(`${info?.owner} vous a donné le droit de modifier ce projet. La modification à plusieurs fait partie du Pass Cutova ; la lecture et les commentaires restent gratuits.`, `${info?.owner} gave you the right to edit this project. Editing together is part of the Cutova Pass; viewing and commenting stay free.`));
    await look();
  }

  /* ── Partager ──────────────────────────────────────────────────────── */
  async function share(): Promise<void> {
    if (!(await saveOnline())) return;
    const owner = info!.role === "owner";
    const { shareDialog } = await import("./share-dialog.ts");
    await shareDialog({ id: info!.id, hash, owner, signedIn: info!.signedIn !== false, restore: owner || info!.role === "edit" ? async (version) => { await o.write(safeData(await api(`/projects/${info!.id}/versions/${version}`)) as T); api_.changed(); } : null });
  }

  addEventListener("beforeunload", (e) => { if (info && dirty) e.preventDefault(); });
  if (opening) { banner.hidden = false; shown = banner.textContent = tr("Ouverture du projet…", "Opening the project…"); setTimeout(() => void open()); }

  const api_: ProjectBar = {
    nodes, banner,
    touch() { edits++; if (!info || !canEdit() || opening) return; dirty = true; if (!saving) state(tr("À enregistrer", "Unsaved"), "cloud-arrow-up"); },
    changed() { this.touch(); if (dirty) schedule(); },
    get remote() { return !!info || opening; },
    get opening() { return opening; },
  };
  return api_;
}

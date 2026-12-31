import { classicPath, HOME, toolById, type Lang } from "../../catalog.ts";
import { api, me, type Account, type ApiError } from "../../core/cloud/api.ts";
import { projectTarget } from "../../core/prefs.ts";
import { pageAt, pageUrl } from "../../front/compte-pages.js";
import { h } from "../dom.ts";
import { tr, isFrench } from "../../i18n/tr.ts";
import { choisir, choix } from "../../front/suivi.js";
import { imgSrc, nm, SUIVI, tool as current, url } from "../../front/views.js";
import { linkToken, signInForm } from "./account.ts";
import { welcome } from "./welcome.ts";
import { localCard, localProjects } from "./local-projects.ts";
import type { Kind } from "./project-bar.ts";
import { day, mb } from "./format.ts";
import { mountSettings } from "./settings.ts";
import "./cloud.css";

interface Project { id: string; kind: Kind; title: string; updated: number; size: number; owner: string }

const lang: Lang = isFrench ? "fr" : "en";
const TOOL: Record<string, string> = { design: "poster", cv: "cv", letter: "letter", invoice: "invoice", doc: "document" };
/** Projets faits avec les anciens éditeurs et gardés sur cet appareil. Rien à montrer : pas de section. */
function onDevice(): HTMLElement {
  const zone = h("section.ac-local", { id: "projets", hidden: true });
  const draw = async () => {
    const items = await localProjects(lang);
    const card = (p: (typeof items)[number]) => localCard(p, lang, h("div.lp-do", {}, h("small", {}, day(p.updated)), h("button", { type: "button", aria: { label: `${tr("Supprimer", "Delete")} ${p.name}` }, onclick: () => { if (confirm(tr(`Supprimer « ${p.name} » de cet appareil ?`, `Delete “${p.name}” from this device?`))) void p.erase().then(draw); } }, tr("Supprimer", "Delete"))));
    zone.hidden = !items.length;
    zone.replaceChildren(h("h2", {}, tr("Mes anciens projets sur cet appareil", "My earlier projects on this device")), h("div.h-recent", {}, h("ul", {}, ...items.map(card))));
  };
  void draw();
  return zone;
}

const L = isFrench ? 0 : 1;
/** Mur de créations à côté du formulaire : des modèles du site, dans la langue de la page. */
const WALL = [["affiche-trail", "cv-5", "affiche-marche", "affiche-cine"], ["affiche-jazz", "carte-cafe", "affiche-expo", "affiche-concert"], ["affiche-marche", "affiche-panier", "carte-parvis", "affiche-cine"]];
/** Image d'exemple des anciens éditeurs. */
const PICTURE: Record<string, string> = { design: "poster-maker", cv: "resume-builder", letter: "cover-letter", invoice: "invoice-generator", doc: "write-document", video: "video-editor" };

/** Ce qui doit être dit après une action, sur la page redessinée. */
let told = "";

export async function mountAccount(root: HTMLElement): Promise<void> {
  const query = new URLSearchParams(location.search);
  // Anciennes adresses : retour de paiement, et onglet « Réglages ».
  if (query.get("plus") && !pageAt(location.pathname)) { location.replace(`${pageUrl("plan", L)}?plus=${query.get("plus")}`); return; }
  // « Prendre le Pass », depuis la page Tarifs.
  if (query.get("vue") === "pass") { location.replace(pageUrl("plan", L)); return; }
  if (query.get("vue") === "reglages") { location.replace(pageUrl("access", L)); return; }
  const link = linkToken();
  let account = await me();
  if (link?.mode === "reset") { signedOut(root, { start: "reset", token: link.token, email: link.email }); return; }
  if (link?.mode === "confirm" || link?.mode === "email") {
    const prove = () => (link.mode === "email" ? confirmChange(link.token) : confirmAddress(link.token));
    if (!account) { signedOut(root, { start: "login", email: link.email, lead: tr("Connectez-vous pour confirmer votre adresse.", "Sign in to confirm your address.") }, prove); return; }
    await prove();
    account = await me(true);
  }
  const page = pageAt(location.pathname);
  // L'accessibilité se règle aussi sans compte.
  if (page === "access" || (page && account)) { mountSettings(root, page, account, told); told = ""; return; }
  if (!account) {
    // Sans compte, ce qui a été fait sur cet appareil reste visible ici.
    const made = page || query.has("mode") || query.has("google") ? [] : await deviceCreations();
    if (made.length) { creations(root, null, [], made); return; }
    const lead = query.get("google") === "off" ? tr("Google n'est plus relié à ce compte. Entrez avec votre mot de passe.", "Google is no longer linked to this account. Use your password.") : undefined;
    signedOut(root, { start: query.get("mode") === "login" || page ? "login" : "signup", lead });
    return;
  }
  if (query.has("mode")) history.replaceState(null, "", location.pathname);
  const [{ projects }, devices] = await Promise.all([api<{ projects: Project[] }>("/projects"), deviceCreations()]);
  creations(root, account, projects, devices);
  void welcome();
}

async function confirmChange(token: string): Promise<void> {
  try {
    const { email } = await api<{ email: string }>("/auth/email", { method: "POST", body: { action: "confirm", token } });
    told = tr(`Votre adresse est maintenant ${email}. Vos autres appareils sont déconnectés.`, `Your address is now ${email}. Your other devices are signed out.`);
  } catch (e) {
    const { code } = e as ApiError;
    told = code === "exists" ? tr("Un autre compte utilise déjà cette adresse.", "Another account already uses this address.") : code === "expired" ? tr("Ce lien ne marche plus. Refaites la demande dans « Mon profil ».", "This link no longer works. Ask again in “My profile”.") : tr("Le changement n'a pas marché. Réessayez dans un instant.", "The change did not work. Try again in a moment.");
  }
}

async function confirmAddress(token: string): Promise<void> {
  try {
    await api("/auth/confirm", { method: "POST", body: { token } });
    told = tr("Votre adresse est confirmée.", "Your address is confirmed.");
  } catch (e) {
    told = (e as ApiError).code === "expired" ? tr("Ce lien ne marche plus. Demandez-en un nouveau dans « Mon profil ».", "This link no longer works. Ask for a new one in “My profile”.") : tr("La confirmation n'a pas marché. Réessayez dans un instant.", "Confirming did not work. Try again in a moment.");
  }
}

function signedOut(root: HTMLElement, options: { start: "login" | "signup" | "reset"; token?: string; email?: string; lead?: string }, prove?: () => Promise<void>): void {
  // La page est rechargée une fois connecté : l'en-tête montre alors le compte. La confirmation doit d'abord dire son résultat.
  const done = () => { if (prove) void prove().then(() => me(true)).then(() => mountAccount(root)); else { history.replaceState(null, "", location.pathname); location.reload(); } };
  const wall = h("div.ac-wall", { aria: { hidden: "true" } }, h("div", {}, ...WALL.map((column) => h("div", {}, ...column.map((n) => h("img", { src: `/app/modeles/${lang}/${n}.webp`, alt: "", decoding: "async" }))))));
  root.replaceChildren(h("div.ac-split", {}, h("div.ac-side", {}, h("div", {}, signInForm(done, { page: true, ...options }), h("a.cl-text.ac-free", { href: pageUrl("access", L) }, tr("Affichage et accessibilité, sans compte", "Display and accessibility, no account")))), wall), h("div.ac", {}, onDevice()));
}

interface Creation { id: string; k: string; name: string; date: number; thumb?: string | null }
/** Créations des outils actuels gardées sur cet appareil. */
const deviceCreations = (): Promise<Creation[]> => import("../../front/core.js").then((c) => c.lab.all()).catch(() => []);

function creations(root: HTMLElement, account: Account | null, projects: Project[], devices: Creation[]): void {
  const redo = () => { void me(true); void mountAccount(root); };
  const note = h("p.cl-note", { role: "status" }, told);
  told = "";
  const failed = () => { note.textContent = tr("Cela n'a pas marché. Réessayez dans un instant.", "That did not work. Try again in a moment."); };
  const tile = (href: string, picture: string, title: string, about: string, act: HTMLElement) => h("li", {}, h("a", { href, target: projectTarget() }, h("span.ac-shot", {}, h("img", { src: picture, alt: "", loading: "lazy", decoding: "async" })), h("strong", {}, title || tr("Sans titre", "Untitled")), h("small", {}, about)), act);

  const online = (p: Project) => {
    const slug = p.kind.startsWith("app:") ? p.kind.slice(4) : "";
    const now = slug ? current(slug) : undefined;
    const address = now ? `${url(now, L)}?online=${encodeURIComponent(p.id)}` : `${classicPath(toolById(TOOL[p.kind]) ?? toolById("cv"), lang)}?p=${encodeURIComponent(p.id)}`;
    const remove = h("button", { type: "button", aria: { label: `${p.owner ? tr("Quitter", "Leave") : tr("Supprimer", "Delete")} ${p.title}` }, onclick: () => { const q = p.owner ? tr(`Quitter « ${p.title} » ?`, `Leave “${p.title}”?`) : tr(`Supprimer « ${p.title} » pour de bon ? Les personnes invitées n'y auront plus accès.`, `Delete “${p.title}” for good? People you invited will lose access.`); if (confirm(q)) void api(`/projects/${p.id}`, { method: "DELETE" }).then(redo, failed); } }, p.owner ? tr("Quitter", "Leave") : tr("Supprimer", "Delete"));
    return { date: p.updated, sort: /resume-builder|^cv$/.test(slug || p.kind) ? "cv" : /cover-letter|^letter$/.test(slug || p.kind) ? "lettre" : "", node: tile(address, imgSrc(now ? slug : PICTURE[p.kind] ?? "resume-builder", L), p.title, `${now ? `${nm(now, L)}, ` : ""}${p.owner ? `${tr("partagé par", "shared by")} ${p.owner}, ` : ""}${day(p.updated)}`, remove) };
  };
  const local = (d: Creation) => {
    const now = current(d.k);
    if (!now) return null;
    const remove = h("button", { type: "button", aria: { label: `${tr("Supprimer", "Delete")} ${d.name}` }, onclick: () => { if (confirm(tr(`Supprimer « ${d.name} » de cet appareil ?`, `Delete “${d.name}” from this device?`))) void import("../../front/core.js").then((c) => c.lab.del(d.id)).then(redo, failed); } }, tr("Supprimer", "Delete"));
    return { date: d.date, sort: d.k === "resume-builder" ? "cv" : d.k === "cover-letter" ? "lettre" : "", node: tile(`${url(now, L)}?open=${encodeURIComponent(d.id)}`, d.thumb || imgSrc(d.k, L), d.name, `${nm(now, L)}, ${tr("sur cet appareil", "on this device")}`, remove) };
  };
  const tiles = [...projects.map(online), ...devices.map(local).filter((x) => x !== null)].sort((a, b) => b.date - a.date);
  const row = (list: typeof tiles) => h("ul.ac-projects", {}, ...list.map((x) => x.node));
  // Les CV et les lettres d'abord, chacun dans sa partie. Rien de tout cela : une seule liste, sans titre.
  const groups = ([["cv", tr("CV", "Resumes")], ["lettre", tr("Lettres de motivation", "Cover letters")], ["", tr("Autres créations", "Other creations")]] as const).map(([key, name]) => ({ name, list: tiles.filter((x) => x.sort === key) })).filter((g) => g.list.length);
  const sorted = tiles.some((x) => x.sort) ? groups.map((g) => h("section.ac-group", {}, h("h2", {}, g.name, h("span", {}, String(g.list.length))), row(g.list))) : tiles.length ? [row(tiles)] : [];
  const room = () => {
    if (!account) return h("div.ac-keep", {}, h("p.cl-note", {}, tr("Gardés sur cet appareil.", "Kept on this device.")), h("a.cl-text", { href: "?mode=signup" }, tr("Créer un compte pour les garder en ligne", "Create an account to keep them online")));
    const meter = h("i");
    meter.style.width = `${Math.min(100, (account.used / account.quota) * 100)}%`;
    return h("div.ac-room", {}, h("div.ac-meter", { aria: { hidden: "true" } }, meter), h("p.cl-note", {}, tr(`${mb(account.used)} utilisés sur ${mb(account.quota)}`, `${mb(account.used)} used of ${mb(account.quota)}`)));
  };
  root.replaceChildren(h("div.ac.ac-made", {},
    h("div.ac-top", {}, h("h1", {}, tr("Mes projets", "My projects")), room()),
    note,
    ...(sorted.length ? sorted : [h("div.ac-empty", {}, h("p", {}, tr("Rien ici pour l'instant. Vos prochaines créations apparaîtront ici.", "Nothing here yet. Your next creations will show up here.")), h("a.btn.btn-primary", { href: `${HOME[lang]}#outils` }, tr("Choisir un outil", "Choose a tool")))]),
    // Suivi refusé la première fois : on peut changer d'avis ici, sans qu'il soit reproposé.
    ...(choix() === false ? [h("button.cl-text.ac-track", { type: "button", onclick: () => { choisir([]); location.assign(SUIVI[L]); } }, tr("Suivre mes candidatures", "Track my applications"))] : []),
    onDevice()));
}

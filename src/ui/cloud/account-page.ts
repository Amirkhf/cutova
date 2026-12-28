import { classicPath, HOME, toolById, type Lang } from "../../catalog.ts";
import { api, me, type Account } from "../../core/cloud/api.ts";
import { h, saveFile } from "../dom.ts";
import { tr, isFrench } from "../../i18n/tr.ts";
import { nm, tool as current, url } from "../../front/views.js";
import { goToPayment, modal, plusBox, signInForm } from "./account.ts";
import { localCard, localProjects } from "./local-projects.ts";
import type { Kind } from "./project-bar.ts";
import "./cloud.css";

interface Project { id: string; kind: Kind; title: string; updated: number; size: number; owner: string }
interface Session { id: string; last_seen_at: string; user_agent: string }

const lang: Lang = isFrench ? "fr" : "en";
const TOOL: Record<string, string> = { design: "poster", cv: "cv", letter: "letter", invoice: "invoice", doc: "document" };
const mb = (bytes: number) => (bytes > 1e9 ? `${(bytes / 1024 ** 3).toFixed(1)} ${tr("Go", "GB")}` : `${Math.max(bytes ? 0.1 : 0, bytes / 1024 ** 2).toFixed(bytes > 1e7 ? 0 : 1)} ${tr("Mo", "MB")}`);
const day = (value: string | number) => new Date(value).toLocaleDateString(isFrench ? "fr-FR" : "en-GB", { day: "numeric", month: "long", year: "numeric" });
const device = (ua: string) => `${/iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : /Android/.test(ua) ? "Android" : /Mac/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : /Linux/.test(ua) ? "Linux" : tr("Appareil inconnu", "Unknown device")}, ${/Firefox/.test(ua) ? "Firefox" : /Edg/.test(ua) ? "Edge" : /Chrome/.test(ua) ? "Chrome" : /Safari/.test(ua) ? "Safari" : tr("navigateur inconnu", "unknown browser")}`;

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

const lab = `${HOME[lang]}#lab`;

export async function mountAccount(root: HTMLElement): Promise<void> {
  const account = await me();
  if (!account) { signedOut(root); return; }
  // Arrivée depuis le Labo (« Créer un compte », « Se connecter ») : on y retourne.
  if (new URLSearchParams(location.search).has("mode")) { location.replace(lab); return; }
  const [{ projects }, { active_sessions }] = await Promise.all([api<{ projects: Project[] }>("/projects"), api<{ active_sessions: Session[] }>("/auth/export")]);
  signedIn(root, account, projects, active_sessions);
}

function signedOut(root: HTMLElement): void {
  root.replaceChildren(h("div.ac-in", {}, h("h1", {}, tr("Votre compte", "Your account")), h("p", {}, tr("Il ouvre votre Labo, où vos créations vous attendent.", "It opens your lab, where your creations are waiting.")), signInForm(() => location.assign(lab))), h("div.ac", {}, onDevice()));
}

function signedIn(root: HTMLElement, account: Account, projects: Project[], sessions: Session[]): void {
  const redo = () => { void me(true); void mountAccount(root); };
  const note = h("p.cl-note", { role: "status" });
  const failed = () => { note.textContent = tr("Cela n'a pas marché. Réessayez dans un instant.", "That did not work. Try again in a moment."); };

  const card = (p: Project) => {
    const L = isFrench ? 0 : 1;
    const now = p.kind.startsWith("app:") ? current(p.kind.slice(4)) : undefined;
    const address = now ? `${url(now, L)}?online=${encodeURIComponent(p.id)}` : `${classicPath(toolById(TOOL[p.kind]) ?? toolById("cv"), lang)}?p=${encodeURIComponent(p.id)}`;
    const remove = h("button", { type: "button", onclick: () => { const q = p.owner ? tr(`Quitter « ${p.title} » ?`, `Leave “${p.title}”?`) : tr(`Supprimer « ${p.title} » pour de bon ? Les personnes invitées n'y auront plus accès.`, `Delete “${p.title}” for good? People you invited will lose access.`); if (confirm(q)) void api(`/projects/${p.id}`, { method: "DELETE" }).then(redo, failed); } }, p.owner ? tr("Quitter", "Leave") : tr("Supprimer", "Delete"));
    return h("li", {}, h("a", { href: address }, h("strong", {}, p.title || tr("Sans titre", "Untitled")), h("small", {}, `${now ? `${nm(now, L)}, ` : ""}${p.owner ? `${tr("Partagé par", "Shared by")} ${p.owner}, ` : ""}${day(p.updated)}`)), remove);
  };
  const name = h("input", { value: account.name, maxLength: 100, aria: { label: tr("Votre nom", "Your name") }, autocomplete: "name" });

  async function erase(): Promise<void> {
    const sure = await modal<boolean>(tr("Supprimer mon compte", "Delete my account"), (done) => [h("h2", {}, tr("Supprimer votre compte ?", "Delete your account?")), h("p", {}, tr("Vos projets en ligne, vos partages et vos commentaires seront effacés tout de suite, sans retour possible. Un abonnement en cours est arrêté.", "Your online projects, shares and comments are erased right away and cannot be recovered. Any subscription is cancelled.")), h("div.cl-row", {}, h("button.btn.btn-secondary", { type: "button", onclick: () => done(false) }, tr("Garder mon compte", "Keep my account")), h("button.btn.btn-secondary.ac-danger", { type: "button", onclick: () => done(true) }, tr("Tout supprimer", "Delete everything")))], false);
    if (!sure) return;
    try { await api("/auth/delete", { method: "POST", body: {} }); location.assign(isFrench ? "/fr/" : "/"); } catch { failed(); }
  }

  root.replaceChildren(h("div.ac", {},
    h("div.ac-head", {}, h("div", {}, h("h1", {}, account.name ? tr(`Bonjour ${account.name}`, `Hello ${account.name}`) : tr("Mon compte", "My account")), h("p.cl-note", {}, account.email)), h("button.btn.btn-secondary", { type: "button", onclick: () => void api("/auth/logout", { method: "POST", body: {} }).then(() => location.assign(isFrench ? "/fr/" : "/"), failed) }, tr("Se déconnecter", "Sign out"))),
    note,
    new URLSearchParams(location.search).get("plus") === "ok" ? h("p.cl-banner", {}, account.plan === "plus" ? tr("Merci ! Cutova Plus est actif.", "Thank you! Cutova Plus is active.") : tr("Paiement reçu. L'activation prend quelques secondes : rechargez la page.", "Payment received. Activation takes a few seconds: reload the page.")) : null,
    h("p", {}, h("a.btn.btn-primary", { href: lab }, tr("Ouvrir mon Labo", "Open my lab"))),
    onDevice(),
    projects.length ? h("section", {}, h("h2", {}, tr("Mes projets en ligne", "My online projects")), h("ul.ac-projects", {}, ...projects.map(card)),
      h("div.ac-meter", { title: `${mb(account.used)} / ${mb(account.quota)}` }, (() => { const i = h("i" as "span"); i.style.width = `${Math.min(100, (account.used / account.quota) * 100)}%`; return i; })()), h("p.cl-note", {}, tr(`${mb(account.used)} utilisés sur ${mb(account.quota)}`, `${mb(account.used)} used of ${mb(account.quota)}`))) : null,
    h("div.ac-cols", {},
      account.plan === "free" && !projects.length ? null : h("section", {}, h("h2", {}, account.plan === "plus" ? "Cutova Plus" : tr("Formule gratuite", "Free plan")), account.plan === "plus" ? h("div", {}, h("p", {}, tr("Votre abonnement est actif.", "Your subscription is active.")), h("button.btn.btn-secondary", { type: "button", onclick: () => void goToPayment("portal").catch(failed) }, tr("Gérer ou arrêter", "Manage or cancel"))) : h("div", {}, h("p", {}, tr("Avec Cutova Plus :", "With Cutova Plus:")), plusBox(account))),
      h("section", {}, h("h2", {}, tr("Mon nom", "My name")), h("p.cl-note", {}, tr("Les personnes avec qui vous partagez le voient.", "People you share with can see it.")), h("form.ac-name", { onsubmit: (e: Event) => { e.preventDefault(); void api("/auth/me", { method: "PATCH", body: { name: name.value } }).then(redo, failed); } }, name, h("button.btn.btn-primary", { type: "submit" }, tr("Enregistrer", "Save")))),
      h("section", {}, h("h2", {}, tr("Appareils connectés", "Signed-in devices")), h("ul.cl-list", {}, ...sessions.map((s) => h("li", {}, h("span", {}, h("strong", {}, device(s.user_agent)), h("small", {}, day(s.last_seen_at))), h("button.ed-small", { type: "button", onclick: () => void api(`/auth/session/${s.id}`, { method: "DELETE" }).then(redo, failed) }, tr("Déconnecter", "Sign out")))))),
      h("section", {}, h("h2", {}, tr("Mes données", "My data")), h("p.cl-note", {}, tr("Récupérez tout ce que nous savons de vous, ou effacez tout.", "Get everything we know about you, or erase it all.")), h("div.ac-actions", {}, h("button.btn.btn-secondary", { type: "button", onclick: () => void api("/auth/export").then((d) => saveFile(JSON.stringify(d, null, 2), "cutova-data.json", "application/json"), failed) }, tr("Exporter", "Export")), h("button.btn.btn-secondary.ac-danger", { type: "button", onclick: () => void erase() }, tr("Supprimer mon compte", "Delete my account")))))));
}

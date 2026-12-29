import { ACCOUNT, classicPath, HOME, toolById, type Lang } from "../../catalog.ts";
import { api, me, type Account, type ApiError } from "../../core/cloud/api.ts";
import { accountKey, strength } from "../../core/password.ts";
import { h, saveFile } from "../dom.ts";
import { tr, isFrench } from "../../i18n/tr.ts";
import { imgSrc, nm, tool as current, url } from "../../front/views.js";
import { linkToken, modal, passwordField, plusBox, signInForm } from "./account.ts";
import { welcome } from "./welcome.ts";
import { localCard, localProjects } from "./local-projects.ts";
import type { Kind } from "./project-bar.ts";
import "./cloud.css";

interface Project { id: string; kind: Kind; title: string; updated: number; size: number; owner: string }
interface Session { id: string; last_seen_at: string; user_agent: string }

const lang: Lang = isFrench ? "fr" : "en";
const TOOL: Record<string, string> = { design: "poster", cv: "cv", letter: "letter", invoice: "invoice", doc: "document" };
const size = (n: number, unit: string) => `${n.toLocaleString(isFrench ? "fr-FR" : "en-GB", { maximumFractionDigits: n >= 10 ? 0 : 1 })} ${unit}`;
const mb = (bytes: number) => (bytes >= 1024 ** 3 ? size(bytes / 1024 ** 3, tr("Go", "GB")) : size(bytes && Math.max(0.1, bytes / 1024 ** 2), tr("Mo", "MB")));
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
const L = isFrench ? 0 : 1;
/** Mur de créations à côté du formulaire : des modèles du site, dans la langue de la page. */
const WALL = [["affiche-trail", "cv-5", "affiche-marche", "affiche-cine"], ["affiche-jazz", "carte-cafe", "affiche-expo", "affiche-concert"], ["affiche-marche", "affiche-panier", "carte-parvis", "affiche-cine"]];
/** Image d'exemple des anciens éditeurs. */
const PICTURE: Record<string, string> = { design: "poster-maker", cv: "resume-builder", letter: "cover-letter", invoice: "invoice-generator", doc: "write-document", video: "video-editor" };

/** Ce qui doit être dit après une action, sur la page redessinée. */
let told = "";
const asked = new URLSearchParams(location.search).get("vue");
let view = asked === "pass" ? "profile" : asked === "reglages" ? "settings" : "creations"; // « Prendre le Pass », ou page rouverte dans l'autre langue

export async function mountAccount(root: HTMLElement): Promise<void> {
  const link = linkToken();
  let account = await me();
  if (link?.mode === "reset") { signedOut(root, { start: "reset", token: link.token, email: link.email }); return; }
  if (link?.mode === "confirm") {
    if (!account) { signedOut(root, { start: "login", email: link.email, lead: tr("Connectez-vous pour confirmer votre adresse.", "Sign in to confirm your address.") }, link.token); return; }
    await confirmAddress(link.token);
    account = await me(true);
  }
  if (!account) { const start = new URLSearchParams(location.search).get("mode") === "login" ? "login" : "signup"; signedOut(root, { start }); return; }
  const query = new URLSearchParams(location.search);
  if (query.has("mode") || query.has("vue")) history.replaceState(null, "", location.pathname);
  if (query.get("plus") === "ok") view = "profile";
  const [{ projects }, { active_sessions }, devices] = await Promise.all([api<{ projects: Project[] }>("/projects"), api<{ active_sessions: Session[] }>("/auth/export"), deviceCreations()]);
  signedIn(root, account, projects, active_sessions, devices);
  void welcome(query.get("vue") === "pass");
}

async function confirmAddress(token: string): Promise<void> {
  try {
    await api("/auth/confirm", { method: "POST", body: { token } });
    told = tr("Votre adresse est confirmée.", "Your address is confirmed.");
  } catch (e) {
    told = (e as ApiError).code === "expired" ? tr("Ce lien ne marche plus. Demandez-en un nouveau dans « Profil et connexion ».", "This link no longer works. Ask for a new one in “Profile and sign-in”.") : tr("La confirmation n'a pas marché. Réessayez dans un instant.", "Confirming did not work. Try again in a moment.");
  }
}

function signedOut(root: HTMLElement, options: { start: "login" | "signup" | "reset"; token?: string; email?: string; lead?: string }, confirm = ""): void {
  // La page est rechargée une fois connecté : l'en-tête montre alors le compte. La confirmation doit d'abord dire son résultat.
  const done = () => { if (confirm) void confirmAddress(confirm).then(() => me(true)).then(() => mountAccount(root)); else { history.replaceState(null, "", location.pathname + (view === "profile" ? "?vue=pass" : "")); location.reload(); } };
  const wall = h("div.ac-wall", { aria: { hidden: "true" } }, h("div", {}, ...WALL.map((column) => h("div", {}, ...column.map((n) => h("img", { src: `/app/modeles/${lang}/${n}.webp`, alt: "", decoding: "async" }))))));
  root.replaceChildren(h("div.ac-split", {}, h("div.ac-side", {}, signInForm(done, { page: true, ...options })), wall), h("div.ac", {}, onDevice()));
}

interface Creation { id: string; k: string; name: string; date: number; thumb?: string | null }
/** Créations des outils actuels gardées sur cet appareil. */
const deviceCreations = (): Promise<Creation[]> => import("../../front/core.js").then((c) => c.lab.all()).catch(() => []);

function signedIn(root: HTMLElement, account: Account, projects: Project[], sessions: Session[], devices: Creation[]): void {
  const redo = () => { void me(true); void mountAccount(root); };
  const note = h("p.cl-note", { role: "status" }, told);
  told = "";
  const failed = () => { note.textContent = tr("Cela n'a pas marché. Réessayez dans un instant.", "That did not work. Try again in a moment."); };
  const tile = (href: string, picture: string, title: string, about: string, act: HTMLElement) => h("li", {}, h("a", { href }, h("span.ac-shot", {}, h("img", { src: picture, alt: "", loading: "lazy", decoding: "async" })), h("strong", {}, title || tr("Sans titre", "Untitled")), h("small", {}, about)), act);

  const online = (p: Project) => {
    const slug = p.kind.startsWith("app:") ? p.kind.slice(4) : "";
    const now = slug ? current(slug) : undefined;
    const address = now ? `${url(now, L)}?online=${encodeURIComponent(p.id)}` : `${classicPath(toolById(TOOL[p.kind]) ?? toolById("cv"), lang)}?p=${encodeURIComponent(p.id)}`;
    const remove = h("button", { type: "button", aria: { label: `${p.owner ? tr("Quitter", "Leave") : tr("Supprimer", "Delete")} ${p.title}` }, onclick: () => { const q = p.owner ? tr(`Quitter « ${p.title} » ?`, `Leave “${p.title}”?`) : tr(`Supprimer « ${p.title} » pour de bon ? Les personnes invitées n'y auront plus accès.`, `Delete “${p.title}” for good? People you invited will lose access.`); if (confirm(q)) void api(`/projects/${p.id}`, { method: "DELETE" }).then(redo, failed); } }, p.owner ? tr("Quitter", "Leave") : tr("Supprimer", "Delete"));
    return { date: p.updated, node: tile(address, imgSrc(now ? slug : PICTURE[p.kind] ?? "resume-builder", L), p.title, `${now ? `${nm(now, L)}, ` : ""}${p.owner ? `${tr("partagé par", "shared by")} ${p.owner}, ` : ""}${day(p.updated)}`, remove) };
  };
  const local = (d: Creation) => {
    const now = current(d.k);
    if (!now) return null;
    const remove = h("button", { type: "button", aria: { label: `${tr("Supprimer", "Delete")} ${d.name}` }, onclick: () => { if (confirm(tr(`Supprimer « ${d.name} » de cet appareil ?`, `Delete “${d.name}” from this device?`))) void import("../../front/core.js").then((c) => c.lab.del(d.id)).then(redo, failed); } }, tr("Supprimer", "Delete"));
    return { date: d.date, node: tile(`${url(now, L)}?open=${encodeURIComponent(d.id)}`, d.thumb || imgSrc(d.k, L), d.name, `${nm(now, L)}, ${tr("sur cet appareil", "on this device")}`, remove) };
  };
  const tiles = [...projects.map(online), ...devices.map(local).filter((x) => x !== null)].sort((a, b) => b.date - a.date).map((x) => x.node);
  const name = h("input", { value: account.name, maxLength: 100, aria: { label: tr("Votre nom", "Your name") }, autocomplete: "name" });

  async function erase(): Promise<void> {
    const sure = await modal<boolean>(tr("Supprimer mon compte", "Delete my account"), (done) => [h("h2", {}, tr("Supprimer votre compte ?", "Delete your account?")), h("p", {}, tr("Vos projets en ligne, vos partages et vos commentaires seront effacés tout de suite, sans retour possible. Un abonnement en cours est arrêté.", "Your online projects, shares and comments are erased right away and cannot be recovered. Any subscription is cancelled.")), h("div.cl-row", {}, h("button.btn.btn-secondary", { type: "button", onclick: () => done(false) }, tr("Garder mon compte", "Keep my account")), h("button.btn.btn-secondary.ac-danger", { type: "button", onclick: () => done(true) }, tr("Tout supprimer", "Delete everything")))], false);
    if (!sure) return;
    try { await api("/auth/delete", { method: "POST", body: {} }); location.assign(isFrench ? "/fr/" : "/"); } catch { failed(); }
  }

  const row = (title: string, about: string, ...more: (Node | null)[]) => h("div.ac-row", {}, h("div", {}, h("strong", {}, title), h("p.cl-note", {}, about)), ...more);
  /** Bouton d'une ligne. `name` : ce que dit un lecteur d'écran, quand le mot seul ne suffit pas. */
  const act = (text: string, onclick: (b: HTMLButtonElement) => void, { cls = "", name = text } = {}) => { const b: HTMLButtonElement = h(`button.btn.btn-secondary${cls}` as "button", { type: "button", aria: { label: name }, onclick: () => onclick(b) }, text); return b; };

  const saveName = h("form.ac-name", { onsubmit: (e: Event) => { e.preventDefault(); void api("/auth/me", { method: "PATCH", body: { name: name.value } }).then(() => { told = tr("Nom enregistré.", "Name saved."); redo(); }, failed); } }, name, h("button.btn.btn-primary", { type: "submit" }, tr("Enregistrer", "Save")));
  const confirmMail = account.verified ? null : account.mail ? act(tr("Confirmer", "Confirm"), (b) => { b.disabled = true; api("/auth/confirm", { method: "POST", body: { lang } }).then(() => { note.textContent = tr(`E-mail envoyé à ${account.email}. Regardez aussi dans les indésirables.`, `Email sent to ${account.email}. Check your spam folder too.`); }, () => { b.disabled = false; failed(); }); }) : null;

  async function changePassword(): Promise<void> {
    const changed = await modal<boolean>(tr("Changer de mot de passe", "Change password"), (done) => {
      const old = passwordField(), next = passwordField(true);
      old.label.textContent = tr("Mot de passe actuel", "Current password");
      next.label.textContent = tr("Nouveau mot de passe", "New password");
      old.input.autocomplete = "current-password";
      next.input.autocomplete = "new-password";
      const why = h("p.cl-note", { role: "alert" });
      const go = h("button.btn.btn-primary", { type: "submit" }, tr("Changer", "Change"));
      const user = h("input", { type: "email", autocomplete: "username", value: account.email, hidden: true, tabIndex: -1 });
      return [h("h2", {}, tr("Changer de mot de passe", "Change password")), h("form.cl-form", { noValidate: true, onsubmit: (e: Event) => {
        e.preventDefault();
        if (strength(next.input.value) < 2) { why.textContent = tr("Mot de passe trop facile à deviner. Prenez-en un plus long, par exemple trois mots au hasard.", "This password is too easy to guess. Use a longer one, for example three random words."); next.input.focus(); return; }
        go.disabled = true;
        void (async () => {
          try {
            await api("/auth/password", { method: "POST", body: { action: "change", email: account.email, key: await accountKey(account.email, old.input.value), next: await accountKey(account.email, next.input.value) } });
            done(true);
          } catch (error) {
            const { code } = error as ApiError;
            why.textContent = code === "wrong" ? tr("Le mot de passe actuel n'est pas le bon.", "The current password is wrong.") : code === "too_many" ? tr("Trop d'essais. Attendez 15 minutes, puis réessayez.", "Too many tries. Wait 15 minutes, then try again.") : tr("Cela n'a pas marché. Réessayez dans un instant.", "That did not work. Try again in a moment.");
            go.disabled = false;
          }
        })();
      } }, user, old.node, next.node, next.level, why, go)];
    }, false);
    if (changed) { told = tr("Mot de passe changé. Vos autres appareils sont déconnectés.", "Password changed. Your other devices are signed out."); redo(); }
  }

  /** Choix gardé sur cet appareil et lu par public/theme.js. */
  const keep = (key: string, value: string) => { try { localStorage.setItem(key, value); return true; } catch { failed(); return false; } };
  const pair = (label: string, now: string, options: [string, string][], pick: (value: string) => void) => {
    const buttons = options.map(([value, text]) => h("button", { type: "button", onclick: () => { pick(value); } }, text));
    const paint = (value: string) => buttons.forEach((b, i) => b.setAttribute("aria-pressed", String(options[i]![0] === value)));
    paint(now);
    return { node: h("div.cl-tabs.ac-pair", { role: "group", aria: { label } }, ...buttons), paint };
  };
  const mode = pair(tr("Affichage", "Display"), document.documentElement.dataset.theme ?? "light", [["light", tr("Clair", "Light")], ["dark", tr("Sombre", "Dark")]], (value) => { if (keep("cutova-mode", value)) { dispatchEvent(new Event("cutova-mode")); mode.paint(value); } });
  const language = pair(tr("Langue", "Language"), lang, [["fr", "Français"], ["en", "English"]], (value) => { if (keep("cutova-langue", value) && value !== lang) location.assign(`${ACCOUNT[value as Lang]}?vue=reglages`); });

  const views: [string, string, HTMLElement][] = [
    ["creations", tr("Mes créations", "My creations"), h("section", {}, tiles.length ? h("ul.ac-projects", {}, ...tiles) : h("div.ac-empty", {}, h("p", {}, tr("Rien ici pour l'instant. Vos prochaines créations apparaîtront ici.", "Nothing here yet. Your next creations will show up here.")), h("a.btn.btn-primary", { href: `${HOME[lang]}#outils` }, tr("Choisir un outil", "Choose a tool"))), onDevice())],
    ["profile", tr("Profil et connexion", "Profile and sign-in"), h("section", {},
      row(tr("Nom", "Name"), tr("Les personnes avec qui vous partagez le voient.", "People you share with can see it."), saveName),
      row(tr("Adresse e-mail", "Email address"), account.verified ? tr(`${account.email}, confirmée`, `${account.email}, confirmed`) : account.mail ? tr(`${account.email}, à confirmer`, `${account.email}, to confirm`) : account.email, confirmMail),
      account.password ? row(tr("Mot de passe", "Password"), tr("Le changer déconnecte vos autres appareils.", "Changing it signs out your other devices."), act(tr("Changer", "Change"), () => void changePassword(), { name: tr("Changer de mot de passe", "Change password") })) : null,
      ...sessions.map((s) => row(device(s.user_agent), s.id === account.session ? tr("Cet appareil", "This device") : tr(`Vu le ${day(s.last_seen_at)}`, `Seen on ${day(s.last_seen_at)}`), s.id === account.session ? null : act(tr("Déconnecter", "Sign out"), () => void api(`/auth/session/${s.id}`, { method: "DELETE" }).then(redo, failed), { name: `${tr("Déconnecter", "Sign out")} ${device(s.user_agent)}` }))),
      h("div.ac-plan", {}, h("h3", {}, account.plan === "plus" ? tr("Pass Cutova", "Cutova Pass") : tr("Formule gratuite", "Free plan")), account.plan === "plus" ? h("p", {}, tr(`Votre Pass est actif jusqu'au ${day(account.until)}.`, `Your Pass is active until ${day(account.until)}.`)) : h("div", {}, h("p", {}, tr("Avec le Pass Cutova :", "With the Cutova Pass:")), plusBox(account))))],
    ["settings", tr("Réglages", "Settings"), h("section", {},
      row(tr("Affichage", "Display"), tr("Gardé sur cet appareil.", "Kept on this device."), mode.node),
      row(tr("Langue", "Language"), tr("Gardée sur cet appareil.", "Kept on this device."), language.node))],
    ["data", tr("Mes données", "My data"), h("section", {},
      row(tr("Tout récupérer", "Get everything"), tr("Ce que nous savons de vous, dans un fichier.", "What we know about you, in one file."), act(tr("Exporter", "Export"), () => void api("/auth/export").then((d) => saveFile(JSON.stringify(d, null, 2), "cutova-data.json", "application/json"), failed))),
      row(tr("Supprimer mon compte", "Delete my account"), tr("Tout est effacé tout de suite, sans retour possible.", "Everything is erased right away and cannot be recovered."), act(tr("Supprimer", "Delete"), () => void erase(), { cls: ".ac-danger", name: tr("Supprimer mon compte", "Delete my account") })))],
  ];
  const title = h("h2");
  const place = h("div");
  const tabs = views.map(([key, text]) => h("button", { type: "button", onclick: () => { view = key; note.textContent = ""; draw(); } }, text));
  function draw(): void {
    views.forEach(([key, text, node], i) => { const on = key === view; tabs[i].setAttribute("aria-pressed", String(on)); if (on) { title.textContent = text; place.replaceChildren(node); } });
  }
  draw();

  const paid = new URLSearchParams(location.search).get("plus") === "ok";
  const meter = h("i");
  meter.style.width = `${Math.min(100, (account.used / account.quota) * 100)}%`;
  root.replaceChildren(h("div.ac.ac-home", {},
    h("div.ac-menu", {}, h("div", {}, h("h1", {}, account.name || tr("Mon compte", "My account")), h("p.cl-note", {}, account.email)),
      h("nav", { aria: { label: tr("Mon compte", "My account") } }, ...tabs),
      h("div", {}, h("div.ac-meter", { aria: { hidden: "true" } }, meter), h("p.cl-note", {}, tr(`${mb(account.used)} utilisés sur ${mb(account.quota)}`, `${mb(account.used)} used of ${mb(account.quota)}`))),
      h("div.ac-out", {}, h("a", { href: lab }, tr("Ouvrir mon Labo", "Open my lab")), h("button", { type: "button", onclick: () => void api("/auth/logout", { method: "POST", body: {} }).then(() => location.assign(isFrench ? "/fr/" : "/"), failed) }, tr("Se déconnecter", "Sign out")))),
    h("div.ac-view", {}, paid ? h("p.cl-banner", {}, account.plan === "plus" ? tr("Merci ! Votre Pass est actif. Vous pouvez revenir à l'onglet de votre création.", "Thank you! Your Pass is active. You can go back to the tab with your creation.") : tr("Paiement reçu. L'activation prend quelques secondes : rechargez la page.", "Payment received. Activation takes a few seconds: reload the page.")) : null, note, title, place)));
}

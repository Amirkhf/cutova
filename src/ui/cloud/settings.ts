/** Pages de réglages : menu à gauche, une page par adresse (compte-pages.js). Chaque ligne affichée agit et reste enregistrée. */
import { HOME, type Lang } from "../../catalog.ts";
import { api, me, type Account, type ApiError } from "../../core/cloud/api.ts";
import { accountKey, strength } from "../../core/password.ts";
import { messageTime, prefs, setPref, type Prefs } from "../../core/prefs.ts";
import { GROUPS, PAGES, pageAt, pageUrl } from "../../front/compte-pages.js";
import { svg } from "../../front/views.js";
import { isFrench, tr } from "../../i18n/tr.ts";
import { h, saveFile } from "../dom.ts";
import { goToPayment, modal, passwordField, plusBox } from "./account.ts";
import { day, device } from "./format.ts";

interface Session { id: string; last_seen_at: string; user_agent: string }
const lang: Lang = isFrench ? "fr" : "en";
const L = isFrench ? 0 : 1;
const RETRY = tr("Cela n'a pas marché. Réessayez dans un instant.", "That did not work. Try again in a moment.");
const EASY = tr("Mot de passe trop facile à deviner. Prenez-en un plus long, par exemple trois mots au hasard.", "This password is too easy to guess. Use a longer one, for example three random words.");

/* ── Pièces communes ─────────────────────────────────────────────────────── */
let timer = 0;
/** Message court en bas de l'écran. Sa durée suit le réglage « Durée des messages ». */
function say(text: string, bad = false): void {
  clearTimeout(timer);
  const box = document.querySelector<HTMLElement>(".rg-say")!;
  box.replaceChildren(h("span", {}, text), h("button", { type: "button", aria: { label: tr("Fermer", "Close") }, onclick: () => { box.hidden = true; } }, "×"));
  box.classList.toggle("bad", bad);
  box.hidden = false;
  const time = messageTime(bad ? 6500 : 2500);
  if (time < Infinity) timer = window.setTimeout(() => { box.hidden = true; }, time);
}
const saved = () => say(tr("Enregistré", "Saved"));
const failed = () => say(RETRY, true);

const card = (title: string, ...rows: (Node | null)[]) => h("section.rg-card", {}, title ? h("h2", {}, title) : null, h("div", {}, ...rows));
const row = (title: string, about: string | Node, ...more: (Node | null)[]) => h("div.rg-row", {}, h("div", {}, h("strong", {}, title), about ? h("p", {}, about) : null), ...more);
/** Bouton d'une ligne. `name` : ce que dit un lecteur d'écran, quand le mot seul ne suffit pas. */
const act = (text: string, onclick: (b: HTMLButtonElement) => void, { cls = "", name = text } = {}) => { const b: HTMLButtonElement = h(`button.btn.btn-secondary${cls}` as "button", { type: "button", aria: { label: name }, onclick: () => onclick(b) }, text); return b; };

function toggle<K extends keyof Prefs>(key: K, title: string, about: string): HTMLElement {
  const b = h("button.rg-switch", { type: "button", role: "switch", aria: { checked: String(!!prefs()[key]), label: title }, onclick: () => {
    const on = !prefs()[key];
    b.setAttribute("aria-checked", String(on));
    setPref({ [key]: on }).then(saved, () => { b.setAttribute("aria-checked", String(!!prefs()[key])); failed(); });
  } }, h("i"));
  return row(title, about, b);
}
function choice<K extends keyof Prefs>(key: K, title: string, about: string, options: [Prefs[K], string][], then: () => void = saved): HTMLElement {
  const list = h("select.rg-list", { aria: { label: title }, onchange: () => {
    setPref({ [key]: list.value }).then(then, () => { list.value = String(prefs()[key]); failed(); });
  } }, ...options.map(([value, text]) => h("option", { value: String(value) }, text)));
  list.value = String(prefs()[key]);
  return row(title, about, list);
}

/** Fenêtre avec un formulaire. `send` rend un message d'erreur, ou rien quand c'est fait. */
const ask = (title: string, about: string, go: string, fields: Node[], send: () => Promise<string | void>) =>
  modal<boolean>(title, (done) => {
    const why = h("p.cl-note", { role: "alert" });
    const button = h("button.btn.btn-primary", { type: "submit" }, go);
    return [h("h2", {}, title), about ? h("p", {}, about) : null, h("form.cl-form", { noValidate: true, onsubmit: (e: Event) => {
      e.preventDefault();
      why.textContent = "";
      button.disabled = true;
      void send().catch((error: ApiError) => (error.code === "too_many" ? tr("Trop d'essais. Attendez un peu, puis réessayez.", "Too many tries. Wait a little, then try again.") : RETRY)).then((problem) => { button.disabled = false; if (problem) why.textContent = problem; else done(true); });
    } }, ...fields, why, button)];
  }, false);

/* ── Mon profil ──────────────────────────────────────────────────────────── */
const initials = (a: Account) => { const w = (a.name || a.email.split("@")[0]!).split(/[\s._-]+/).filter(Boolean); return (w.length > 1 ? w[0]![0]! + w.at(-1)![0]! : (w[0] ?? "?").slice(0, 2)).toUpperCase(); };

/** Recadrage carré, puis 512 × 512 en JPG. L'image d'origine ne quitte pas l'appareil. */
async function newPhoto(redo: () => void): Promise<void> {
  const [core] = await Promise.all([import("../../front/core.js"), import("../../front/tools.css")]);
  const [file] = await core.pick("image/*");
  if (!file) return;
  let source: HTMLCanvasElement;
  try { source = await core.toCanvas(file, 2400); } catch { say(tr("Cette image ne s'ouvre pas. Essayez un JPG ou un PNG.", "This image does not open. Try a JPG or PNG."), true); return; }
  const stage = h("div.rg-crop");
  const picked = modal<boolean>(tr("Recadrer la photo", "Crop the photo"), (done) => {
    void core.cropper(stage, source, 1).then(async (cut) => {
      if (!cut) return done(false);
      const small = h("canvas", { width: 512, height: 512 });
      const x = small.getContext("2d")!;
      x.fillStyle = "#fff";
      x.fillRect(0, 0, 512, 512);
      x.imageSmoothingQuality = "high";
      x.drawImage(cut, 0, 0, 512, 512);
      try { await api("/auth/photo", { method: "POST", body: { image: small.toDataURL("image/jpeg", 0.86).split(",")[1] } }); done(true); } catch { done(false); failed(); }
    });
    return [h("h2", {}, tr("Recadrer la photo", "Crop the photo")), stage];
  }, false, ".cl-wide");
  if (await picked) redo();
}

function profile(account: Account, redo: (text?: string) => void): Node[] {
  const face = h("span.rg-face", { aria: { hidden: "true" } }, account.photo ? h("img", { src: `/api/auth/photo?v=${encodeURIComponent(account.photo)}`, alt: "" }) : initials(account));
  const rename = () => {
    const name = h("input", { value: account.name, maxLength: 100, autocomplete: "name" });
    void ask(tr("Nom affiché", "Display name"), "", tr("Enregistrer", "Save"), [h("label.cl-field", {}, h("span", {}, tr("Votre nom", "Your name")), name)], async () => { await api("/auth/me", { method: "PATCH", body: { name: name.value } }); }).then((ok) => { if (ok) redo(tr("Nom enregistré.", "Name saved.")); });
  };
  const confirmMail = account.verified || !account.mail ? null : act(tr("Confirmer", "Confirm"), (b) => { b.disabled = true; api("/auth/confirm", { method: "POST", body: { lang } }).then(() => say(tr(`E-mail envoyé à ${account.email}. Regardez aussi dans les indésirables.`, `Email sent to ${account.email}. Check your spam folder too.`)), () => { b.disabled = false; failed(); }); }, { name: tr("Confirmer mon adresse", "Confirm my address") });
  const newMail = () => {
    const email = h("input", { type: "email", autocomplete: "email", maxLength: 254 });
    const secret = passwordField();
    secret.label.textContent = tr("Mot de passe", "Password");
    secret.input.autocomplete = "current-password";
    void ask(tr("Changer d'adresse e-mail", "Change email address"), tr("Un lien part à la nouvelle adresse. Rien ne change avant que vous l'ouvriez sur cet appareil.", "We send a link to the new address. Nothing changes until you open it on this device."), tr("Envoyer le lien", "Send the link"), [h("label.cl-field", {}, h("span", {}, tr("Nouvelle adresse", "New address")), email), secret.node], async () => {
      const next = email.value.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(next)) return tr("Cette adresse e-mail n'est pas complète.", "This email address is not complete.");
      if (!secret.input.value) return tr("Entrez votre mot de passe.", "Enter your password.");
      try {
        // La clé du mot de passe est calculée avec l'adresse : il en faut une pour chacune.
        await api("/auth/email", { method: "POST", body: { action: "ask", email: next, key: await accountKey(account.email, secret.input.value), next: await accountKey(next, secret.input.value), lang } });
        return;
      } catch (error) {
        const { code } = error as ApiError;
        if (code === "wrong") return tr("Le mot de passe n'est pas le bon.", "The password is wrong.");
        if (code === "exists") return tr("Un autre compte utilise déjà cette adresse.", "Another account already uses this address.");
        if (code === "same_email") return tr("C'est déjà votre adresse.", "This is already your address.");
        throw error;
      }
    }).then((ok) => { if (ok) say(tr("Lien envoyé. Regardez aussi dans les indésirables.", "Link sent. Check your spam folder too.")); });
  };
  const unlink = async () => {
    if (!(await modal<boolean>(tr("Dissocier Google", "Unlink Google"), (done) => [h("h2", {}, tr("Dissocier Google ?", "Unlink Google?")), h("p", {}, tr("Vous entrerez avec votre e-mail et votre mot de passe.", "You will sign in with your email and password.")), h("div.cl-row", {}, h("button.btn.btn-secondary", { type: "button", onclick: () => done(false) }, tr("Annuler", "Cancel")), h("button.btn.btn-primary", { type: "button", onclick: () => done(true) }, tr("Dissocier", "Unlink")))], false))) return;
    api("/auth/link", { method: "DELETE" }).then(() => redo(tr("Google est dissocié.", "Google is unlinked.")), failed);
  };
  return [
    card(tr("Identité", "Identity"),
      row(tr("Photo de profil", "Profile photo"), tr("Sans photo, vos initiales s'affichent.", "Without a photo, your initials show."), h("div.rg-side", {}, face, account.photo ? act(tr("Retirer", "Remove"), () => void api("/auth/photo", { method: "DELETE" }).then(() => redo(tr("Photo retirée.", "Photo removed.")), failed), { name: tr("Retirer la photo", "Remove the photo") }) : null, act(account.photo ? tr("Changer", "Change") : tr("Ajouter", "Add"), () => void newPhoto(() => redo(tr("Photo enregistrée.", "Photo saved."))).catch(failed), { name: account.photo ? tr("Changer la photo", "Change the photo") : tr("Ajouter une photo", "Add a photo") }))),
      row(tr("Nom affiché", "Display name"), account.name || tr("Aucun nom. Les personnes avec qui vous partagez le voient.", "No name yet. People you share with can see it."), act(tr("Modifier", "Edit"), rename, { name: tr("Modifier le nom", "Edit the name") })),
      row(tr("Adresse e-mail", "Email address"), account.verified ? tr(`${account.email}, confirmée`, `${account.email}, confirmed`) : account.mail ? tr(`${account.email}, à confirmer`, `${account.email}, to confirm`) : account.email, confirmMail || (account.mail && account.password) ? h("div.rg-side", {}, confirmMail, account.mail && account.password ? act(tr("Modifier", "Edit"), newMail, { name: tr("Modifier l'adresse e-mail", "Edit the email address") }) : null) : null)),
    card(tr("Préférences", "Preferences"),
      choice("usage", tr("Vous utilisez Cutova pour", "You use Cutova for"), tr("Range les outils de l'accueil dans l'ordre le plus utile.", "Puts the home page tools in the most useful order."), [["", tr("Pas de préférence", "No preference")], ["study", tr("Études", "Studies")], ["work", tr("Travail", "Work")], ["business", tr("Petite entreprise", "Small business")], ["charity", tr("Association", "Non-profit")], ["personal", tr("Usage personnel", "Personal use")]]),
      language(),
      toggle("newTab", tr("Ouvrir les projets dans un nouvel onglet", "Open projects in a new tab"), tr("Cette page reste ouverte derrière.", "This page stays open behind."))),
    account.googleOpen || account.google ? card(tr("Compte relié", "Linked account"),
      row("Google", account.google ? account.google : tr("Aucun compte Google relié.", "No Google account linked."), account.google
        ? account.password ? act(tr("Dissocier", "Unlink"), () => void unlink(), { name: tr("Dissocier Google", "Unlink Google") }) : h("p.cl-note.rg-why", {}, tr("C'est votre seule façon d'entrer.", "This is your only way to sign in."))
        : h("a.btn.btn-secondary", { href: `/api/auth/google?link=1&returnTo=${encodeURIComponent(location.pathname)}`, ariaLabel: tr("Relier Google", "Link Google") }, tr("Relier", "Link")))) : null,
  ].filter((x) => x !== null);
}

/** La page se rouvre à la même place dans l'autre langue. */
const language = () => {
  const node = choice("lang", tr("Langue", "Language"), tr("Menus, textes et modèles.", "Menus, text and templates."), [["fr", "Français"], ["en", "English"]], () => { const to = prefs().lang; if (to !== lang) location.assign(pageUrl(pageAt(location.pathname)!, to === "fr" ? 0 : 1)); });
  node.querySelector("select")!.value = lang;
  return node;
};

/* ── Accessibilité ───────────────────────────────────────────────────────── */
const access = (account: Account | null): Node[] => [
  card("",
    choice("mode", tr("Apparence", "Appearance"), tr("Couleurs des menus et des pages.", "Colors of menus and pages."), [["light", tr("Clair", "Light")], ["dark", tr("Sombre", "Dark")], ["auto", tr("Comme mon appareil", "Same as my device")]]),
    toggle("altKeys", tr("Raccourcis avec une touche en plus", "Shortcuts with an extra key"), tr("Dans le montage vidéo, couper demande Alt + S (Option + S sur Mac) au lieu de S seul.", "In the video editor, splitting takes Alt + S (Option + S on Mac) instead of S alone.")),
    toggle("contrast", tr("Contraste renforcé", "Higher contrast"), tr("Textes et bordures plus marqués.", "Stronger text and borders.")),
    choice("motion", tr("Réduire les animations", "Reduce motion"), tr("Carrousel de l'accueil, menus et transitions.", "Home page carousel, menus and transitions."), [["auto", tr("Comme mon appareil", "Same as my device")], ["reduce", tr("Oui", "Yes")], ["full", tr("Non", "No")]]),
    choice("messages", tr("Durée des messages", "Message duration"), tr("Temps d'affichage des messages comme « Enregistré ».", "How long messages such as “Saved” stay on screen."), [["normal", tr("Normale", "Normal")], ["long", tr("10 secondes", "10 seconds")], ["stay", tr("Jusqu'à fermeture", "Until closed")]]),
    account ? null : language()),
  h("p.cl-note", {}, account ? tr("Ces réglages vous suivent sur tous vos appareils connectés.", "These settings follow you on all your signed-in devices.") : tr("Ces réglages restent dans ce navigateur. Avec un compte, ils vous suivent partout.", "These settings stay in this browser. With an account, they follow you everywhere.")),
];

/* ── Connexion et sécurité ───────────────────────────────────────────────── */
function security(account: Account, sessions: Session[], redo: (text?: string) => void): Node[] {
  const changePassword = () => {
    const old = passwordField(), next = passwordField(true);
    old.label.textContent = tr("Mot de passe actuel", "Current password");
    next.label.textContent = tr("Nouveau mot de passe", "New password");
    old.input.autocomplete = "current-password";
    next.input.autocomplete = "new-password";
    const user = h("input", { type: "email", autocomplete: "username", value: account.email, hidden: true, tabIndex: -1 });
    void ask(tr("Changer de mot de passe", "Change password"), "", tr("Changer", "Change"), [user, old.node, next.node, next.level], async () => {
      if (strength(next.input.value) < 2) { next.input.focus(); return EASY; }
      try {
        await api("/auth/password", { method: "POST", body: { action: "change", email: account.email, key: await accountKey(account.email, old.input.value), next: await accountKey(account.email, next.input.value) } });
        return;
      } catch (error) { if ((error as ApiError).code === "wrong") return tr("Le mot de passe actuel n'est pas le bon.", "The current password is wrong."); throw error; }
    }).then((ok) => { if (ok) redo(tr("Mot de passe changé. Vos autres appareils sont déconnectés.", "Password changed. Your other devices are signed out.")); });
  };
  const erase = async () => {
    const sure = await modal<boolean>(tr("Supprimer mon compte", "Delete my account"), (done) => [h("h2", {}, tr("Supprimer votre compte ?", "Delete your account?")), h("p", {}, tr("Vos projets en ligne, vos partages et vos commentaires seront effacés tout de suite, sans retour possible. Un abonnement en cours est arrêté.", "Your online projects, shares and comments are erased right away and cannot be recovered. Any subscription is cancelled.")), h("div.cl-row", {}, h("button.btn.btn-secondary", { type: "button", onclick: () => done(false) }, tr("Garder mon compte", "Keep my account")), h("button.btn.btn-secondary.ac-danger", { type: "button", onclick: () => done(true) }, tr("Tout supprimer", "Delete everything")))], false);
    if (sure) api("/auth/delete", { method: "POST", body: {} }).then(() => location.assign(HOME[lang]), failed);
  };
  return [
    account.password ? card(tr("Se connecter", "Signing in"), row(tr("Mot de passe", "Password"), tr("Le changer déconnecte vos autres appareils.", "Changing it signs out your other devices."), act(tr("Modifier", "Edit"), changePassword, { name: tr("Changer de mot de passe", "Change password") }))) : null,
    card(tr("Appareils connectés", "Signed-in devices"), ...sessions.map((s) => { const here = s.id === account.session, name = device(s.user_agent); return row(name, here ? tr("Cet appareil, actif maintenant", "This device, active now") : tr(`Vu le ${day(s.last_seen_at)}`, `Seen on ${day(s.last_seen_at)}`), here ? null : act(tr("Déconnecter", "Sign out"), () => void api(`/auth/session/${s.id}`, { method: "DELETE" }).then(() => redo(tr("Appareil déconnecté.", "Device signed out.")), failed), { name: `${tr("Déconnecter", "Sign out")} ${name}` })); })),
    card(tr("Votre compte", "Your account"),
      row(tr("Télécharger mes données", "Download my data"), tr("Ce que nous savons de vous, dans un fichier.", "What we know about you, in one file."), act(tr("Télécharger", "Download"), () => void api("/auth/export").then((d) => saveFile(JSON.stringify(d, null, 2), "cutova-data.json", "application/json"), failed), { name: tr("Télécharger mes données", "Download my data") })),
      row(tr("Supprimer mon compte", "Delete my account"), tr("Tout est effacé tout de suite, sans retour possible.", "Everything is erased right away and cannot be recovered."), act(tr("Supprimer", "Delete"), () => void erase(), { cls: ".ac-danger", name: tr("Supprimer mon compte", "Delete my account") }))),
  ].filter((x) => x !== null);
}

/* ── Mon Pass ────────────────────────────────────────────────────────────── */
/** Rétractation en ligne, en deux temps : la demande, puis la confirmation. Le serveur vérifie les 14 jours et rembourse. */
async function withdraw(account: Account, redo: (text?: string) => void): Promise<void> {
  const done = await modal<boolean>(tr("Renoncer au contrat", "Withdraw from the contract"), (end) => {
    const note = h("p.cl-note", { role: "alert" });
    const go: HTMLButtonElement = h("button.btn.btn-primary", { type: "button", onclick: () => { go.disabled = true; api("/billing/withdraw", { method: "POST", body: { lang } }).then(() => end(true), () => { go.disabled = false; note.textContent = tr("Le remboursement n'est pas parti. Réessayez, ou écrivez à contact@cutova.app.", "The refund did not go through. Try again, or write to contact@cutova.app."); }); } }, tr("Confirmer la rétractation", "Confirm withdrawal"));
    return [h("h2", {}, tr("Renoncer à votre Pass ?", "Withdraw from your Pass?")), h("p", {}, tr("Vous êtes remboursé en entier, sur la carte utilisée. Le Pass s'arrête, vos fichiers et vos projets restent.", "You get a full refund on the card you used. The Pass stops, your files and projects stay.")), h("p.cl-note", {}, `${account.name ? `${account.name}, ` : ""}${account.email}`), note, h("div.cl-row", {}, h("button.btn.btn-secondary", { type: "button", onclick: () => end(false) }, tr("Garder mon Pass", "Keep my Pass")), go)];
  }, false);
  if (done) redo(tr("Rétractation enregistrée. Le remboursement arrive sous quelques jours.", "Withdrawal recorded. The refund arrives within a few days."));
}
function plan(account: Account, redo: (text?: string) => void): Node[] {
  if (account.plan !== "plus") return [h("section.rg-card", {}, h("div.rg-plan", {}, h("strong", {}, tr("Pass Cutova", "Cutova Pass")), plusBox(account)))];
  const left = Math.max(1, Math.ceil((account.until - Date.now()) / 864e5));
  return [card(tr("Votre Pass", "Your Pass"),
    row(tr("Actif", "Active"), tr(`Jusqu'au ${day(account.until)}, ${left} jour${left > 1 ? "s" : ""}. Il s'arrête tout seul.`, `Until ${day(account.until)}, ${left} day${left > 1 ? "s" : ""}. It stops by itself.`)),
    account.portal ? row(tr("Ancien abonnement", "Earlier subscription"), tr("Factures et arrêt.", "Invoices and cancellation."), act(tr("Gérer", "Manage"), () => void goToPayment("portal").catch(failed))) : null,
    account.refundable ? row(tr("Changer d'avis", "Change your mind"), tr("Remboursé en entier pendant 14 jours.", "Full refund for 14 days."), act(tr("Renoncer au contrat ici", "Withdraw from the contract here"), () => void withdraw(account, redo))) : null),
  h("section.rg-card", {}, h("h2", {}, tr("Ajouter du temps", "Add more time")), h("div.rg-plan", {}, h("p", {}, tr("Il s'ajoute à la fin de votre Pass.", "It is added to the end of your Pass.")), plusBox(account)))];
}

/* ── Page ────────────────────────────────────────────────────────────────── */
export function mountSettings(root: HTMLElement, key: string, account: Account | null, told = ""): void {
  const page = PAGES.find((p) => p[0] === key)!;
  const redo = (text = "") => { void me(true).then((fresh) => (fresh ? mountSettings(root, key, fresh, text) : location.reload())); };
  const icon = (d: string) => { const s = h("span.rg-ic"); s.innerHTML = svg(d); return s; };
  // Sans compte, seule l'accessibilité se règle.
  const groups = GROUPS.map((g) => ({ ...g, pages: g.pages.filter((p) => account || p[0] === "access") })).filter((g) => g.pages.length);
  const box = h("div.rg", {},
    h("nav.rg-menu", { aria: { label: tr("Réglages", "Settings") } }, ...groups.flatMap((g) => [h("p", {}, g.n[L]!), ...g.pages.map((p) => { const a = h("a", { href: pageUrl(p[0], L) }, icon(p[5]), p[3 + L]!); if (p[0] === key) a.setAttribute("aria-current", "page"); return a; })]), account ? null : h("a.rg-in", { href: `${isFrench ? "/fr/compte/" : "/account/"}?mode=login` }, tr("Se connecter", "Sign in"))),
    h("div.rg-page", {},
      h("header.rg-top", {}, h("button.rg-back", { type: "button", onclick: () => { box.classList.add("list"); box.querySelector<HTMLElement>(".rg-menu [aria-current]")?.focus(); } }, icon('<path d="m15 5-7 7 7 7"/>'), tr("Retour", "Back")), h("h1", {}, page[3 + L]!), account?.plan === "free" && key !== "plan" ? h("a.btn.btn-secondary.rg-plus", { href: pageUrl("plan", L) }, tr("Prendre le Pass", "Get the Pass")) : null),
      h("div.rg-body")),
    h("div.rg-say", { role: "status", hidden: true }));
  // Téléphone : toucher la page déjà ouverte referme la liste.
  box.querySelector<HTMLElement>(".rg-menu [aria-current]")!.addEventListener("click", (e) => { e.preventDefault(); box.classList.remove("list"); });
  const body = box.querySelector(".rg-body")!;
  const focus = root.contains(document.activeElement) ? document.activeElement?.getAttribute("aria-label") : "";
  const show = (nodes: Node[]) => { body.replaceChildren(...nodes); root.replaceChildren(box); if (focus) body.querySelector<HTMLElement>(`[aria-label="${CSS.escape(focus)}"]`)?.focus(); if (told) say(told); };

  const query = new URLSearchParams(location.search);
  const google = query.get("google");
  if (google) {
    history.replaceState(null, "", location.pathname);
    told = google === "ok" ? tr("Google est relié.", "Google is linked.") : google === "taken" ? tr("Ce compte Google est déjà relié à un autre compte Cutova.", "This Google account is already linked to another Cutova account.") : google === "unverified" ? tr("Confirmez d'abord votre adresse e-mail.", "Confirm your email address first.") : RETRY;
  }
  if (key === "access" || !account) return show(access(account));
  if (key === "profile") return show(profile(account, redo));
  if (key === "plan") {
    const paid = query.get("plus") === "ok" ? h("p.cl-banner", {}, account.plan === "plus" ? tr("Merci ! Votre Pass est actif. Vous pouvez revenir à l'onglet de votre création.", "Thank you! Your Pass is active. You can go back to the tab with your creation.") : tr("Paiement reçu. L'activation prend quelques secondes : rechargez la page.", "Payment received. Activation takes a few seconds: reload the page.")) : null;
    return show([...(paid ? [paid] : []), ...plan(account, redo)]);
  }
  api<{ active_sessions: Session[] }>("/auth/export").then((d) => show(security(account, d.active_sessions, redo)), () => { show([]); failed(); });
}

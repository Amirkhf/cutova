import { api, me, type Account, type ApiError } from "../../core/cloud/api.ts";
import { euros as prix, PLANS } from "../../core/cloud/prix.ts";
import { track } from "../../core/analytics/analytics.ts";
import { pageOf } from "../../core/analytics/schema.ts";
import { isFrench, tr } from "../../i18n/tr.ts";
import { accountKey, strength } from "../../core/password.ts";
import { h, saveFile } from "../dom.ts";
import { ASSISTANT_ON, PASS } from "../../front/views.js";
import { NB_PREMIUM } from "../../front/premium.js";
import { newAccount, welcome } from "./welcome.ts";
import "./cloud.css";

const here = (): string => location.pathname + location.search;

/** Fenêtre simple, fermée par Échap, par le fond ou par sa croix. Rend la valeur donnée à `done`. */
export function modal<T>(label: string, build: (done: (value: T) => void) => (Node | null)[], fallback: T, cls = ""): Promise<T> {
  return new Promise((resolve) => {
    let value = fallback;
    const dialog = h(`dialog.cl-modal${cls}` as "dialog", { aria: { label }, onclose: () => { dialog.remove(); resolve(value); }, onclick: (e) => { if (e.target === dialog) dialog.close(); } });
    const done = (v: T) => { value = v; dialog.close(); };
    dialog.append(h("div.cl-in", {}, h("button.cl-close", { type: "button", onclick: () => dialog.close(), aria: { label: tr("Fermer", "Close") } }, "×"), ...build(done)));
    document.body.append(dialog);
    dialog.showModal();
  });
}

/** Le lien de partage est un secret : il attend dans cet onglet, il ne part ni vers notre serveur ni vers Google. */
export const RETURN_HASH = "cutova-return";
/** Signe de Google, demandé par ses règles d'usage sur un bouton de connexion. */
function googleIcon(): Node {
  const box = document.createElement("span");
  box.innerHTML = '<svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
  return box.firstElementChild!;
}
const google = () => h("a.btn.btn-secondary.cl-google", { href: `/api/auth/google?returnTo=${encodeURIComponent(here())}`, onclick: () => { try { sessionStorage.setItem(RETURN_HASH, location.pathname + location.hash); } catch { /* le lien devra être rouvert */ } } }, googleIcon(), tr("Continuer avec Google", "Continue with Google"));

type Mode = "login" | "signup" | "forgot" | "recover" | "reset";
const WORDS: Record<Mode, { title: string; go: string; wait: string }> = {
  signup: { title: tr("Gardez vos créations", "Keep your creations"), go: tr("Créer mon compte", "Create my account"), wait: tr("Création…", "Creating…") },
  login: { title: tr("Content de vous revoir", "Good to see you again"), go: tr("Me connecter", "Sign in"), wait: tr("Connexion…", "Signing in…") },
  forgot: { title: tr("Mot de passe oublié", "Forgot password"), go: tr("Recevoir le lien", "Send the link"), wait: tr("Envoi…", "Sending…") },
  recover: { title: tr("Mot de passe oublié", "Forgot password"), go: tr("Changer mon mot de passe", "Change my password"), wait: tr("Changement…", "Changing…") },
  reset: { title: tr("Nouveau mot de passe", "New password"), go: tr("Changer mon mot de passe", "Change my password"), wait: tr("Changement…", "Changing…") },
};
const LEADS: Partial<Record<Mode, string>> = {
  signup: tr("Un compte gratuit, et vous les retrouvez sur tous vos appareils.", "A free account, and you find them on all your devices."),
  forgot: tr("Nous vous envoyons un lien pour en choisir un nouveau.", "We send you a link to choose a new one."),
  recover: tr("Entrez le code de secours reçu à la création de votre compte.", "Enter the recovery code you got when you created your account."),
};
const EASY = tr("Mot de passe trop facile à deviner. Prenez-en un plus long, par exemple trois mots au hasard.", "This password is too easy to guess. Use a longer one, for example three random words.");
const LEVELS = [tr("Trop court", "Too short"), tr("Trop simple", "Too simple"), tr("Correct", "Good"), tr("Solide", "Strong")];
const TERMS = isFrench ? ["/fr/conditions/", "/fr/confidentialite/"] : ["/terms/", "/privacy/"];
const problem = (code: string): string => ({
  exists: tr("Un compte existe déjà avec cet e-mail. Choisissez « Se connecter ».", "An account already uses this email. Choose “Sign in”."),
  invalid_email: tr("Cette adresse e-mail n'est pas complète.", "This email address is not complete."),
  too_many: tr("Trop d'essais. Attendez 15 minutes, puis réessayez.", "Too many tries. Wait 15 minutes, then try again."),
  offline: tr("Pas de connexion à Internet. Réessayez dans un instant.", "No internet connection. Try again in a moment."),
  expired: tr("Ce lien ne marche plus. Demandez-en un nouveau.", "This link no longer works. Ask for a new one."),
  no_server: tr("La connexion n'est pas encore ouverte. Vos projets restent enregistrés sur cet appareil.", "Sign-in is not open yet. Your projects stay saved on this device."),
  storage_not_configured: tr("La connexion n'est pas encore ouverte. Vos projets restent enregistrés sur cet appareil.", "Sign-in is not open yet. Your projects stay saved on this device."),
} as Record<string, string>)[code] ?? tr("Cela n'a pas marché. Réessayez dans un instant.", "That did not work. Try again in a moment.");

/** Champ de mot de passe avec son bouton pour le voir. `meter` : indique aussi s'il est solide. */
export function passwordField(meter = false) {
  const input = h("input", { type: "password", name: "password", required: true, maxLength: 200 });
  const label = h("span");
  const eye = h("button.cl-eye", { type: "button", onclick: () => { const see = input.type === "password"; input.type = see ? "text" : "password"; eye.textContent = see ? tr("Cacher", "Hide") : tr("Voir", "Show"); } }, tr("Voir", "Show"));
  const bar = h("i");
  const word = h("span", { role: "status" });
  const level = h("div.cl-meter", { hidden: true }, h("div", { aria: { hidden: "true" } }, bar), word);
  input.addEventListener("input", () => { const n = strength(input.value); level.hidden = !meter || !input.value; bar.style.width = ["8%", "34%", "67%", "100%"][n]; word.textContent = LEVELS[n]; });
  const node = h("div.cl-secret", {}, h("label.cl-field", {}, label, input), eye);
  return { input, label, level, node, meter: (on: boolean) => { meter = on; level.hidden = !on || !input.value; } };
}

/** Ce que porte un lien reçu par e-mail. Il est lu une fois, puis retiré de l'adresse. */
export function linkToken(): { mode: string; token: string; email: string } | null {
  const q = new URLSearchParams(location.search);
  const f = new URLSearchParams(location.hash.slice(1));
  const token = f.get("t");
  if (!token) return null;
  history.replaceState(null, "", location.pathname + location.search);
  return { mode: q.get("mode") ?? "", token, email: f.get("e") ?? "" };
}

interface FormOptions { /** Page entière : le formulaire porte le titre. */ page?: boolean; start?: Mode; token?: string; email?: string; lead?: string }
/** Formulaire de connexion : e-mail et mot de passe. `onIn` est appelé quand la personne est connectée (et a vu son code de secours ou l'e-mail à ouvrir). */
export function signInForm(onIn: () => void, { page = false, start = "signup", token = "", email: known = "", lead }: FormOptions = {}): HTMLElement {
  let mode: Mode = start;
  /** Nos e-mails sont-ils ouverts ? Sinon, un oubli se règle avec le code de secours. */
  let mail = false;
  const field = (label: string, input: HTMLInputElement) => h("label.cl-field", {}, h("span", {}, label), input);
  const heading = (text: string) => (page ? h("h1", {}, text) : h("h3", {}, text));
  const title = heading("");
  const intro = h("p.cl-lead");
  const email = h("input", { type: "email", name: "email", autocomplete: "username", required: true, maxLength: 254, placeholder: tr("vous@exemple.fr", "you@example.com"), value: known });
  const secret = passwordField();
  const password = secret.input;
  const code = h("input", { type: "text", name: "code", autocomplete: "off", spellcheck: false, maxLength: 60, placeholder: "abcde-abcde-abcde-abcde" });
  const codeField = field(tr("Code de secours", "Recovery code"), code);
  const note = h("p.cl-note", { role: "alert" });
  const go = h("button.btn.btn-primary", { type: "submit" });
  const tab = (to: Mode, text: string) => h("button", { type: "button", onclick: () => show(to) }, text);
  const signup = tab("signup", tr("Créer un compte", "Create an account")), login = tab("login", tr("Se connecter", "Sign in"));
  const tabs = h("div.cl-tabs", {}, signup, login);
  const lost = h("button.cl-text", { type: "button", onclick: () => show(mail ? "forgot" : "recover") }, tr("Mot de passe oublié", "Forgot password"));
  const useCode = h("button.cl-text", { type: "button", onclick: () => show("recover") }, tr("J'ai un code de secours", "I have a recovery code"));
  const back = h("button.cl-text", { type: "button", onclick: () => show("login") }, tr("Retour à la connexion", "Back to sign in"));
  const terms = h("p.cl-terms", {}, tr("En créant un compte, vous acceptez les ", "By creating an account, you accept the "), h("a", { href: TERMS[0] }, tr("conditions", "terms")), tr(" et la ", " and the "), h("a", { href: TERMS[1] }, tr("confidentialité", "privacy policy")), ".");
  const other = google();
  other.hidden = true;
  let hasGoogle = false;
  const form = h("form.cl-form", { noValidate: true, onsubmit: (e: Event) => { e.preventDefault(); void send(); } }, tabs, title, intro, field(tr("E-mail", "Email"), email), codeField, secret.node, secret.level, note, go, other, terms, h("div.cl-links", {}, lost, useCode, back));
  void fetch("/api/auth/google", { method: "HEAD" }).then((res) => { hasGoogle = res.status === 204; other.hidden = !hasGoogle || (mode !== "login" && mode !== "signup"); }, () => undefined);
  void api<{ mail: boolean }>("/auth/password").then((r) => { mail = !!r.mail; }, () => undefined);

  function show(next: Mode): void {
    mode = next;
    const entry = mode === "login" || mode === "signup";
    tabs.hidden = !entry;
    signup.setAttribute("aria-pressed", String(mode === "signup"));
    login.setAttribute("aria-pressed", String(mode === "login"));
    title.textContent = WORDS[mode].title;
    title.hidden = entry && !page;
    intro.textContent = (entry && lead) || LEADS[mode] || "";
    intro.hidden = !intro.textContent || (entry && !page);
    codeField.hidden = mode !== "recover";
    email.readOnly = mode === "reset" && !!known;
    secret.node.hidden = mode === "forgot";
    secret.meter(mode !== "login" && mode !== "forgot");
    password.autocomplete = mode === "login" ? "current-password" : "new-password";
    secret.label.textContent = mode === "recover" || mode === "reset" ? tr("Nouveau mot de passe", "New password") : tr("Mot de passe", "Password");
    go.textContent = WORDS[mode].go;
    other.hidden = !hasGoogle || !entry;
    terms.hidden = mode !== "signup";
    lost.hidden = mode !== "login";
    useCode.hidden = mode !== "forgot";
    back.hidden = entry;
    note.textContent = "";
  }

  const say = (text: string, at: HTMLInputElement) => { note.textContent = text; at.focus(); };
  async function send(): Promise<void> {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.value.trim())) return say(problem("invalid_email"), email);
    if (mode === "recover" && !code.value.trim()) return say(tr("Entrez votre code de secours.", "Enter your recovery code."), code);
    if (mode === "login" && !password.value) return say(tr("Entrez votre mot de passe.", "Enter your password."), password);
    if (mode !== "login" && mode !== "forgot" && strength(password.value) < 2) return say(EASY, password);
    note.textContent = "";
    go.disabled = true;
    go.textContent = WORDS[mode].wait;
    const now = mode;
    const lang = isFrench ? "fr" : "en";
    try {
      if (now === "forgot") {
        await api("/auth/password", { method: "POST", body: { action: "forgot", email: email.value, lang } });
        checkMail(tr("Regardez vos e-mails", "Check your email"), [tr("Si un compte existe pour ", "If an account exists for "), h("strong", {}, email.value.trim()), tr(", le lien vient de partir. Il marche pendant 15 minutes.", ", the link is on its way. It works for 15 minutes.")],
          () => api("/auth/password", { method: "POST", body: { action: "forgot", email: email.value, lang } }), tr("Retour à la connexion", "Back to sign in"), () => { box.replaceWith(form); box = form; show("login"); });
        return;
      }
      const got = await api<{ code?: string }>("/auth/password", { method: "POST", body: { action: now, email: email.value, key: await accountKey(email.value, password.value), code: now === "reset" ? token : code.value, lang } });
      const account = await me(true);
      if (now === "signup") newAccount();
      if (now === "signup" && account?.mail) {
        checkMail(tr("Une dernière chose", "One last thing"), [tr("Ouvrez l'e-mail envoyé à ", "Open the email sent to "), h("strong", {}, account.email), tr(" et touchez le bouton pour confirmer votre adresse.", " and tap the button to confirm your address.")],
          () => api("/auth/confirm", { method: "POST", body: { lang } }), tr("Continuer", "Continue"), onIn);
      } else if (got.code) keepCode(got.code); else onIn();
      return;
    } catch (error) {
      const { code: why } = error as ApiError;
      note.textContent = why === "wrong" ? (now === "recover" ? tr("Cet e-mail et ce code ne vont pas ensemble.", "This email and code do not match.") : tr("E-mail ou mot de passe incorrect.", "Wrong email or password.")) : problem(why);
    } finally {
      go.disabled = false;
      go.textContent = WORDS[mode].go;
    }
  }

  let box: HTMLElement = form;
  const swap = (...parts: Node[]) => { const next = h("div.cl-form", {}, ...parts); box.replaceWith(next); box = next; const t = next.querySelector<HTMLElement>("h1, h3")!; t.tabIndex = -1; t.focus(); };

  /** Un e-mail vient de partir : on dit où regarder, et on peut le renvoyer. */
  function checkMail(name: string, words: (Node | string)[], again: () => Promise<unknown>, next: string, then: () => void): void {
    const told = h("p.cl-note", { role: "status" });
    const more = h("button.cl-text", { type: "button", onclick: () => { more.disabled = true; again().then(() => { told.textContent = tr("C'est renvoyé. Regardez aussi dans les indésirables.", "Sent again. Check your spam folder too."); }, (e: ApiError) => { told.textContent = problem(e.code); more.disabled = false; }); } }, tr("Renvoyer l'e-mail", "Send it again"));
    swap(heading(name), h("p.cl-lead", {}, ...words), h("button.btn.btn-primary", { type: "button", onclick: then }, next), more, told);
  }

  /** Le code n'est montré qu'ici : le serveur n'en garde que l'empreinte. */
  function keepCode(value: string): void {
    const text = tr(`Code de secours Cutova pour ${email.value} : ${value}`, `Cutova recovery code for ${email.value}: ${value}`);
    swap(heading(tr("Une dernière chose", "One last thing")), h("p.cl-lead", {}, tr("Vous êtes connecté. Gardez ce code de secours : il sert à choisir un nouveau mot de passe si vous l'oubliez.", "You are signed in. Keep this recovery code: it lets you choose a new password if you forget yours.")), h("output.cl-code", {}, value),
      h("button.btn.btn-secondary", { type: "button", onclick: () => saveFile(text, tr("code-de-secours-cutova.txt", "cutova-recovery-code.txt"), "text/plain") }, tr("Télécharger le code", "Download the code")),
      h("button.btn.btn-primary", { type: "button", onclick: onIn }, tr("Continuer", "Continue")));
  }
  show(start);
  return form;
}

/** Image de ce que la personne veut garder : sa photo, son CV, son invitation. Posée dès qu'elle est prête, la fenêtre n'attend pas. */
export type Pic = () => HTMLElement | null | undefined | Promise<HTMLElement | null | undefined>;
function picture(pic?: Pic): HTMLElement | null {
  if (!pic) return null;
  const box = h("div.cl-pic", { aria: { hidden: "true" } });
  Promise.resolve().then(pic).then((c) => { if (c) box.append(c); else box.remove(); }, () => box.remove());
  return box;
}

/** Demande une connexion ; vrai si la personne est connectée à la fin. `buying` : le Pass est déjà proposé, on ne le présente pas une deuxième fois. */
export async function signIn(reason: string, pic?: Pic, buying = false): Promise<boolean> {
  if (await me()) return true;
  const ok = await modal<boolean>(tr("Se connecter", "Sign in"), (done) => [picture(pic), h("h2", {}, tr("Se connecter ou créer un compte", "Sign in or create an account")), h("p", {}, reason), signInForm(() => done(true))], false);
  await welcome(buying);
  return ok || !!(await me());
}

export const PLUS_LIST = [
  tr("Le CV et la lettre adaptés à chaque offre", "The resume and letter adapted to every job"),
  ...(ASSISTANT_ON ? [tr("L'assistant IA : rapport de stage, carte de visite, affiche", "The AI assistant: internship report, business card, poster")] : []),
  tr(`${NB_PREMIUM.cv} modèles de CV et ${NB_PREMIUM.lettre} de lettre réservés`, `${NB_PREMIUM.cv} resume and ${NB_PREMIUM.lettre} letter templates only with the Pass`),
  tr("9 décors et 8 portraits pro pour vos photos", "9 scenes and 8 professional portraits for your photos"),
  tr("La fête assortie, les sous-titres vidéo, le courrier et le dossier PDF", "The matching party set, video captions, letters and PDF dossier"),
  tr("5 Go au lieu de 100 Mo, et les projets partagés à modifier", "5 GB instead of 100 MB, and shared projects you can edit"),
];

/** Ouvre la page de paiement de Stripe. `tab` : onglet déjà ouvert au clic, pour ne pas perdre le travail en cours. */
export async function goToPayment(kind: "checkout" | "portal", plan: "30" | "365" = "30", tab: Window | null = null): Promise<void> {
  const { url, essai } = await api<{ url: string; essai?: boolean }>(`/billing/${kind}?lang=${isFrench ? "fr" : "en"}`, { method: "POST", body: { plan } });
  if (kind === "checkout") track({ type: "pay_open", page: pageOf(location.pathname), tool: "pass" });
  if (essai) { tab?.close(); location.assign(`${isFrench ? "/fr/compte/" : "/account/"}pass/?plus=ok`); return; }
  // Seule adresse extérieure possible : celle de Stripe.
  if (!/^https:\/\/(checkout|billing)\.stripe\.com\//.test(url)) throw new Error("payment");
  if (tab) tab.location.href = url; else location.assign(url);
}

/** Le symbole du Pass, le même que dans tout le site. */
function passIcon(): HTMLElement { const s = h("span.cl-ps"); s.innerHTML = PASS; return s; }

export const SURE = tr("Payé une seule fois. Pas d'abonnement. Remboursé sous 14 jours.", "Paid once. No subscription. Refunded within 14 days.");
const euros = (cents: number): string => prix(cents, !isFrench);
/** Choix du Pass. `paid` : appelé dès que le paiement est arrivé ; la page de paiement s'ouvre alors dans un autre onglet. */
export function plusBox(account: Account | null, paid?: () => void): HTMLElement {
  const note = h("p.cl-note", { role: "status" });
  const list = h("details.cl-all", {}, h("summary", {}, tr("Tout ce que le Pass ouvre", "Everything the Pass opens")), h("ul", {}, ...PLUS_LIST.map((x) => h("li", {}, x))));
  const open = !!account?.canPay, prices = account?.prices ?? { 30: PLANS["30"].cents, 365: PLANS["365"].cents };
  let plan: "30" | "365" = "30";
  const say = () => { buy.textContent = !open ? tr("Le paiement ouvre bientôt", "Payment opens soon") : `${tr("Payer", "Pay")} ${euros(prices[plan])}`; choices.forEach(([id, b]) => b.setAttribute("aria-pressed", String(id === plan))); };
  const choice = (id: "30" | "365", name: string, small: string) => [id, h("button.cl-pass", { type: "button", onclick: () => { plan = id; say(); } }, h("span", {}, h("b", {}, name), h("small", {}, small)), h("strong", {}, euros(prices[id])))] as const;
  const choices = [choice("30", tr("30 jours", "30 days"), tr("Payé une fois", "Paid once")), choice("365", tr("Un an", "One year"), tr(`Soit ${euros(Math.round(prices["365"] / 12))} par mois`, `That is ${euros(Math.round(prices["365"] / 12))} a month`))];
  let watch = 0;
  const look = async () => { if (!buy.isConnected) { clearInterval(watch); return; } if ((await me(true))?.plan === "plus") { clearInterval(watch); paid?.(); } };
  const buy = h("button.btn.btn-primary", { type: "button", onclick: () => {
    buy.disabled = true;
    if (account?.essai && paid) { void api("/billing/checkout", { method: "POST", body: { plan } }).then(() => me(true)).then(paid, () => { buy.disabled = false; }); return; }
    const tab = paid ? window.open("", "_blank") : null;
    goToPayment("checkout", plan, tab).then(() => { if (!tab) return; note.textContent = tr("Le paiement est ouvert dans un autre onglet. Cette page se débloque toute seule après.", "Payment is open in another tab. This page unlocks by itself afterwards."); buy.disabled = false; clearInterval(watch); watch = window.setInterval(() => void look(), 4000); },
      () => { tab?.close(); buy.disabled = false; note.textContent = tr("Le paiement ne s'ouvre pas pour l'instant. Rien n'a été débité.", "Payment will not open right now. Nothing was charged."); });
  } });
  buy.disabled = !open;
  say();
  return h("div.cl-plus", {}, h("div.cl-passes", {}, ...choices.map(([, b]) => b)), buy, h("p.cl-sure", {}, account?.essai ? tr("Adresse d'essai : le bouton ouvre le Pass, rien n'est débité.", "Trial address: the button opens the Pass, nothing is charged.") : SURE), note, list);
}

/** Propose le Pass au moment où il sert, sans jamais bloquer le travail en cours. Vrai si l'accès est ouvert à la fin. */
export async function needPlus(reason: string, pic?: Pic): Promise<boolean> {
  if (!(await me()) && !(await signIn(tr("Connectez-vous d'abord : votre Pass sera lié à votre compte.", "Sign in first: your Pass will be tied to your account."), pic, true))) return false;
  const account = await me();
  if (account?.plan === "plus") return true;
  return modal<boolean>(tr("Pass Cutova", "Cutova Pass"), (done) => [picture(pic), h("h2.cl-t", {}, passIcon(), tr("Pass Cutova", "Cutova Pass")), h("p", {}, reason), plusBox(account, () => done(true))], false, pic ? ".cl-duo" : "");
}

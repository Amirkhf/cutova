import { api, me, type Account, type ApiError } from "../../core/cloud/api.ts";
import { isFrench, tr } from "../../i18n/tr.ts";
import { accountKey, MIN_PASSWORD, strength } from "../../core/password.ts";
import { h, saveFile } from "../dom.ts";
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
const google = () => h("a.btn.btn-secondary.cl-google", { href: `/api/auth/google?returnTo=${encodeURIComponent(here())}`, onclick: () => { try { sessionStorage.setItem(RETURN_HASH, location.pathname + location.hash); } catch { /* le lien devra être rouvert */ } } }, tr("Continuer avec Google", "Continue with Google"));

type Mode = "login" | "signup" | "recover";
const WORDS: Record<Mode, [string, string]> = {
  login: [tr("Me connecter", "Sign in"), tr("Connexion…", "Signing in…")],
  signup: [tr("Créer mon compte", "Create my account"), tr("Création…", "Creating…")],
  recover: [tr("Changer mon mot de passe", "Change my password"), tr("Changement…", "Changing…")],
};
const problem = (code: string): string => ({
  exists: tr("Un compte existe déjà avec cet e-mail. Choisissez « J'ai déjà un compte ».", "An account already uses this email. Choose “I already have an account”."),
  invalid_email: tr("Cette adresse e-mail n'est pas complète.", "This email address is not complete."),
  too_many: tr("Trop d'essais. Attendez 15 minutes, puis réessayez.", "Too many tries. Wait 15 minutes, then try again."),
  offline: tr("Pas de connexion à Internet. Réessayez dans un instant.", "No internet connection. Try again in a moment."),
} as Record<string, string>)[code] ?? tr("Cela n'a pas marché. Réessayez dans un instant.", "That did not work. Try again in a moment.");

/** Formulaire de connexion : e-mail et mot de passe. `onIn` est appelé quand la personne est connectée (et a vu son code de secours). */
export function signInForm(onIn: () => void): HTMLElement {
  let mode: Mode = "signup";
  const field = (label: string, input: HTMLInputElement) => h("label.cl-field", {}, h("span", {}, label), input);
  const email = h("input", { type: "email", name: "email", autocomplete: "username", required: true, maxLength: 254, placeholder: "vous@exemple.fr" });
  const password = h("input", { type: "password", name: "password", required: true, maxLength: 200 });
  const code = h("input", { type: "text", name: "code", autocomplete: "off", spellcheck: false, maxLength: 60, placeholder: "abcde-abcde-abcde-abcde" });
  const codeField = field(tr("Code de secours", "Recovery code"), code);
  const label = h("span");
  const eye = h("button.cl-text", { type: "button", onclick: () => { password.type = password.type === "password" ? "text" : "password"; eye.textContent = password.type === "password" ? tr("Voir le mot de passe", "Show password") : tr("Cacher le mot de passe", "Hide password"); } }, tr("Voir le mot de passe", "Show password"));
  const note = h("p.cl-note", { role: "status" });
  const go = h("button.btn.btn-primary", { type: "submit" });
  const swap = h("button.cl-text", { type: "button", onclick: () => show(mode === "signup" ? "login" : "signup") });
  const lost = h("button.cl-text", { type: "button", onclick: () => show(mode === "recover" ? "login" : "recover") });
  const other = h("div", { hidden: true }, h("p.cl-or", {}, tr("ou", "or")), google());
  void fetch("/api/auth/google", { method: "HEAD" }).then((res) => { other.hidden = res.status !== 204; }, () => undefined);
  const form = h("form.cl-form", { onsubmit: (e: Event) => { e.preventDefault(); void send(); } }, field(tr("E-mail", "Email"), email), codeField, h("label.cl-field", {}, label, password), eye, go, note, h("div.cl-links", {}, swap, lost), other);

  function show(next: Mode): void {
    mode = next;
    codeField.hidden = mode !== "recover";
    code.required = mode === "recover";
    password.autocomplete = mode === "login" ? "current-password" : "new-password";
    label.textContent = mode === "login" ? tr("Mot de passe", "Password") : tr(`Nouveau mot de passe (${MIN_PASSWORD} caractères ou plus)`, `New password (${MIN_PASSWORD} characters or more)`);
    go.textContent = WORDS[mode][0];
    swap.textContent = mode === "signup" ? tr("J'ai déjà un compte", "I already have an account") : tr("Créer un compte", "Create an account");
    lost.textContent = mode === "recover" ? tr("Retour à la connexion", "Back to sign in") : tr("Mot de passe oublié", "Forgot password");
    lost.hidden = mode === "signup";
    note.textContent = "";
  }

  async function send(): Promise<void> {
    if (mode !== "login" && strength(password.value) < 2) { note.textContent = tr("Mot de passe trop facile à deviner. Prenez-en un plus long, par exemple trois mots au hasard.", "This password is too easy to guess. Use a longer one, for example three random words."); password.focus(); return; }
    go.disabled = true;
    go.textContent = WORDS[mode][1];
    try {
      const got = await api<{ code?: string }>("/auth/password", { method: "POST", body: { action: mode, email: email.value, key: await accountKey(email.value, password.value), code: code.value } });
      await me(true);
      if (got.code) keepCode(got.code); else onIn();
      return;
    } catch (error) {
      const { code: why } = error as ApiError;
      note.textContent = ["no_server", "storage_not_configured"].includes(why) ? tr("La connexion n'est pas encore ouverte. Vos projets restent enregistrés sur cet appareil.", "Sign-in is not open yet. Your projects stay saved on this device.")
        : why === "wrong" ? (mode === "recover" ? tr("Cet e-mail et ce code ne vont pas ensemble.", "This email and code do not match.") : tr("E-mail ou mot de passe incorrect.", "Wrong email or password.")) : problem(why);
    }
    go.disabled = false;
    go.textContent = WORDS[mode][0];
  }

  /** Le code n'est montré qu'ici : le serveur n'en garde que l'empreinte. */
  function keepCode(value: string): void {
    const text = tr(`Code de secours Cutova pour ${email.value} : ${value}`, `Cutova recovery code for ${email.value}: ${value}`);
    form.replaceWith(h("div.cl-form", { role: "status" }, h("strong", {}, tr("C'est fait, vous êtes connecté.", "Done, you are signed in.")), h("p", {}, tr("Gardez ce code de secours. Il sert à choisir un nouveau mot de passe si vous l'oubliez.", "Keep this recovery code. It lets you choose a new password if you forget yours.")), h("output.cl-code", {}, value),
      h("button.btn.btn-secondary", { type: "button", onclick: () => saveFile(text, tr("code-de-secours-cutova.txt", "cutova-recovery-code.txt"), "text/plain") }, tr("Télécharger le code", "Download the code")),
      h("button.btn.btn-primary", { type: "button", onclick: onIn }, tr("Continuer", "Continue"))));
  }
  show(new URLSearchParams(location.search).get("mode") === "login" ? "login" : "signup");
  return form;
}

/** Demande une connexion ; vrai si la personne est connectée à la fin. */
export async function signIn(reason: string): Promise<boolean> {
  if (await me()) return true;
  return modal<boolean>(tr("Se connecter", "Sign in"), (done) => [h("h2", {}, tr("Se connecter ou créer un compte", "Sign in or create an account")), h("p", {}, reason), signInForm(() => done(true))], false);
}

export const PLUS_LIST = [
  tr("Modifier les projets que l'on partage avec vous", "Edit the projects people share with you"),
  tr("Réécriture du CV par IA, adaptée à chaque annonce", "AI resume rewrite, matched to each job ad"),
  tr("5 Go pour vos projets au lieu de 100 Mo", "5 GB for your projects instead of 100 MB"),
];

/** Ouvre la page de paiement de Stripe. */
export async function goToPayment(kind: "checkout" | "portal"): Promise<void> {
  const { url } = await api<{ url: string }>(`/billing/${kind}?lang=${isFrench ? "fr" : "en"}`, { method: "POST", body: {} });
  // Seule adresse extérieure possible : celle de Stripe.
  if (!/^https:\/\/(checkout|billing)\.stripe\.com\//.test(url)) throw new Error("payment");
  location.assign(url);
}

export function plusBox(account: Account | null): HTMLElement {
  const note = h("p.cl-note", { role: "status" });
  const buy = h("button.btn.btn-primary", { type: "button", onclick: () => { buy.disabled = true; goToPayment("checkout").catch(() => { buy.disabled = false; note.textContent = tr("Le paiement ne s'ouvre pas pour l'instant. Rien n'a été débité.", "Payment will not open right now. Nothing was charged."); }); } }, tr("Passer à Plus", "Get Plus"));
  return h("div.cl-plus", {}, h("ul", {}, ...PLUS_LIST.map((x) => h("li", {}, x))),
    account?.canPay ? h("p.cl-price", {}, h("strong", {}, account.price), tr(" Sans engagement, arrêt en un clic.", " No commitment, cancel in one click.")) : null,
    account?.canPay ? buy : h("p.cl-note", {}, tr("Cutova Plus ouvre bientôt. Tout le reste est déjà gratuit.", "Cutova Plus opens soon. Everything else is already free.")), note);
}

/** Explique la formule Plus au moment où elle sert, sans jamais bloquer le travail en cours. */
export async function needPlus(reason: string): Promise<void> {
  if (!(await me()) && !(await signIn(tr("Connectez-vous d'abord pour choisir une formule.", "Sign in first to choose a plan.")))) return;
  const account = await me();
  await modal<void>("Cutova Plus", () => [h("h2", {}, "Cutova Plus"), h("p", {}, reason), plusBox(account)], undefined);
}

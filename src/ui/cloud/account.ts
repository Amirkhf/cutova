import { api, me, type Account, type ApiError } from "../../core/cloud/api.ts";
import { isFrench, tr } from "../../i18n/tr.ts";
import { h } from "../dom.ts";
import "./cloud.css";

const here = (): string => location.pathname + location.search + location.hash;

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

const google = () => h("a.btn.btn-secondary.cl-google", { href: `/api/auth/google?returnTo=${encodeURIComponent(here())}` }, tr("Continuer avec Google", "Continue with Google"));

/** Formulaire de connexion : un e-mail, un lien, pas de mot de passe. `onIn` est appelé dès que le lien a été ouvert. */
export function signInForm(onIn: () => void): HTMLElement {
  const email = h("input", { type: "email", name: "email", autocomplete: "email", required: true, maxLength: 254, placeholder: "vous@exemple.fr", aria: { label: tr("Votre e-mail", "Your email") } });
  const note = h("p.cl-note", { role: "status" });
  const go = h("button.btn.btn-primary", { type: "submit" }, tr("Recevoir mon lien", "Send me a link"));
  const other = h("div", { hidden: true }, h("p.cl-or", {}, tr("ou", "or")), google());
  void fetch("/api/auth/google", { method: "HEAD" }).then((res) => { other.hidden = res.status !== 204; }, () => undefined);
  let watch = 0;
  const stop = () => clearInterval(watch);
  const form = h("form.cl-form", { onsubmit: (e: Event) => { e.preventDefault(); void send(); } }, email, go, note, other);

  async function send(): Promise<void> {
    go.disabled = true;
    try {
      await api("/auth/magic", { method: "POST", body: { email: email.value, returnTo: here(), lang: isFrench ? "fr" : "en" } });
      note.textContent = tr(`Lien envoyé à ${email.value}. Ouvrez-le sur cet appareil : cette page se connecte toute seule.`, `Link sent to ${email.value}. Open it on this device: this page signs in by itself.`);
      stop();
      const until = Date.now() + 15 * 60_000;
      watch = window.setInterval(() => {
        if (!form.isConnected || Date.now() > until) { stop(); return; }
        if (document.visibilityState === "visible") void me(true).then((a) => { if (a) { stop(); onIn(); } });
      }, 3000);
    } catch (error) {
      const { code } = error as ApiError;
      note.textContent = ["no_server", "email_not_configured", "storage_not_configured"].includes(code) ? tr("La connexion n'est pas encore ouverte. Vos projets restent enregistrés sur cet appareil.", "Sign-in is not open yet. Your projects stay saved on this device.") : tr("L'e-mail n'est pas parti. Vérifiez votre connexion, puis réessayez.", "The email was not sent. Check your connection, then try again.");
    }
    go.disabled = false;
  }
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

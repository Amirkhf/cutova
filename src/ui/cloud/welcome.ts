/** Présentation du Pass, montrée une seule fois, juste après la création d'un compte. */
import { me } from "../../core/cloud/api.ts";
import { euros, PLANS } from "../../core/cloud/prix.ts";
import { isFrench, tr } from "../../i18n/tr.ts";
import { NB_PREMIUM } from "../../front/premium.js";
import { ASSISTANT_ON } from "../../front/views.js";
import { h } from "../dom.ts";
import { goToPayment, modal, SURE } from "./account.ts";

const KEY = "cutova-bienvenue";
/** Compte tout juste créé : la présentation attend que la personne soit arrivée. */
export const newAccount = (): void => { try { sessionStorage.setItem(KEY, "1"); } catch { /* stockage fermé : pas de présentation */ } };
const isNew = (): boolean => {
  let yes = false;
  try { yes = !!sessionStorage.getItem(KEY); sessionStorage.removeItem(KEY); } catch { /* stockage fermé */ }
  const q = new URLSearchParams(location.search);
  if (q.has("bienvenue")) { yes = true; q.delete("bienvenue"); history.replaceState(history.state, "", location.pathname + (q.size ? `?${q}` : "") + location.hash); }
  return yes;
};

const LIST: [string, string, string][] = [
  ["candidature", tr("Un CV pour chaque offre", "A resume for every job"), tr("Collez une annonce, puis une autre : votre CV s'adapte à chacune.", "Paste one job ad, then another: your resume adapts to each.")],
  ["lettre", tr("La lettre qui va avec", "The letter to go with it"), tr("Écrite pour l'offre, avec la relance et l'entretien préparé.", "Written for the job, with the follow-up and interview prep.")],
  ["modeles", tr("Les plus beaux modèles", "The best templates"), tr(`${NB_PREMIUM.cv} modèles de CV et ${NB_PREMIUM.lettre} de lettre, réservés au Pass.`, `${NB_PREMIUM.cv} resume and ${NB_PREMIUM.lettre} letter templates, only with the Pass.`)],
  ["rapport", tr("L'assistant IA", "The AI assistant"), tr("Rapport de stage, carte de visite, affiche : demandez en une phrase.", "Internship report, business card, poster: ask in one sentence.")],
  ["portrait", tr("Vos photos comme en studio", "Studio-quality photos"), tr("9 décors pour ce que vous vendez, 8 portraits pro pour vous.", "9 scenes for what you sell, 8 professional portraits for you.")],
  ["fete", tr("Toute la fête assortie", "The whole party to match"), tr("Menu, étiquettes et remerciements, d'après votre invitation.", "Menu, labels and thank-you cards, from your invitation.")],
].filter(([image]) => ASSISTANT_ON || image !== "rapport") as [string, string, string][];

/** `skip` : la personne est déjà en train de prendre le Pass, on ne l'interrompt pas. */
export async function welcome(skip = false): Promise<void> {
  if (!isNew() || skip) return;
  const account = await me();
  if (!account || account.plan === "plus") return;
  const { prices, canPay } = account, price = (id: "30" | "365") => euros(prices?.[id] ?? PLANS[id].cents, !isFrench);
  await modal<boolean>(tr("Le Pass Cutova", "The Cutova Pass"), (done) => {
    const note = h("p.cl-note", { role: "status" });
    const pay = (plan: "30" | "365", b: HTMLButtonElement) => { b.disabled = true; goToPayment("checkout", plan).catch(() => { b.disabled = false; note.textContent = tr("Le paiement ne s'ouvre pas pour l'instant. Rien n'a été débité.", "Payment will not open right now. Nothing was charged."); }); };
    const buy: HTMLButtonElement = h("button.btn.btn-primary", { type: "button", disabled: !canPay, onclick: () => pay("30", buy) }, canPay ? tr("Prendre le Pass", "Get the Pass") : tr("Le paiement ouvre bientôt", "Payment opens soon"));
    const year: HTMLButtonElement = h("button.cl-text", { type: "button", hidden: !canPay, onclick: () => pay("365", year) }, tr(`Ou ${price("365")} pour un an`, `Or ${price("365")} for a year`));
    return [
      h("h2", {}, tr("Votre compte est prêt. Allez plus loin avec le Pass.", "Your account is ready. Go further with the Pass.")),
      h("ul.wl-l", {}, ...LIST.map(([image, name, about]) => h("li", {}, h("img", { src: `/app/assistant/${isFrench ? "" : "en-"}${image}.webp`, width: 960, height: 720, alt: "", decoding: "async" }), h("div", {}, h("h3", {}, name), h("p", {}, about))))),
      h("div.wl-b", {}, h("p.wl-e", {}, h("strong", {}, price("30")), h("span", {}, tr("une fois, pour 30 jours", "once, for 30 days"))), h("div.wl-a", {}, buy, h("button.btn.btn-secondary", { type: "button", onclick: () => done(false) }, tr("Plus tard", "Later")), year), h("p.cl-sure", {}, account.essai ? tr("Adresse d'essai : rien n'est débité.", "Trial address: nothing is charged.") : SURE), note),
    ];
  }, false, ".wl");
}

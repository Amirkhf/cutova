/** Prix du Pass Cutova, en centimes : écrit ici seulement, lu par le serveur (edge/billing.ts), les boutons et la page Tarifs. */
export const PLANS = { "30": { days: 30, cents: 499 }, "365": { days: 365, cents: 2990 } } as const;
/** « 4,99 € » ou « €4.99 ». */
export const euros = (cents: number, en: boolean): string => (cents / 100).toLocaleString(en ? "en-GB" : "fr-FR", { style: "currency", currency: "EUR" });

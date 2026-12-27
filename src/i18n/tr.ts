/** Textes des éditeurs, écrits sur place en français et en anglais : `tr("Télécharger", "Download")`. La langue vient de l'adresse. */
export const isFrench = typeof location !== "undefined" && /^(\/classic)?\/fr(\/|$)/.test(location.pathname);
export const tr = (fr: string, en: string): string => (isFrench ? fr : en);

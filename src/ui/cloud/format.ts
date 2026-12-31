/** Tailles, dates et appareils, écrits dans la langue de la page. */
import { isFrench, tr } from "../../i18n/tr.ts";

const size = (n: number, unit: string) => `${n.toLocaleString(isFrench ? "fr-FR" : "en-GB", { maximumFractionDigits: n >= 10 ? 0 : 1 })} ${unit}`;
export const mb = (bytes: number) => (bytes >= 1024 ** 3 ? size(bytes / 1024 ** 3, tr("Go", "GB")) : size(bytes && Math.max(0.1, bytes / 1024 ** 2), tr("Mo", "MB")));
export const day = (value: string | number) => new Date(value).toLocaleDateString(isFrench ? "fr-FR" : "en-GB", { day: "numeric", month: "long", year: "numeric" });
export const device = (ua: string) => `${/iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : /Android/.test(ua) ? "Android" : /Mac/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : /Linux/.test(ua) ? "Linux" : tr("Appareil inconnu", "Unknown device")}, ${/Firefox/.test(ua) ? "Firefox" : /Edg/.test(ua) ? "Edge" : /Chrome/.test(ua) ? "Chrome" : /Safari/.test(ua) ? "Safari" : tr("navigateur inconnu", "unknown browser")}`;

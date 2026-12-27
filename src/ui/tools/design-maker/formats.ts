import { tr } from "../../../i18n/tr.ts";

export interface Format { name: string; w: number; h: number; mm?: [number, number]; group: Group; /** Petit rappel affiché dans la liste. */ note?: string }
export type Group = "vertical" | "feed" | "banner" | "print" | "screen";
export const FORMAT_GROUPS: Record<Group, string> = { vertical: tr("Stories et vidéos courtes", "Stories and short videos"), feed: tr("Publications", "Posts"), banner: tr("Bannières et couvertures", "Banners and covers"), screen: tr("Présenter", "Present"), print: tr("Imprimer", "Print") };

/** Dimensions en pixels ; `mm` = taille réelle du PDF. Tailles des réseaux relevées en décembre 2026 (docs/FORMATS.md). */
export const DESIGN_FORMATS: Record<string, Format> = {
  presentation: { name: tr("Présentation 16:9", "Presentation 16:9"), w: 1920, h: 1080, group: "screen" },
  square: { name: tr("Instagram carré", "Instagram square"), w: 1080, h: 1080, group: "feed", note: "1080 × 1080" },
  portrait: { name: "Instagram portrait", w: 1080, h: 1350, group: "feed", note: "4:5, 1080 × 1350" },
  tall: { name: tr("Instagram grille", "Instagram grid"), w: 1080, h: 1440, group: "feed", note: "3:4, 1080 × 1440" },
  facebook: { name: tr("Publication Facebook", "Facebook post"), w: 1080, h: 1350, group: "feed", note: "1080 × 1350" },
  linkedin: { name: tr("Publication LinkedIn", "LinkedIn post"), w: 1200, h: 1200, group: "feed", note: "1200 × 1200" },
  "x-post": { name: tr("Publication X", "X post"), w: 1600, h: 900, group: "feed", note: "1600 × 900" },
  pinterest: { name: tr("Épingle Pinterest", "Pinterest pin"), w: 1000, h: 1500, group: "feed", note: "1000 × 1500" },
  link: { name: tr("Image de lien", "Link preview"), w: 1200, h: 628, group: "feed", note: "1200 × 628" },
  story: { name: "Story Instagram", w: 1080, h: 1920, group: "vertical", note: "1080 × 1920" },
  tiktok: { name: tr("Couverture TikTok", "TikTok cover"), w: 1080, h: 1920, group: "vertical", note: "1080 × 1920" },
  "tiktok-story": { name: "Story TikTok", w: 1080, h: 1920, group: "vertical", note: "1080 × 1920" },
  snapchat: { name: "Story Snapchat", w: 1080, h: 1920, group: "vertical", note: "1080 × 1920" },
  "facebook-story": { name: "Story Facebook", w: 1080, h: 1920, group: "vertical", note: "1080 × 1920" },
  whatsapp: { name: tr("Statut WhatsApp", "WhatsApp status"), w: 1080, h: 1920, group: "vertical", note: "1080 × 1920" },
  reel: { name: tr("Couverture de Reel", "Reel cover"), w: 1080, h: 1920, group: "vertical", note: "1080 × 1920" },
  thumbnail: { name: tr("Miniature YouTube", "YouTube thumbnail"), w: 1280, h: 720, group: "banner", note: "1280 × 720" },
  "youtube-banner": { name: tr("Bannière YouTube", "YouTube banner"), w: 2560, h: 1440, group: "banner", note: "2560 × 1440" },
  "facebook-cover": { name: tr("Couverture Facebook", "Facebook cover"), w: 1702, h: 630, group: "banner", note: "851 × 315, en double" },
  "linkedin-banner": { name: tr("Bannière LinkedIn", "LinkedIn banner"), w: 1584, h: 396, group: "banner", note: "1584 × 396" },
  "x-banner": { name: tr("Bannière X", "X banner"), w: 1500, h: 500, group: "banner", note: "1500 × 500" },
  poster: { name: tr("Affiche A4", "A4 poster"), w: 2480, h: 3508, mm: [210, 297], group: "print", note: "210 × 297 mm" },
  flyer: { name: "Flyer A5", w: 1748, h: 2480, mm: [148, 210], group: "print", note: "148 × 210 mm" },
  invitation: { name: "Invitation", w: 1500, h: 2100, mm: [127, 178], group: "print", note: "127 × 178 mm" },
  postcard: { name: tr("Carte postale", "Postcard"), w: 1748, h: 1240, mm: [148, 105], group: "print", note: "148 × 105 mm" },
  certificate: { name: tr("Diplôme A4", "A4 certificate"), w: 3508, h: 2480, mm: [297, 210], group: "print", note: "297 × 210 mm" },
  card: { name: tr("Carte de visite", "Business card"), w: 2008, h: 1299, mm: [85, 55], group: "print", note: "85 × 55 mm" },
};

/** Parties cachées par l'application en haut et en bas d'une vidéo ou d'une story, en part de la hauteur. */
export const COVERED: Record<string, [top: number, bottom: number]> = { story: [0.13, 0.17], "facebook-story": [0.13, 0.17], snapchat: [0.08, 0.18], tiktok: [0.08, 0.22], "tiktok-story": [0.08, 0.22], reel: [0.13, 0.22], whatsapp: [0.1, 0.12] };

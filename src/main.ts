import "./styles/base.css";
import "./ui/home/home.css";
import "./ui/shell/platform-nav.css";
import "./ui/home/new-homepage.css";
import "./ui/home/platform-tools.css";
import "./ui/editors/editors.css";
import "./ui/tools/pdf-editor/pdf-editor.css";
import "./ui/tools/cv-builder/cv-builder.css";
import "./ui/tools/chart-editor/chart-editor.css";
import "./ui/tools/design-maker/design-maker.css";
import "./ui/tools/video-trimmer/video-trimmer.css";
import "./ui/shell/app-sidebar.css";
import "./ui/result/result.css";
import "./ui/editor/editor.css";
import "./ui/tools/tools.css";
import "./seo/seo.css";
import "./ui/home/tool-theme.css";
import { resolveLocale } from "./i18n/index.ts";
import { renderHome } from "./ui/home/render-home.ts";
import { initGallery } from "./ui/home/gallery.ts";
import { track } from "./core/analytics/analytics.ts";
import { inferenceEngine } from "./core/inference/engine-client.ts";

const app = document.querySelector<HTMLElement>("#app");
if (!app) {
  throw new Error("#app root element not found");
}

// Préchargement immédiat du modèle IA dès le chargement de la page : le téléchargement et
// l'initialisation du worker commencent pendant que l'utilisateur lit la page, avant qu'il
// n'ait sélectionné une image. Le warm-up automatique (compilation des shaders WebGPU) se
// déclenche ensuite une fois le modèle prêt. Idempotent — les appels ultérieurs dans
// upload-card.ts (hover/focus) ne font que retourner la même promesse.
inferenceEngine.preload().catch(() => undefined);

// Les pages statiques fixent la langue (`/` = en, `/fr/` = fr, voir seo/build.mjs) ; en dev, la
// langue du navigateur.
renderHome(app, resolveLocale(document.documentElement.dataset.locale ?? navigator.language));
initGallery();
// Mesure anonyme (aucune donnée personnelle ; rien si Do Not Track / Global Privacy Control).
track({ type: "page_view" });

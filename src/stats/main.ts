/**
 * Tableau de bord privé /stats (noindex, hors sitemap). Lit /api/stats (Pages Function protégée par
 * Cloudflare Access ; en dev, données de démonstration servies par Vite). Graphiques SVG maison,
 * aucune bibliothèque ni CDN. Interface en français (usage interne).
 */
import "../styles/base.css";
import "./stats.css";
import { ACCOUNT, INDEX, TOOLS, toolPath } from "../catalog.ts";
import { OWN_DEVICE_KEY } from "../core/analytics/analytics.ts";
import type { StatsPayload, Totals } from "../../edge/stats.ts";

type Payload = StatsPayload & { demo?: boolean };

const PERIOD_LABELS: [string, string][] = [
  ["today", "Aujourd'hui"],
  ["7", "7 jours"],
  ["30", "30 jours"],
  ["90", "90 jours"],
];
const TIME_LABELS: Record<string, string> = { lt1s: "< 1 s", "1-2s": "1–2 s", "2-5s": "2–5 s", "5-10s": "5–10 s", gt10s: "> 10 s" };
const TIME_ORDER = Object.keys(TIME_LABELS);
const PASS_LABELS: Record<string, string> = { offer_view: "Offre vue", offer_click: "Offre cliquée", pay_open: "Paiement ouvert", pass_paid: "Pass payé", pass_refunded: "Pass remboursé" };
const OFFER_LABELS: Record<string, string> = { photo: "Photo", fete: "Fête", cv: "CV et lettre", video: "Vidéo", courrier: "Courrier", pdf: "Dossier PDF", assistant: "Assistant", pass: "Pass" };
const LANG_LABELS: Record<string, string> = { en: "Anglais", fr: "Français" };
const SOURCE_LABELS: Record<string, string> = { direct: "Adresse tapée ou inconnue", google: "Google", bing: "Bing", duckduckgo: "DuckDuckGo", x: "X", tiktok: "TikTok", instagram: "Instagram", youtube: "YouTube", reddit: "Reddit", producthunt: "Product Hunt", github: "GitHub", other: "Autre site" };
const TOOL_LABELS: Record<string, string> = {
  erase: "Gomme",
  restore: "Restaurer",
  reset_mask: "Réinitialiser le masque",
  background: "Fond couleur",
  background_photo: "Fond photo",
  background_blur: "Fond flou",
  shadow: "Ombre",
  outline: "Contour",
  adjust: "Réglages",
  crop: "Recadrage",
  format_preset: "Format prédéfini",
  undo: "Annuler",
  redo: "Rétablir",
  upscale: "Agrandir",
};

const nf = new Intl.NumberFormat("fr-FR");
const pf = new Intl.NumberFormat("fr-FR", { style: "percent", maximumFractionDigits: 1 });
const df = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" });
const fmtDay = (day: string) => df.format(new Date(`${day}T00:00:00Z`));

const SVG = "http://www.w3.org/2000/svg";
function el<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, string> = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  node.append(...children);
  return node;
}
function svg(tag: string, attrs: Record<string, string | number> = {}): SVGElement {
  const node = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
}

/** Durée lisible : « 45 s », « 3 min 05 ». */
function duration(seconds: number | null): string {
  if (seconds === null) return "—";
  const s = Math.round(seconds);
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, "0")}`;
}

const PAGE_LABELS = new Map<string, string>([
  ["/fr/", "Accueil"], ["/", "Accueil (anglais)"], [INDEX.fr, "Tous les outils"], [INDEX.en, "Tous les outils (anglais)"],
  ["/fr/modeles/", "Tous les modèles"], ["/templates/", "Tous les modèles (anglais)"], [ACCOUNT.fr, "Compte"], [ACCOUNT.en, "Compte (anglais)"],
  ...TOOLS.flatMap((tool): [string, string][] => [[toolPath(tool, "fr"), tool.fr.name], [toolPath(tool, "en"), `${tool.fr.name} (anglais)`]]),
]);
const pageName = (page: string) => PAGE_LABELS.get(page) ?? page;

function card(label: string, value: string, now: number | null, before: number | null, comparable: boolean, note?: string): HTMLElement {
  const node = el("div", { class: "stats-card" }, el("dt", { class: "stats-card__label" }, label), el("dd", { class: "stats-card__value" }, value));
  if (comparable && now !== null && before) {
    const ratio = (now - before) / before;
    const tone = Math.abs(ratio) < 0.0005 ? "flat" : ratio > 0 ? "up" : "down";
    node.append(el("dd", { class: `stats-card__delta stats-card__delta--${tone}` }, `${ratio > 0 ? "+" : ""}${pf.format(ratio)}`, el("span", { class: "stats-card__vs" }, " par rapport à avant")));
  }
  if (note) node.append(el("dd", { class: "stats-card__note" }, note));
  return node;
}

function cards(data: Payload): HTMLElement {
  const t: Totals = data.totals;
  const p: Totals = data.previousTotals;
  const c = data.comparable;
  return el(
    "dl",
    { class: "stats-cards" },
    card("Visites", nf.format(t.visits), t.visits, p.visits, c),
    card("Pages vues", nf.format(t.views), t.views, p.views, c, t.pagesPerVisit === null ? undefined : `${t.pagesPerVisit.toFixed(1).replace(".", ",")} par visite`),
    card("Temps moyen par visite", duration(t.secondsPerVisit), t.secondsPerVisit, p.secondsPerVisit, c),
    card("Téléchargements", nf.format(t.downloads), t.downloads, p.downloads, c),
  );
}

type PageRow = Payload["pages"][number];
const COLUMNS: [string, (p: PageRow) => number, (p: PageRow) => string][] = [
  ["Vues", (p) => p.views, (p) => nf.format(p.views)],
  ["Arrivées ici", (p) => p.entries, (p) => nf.format(p.entries)],
  ["Temps moyen", (p) => p.secondsPerView, (p) => duration(p.secondsPerView)],
  ["Partis d'ici", (p) => p.exits, (p) => `${nf.format(p.exits)} (${pf.format(p.exits / p.views)})`],
  ["Téléchargements", (p) => p.downloads, (p) => nf.format(p.downloads)],
];
const SHORT = 12;

/** Une ligne par page, triée par la colonne choisie. */
function pagesTable(pages: PageRow[]): HTMLElement {
  let sorted = 0;
  let all = false;
  const heads = COLUMNS.map(([name], i) => {
    const button = el("button", { type: "button", class: "stats-sort" }, name);
    button.addEventListener("click", () => { sorted = i; draw(); });
    return el("th", { scope: "col" }, button);
  });
  const body = el("tbody");
  const more = el("button", { type: "button", class: "stats-link" });
  more.addEventListener("click", () => { all = !all; draw(); });
  function draw(): void {
    heads.forEach((th, i) => (i === sorted ? th.setAttribute("aria-sort", "descending") : th.removeAttribute("aria-sort")));
    const rows = [...pages].sort((a, b) => COLUMNS[sorted]![1](b) - COLUMNS[sorted]![1](a));
    body.replaceChildren(...(all ? rows : rows.slice(0, SHORT)).map((p) => el("tr", {}, el("th", { scope: "row" }, el("a", { href: p.page, title: p.page }, pageName(p.page))), ...COLUMNS.map(([, , text]) => el("td", {}, text(p))))));
    more.textContent = all ? "Voir moins" : `Voir les ${pages.length} pages`;
    more.hidden = pages.length <= SHORT;
  }
  draw();
  return panel("Pages visitées", el("div", { class: "stats-scroll", tabindex: "0", role: "region", "aria-label": "Pages visitées" }, el("table", { class: "stats-table" }, el("thead", {}, el("tr", {}, el("th", { scope: "col" }, "Page"), ...heads)), body)), more);
}

interface Series {
  name: string;
  values: number[];
  tone: number;
}

/** Courbes par jour (une ou plusieurs séries), axe Y à 0, table de données équivalente dans <details>. */
function lineChart(title: string, days: string[], series: Series[]): HTMLElement {
  const W = 640;
  const H = 220;
  const pad = { top: 12, right: 12, bottom: 28, left: 44 };
  const max = Math.max(1, ...series.flatMap((s) => s.values));
  const step = niceStep(max);
  const top = Math.ceil(max / step) * step;
  const x = (i: number) => pad.left + (days.length === 1 ? (W - pad.left - pad.right) / 2 : (i * (W - pad.left - pad.right)) / (days.length - 1));
  const y = (v: number) => pad.top + (1 - v / top) * (H - pad.top - pad.bottom);

  const chart = svg("svg", { viewBox: `0 0 ${W} ${H}`, class: "stats-chart", role: "img", "aria-label": `${title} : ${series.map((s) => `${s.name} ${nf.format(sum(s.values))}`).join(", ")}` });
  for (let v = 0; v <= top; v += step) {
    chart.append(svg("line", { x1: pad.left, x2: W - pad.right, y1: y(v), y2: y(v), class: "stats-chart__grid" }));
    const label = svg("text", { x: pad.left - 6, y: y(v) + 4, class: "stats-chart__tick", "text-anchor": "end" });
    label.textContent = compact(v);
    chart.append(label);
  }
  const every = Math.max(1, Math.ceil(days.length / 6));
  days.forEach((day, i) => {
    if (i % every !== 0 && i !== days.length - 1) return;
    if (i !== days.length - 1 && days.length - 1 - i < every / 2) return;
    const label = svg("text", { x: x(i), y: H - 8, class: "stats-chart__tick", "text-anchor": days.length === 1 ? "middle" : i === 0 ? "start" : i === days.length - 1 ? "end" : "middle" });
    label.textContent = fmtDay(day);
    chart.append(label);
  });
  for (const s of series) {
    const points = s.values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
    if (s.values.length > 1) chart.append(svg("polyline", { points, class: `stats-chart__line stats-tone-${s.tone}` }));
    if (s.values.length <= 31) s.values.forEach((v, i) => chart.append(svg("circle", { cx: x(i), cy: y(v), r: s.values.length === 1 ? 5 : 2.5, class: `stats-chart__dot stats-tone-${s.tone}` })));
  }

  const tip = el("div", { class: "stats-tip", hidden: "" });
  const cross = svg("line", { y1: pad.top, y2: H - pad.bottom, class: "stats-chart__cross", visibility: "hidden" });
  chart.append(cross);
  const plot = el("div", { class: "stats-plot" }, chart, tip);
  plot.addEventListener("pointermove", (event) => {
    const box = chart.getBoundingClientRect();
    const at = ((event.clientX - box.left) / box.width) * W;
    const i = Math.max(0, Math.min(days.length - 1, Math.round(((at - pad.left) / (W - pad.left - pad.right)) * (days.length - 1))));
    cross.setAttribute("x1", String(x(i)));
    cross.setAttribute("x2", String(x(i)));
    cross.setAttribute("visibility", "visible");
    tip.replaceChildren(el("span", {}, fmtDay(days[i]!)), ...series.map((s) => el("span", { class: "stats-tip__row" }, el("span", { class: `stats-swatch stats-tone-${s.tone}` }), el("strong", {}, nf.format(s.values[i] ?? 0)), s.name)));
    tip.hidden = false;
    tip.style.left = `${Math.min(Math.max((x(i) / W) * box.width, tip.offsetWidth / 2), box.width - tip.offsetWidth / 2)}px`;
  });
  plot.addEventListener("pointerleave", () => { tip.hidden = true; cross.setAttribute("visibility", "hidden"); });

  const legend = el("ul", { class: "stats-legend" }, ...series.map((s) => el("li", {}, el("span", { class: `stats-swatch stats-tone-${s.tone}`, "aria-hidden": "true" }), `${s.name} (${nf.format(sum(s.values))})`)));
  const table = el(
    "table",
    { class: "stats-table" },
    el("thead", {}, el("tr", {}, el("th", { scope: "col" }, "Jour"), ...series.map((s) => el("th", { scope: "col" }, s.name)))),
    el("tbody", {}, ...days.map((day, i) => el("tr", {}, el("th", { scope: "row" }, fmtDay(day)), ...series.map((s) => el("td", {}, nf.format(s.values[i] ?? 0)))))),
  );
  return panel(title, legend, plot, el("details", { class: "stats-details" }, el("summary", {}, "Voir les données"), table));
}

/** Liste de barres horizontales (top N). */
function barList(title: string, items: { key: string; count: number }[], label: (key: string) => string = (key) => key): HTMLElement {
  if (items.length === 0) return panel(title, el("p", { class: "stats-empty" }, "Aucune donnée sur la période."));
  const max = Math.max(...items.map((i) => i.count));
  const total = sum(items.map((i) => i.count));
  const list = el(
    "ol",
    { class: "stats-bars" },
    ...items.map((item) => {
      const bar = el("span", { class: "stats-bars__fill", "aria-hidden": "true" });
      bar.style.setProperty("--w", `${((item.count / max) * 100).toFixed(1)}%`);
      return el(
        "li",
        { class: "stats-bars__row" },
        el("span", { class: "stats-bars__label" }, label(item.key)),
        el("span", { class: "stats-bars__value" }, `${nf.format(item.count)} · ${pf.format(item.count / total)}`),
        el("span", { class: "stats-bars__track" }, bar),
      );
    }),
  );
  return panel(title, list);
}

/** Temps de traitement : une barre empilée par moteur (tranches), plus la table équivalente. */
function timeByEngine(data: Payload): HTMLElement {
  const engines = Object.keys(data.timeByEngine).sort();
  const title = "Temps de traitement par moteur";
  if (engines.length === 0) return panel(title, el("p", { class: "stats-empty" }, "Aucune donnée sur la période."));
  const rows = engines.map((engine) => {
    const buckets = data.timeByEngine[engine]!;
    const total = sum(Object.values(buckets));
    const stack = el("span", { class: "stats-stack", role: "img", "aria-label": `${engine.toUpperCase()} : ${TIME_ORDER.map((b) => `${TIME_LABELS[b]} ${pf.format((buckets[b] ?? 0) / total)}`).join(", ")}` });
    TIME_ORDER.forEach((b, i) => {
      const share = (buckets[b] ?? 0) / total;
      if (share <= 0) return;
      const part = el("span", { class: `stats-stack__part stats-seq-${i}` });
      part.style.setProperty("--w", `${(share * 100).toFixed(2)}%`);
      stack.append(part);
    });
    return el("div", { class: "stats-stack__row" }, el("span", { class: "stats-bars__label" }, `${engine === "webgpu" ? "WebGPU" : "WASM"} (${nf.format(total)})`), stack);
  });
  const legend = el("ul", { class: "stats-legend" }, ...TIME_ORDER.map((b, i) => el("li", {}, el("span", { class: `stats-swatch stats-seq-${i}`, "aria-hidden": "true" }), TIME_LABELS[b]!)));
  const table = el(
    "table",
    { class: "stats-table" },
    el("thead", {}, el("tr", {}, el("th", { scope: "col" }, "Moteur"), ...TIME_ORDER.map((b) => el("th", { scope: "col" }, TIME_LABELS[b]!)))),
    el("tbody", {}, ...engines.map((e) => el("tr", {}, el("th", { scope: "row" }, e === "webgpu" ? "WebGPU" : "WASM"), ...TIME_ORDER.map((b) => el("td", {}, nf.format(data.timeByEngine[e]![b] ?? 0)))))),
  );
  return panel(title, legend, ...rows, el("details", { class: "stats-details" }, el("summary", {}, "Voir les données"), table));
}

function panel(title: string, ...children: Node[]): HTMLElement {
  return el("section", { class: "stats-panel" }, el("h2", { class: "stats-panel__title" }, title), ...children);
}

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
function niceStep(max: number): number {
  const raw = max / 4;
  const pow = 10 ** Math.floor(Math.log10(raw));
  return ([1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? raw) || 1;
}
const compact = (v: number) => (v >= 10_000 ? `${nf.format(Math.round(v / 1000))} k` : nf.format(v));

// ——— Page ———

const root = document.querySelector<HTMLElement>("#stats");
if (!root) throw new Error("#stats introuvable");

const status = el("p", { class: "stats-status", role: "status" });
const content = el("div", { class: "stats-content" });
const range = el("p", { class: "stats-range" });
const demoBadge = el("span", { class: "stats-demo", hidden: "" }, "Données de démonstration");
const periods = el("div", { class: "stats-periods", role: "group", "aria-label": "Période" });

/** Cet appareil est celui du propriétaire : ses visites ne comptent pas, sauf s'il en décide autrement ici. */
const ownDevice = el("p", { class: "stats-own", hidden: "" });
function drawOwnDevice(): void {
  let own: string | null;
  try {
    own = localStorage.getItem(OWN_DEVICE_KEY);
    if (own === null) localStorage.setItem(OWN_DEVICE_KEY, (own = "1"));
  } catch { return; }
  const button = el("button", { type: "button", class: "stats-link" }, own === "1" ? "Compter quand même" : "Ne plus compter");
  button.addEventListener("click", () => { localStorage.setItem(OWN_DEVICE_KEY, own === "1" ? "0" : "1"); drawOwnDevice(); });
  ownDevice.replaceChildren(own === "1" ? "Vos visites depuis ce navigateur ne sont pas comptées. Ouvrez cette page une fois sur votre téléphone pour l'exclure aussi. " : "Vos visites depuis ce navigateur sont comptées. ", button);
  ownDevice.hidden = false;
}

function initialPeriod(): string {
  const p = new URLSearchParams(location.search).get("period");
  return PERIOD_LABELS.some(([k]) => k === p) ? p! : "7";
}
let current = initialPeriod();
for (const [key, label] of PERIOD_LABELS) {
  const button = el("button", { type: "button", class: "stats-periods__btn", "data-period": key, "aria-pressed": String(key === current) }, label);
  button.addEventListener("click", () => {
    if (key === current) return;
    current = key;
    for (const b of periods.querySelectorAll("button")) b.setAttribute("aria-pressed", String(b.dataset.period === key));
    const url = new URL(location.href);
    url.searchParams.set("period", key);
    history.replaceState(null, "", url);
    void load();
  });
  periods.append(button);
}

root.append(
  el("header", { class: "stats-header" }, el("div", {}, el("h1", { class: "stats-title" }, "Statistiques Cutova"), range), demoBadge, periods),
  status,
  content,
  ownDevice,
  el("p", { class: "stats-footnote" }, "Seules les vraies visites sont comptées, sans suivre personne : nos essais et les robots sont écartés. « Partis d'ici » : la page était la dernière de la visite. Les personnes dont le navigateur demande à ne pas être suivi ne sont pas comptées."),
);

async function load(): Promise<void> {
  status.textContent = "Chargement…";
  root!.setAttribute("aria-busy", "true");
  try {
    const response = await fetch(`/api/stats?period=${encodeURIComponent(current)}`, { credentials: "same-origin", cache: "no-store" });
    if (response.status === 403) throw new Error("Accès refusé : connectez-vous via Cloudflare Access.");
    if (!response.ok) throw new Error(`Données indisponibles (erreur ${response.status}).`);
    const data = (await response.json()) as Payload;
    render(data);
    if (!data.demo) drawOwnDevice();
    status.textContent = "";
  } catch (error) {
    content.replaceChildren();
    status.textContent = error instanceof Error ? error.message : "Données indisponibles.";
  } finally {
    root!.removeAttribute("aria-busy");
  }
}

function render(data: Payload): void {
  demoBadge.hidden = !data.demo;
  range.textContent = data.range.start === data.range.end ? fmtDay(data.range.start) : `Du ${fmtDay(data.range.start)} au ${fmtDay(data.range.end)}`;
  if (data.since && data.since > data.range.start) range.textContent += ` · compté depuis le ${fmtDay(data.since)}`;
  if (!data.since || data.totals.views === 0) {
    content.replaceChildren(cards(data), el("p", { class: "stats-empty" }, "Aucune visite comptée sur cette période."));
    return;
  }
  const from = (key: string) => SOURCE_LABELS[key] ?? key;
  content.replaceChildren(
    cards(data),
    ...(data.days.length > 1
      ? [lineChart("Jour par jour", data.days, [
          { name: "Visites", values: data.series.visits, tone: 1 },
          { name: "Pages vues", values: data.series.views, tone: 2 },
          { name: "Téléchargements", values: data.series.downloads, tone: 3 },
        ])]
      : []),
    pagesTable(data.pages),
    el(
      "div",
      { class: "stats-grid" },
      barList("D'où viennent les visites", data.sources, from),
      barList("Où les gens quittent le site", data.pages.filter((p) => p.exits > 0).map((p) => ({ key: p.page, count: p.exits })).sort((a, b) => b.count - a.count).slice(0, 10), pageName),
      barList("D'une page à l'autre", data.paths.map((p) => ({ key: `${pageName(p.from)} → ${pageName(p.to)}`, count: p.count }))),
      barList("Langues", data.langs, (key) => LANG_LABELS[key] ?? key),
    ),
    el(
      "div",
      { class: "stats-grid" },
      barList("Le Pass, étape par étape", data.pass, (key) => PASS_LABELS[key] ?? key),
      barList("Offres vues", data.offersSeen, (key) => OFFER_LABELS[key] ?? key),
      barList("Offres cliquées", data.offersClicked, (key) => OFFER_LABELS[key] ?? key),
    ),
    el(
      "details",
      { class: "stats-more" },
      el("summary", {}, "Détourage et fichiers"),
      el(
        "div",
        { class: "stats-grid" },
        panel("Détourages", el("p", {}, `${nf.format(data.totals.cutouts)} réussis, ${nf.format(data.totals.failures)} échoués`)),
        barList("Fonctions du détourage", data.tools, (key) => TOOL_LABELS[key] ?? key),
        barList("Formats téléchargés", data.formats, (key) => key.toUpperCase()),
        timeByEngine(data),
      ),
    ),
  );
}

void load();

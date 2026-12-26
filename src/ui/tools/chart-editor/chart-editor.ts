import { isFrench, tr } from "../../../i18n/tr.ts";
import { editorBar, h, saveFile } from "../../dom.ts";
import { choices } from "../../editors/sheet-editor.ts";
import { parseTable, ticks, type ChartData } from "./parse.ts";
import "./chart-editor.css";

type Kind = "bar" | "hbar" | "line" | "donut";
const SAMPLE = isFrench ? "Mois\tBoutique\tEn ligne\nJanvier\t120\t80\nFévrier\t135\t110\nMars\t128\t150\nAvril\t160\t190\nMai\t172\t240" : "Month\tShop\tOnline\nJanuary\t120\t80\nFebruary\t135\t110\nMarch\t128\t150\nApril\t160\t190\nMay\t172\t240";
/** Teintes distinctes, aussi pour les daltoniens les plus fréquents ; la première est réglable. */
const PALETTE = ["#2546eb", "#f79009", "#0b7a55", "#d1397c", "#7a22c9", "#64748b", "#0e93b8", "#a34400"];
const INK = "#131a33";
const MUTED = "#535d78";
const W = 1600;
const H = 1000;

export function mount(): HTMLElement {
  let kind: Kind = "bar";
  let title = tr("Ventes par mois", "Sales by month");
  let source = "";
  let color = PALETTE[0];
  let values = true;
  let text = SAMPLE;
  const canvas = h("canvas", { width: W, height: H, role: "img" });
  const ctx = canvas.getContext("2d")!;
  const status = h("p.ed-note", { role: "status" });
  const panel = h("div.ed-panel");
  const format = (n: number) => n.toLocaleString(isFrench ? "fr-FR" : "en-US", { maximumFractionDigits: 2 });
  const font = (size: number, bold = false) => { ctx.font = `${bold ? 700 : 400} ${size}px "Schibsted Grotesk", sans-serif`; };
  const label = (s: string, x: number, y: number, max: number, align: CanvasTextAlign, fill = INK) => {
    ctx.textAlign = align;
    ctx.fillStyle = fill;
    let cut = s;
    while (cut.length > 1 && ctx.measureText(cut).width > max) cut = `${cut.slice(0, -2).trimEnd()}…`;
    ctx.fillText(cut, x, y);
  };
  const colorOf = (i: number) => (i === 0 ? color : PALETTE.filter((c) => c !== color)[(i - 1) % (PALETTE.length - 1)]);

  function axes(data: ChartData, top: number, bottom: number): void {
    const horizontal = kind === "hbar";
    const all = data.series.flatMap((s) => s.values);
    const marks = ticks(Math.min(...all), Math.max(...all));
    const [low, high] = [marks[0], marks.at(-1)!];
    font(26);
    const left = horizontal ? Math.min(420, Math.max(...data.labels.map((l) => ctx.measureText(l).width)) + 90) : Math.max(...marks.map((m) => ctx.measureText(format(m)).width)) + 90;
    const right = W - (horizontal ? 130 : 70);
    const pos = (v: number) => (horizontal ? left + ((v - low) / (high - low)) * (right - left) : bottom - ((v - low) / (high - low)) * (bottom - top));
    ctx.textBaseline = "middle";
    ctx.lineWidth = 2;
    for (const mark of marks) {
      ctx.strokeStyle = mark === 0 ? "#8a93a8" : "#e3e7ef";
      ctx.beginPath();
      if (horizontal) { ctx.moveTo(pos(mark), top); ctx.lineTo(pos(mark), bottom); } else { ctx.moveTo(left, pos(mark)); ctx.lineTo(right, pos(mark)); }
      ctx.stroke();
      if (horizontal) label(format(mark), pos(mark), bottom + 30, 200, "center", MUTED);
      else label(format(mark), left - 16, pos(mark), 300, "right", MUTED);
    }
    const n = data.labels.length;
    const span = (horizontal ? bottom - top : right - left) / n;
    const count = data.series.length;
    const thick = Math.min(110, (span * 0.72) / count);
    // Trop de libellés : on en saute, jamais de texte qui se chevauche.
    const every = horizontal ? Math.ceil(34 / span) : Math.max(1, Math.ceil(Math.min(170, Math.max(...data.labels.map((l) => ctx.measureText(l).width)) + 14) / span));
    const middle = (i: number) => (horizontal ? top : left) + span * (i + 0.5);
    data.labels.forEach((l, i) => {
      if (i % every) return;
      if (horizontal) label(l, left - 16, middle(i), left - 80, "right");
      else label(l, middle(i), bottom + 32, span * every - 10, "center");
    });
    data.series.forEach((s, j) => {
      ctx.fillStyle = ctx.strokeStyle = colorOf(j);
      if (kind === "line") {
        ctx.lineWidth = 7;
        ctx.lineJoin = "round";
        ctx.beginPath();
        s.values.forEach((v, i) => ctx.lineTo(middle(i), pos(v)));
        ctx.stroke();
        if (n <= 24) s.values.forEach((v, i) => { ctx.beginPath(); ctx.arc(middle(i), pos(v), 10, 0, 7); ctx.fill(); });
      } else s.values.forEach((v, i) => {
        const start = middle(i) - (thick * count) / 2 + thick * j + 2;
        const [a, b] = [Math.min(pos(0), pos(v)), Math.abs(pos(v) - pos(0))];
        if (horizontal) ctx.fillRect(a, start, b, thick - 4); else ctx.fillRect(start, a, thick - 4, b);
      });
      if (!values || (kind === "line" ? count > 1 || n > 12 : thick < (horizontal ? 26 : 44))) return;
      font(24, true);
      s.values.forEach((v, i) => {
        const center = middle(i) - (thick * count) / 2 + thick * (j + 0.5);
        if (horizontal) label(format(v), pos(v) + (v < 0 ? -12 : 12), center, 200, v < 0 ? "right" : "left");
        else label(format(v), kind === "line" ? middle(i) : center, pos(v) + (v < 0 ? 24 : kind === "line" ? -30 : -20), 200, "center");
      });
      font(26);
    });
  }

  function donut(data: ChartData, top: number, bottom: number): void {
    const parts = data.labels.map((name, i) => ({ name, value: Math.max(0, data.series[0].values[i]) }));
    const total = parts.reduce((s, p) => s + p.value, 0);
    if (!total) return;
    const radius = (bottom - top) / 2;
    const [cx, cy] = [120 + radius, (top + bottom) / 2];
    let angle = -Math.PI / 2;
    const step = Math.min(76, (bottom - top) / parts.length);
    parts.forEach((p, i) => {
      const next = angle + (p.value / total) * 2 * Math.PI;
      ctx.fillStyle = colorOf(i);
      ctx.beginPath();
      ctx.arc(cx, cy, radius, angle, next);
      ctx.arc(cx, cy, radius * 0.58, next, angle, true);
      ctx.fill();
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 6;
      ctx.stroke();
      angle = next;
      const y = cy + (i - (parts.length - 1) / 2) * step;
      ctx.fillStyle = colorOf(i);
      ctx.fillRect(cx + radius + 100, y - 15, 30, 30);
      font(30, true);
      label(p.name, cx + radius + 150, y, 330, "left");
      font(30);
      label(`${format(Math.round((p.value / total) * 1000) / 10)} %${values ? `  (${format(p.value)})` : ""}`, W - 70, y, 330, "right", MUTED);
    });
    font(64, true);
    label(format(total), cx, cy, radius, "center");
  }

  function draw(): void {
    const data = parseTable(text);
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, W, H);
    ctx.textBaseline = "middle";
    const ok = data.labels.length > 0 && data.series.length > 0;
    png.disabled = !ok;
    const notes: string[] = [];
    if (!ok) { status.textContent = tr("Collez au moins deux colonnes : un nom et un chiffre.", "Paste at least two columns: a name and a number."); return; }
    font(52, true);
    if (title) label(title, 70, 84, W - 140, "left");
    const legend = kind !== "donut" && data.series.length > 1;
    let top = title ? 160 : 70;
    if (legend) {
      let x = 70;
      data.series.forEach((s, i) => {
        const name = s.name || `${tr("Série", "Series")} ${i + 1}`;
        font(28);
        ctx.fillStyle = colorOf(i);
        ctx.fillRect(x, top - 14, 28, 28);
        label(name, x + 42, top, 260, "left");
        x += Math.min(260, ctx.measureText(name).width) + 90;
      });
      top += 60;
    }
    const bottom = H - (source ? 130 : 90);
    if (kind === "donut") donut(data, top, bottom); else axes(data, top, bottom);
    if (source) { font(24); label(source, 70, H - 36, W - 140, "left", MUTED); }
    if (kind === "donut" && data.labels.length > 6) notes.push(tr("Beaucoup de parts : des barres seraient plus lisibles.", "Many slices: bars would be easier to read."));
    if (kind === "donut" && data.series[0].values.some((v) => v < 0)) notes.push(tr("Les valeurs négatives ne sont pas affichées dans un anneau.", "Negative values are not shown in a donut."));
    status.textContent = notes.join(" ") || `${data.labels.length} ${tr("lignes", "rows")}, ${data.series.length} ${tr("série(s)", "series")}.`;
    canvas.setAttribute("aria-label", `${title}. ${data.labels.map((l, i) => `${l} : ${data.series.map((s) => format(s.values[i])).join(", ")}`).join(" ; ")}`);
  }

  function render(): void {
    panel.replaceChildren(
      h("fieldset", {}, h("legend", {}, tr("Données", "Data")), h("div.ed-grid", {}, h("label.ed-wide", {}, tr("Collez un tableau (Excel, Sheets, CSV)", "Paste a table (Excel, Sheets, CSV)"), h("textarea.chart-data", { rows: 8, value: text, spellcheck: false, oninput: (e) => { text = (e.target as HTMLTextAreaElement).value; draw(); } })))),
      h("fieldset", {}, h("legend", {}, tr("Type", "Type")), choices({ bar: tr("Barres", "Bars"), hbar: tr("Barres couchées", "Horizontal bars"), line: tr("Courbe", "Line"), donut: tr("Anneau", "Donut") }, kind, (v) => { kind = v as Kind; render(); })),
      h("fieldset", {}, h("legend", {}, tr("Présentation", "Presentation")), h("div.ed-grid", {},
        h("label.ed-wide", {}, tr("Titre", "Title"), h("input", { value: title, oninput: (e) => { title = (e.target as HTMLInputElement).value; draw(); } })),
        h("label.ed-wide", {}, tr("Source ou note", "Source or note"), h("input", { value: source, oninput: (e) => { source = (e.target as HTMLInputElement).value; draw(); } })),
        h("label", {}, tr("Couleur principale", "Main colour"), h("input", { type: "color", value: color, oninput: (e) => { color = (e.target as HTMLInputElement).value; draw(); } }))),
        h("label.ed-check", {}, h("input", { type: "checkbox", checked: values, onchange: (e) => { values = (e.target as HTMLInputElement).checked; draw(); } }), tr("Afficher les valeurs", "Show values"))));
    draw();
  }

  const png = h("button.btn.btn-primary", { type: "button", onclick: () => canvas.toBlob((blob) => blob && saveFile(blob, "graphique.png", "image/png")) }, tr("Télécharger en PNG", "Download PNG"));
  render();
  void Promise.all([document.fonts.load('400 20px "Schibsted Grotesk"'), document.fonts.load('700 20px "Schibsted Grotesk"')]).then(draw);
  return h("div.ed", {}, editorBar(status, png), h("div.ed-body", {}, panel, h("div.ed-view.chart-view", {}, canvas)));
}

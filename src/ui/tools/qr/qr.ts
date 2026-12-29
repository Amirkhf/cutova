import { encode } from "uqr";
import { tr } from "../../../i18n/tr.ts";
import { editorBar, h, saveFile } from "../../dom.ts";
import { choices, inputs, type Field, type Row } from "../../editors/sheet-editor.ts";
import { qrPayload, type QrKind } from "./payload.ts";
import "./qr.css";

const FIELDS: Record<QrKind, Field[]> = {
  url: [["url", tr("Adresse du site", "Website address"), "wide", "https://"]],
  text: [["text", tr("Texte", "Text"), "area"]],
  wifi: [["ssid", tr("Nom du réseau", "Network name"), "wide"], ["password", tr("Mot de passe du Wi-Fi", "Wi-Fi password"), "wide"]],
  contact: [["name", tr("Nom", "Name"), "wide"], ["tel", tr("Téléphone", "Phone")], ["email", "E-mail"], ["org", tr("Entreprise", "Company")], ["site", tr("Site", "Website")]],
};

/** Contraste WCAG entre deux couleurs « #rrggbb ». */
function contrast(a: string, b: string): number {
  const light = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
  const [x, y] = [light(a), light(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

export function mount(): HTMLElement {
  let kind: QrKind = "url";
  const fields: Row = {};
  const color = { dark: "#131a33", light: "#ffffff" };
  let caption = "";
  let matrix: boolean[][] | null = null;
  const canvas = h("canvas", { width: 1200, height: 1200, role: "img" });
  const status = h("p.ed-note", { role: "status" });
  const panel = h("div.ed-panel");
  const png = h("button.btn.btn-primary", { type: "button", onclick: () => canvas.toBlob((blob) => blob && saveFile(blob, "code-qr.png", "image/png")) }, tr("Télécharger en PNG", "Download PNG"));
  const svg = h("button.btn.btn-secondary", { type: "button", onclick: () => saveFile(toSvg(), "code-qr.svg", "image/svg+xml") }, "SVG");

  /** Zone blanche de 4 modules autour du code, comme le demande la norme. */
  const layout = () => ({ total: matrix!.length + 8, extra: caption ? 4 : 0 });

  function toSvg(): string {
    const { total, extra } = layout();
    const path = matrix!.flatMap((row, y) => row.map((on, x) => (on ? `M${x + 4} ${y + 4}h1v1h-1z` : ""))).join("");
    const text = caption ? `<text x="${total / 2}" y="${total + 1}" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="2.4" fill="${color.dark}">${caption.replace(/[&<>]/g, (c) => `&#${c.charCodeAt(0)};`)}</text>` : "";
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total + extra}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="${color.light}"/><path fill="${color.dark}" d="${path}"/>${text}</svg>`;
  }

  function draw(): void {
    const value = qrPayload(kind, fields);
    let problem = "";
    try { matrix = value ? encode(value, { ecc: "M", border: 0 }).data : null; } catch { matrix = null; problem = tr("Ce texte est trop long pour un code QR.", "This text is too long for a QR code."); }
    png.disabled = svg.disabled = !matrix;
    canvas.classList.toggle("qr-empty", !matrix);
    canvas.setAttribute("aria-label", matrix ? tr("Aperçu du code QR", "QR code preview") : tr("Code QR vide", "Empty QR code"));
    if (matrix) {
      const { total, extra } = layout();
      // Nombre entier de pixels par module : bords parfaitement nets.
      const unit = Math.ceil(1200 / total);
      canvas.width = unit * total;
      canvas.height = unit * (total + extra);
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = color.light;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = color.dark;
      matrix.forEach((row, y) => row.forEach((on, x) => { if (on) ctx.fillRect((x + 4) * unit, (y + 4) * unit, unit, unit); }));
      if (caption) { ctx.font = `700 ${unit * 2.4}px "Schibsted Grotesk", sans-serif`; ctx.textAlign = "center"; ctx.fillText(caption, canvas.width / 2, unit * (total + 1), canvas.width - unit * 4); }
      if (contrast(color.dark, color.light) < 4) problem = tr("Ces couleurs sont trop proches : le code risque de ne pas être lu.", "These colours are too close: the code may not scan.");
    }
    status.textContent = problem || (matrix ? tr("Testez le code avec votre téléphone avant de l'imprimer.", "Test the code with your phone before printing it.") : tr("Remplissez le contenu pour créer le code.", "Fill in the content to create the code."));
  }

  function render(): void {
    const colorInput = (label: string, key: keyof typeof color) => h("label", {}, label, h("input", { type: "color", value: color[key], oninput: (e) => { color[key] = (e.target as HTMLInputElement).value; draw(); } }));
    panel.replaceChildren(
      h("fieldset", {}, h("legend", {}, tr("Type", "Type")), choices({ url: tr("Lien", "Link"), text: tr("Texte", "Text"), wifi: "Wi-Fi", contact: "Contact" }, kind, (v) => { kind = v as QrKind; render(); })),
      h("fieldset", {}, h("legend", {}, tr("Contenu", "Content")), inputs(FIELDS[kind], fields, draw)),
      h("fieldset", {}, h("legend", {}, tr("Apparence", "Appearance")), h("div.ed-grid", {}, colorInput(tr("Couleur", "Colour"), "dark"), colorInput(tr("Fond", "Background"), "light"),
        h("label.ed-wide", {}, tr("Texte sous le code (facultatif)", "Text under the code (optional)"), h("input", { value: caption, maxLength: 30, oninput: (e) => { caption = (e.target as HTMLInputElement).value.trim(); draw(); } })))));
    draw();
  }
  render();
  return h("div.ed", {}, editorBar(status, svg, png), h("div.ed-body", {}, panel, h("div.ed-view.qr-view", {}, canvas)));
}

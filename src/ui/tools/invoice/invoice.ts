import "./invoice.css";
import { isFrench, tr } from "../../../i18n/tr.ts";
import { filePicker, h } from "../../dom.ts";
import { choices, COLORS, inputs, lines, rowList, sheetEditor, type Row } from "../../editors/sheet-editor.ts";
import { num, totals, type Line } from "./totals.ts";

interface Invoice {
  kind: string;
  color: string;
  currency: string;
  noTax: boolean;
  logo: string;
  fields: Row;
  items: Row[];
}

const date = (days = 0) => new Date(Date.now() + days * 864e5).toLocaleDateString("sv-SE");
const LINE: Row = { b: "1", d: isFrench ? "20" : "" };
const blank = (): Invoice => ({ kind: "facture", color: "#16204a", currency: "EUR", noTax: false, logo: "", items: [{ ...LINE }],
  fields: { numero: `${new Date().getFullYear()}-001`, date: date(), echeance: date(30), notes: tr("Paiement par virement. IBAN : \nEn cas de retard : pénalités au taux légal en vigueur et indemnité forfaitaire de 40 € pour frais de recouvrement (clients professionnels).", "Payment by bank transfer. IBAN: ") } });
const EXAMPLE = (): Invoice => {
  const invoice = blank();
  Object.assign(invoice.fields, { nom: tr("Atelier Lison", "Lison Studio"), vous: tr("Lison Bernard, entrepreneur individuel\n8 rue des Lilas, 69003 Lyon\ncontact@atelier-lison.example\nSIRET 000 000 000 00000", "8 Lilac Street, Lyon\ncontact@lison-studio.example"), client: tr("Librairie des Quais", "Quayside Books"), adresse: tr("12 quai de Saône\n69002 Lyon", "12 River Street\nLyon") });
  invoice.items = [{ a: tr("Création d'une affiche A2", "A2 poster design"), b: "1", c: "320", d: "20" }, { a: tr("Déclinaison pour les réseaux", "Social media versions"), b: "4", c: "45,50", d: "20" }, { a: tr("Impression, 50 exemplaires", "Printing, 50 copies"), b: "50", c: "1,80", d: "20" }];
  return invoice;
};
const KINDS = { facture: tr("Facture", "Invoice"), devis: tr("Devis", "Quote") };
const CURRENCIES = { EUR: "€ EUR", USD: "$ USD", GBP: "£ GBP", CHF: "CHF", CAD: "$ CAD", MAD: "MAD" };

async function logoPng(file: File): Promise<string> {
  const image = await createImageBitmap(file);
  const canvas = h("canvas", { width: 440, height: Math.round((440 * image.height) / image.width) });
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/png");
}

function sheet(inv: Invoice): HTMLElement {
  const { fields: f, kind, noTax } = inv;
  const locale = isFrench ? "fr-FR" : "en-GB";
  const money = (n: number) => n.toLocaleString(locale, { style: "currency", currency: inv.currency });
  const day = (s?: string) => (s ? new Date(`${s}T12:00`).toLocaleDateString(locale) : "");
  const items: Line[] = inv.items.filter((r) => r.a || r.c).map((r) => ({ label: r.a ?? "", qty: num(r.b), price: num(r.c), rate: noTax ? 0 : num(r.d) }));
  const sum = totals(items);
  const row = (cls: string, ...cells: string[]) => h(`div.${cls}` as "div", {}, ...cells.filter((_, i) => !noTax || i !== 3).map((c) => h("p", {}, c)));
  const total = (cls: string, label: string, value: number) => h(cls ? `div.${cls}` as "div" : "div", {}, h("p", {}, label), h("p", {}, money(value)));
  const el = h(noTax ? "div.inv.inv--notax" : "div.inv", {},
    h("div.inv-top", {},
      h("div", {}, inv.logo ? h("img", { src: inv.logo, alt: "" }) : null, h("p.inv-strong", {}, f.nom || tr("Votre entreprise", "Your company")), ...lines(f.vous).map((s) => h("p", {}, s))),
      h("div", {}, h("p.inv-title", {}, KINDS[kind as keyof typeof KINDS]), h("p.inv-strong", {}, `${tr("N°", "No.")} ${f.numero ?? ""}`), h("p", {}, `${tr("Date :", "Date:")} ${day(f.date)}`), f.echeance ? h("p", {}, `${kind === "devis" ? tr("Valable jusqu'au", "Valid until") : tr("À payer avant le", "Due date:")} ${day(f.echeance)}`) : null)),
    h("div.inv-client", {}, h("p", {}, tr("Client", "Bill to")), h("p.inv-strong", {}, f.client || tr("Nom du client", "Client name")), ...lines(f.adresse).map((s) => h("p", {}, s))),
    row("inv-line.inv-head", tr("Description", "Description"), tr("Qté", "Qty"), tr("Prix unit.", "Unit price"), tr("TVA", "Tax"), noTax ? "Total" : tr("Total HT", "Net total")),
    ...items.map((l) => row("inv-line", l.label, l.qty.toLocaleString(locale), money(l.price), `${l.rate.toLocaleString(locale)} %`, money(l.qty * l.price))),
    h("div.inv-totals", {}, ...(noTax ? [] : [total("", tr("Total HT", "Net total"), sum.net), ...sum.taxes.map(([rate, amount]) => total("", `${tr("TVA", "Tax")} ${rate.toLocaleString(locale)} %`, amount))]), total("inv-due", noTax ? "Total" : tr("Total TTC", "Total due"), sum.gross)),
    h("div.inv-notes", {}, noTax && isFrench ? h("p", {}, `TVA non applicable, art. ${(f.date ?? "") >= "2027-01-01" ? "L. 233-3 du CIBS" : "293 B du CGI"}`) : null, ...lines(f.notes).map((s) => h("p", {}, s)), kind === "devis" ? h("p", {}, tr("Date et signature du client, précédées de « Bon pour accord » :", "Client date and signature:")) : null));
  el.style.setProperty("--cv", inv.color);
  return el;
}

export function mount(): HTMLElement {
  return sheetEditor<Invoice>({
    key: "cutova-invoice", kind: "invoice", empty: blank(), example: EXAMPLE(), sheet, blocks: ".inv-line, .inv-totals, .inv-notes",
    title: (inv) => `${KINDS[inv.kind as keyof typeof KINDS]} ${inv.fields.numero ?? ""} ${inv.fields.client ?? ""}`.trim(),
    hasContent: (inv) => !!inv.fields.client || inv.items.some((r) => r.a),
    form: (tools) => {
      const { state: inv, update, refresh, notify } = tools;
      return [
        h("fieldset", {}, h("legend", {}, tr("Document", "Document")), choices(KINDS, inv.kind, (v) => { inv.kind = v; refresh(); }),
          inputs([["numero", tr("Numéro", "Number"), "wide"], ["date", "Date", "date"], ["echeance", inv.kind === "devis" ? tr("Valable jusqu'au", "Valid until") : tr("Échéance", "Due date"), "date"]], inv.fields, update),
          choices(COLORS, inv.color, (v) => { inv.color = v; refresh(); }, true)),
        h("fieldset", {}, h("legend", {}, tr("Vous", "You")), inputs([["nom", tr("Entreprise", "Company"), "wide"], ["vous", tr("Adresse, e-mail, SIRET, n° de TVA (une par ligne)", "Address, email, company and tax numbers (one per line)"), "area"]], inv.fields, update),
          h("div.ed-row-actions", {}, filePicker(tr("Ajouter un logo", "Add a logo"), "image/*", ([file]) => void logoPng(file).then((logo) => { inv.logo = logo; refresh(); }, () => notify(tr("Ce logo ne peut pas être lu.", "This logo cannot be read.")))), inv.logo ? h("button.ed-small", { type: "button", onclick: () => { inv.logo = ""; refresh(); } }, tr("Retirer le logo", "Remove logo")) : null)),
        h("fieldset", {}, h("legend", {}, tr("Client", "Client")), inputs([["client", tr("Nom", "Name"), "wide"], ["adresse", tr("Adresse", "Address"), "area"]], inv.fields, update)),
        h("fieldset", {}, h("legend", {}, tr("Devise et TVA", "Currency and tax")), h("div.ed-grid", {}, h("label.ed-wide", {}, tr("Devise", "Currency"), h("select", { onchange: (e) => { inv.currency = (e.target as HTMLSelectElement).value; update(); } }, ...Object.entries(CURRENCIES).map(([value, label]) => h("option", { value, selected: value === inv.currency }, label))))),
          h("label.ed-check", {}, h("input", { type: "checkbox", checked: inv.noTax, onchange: (e) => { inv.noTax = (e.target as HTMLInputElement).checked; refresh(); } }), tr("Sans TVA", "No tax"))),
        rowList(tr("Lignes", "Lines"), inv.items, [["a", tr("Description", "Description"), "wide"], ["b", tr("Quantité", "Quantity")], ["c", tr("Prix unitaire", "Unit price")], ...(inv.noTax ? [] : [["d", tr("TVA en %", "Tax %")] as [string, string]])], tools, tr("Ajouter une ligne", "Add a line"), LINE),
        h("fieldset", {}, h("legend", {}, tr("Conditions et notes", "Terms and notes")), inputs([["notes", tr("Paiement, mentions, remerciements", "Payment, wording, thanks"), "area"]], inv.fields, update), h("p.ed-note", {}, tr("Vérifiez les mentions obligatoires pour votre activité avant d'envoyer ce document.", "Check the details required for your business before sending this document."))),
      ];
    },
  });
}

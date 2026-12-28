/** Contenu partagé par quelqu'un d'autre : chaque champ arrive dans l'outil au bon type, sans code ni adresse. */
import { describe, expect, it, vi } from "vitest";
import { safeState } from "../../src/front/safe-state.js";

const clean = (html: string) => html.replace(/<script.*?<\/script>/g, "");
const png = "data:image/png;base64,iVBORw0KGgo=";
const inject = '#fff"/><image href="https://pirate.example/x"/>';

describe("safeState", () => {
  it("une police du catalogue passe, une adresse ou du style jamais", () => {
    const cv = (f: unknown) => (safeState("resume-builder", { d: {}, s: { tpl: "galerie", f, hf: f } }, clean) as { s: { f: string; hf: string } }).s;
    expect(cv("AbrilFatface")).toMatchObject({ f: "AbrilFatface", hf: "AbrilFatface" });
    for (const bad of ["../x", "Lora;color:red", { a: 1 }, 3, ""]) {
      expect(cv(bad)).toMatchObject({ f: "", hf: "" });
      expect(safeState("write-document", { font: bad }, clean)).toMatchObject({ font: "Lora" });
      expect(safeState("chart-maker", { font: bad }, clean)).toMatchObject({ font: "Schibsted" });
    }
  });

  it("code QR : une couleur ou un logo piégé ne passe pas", () => {
    const s = safeState("qr-code-generator", { kind: "constructor", fg: inject, bg: "red", logo: `${png}" onload="x`, url: { a: 1 }, cap: "Bonjour", shape: "sq" }, clean);
    expect(s).toMatchObject({ kind: "url", fg: "#131113", bg: "#fefefb", logo: null, url: "", cap: "Bonjour" });
    expect(safeState("qr-code-generator", { logo: png }, clean).logo).toBe(png);
  });
  it("graphique : tailles, palettes et couleurs connues seulement", () => {
    expect(safeState("chart-maker", { type: "x", pal: 9, size: "9x9", bg: inject, custom: ["#123456", inject], title: "T" }, clean)).toMatchObject({ type: "bar", pal: 0, size: "1200x750", bg: "#fefefb", custom: ["#123456", null], title: "T" });
  });
  it("CV, lettre et facture : un objet à la place d'un texte est vidé", () => {
    const cv = safeState("resume-builder", { d: { name: { link: "javascript:x" }, photo: "https://pirate.example/x.png", exp: [{ role: "A", text: { image: "x" } }, null] }, s: { tpl: "2" } }, clean);
    expect(cv.d).toMatchObject({ name: "", photo: null, exp: [{ role: "A", text: "" }, {}], edu: [] });
    expect(cv.s.tpl).toBe(2);
    expect(safeState("cover-letter", { body: ["x"], font: "../x", size: 900, sig: "x" }, clean)).toMatchObject({ body: "", font: "Schibsted", size: 13, sig: null });
    const bill = safeState("invoice-generator", { rows: [{ d: "A", q: "2", p: {}, v: 20 }], cur: "XXX", logo: 4 }, clean);
    expect(bill).toMatchObject({ rows: [{ d: "A", q: 2, p: 0, v: 20 }], cur: "EUR", logo: null, no: "" });
  });
  it("éditeur de CV : éléments et réglages, jamais de style, de code ni d'adresse venus d'ailleurs", () => {
    const s = safeState("resume-builder", { d: {}, s: { tpl: "metro", ord: "exp edu", off: '"><b>' }, mv: { metro: { name: { x: 12, c: "red;}*{display:none", f: "Lora", an: "x" }, "p:exp.0.l.1": { s: 14 }, 'x"]{}': { x: 1 } } }, els: [{ id: 'a"b', k: "img", ref: "https://pirate.example/x.png" }, { id: "a", k: "txt", t: "<b>", c: inject, lien: "javascript:x", w: 100 }, { id: "a", k: "ill", ref: '"><script>', o: "1;x" }, { k: "txt", t: "R", lien: "https://calendly.com/a/b" }] }, clean) as Record<string, unknown>;
    expect(s.mv).toEqual({ metro: { name: { x: 12, f: "Lora", an: "" }, "p:exp.0.l.1": { s: 14 } } });
    expect(s.els).toEqual([{ id: "a", k: "txt", t: "<b>", x: 0, y: 0, w: 100 }, { id: "n2", k: "ill", ref: "Rond", x: 0, y: 0, w: 100, h: 100 }, { id: "n3", k: "txt", t: "R", lien: "https://calendly.com/a/b", x: 0, y: 0, w: 100 }]);
    expect(s.s).toMatchObject({ ord: "exp edu", off: "" });
  });
  it("places et groupes : seulement des nombres et des clés connues", () => {
    expect(safeState("cover-letter", { gr: [["e:a1", "p:to.0", '"]{}', 3], ["name"], "x"] }, clean).gr).toEqual([["e:a1", "p:to.0"]]);
    expect(safeState("write-document", { pos: { title: { x: 12, y: "a", w: 1e9, c: inject }, autre: { x: 1 } } }, clean).pos).toEqual({ title: { x: 12 } });
  });
  it("rapport : le texte est nettoyé", () => {
    expect(safeState("write-document", { html: "<p>a</p><script>x</script>", font: "Lora", cover: true, tpl: "<b>", size: 900, x: { y: 1 } }, clean)).toEqual({ html: "<p>a</p>", title: "", sub: "", by: "", info: "", font: "Lora", cover: true, tpl: "sobre", size: 15 });
  });
  it("design : les images viennent du document ou de ce site, jamais d'une autre adresse", () => {
    vi.stubGlobal("location", { origin: "https://cutova.app" });
    const s = safeState("poster-maker", { W: 1e9, H: 0, mm: "x", pages: [{ objects: [{ type: "Image", src: "https://pirate.example/x.png" }, { type: "Image", src: "/api/projects/1/x.png" }, { type: "Image", src: "https://cutova.app/front/a.webp", cropX: 2 }, { type: "Group", objects: [{ type: "Image", src: png }] }], backgroundImage: { src: "//x" } }, { rien: 1 }] }, clean);
    expect(s).toEqual({ W: 8000, H: 16, mm: null, pages: [{ objects: [{ type: "Image", src: "/front/a.webp", cropX: 2 }, { type: "Group", objects: [{ type: "Image", src: png }] }], backgroundImage: { src: "" } }] });
    expect(() => safeState("poster-maker", { pages: [] }, clean)).toThrow();
  });
});

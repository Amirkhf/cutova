import { expect, test } from "vitest";
import { searchTools } from "../../src/catalog.ts";
import { parseTable, ticks } from "../../src/ui/tools/chart-editor/parse.ts";
import { qrPayload } from "../../src/ui/tools/qr/payload.ts";

test("recherche : accents, pluriels et mots proches", () => {
  const first = (q: string) => searchTools(q, "fr")[0]?.id;
  expect([first("enlever le fond"), first("reduire pdf"), first("signer un contrat"), first("wifi"), first("factures")]).toEqual(["remove-bg", "pdf-compress", "pdf-sign", "qr", "invoice"]);
  expect(searchTools("zzz", "fr")).toEqual([]);
});

test("code QR : lien complété, Wi-Fi échappé, contact", () => {
  expect(qrPayload("url", { url: "cutova.app" })).toBe("https://cutova.app");
  expect(qrPayload("url", { url: "mailto:a@b.fr" })).toBe("mailto:a@b.fr");
  expect(qrPayload("wifi", { ssid: "Café;1", password: "a:b" })).toBe("WIFI:T:WPA;S:Café\\;1;P:a\\:b;;");
  expect(qrPayload("wifi", { ssid: "Libre" })).toBe("WIFI:T:nopass;S:Libre;;");
  expect(qrPayload("contact", { name: "Ana", tel: "06" })).toContain("TEL:06\r\nEND:VCARD");
  expect(qrPayload("contact", {})).toBe("");
});

test("tableau : tabulations, CSV, nombres français et anglais, sans en-tête", () => {
  expect(parseTable("Mois\tA\nJan\t1 250,5\nFév\t-3 %")).toEqual({ labels: ["Jan", "Fév"], series: [{ name: "A", values: [1250.5, -3] }] });
  expect(parseTable("a;1,250.5\nb;2")).toEqual({ labels: ["a", "b"], series: [{ name: "", values: [1250.5, 2] }] });
  expect(parseTable("").labels).toEqual([]);
});

test("graduations rondes, zéro compris", () => {
  expect(ticks(80, 240)).toEqual([0, 50, 100, 150, 200, 250]);
  expect(ticks(-3, 5)).toEqual([-4, -2, 0, 2, 4, 6]);
  expect(ticks(0, 0)).toEqual([0, 0.2, 0.4, 0.6, 0.8, 1]);
});

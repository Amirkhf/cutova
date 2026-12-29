/** Pack Fête : ce qui est repéré dans les textes de chaque invitation du site, et rien d'inventé quand il n'y a rien. */
import { describe, expect, it } from "vitest";
import { corriger, estNom, lignes, reperer, separer } from "../../src/front/packs/fete-textes.js";

const lu = (h: string[], i: string[], et?: string) => { const r = reperer(h, i, et); return [r.noms, r.titre, r.date, r.heure, r.lieu]; };
describe("textes repérés", () => {
  it("dans les 7 invitations, en français", () => {
    expect(lu(["Louise", "Gabriel"], ["Samedi 12 juin 2027, 15 h", "Domaine des Tilleuls, Cahors\nRéponse avant le 1er avril"])).toEqual(["Louise et Gabriel", "", "Samedi 12 juin 2027", "15 h", "Domaine des Tilleuls, Cahors"]);
    expect(lu(["Inès et Tom"], ["Ils se marient", "le 4 septembre 2027 à Saint-Émilion", "Gardez la date, l’invitation suit."])).toEqual(["Inès et Tom", "", "4 septembre 2027", "", "Saint-Émilion"]);
    expect(lu(["Anouk"], ["est arrivée le 8 mars à 4 h 12.\n3,2 kg et déjà un avis sur tout.", "Julie, Malik et Sacha"])).toEqual(["Anouk", "", "8 mars", "4 h 12", ""]);
    expect(lu(["Milo t’invite"], ["Mercredi 19 mai, 14 h à 17 h\n4 allée des Pins\nVenez déguisés, gâteau garanti"])).toEqual(["Milo", "", "Mercredi 19 mai", "14 h à 17 h", "4 allée des Pins"]);
    expect(lu(["On pend la\ncrémaillère"], ["Samedi 6 mars, dès 19 h", "12 rue Oberlin, 3e étage, sonner fort\nApportez une chaise ou un dessert"])).toEqual(["", "On pend la crémaillère", "Samedi 6 mars", "19 h", "12 rue Oberlin, 3e étage, sonner fort"]);
    expect(lu(["Minuit\nmoins cinq"], ["Le 31 décembre, 21 h\nTenue noire et un peu d’or"])).toEqual(["", "Minuit moins cinq", "31 décembre", "21 h", ""]);
    expect(lu(["Cinquante\nans de nous"], ["Monique et Bernard vous attendent à table le dimanche 9 mai à midi, au jardin.", "Réponse à Claire, 06 00 00 00 00"])).toEqual(["Monique et Bernard", "Cinquante ans de nous", "dimanche 9 mai", "midi", ""]);
  });
  it("en anglais", () => {
    expect(lu(["Inès & Tom"], ["4 September 2027, Whitby"])).toEqual(["Inès & Tom", "", "4 September 2027", "", "Whitby"]);
    expect(lu(["Milo invites you"], ["Wednesday 19 May, 2 to 5 pm\n4 Pine Walk\nCostume advised, cake guaranteed"])).toEqual(["Milo", "", "Wednesday 19 May", "2 to 5 pm", "4 Pine Walk"]);
    expect(lu(["Fifty years\nof us"], ["Monica and Bernard expect you for lunch on Sunday 9 May at noon, in the garden."])).toEqual(["Monica and Bernard", "Fifty years of us", "Sunday 9 May", "noon", ""]);
    expect(lu(["Louise", "Gabriel"], ["Saturday 12 June 2027, 3 pm", "Lime Tree Barn, Ludlow\nPlease reply by 1 April"], " & ").slice(0, 5)).toEqual(["Louise & Gabriel", "", "Saturday 12 June 2027", "3 pm", "Lime Tree Barn, Ludlow"]);
  });
  it("n'invente rien", () => {
    expect(lu([], [])).toEqual(["", "", "", "", ""]);
    expect(lu(["Joyeux Anniversaire"], ["Réponse avant le 3 mai"])).toEqual(["", "Joyeux Anniversaire", "", "", ""]);
    for (const s of ["Bienvenue", "Save the Date", "Grande fête", "Noël"]) expect(estNom(s), s).toBe(false);
  });
});
it("corrige dans le texte, même coupé par un retour à la ligne", () => {
  expect(corriger("Le samedi\n12 juin, ici", [["samedi 12 juin", "dimanche 13 juin"]])).toBe("Le dimanche 13 juin, ici");
  expect(corriger("a $& b", [["$&", "$1"], ["", "x"]])).toBe("a $1 b");
  expect(separer("Inès et Tom")).toEqual(["Inès", "Tom"]); expect(separer("Etienne & Andy")).toEqual(["Etienne", "Andy"]);
  expect(lignes(" Lina \n\n Yanis")).toEqual(["Lina", "Yanis"]);
});

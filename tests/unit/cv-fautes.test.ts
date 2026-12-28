/** Fautes d'un CV : on signale les vraies, on laisse les noms propres, les sigles et les marques. */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { decoder, trouver } from "../../src/front/cv/fautes.js";

const mots = (l: string) => decoder(readFileSync(`public/app/editeur/mots-${l}.txt`, "utf8"));
const vu = (x: string, l = "fr") => trouver([["", x]], mots(l), l === "en").map((f: { m: string; j: string }) => `${f.m} > ${f.j}`);

describe("fautes du CV", () => {
  it("français", () => {
    expect(vu("Acceuil du public et traitement des reclamations")).toEqual(["Acceuil > Accueil", "reclamations > réclamations"]);
    expect(vu("Formation de deux nouveau collègues")).toEqual(["deux nouveau > deux nouveaux"]);
    expect(vu("Vendeuse à la Maison Alba, Villeurbanne, BTS NDRC, Excel et Photoshop")).toEqual([]);
  });
  it("anglais, britannique ou américain", () => {
    expect(vu("Recieved the managment award", "en")).toEqual(["Recieved > Received", "managment > management"]);
    expect(vu("Organised the colour centre, organized the color center", "en")).toEqual([]);
  });
});

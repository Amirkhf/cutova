import { tr } from "../../../i18n/tr.ts";
import { cleanLook, type Look } from "./cv-look.ts";
import type { Row } from "../../editors/sheet-editor.ts";

export type PhotoShape = "circle" | "rounded" | "square" | "portrait" | "arch" | "hexagon" | "blob" | "squircle";

export interface Cv {
  template: string;
  color: string;
  /** Photo déjà recadrée à la forme choisie (PNG « data: »), prête pour l'écran et le PDF. */
  photo: string;
  /** Photo d'origine réduite, gardée pour pouvoir changer la forme ou le cadrage. */
  photoSource?: string;
  photoShape?: PhotoShape;
  /** Cadrage : zoom (1 = au plus large) et centre, de 0 à 1. */
  photoView?: { zoom: number; x: number; y: number };
  font?: string;
  /** Taille du texte : 1 = normale. */
  scale?: number;
  fields: Row;
  exp: Row[];
  edu: Row[];
  projects?: Row[];
  /** Rubriques masquées et ordre des rubriques principales. */
  hidden?: string[];
  order?: string[];
  /** Style relevé dans l'ancien CV importé (modèle « import »). */
  look?: Look;
}

export { CV_KEY } from "./cv-store.ts";
export const EMPTY_CV: Cv = { template: "clair", color: "#16204a", photo: "", fields: {}, exp: [{}], edu: [{}], projects: [], hidden: [], scale: 1 };

export const SECTIONS: Record<string, string> = {
  profil: tr("Profil", "Profile"), exp: tr("Expériences", "Experience"), projects: tr("Projets", "Projects"), edu: tr("Formation", "Education"),
  contact: "Contact", skills: tr("Compétences", "Skills"), langs: tr("Langues", "Languages"), certs: tr("Certifications", "Certifications"), hobbies: tr("Centres d'intérêt", "Interests"),
};
export const MAIN_ORDER = ["profil", "exp", "projects", "edu"];

export const list = (text = ""): string[] => text.split(/[,;\n]/).map((s) => s.trim()).filter(Boolean);

export const hasContent = (cv: Cv): boolean => Object.values(cv.fields).some(Boolean) || cv.exp.some((r) => r.a || r.b) || cv.edu.some((r) => r.a || r.b);

/** Personnes inventées, pour montrer les modèles remplis. */
const person = (fields: Row, exp: Row[], edu: Row[], projects: Row[] = []): Pick<Cv, "fields" | "exp" | "edu" | "projects"> => ({ fields, exp, edu, projects });

export const SAMPLES = {
  vente: person({
    prenom: "Camille", nom: "Martin", titre: tr("Chargée de clientèle", "Customer success manager"), email: "camille.martin@exemple.fr", tel: "06 12 34 56 78", ville: "Lyon", lien: "linkedin.com/in/camille-martin",
    profil: tr("Cinq ans d'expérience dans la relation client. À l'aise au téléphone comme en boutique, j'aime résoudre les problèmes vite et bien.", "Five years of experience with customers. At ease on the phone and in store, I like solving problems quickly and well."),
    skills: tr("Relation client, Vente, Excel, Gestion des litiges, Travail en équipe", "Customer care, Sales, Excel, Dispute handling, Teamwork"), langs: tr("Français (langue maternelle), Anglais (B2)", "French (native), English (B2)"), hobbies: tr("Course à pied, Photographie", "Running, Photography"),
  }, [
    { a: tr("Chargée de clientèle", "Customer success manager"), b: "Assurances Rivage, Lyon", c: tr("2023 à aujourd'hui", "2023 to present"), d: tr("Suivi de 300 clients particuliers\nTraitement des réclamations en moins de 48 h\nFormation de deux nouveaux collègues", "Follow-up of 300 private customers\nComplaints handled within 48 hours\nTraining of two new colleagues") },
    { a: tr("Vendeuse", "Sales assistant"), b: "Maison Alba, Villeurbanne", c: tr("2021 à 2023", "2021 to 2023"), d: tr("Accueil et conseil en boutique\nTenue de la caisse et des stocks", "Customer welcome and advice in store\nCash desk and stock keeping") },
  ], [{ a: tr("BTS Négociation et digitalisation de la relation client", "Two-year degree in sales and customer relations"), b: "Lycée Lamartine, Lyon", c: tr("2019 à 2021", "2019 to 2021") }]),
  tech: person({
    prenom: "Yanis", nom: "Morel", titre: tr("Développeur web", "Web developer"), email: "yanis.morel@exemple.fr", tel: "06 98 76 54 32", ville: "Paris", lien: "github.com/yanis-morel",
    profil: tr("Développeur front-end depuis quatre ans. Je construis des interfaces rapides, testées et accessibles, avec une vraie attention aux détails.", "Front-end developer for four years. I build fast, tested and accessible interfaces, with real attention to detail."),
    skills: "TypeScript, React, Node.js, SQL, Git, Docker, Figma", langs: tr("Français, Anglais (C1)", "French, English (C1)"), certs: tr("Scrum Master PSM I (2024)", "Scrum Master PSM I (2024)"), hobbies: tr("Escalade, Échecs", "Climbing, Chess"),
  }, [
    { a: tr("Développeur front-end", "Front-end developer"), b: "Studio Nacre, Paris", c: tr("2023 à aujourd'hui", "2023 to present"), d: tr("Refonte de l'espace client en React et TypeScript\nTemps de chargement réduit de 40 %\nMise en place des tests automatiques", "Rebuilt the customer area in React and TypeScript\nCut loading time by 40%\nSet up automated tests") },
    { a: tr("Développeur web junior", "Junior web developer"), b: "Atelier Pixel Nord, Lille", c: tr("2021 à 2023", "2021 to 2023"), d: tr("Création de douze sites vitrines\nSuivi des demandes des clients", "Built twelve showcase websites\nHandled client requests") },
  ], [{ a: tr("Licence professionnelle Métiers du web", "Bachelor's degree in web development"), b: "Université de Lille", c: "2021" }], [{ a: tr("Trajets, application de covoiturage", "Trajets, a car-sharing app"), b: "React, Node.js", c: "2024", d: tr("Application utilisée par une association de quartier", "App used by a local community group") }]),
  stage: person({
    prenom: "Lina", nom: "Benali", titre: tr("Étudiante, recherche un stage de deux mois", "Student looking for a two-month internship"), email: "lina.benali@exemple.fr", tel: "07 11 22 33 44", ville: "Nantes", lien: "",
    profil: tr("Étudiante en deuxième année de commerce, sérieuse et curieuse. Je cherche un stage pour découvrir la vente sur le terrain.", "Second-year business student, serious and curious. I am looking for an internship to discover field sales."),
    skills: tr("Accueil, Pack Office, Réseaux sociaux, Permis B", "Customer welcome, Office suite, Social media, Driving licence"), langs: tr("Français, Arabe, Anglais (B1)", "French, Arabic, English (B1)"), hobbies: tr("Handball en club, Cuisine", "Club handball, Cooking"),
  }, [
    { a: tr("Animatrice", "Youth worker"), b: tr("Centre de loisirs des Tilleuls, Nantes", "Les Tilleuls leisure centre, Nantes"), c: tr("Été 2026", "Summer 2026"), d: tr("Encadrement d'un groupe de douze enfants\nPréparation des activités de la semaine", "Supervised a group of twelve children\nPrepared weekly activities") },
    { a: tr("Équipière", "Team member"), b: "Boulangerie Kerval, Rezé", c: tr("2025, le week-end", "2025, weekends"), d: tr("Vente et encaissement\nMise en place de la vitrine", "Sales and cash desk\nWindow display") },
  ], [{ a: tr("BUT Techniques de commercialisation", "Undergraduate degree in marketing"), b: "IUT de Nantes", c: tr("Depuis 2025", "Since 2025") }, { a: tr("Baccalauréat, mention assez bien", "High school diploma, with honours"), b: "Lycée Clemenceau, Nantes", c: "2025" }]),
  sante: person({
    prenom: "Inès", nom: "Laurent", titre: tr("Infirmière diplômée d'État", "Registered nurse"), email: "ines.laurent@exemple.fr", tel: "06 45 67 89 01", ville: "Bordeaux", lien: "",
    profil: tr("Infirmière en service de médecine depuis six ans. Calme dans l'urgence, attentive aux patients et à leurs proches.", "Nurse in general medicine for six years. Calm under pressure, attentive to patients and their families."),
    skills: tr("Soins techniques, Éducation du patient, Transmissions, Gestion des urgences", "Clinical care, Patient education, Handover, Emergency response"), langs: tr("Français, Espagnol (B2)", "French, Spanish (B2)"), certs: tr("AFGSU niveau 2 (2025)", "Emergency care certificate, level 2 (2025)"), hobbies: tr("Natation, Chorale", "Swimming, Choir"),
  }, [
    { a: tr("Infirmière, service de médecine", "Nurse, general medicine"), b: tr("Clinique des Chartrons, Bordeaux", "Chartrons Clinic, Bordeaux"), c: tr("2022 à aujourd'hui", "2022 to present"), d: tr("Prise en charge de quatorze patients par poste\nRéférente pour l'accueil des étudiants\nParticipation au groupe qualité", "Care for fourteen patients per shift\nMentor for student nurses\nMember of the quality group") },
    { a: tr("Infirmière de nuit", "Night nurse"), b: tr("Hôpital de Libourne", "Libourne Hospital"), c: tr("2020 à 2022", "2020 to 2022"), d: tr("Surveillance et soins de nuit\nCoordination avec l'équipe d'urgence", "Night monitoring and care\nCoordination with the emergency team") },
  ], [{ a: tr("Diplôme d'État d'infirmier", "Nursing degree"), b: "IFSI Pellegrin, Bordeaux", c: "2020" }]),
  design: person({
    prenom: "Nora", nom: "Diallo", titre: tr("Graphiste et illustratrice", "Graphic designer and illustrator"), email: "bonjour@noradiallo.fr", tel: "06 22 33 44 55", ville: "Marseille", lien: "noradiallo.fr",
    profil: tr("Je dessine des identités, des affiches et des livres pour des lieux culturels. J'aime les couleurs franches et les textes bien composés.", "I design identities, posters and books for cultural venues. I love bold colour and well-set type."),
    skills: "InDesign, Illustrator, Photoshop, Typographie, Illustration", langs: tr("Français, Anglais (C1), Wolof", "French, English (C1), Wolof"), hobbies: tr("Sérigraphie, Voile", "Screen printing, Sailing"),
  }, [
    { a: tr("Graphiste indépendante", "Freelance graphic designer"), b: "Marseille", c: tr("2022 à aujourd'hui", "2022 to present"), d: tr("Identité du festival Les Nuits du Port\nQuinze couvertures pour les éditions Mistral", "Identity for the Port Nights festival\nFifteen covers for Mistral Books") },
    { a: tr("Graphiste", "Graphic designer"), b: "Agence Grand Large, Aix-en-Provence", c: tr("2019 à 2022", "2019 to 2022"), d: tr("Affiches, brochures et signalétique\nSuivi de fabrication chez l'imprimeur", "Posters, brochures and signage\nPrint production follow-up") },
  ], [{ a: tr("Diplôme national d'art", "Fine arts degree"), b: "Beaux-Arts de Marseille", c: "2019" }]),
  cadre: person({
    prenom: "Antoine", nom: "Lefèvre", titre: tr("Directeur financier", "Chief financial officer"), email: "antoine.lefevre@exemple.fr", tel: "06 77 88 99 00", ville: "Strasbourg", lien: "linkedin.com/in/antoine-lefevre",
    profil: tr("Quinze ans en finance d'entreprise, dont sept à la tête d'équipes. J'accompagne la croissance avec des chiffres clairs et des décisions partagées.", "Fifteen years in corporate finance, seven leading teams. I support growth with clear figures and shared decisions."),
    skills: tr("Pilotage budgétaire, Consolidation, Levée de fonds, SAP, Management", "Budget control, Consolidation, Fundraising, SAP, Management"), langs: tr("Français, Anglais (C2), Allemand (B2)", "French, English (C2), German (B2)"), certs: "DSCG", hobbies: tr("Cyclisme, Œnologie", "Cycling, Wine tasting"),
  }, [
    { a: tr("Directeur financier", "Chief financial officer"), b: "Groupe Altheim, Strasbourg", c: tr("2020 à aujourd'hui", "2020 to present"), d: tr("Équipe de douze personnes, budget de 48 M€\nClôture mensuelle passée de dix à cinq jours\nOuverture de deux filiales en Allemagne", "Team of twelve, €48M budget\nMonthly closing cut from ten to five days\nOpened two subsidiaries in Germany") },
    { a: tr("Contrôleur de gestion senior", "Senior financial controller"), b: "Brasserie du Rhin, Colmar", c: tr("2014 à 2020", "2014 to 2020"), d: tr("Tableaux de bord pour six sites\nNégociation avec les banques", "Dashboards for six sites\nNegotiations with banks") },
  ], [{ a: tr("Master Finance", "Master's degree in finance"), b: "EM Strasbourg", c: "2011" }]),
  metier: person({
    prenom: "Mehdi", nom: "Rousseau", titre: tr("Technicien de maintenance", "Maintenance technician"), email: "mehdi.rousseau@exemple.fr", tel: "06 55 44 33 22", ville: "Toulouse", lien: "",
    profil: tr("Huit ans de maintenance sur lignes de production. Méthodique, habilité en électricité, je préviens la panne avant de la réparer.", "Eight years maintaining production lines. Methodical and certified in electrical work, I prevent breakdowns before fixing them."),
    skills: tr("Électrotechnique, Hydraulique, Automates, GMAO, Lecture de plans", "Electrical engineering, Hydraulics, PLCs, Maintenance software, Reading drawings"), langs: tr("Français, Anglais technique", "French, technical English"), certs: tr("Habilitation B2V-BR, CACES 3, Permis B", "Electrical certification, Forklift licence, Driving licence"), hobbies: tr("Moto, Bricolage", "Motorbikes, DIY"),
  }, [
    { a: tr("Technicien de maintenance", "Maintenance technician"), b: "Aéro Garonne, Blagnac", c: tr("2021 à aujourd'hui", "2021 to present"), d: tr("Maintenance préventive de 35 machines\nArrêts de production réduits de 20 %\nFormation des opérateurs aux premiers gestes", "Preventive maintenance of 35 machines\nProduction stops cut by 20%\nTrained operators in first-level care") },
    { a: tr("Électromécanicien", "Electromechanic"), b: "Conserverie du Lauragais", c: tr("2018 à 2021", "2018 to 2021"), d: tr("Dépannage en équipe de nuit\nSuivi des pièces de rechange", "Night-shift repairs\nSpare parts management") },
  ], [{ a: tr("BTS Maintenance des systèmes", "Two-year degree in systems maintenance"), b: "Lycée Déodat de Séverac, Toulouse", c: "2018" }]),
} satisfies Record<string, Pick<Cv, "fields" | "exp" | "edu" | "projects">>;

/** Remet dans la bonne forme un CV reçu d'ailleurs (projet partagé, ancienne version). */
export function cleanCv(data: Partial<Cv>): Cv {
  const row = (r: unknown): Row => Object.fromEntries(Object.entries((r ?? {}) as object).filter(([, v]) => typeof v === "string"));
  const rows = (r: unknown): Row[] => (Array.isArray(r) ? r.slice(0, 60).map(row) : []);
  const image = (v: unknown) => (typeof v === "string" && v.startsWith("data:image/") ? v : "");
  const names = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x in SECTIONS) : []);
  const view = data.photoView;
  return {
    template: String(data.template ?? EMPTY_CV.template), color: /^#[\da-f]{6}$/i.test(String(data.color)) ? data.color! : EMPTY_CV.color,
    photo: image(data.photo), photoSource: image(data.photoSource) || undefined, photoShape: data.photoShape,
    photoView: view && [view.zoom, view.x, view.y].every(Number.isFinite) ? { zoom: view.zoom, x: view.x, y: view.y } : undefined,
    font: typeof data.font === "string" && /^[A-Z][\w ]{2,30}$/.test(data.font) ? data.font : undefined, scale: Number(data.scale) || 1,
    fields: row(data.fields), exp: rows(data.exp), edu: rows(data.edu), projects: rows(data.projects), hidden: names(data.hidden), order: names(data.order), look: cleanLook(data.look),
  };
}

import { list, type Cv } from "./cv-model.ts";

const plain = (s: string): string => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[’]/g, "'").trim();

const STOP = new Set("a à au aux avec ce ces cet cette dans de des du elle en et eux il ils je la le les leur leurs lui ma mais me même mes moi mon ne nos notre nous on ou où par pas pour qu que qui sa se ses son sont sur ta te tes toi ton tu un une vos votre vous est êtes etes etre être avoir ont fait faire plus tout tous toute toutes très bien aussi comme sans sous entre chez vers dont afin ainsi lors selon chaque autres autre poste postes offre emploi recherche recherchons rejoindre rejoignez equipe équipe equipes entreprise société societe groupe mission missions profil candidat candidature cv lettre salaire contrat cdi cdd stage alternance temps plein partiel mois semaine an ans annee année années jour jours heures date debut début lieu ville avantages tickets restaurant mutuelle télétravail teletravail expérience experience expériences experiences formation niveau bac diplome diplôme compétences competences connaissance connaissances maitrise maîtrise capacité sens esprit bonne bon nouveau nouvelle nouvelles nouveaux travail travailler vie sein cadre besoin besoins domaine secteur leader france h/f hf f/h fh homme femme the and or of to in for with on at by from as is are be will you your we our us their this that an it its have has can role job team company work working join about who what more all new other than also into across within years year experience skills ability strong good knowledge required preferred plus including using etc minimum souhaité souhaitee souhaitée requis requise exigé merci envoyer adresse mail contact cherche cherchons assurer assurez participer participez réaliser realiser realisez garantir contribuer mettre place serez sera aurez différents differents ensemble permettre proposer responsable service services client".split(" ").map(plain));

/** Compétences et outils courants : reconnus même s'ils ne sont cités qu'une fois. */
const KNOWN = `excel;word;powerpoint;outlook;pack office;google workspace;sap;salesforce;hubspot;sage;ciel;cegid;notion;trello;jira;asana;slack;teams;photoshop;illustrator;indesign;figma;premiere pro;after effects;final cut;davinci resolve;wordpress;shopify;prestashop;seo;sea;google ads;google analytics;meta ads;emailing;newsletter;community management;réseaux sociaux;social media;html;css;javascript;typescript;react;vue;angular;node.js;php;symfony;laravel;python;django;flask;fastapi;java;spring;kotlin;swift;c++;c#;.net;golang;rust;ruby;sql;postgresql;mysql;mongodb;redis;nosql;power bi;tableau;looker;dbt;airflow;spark;hadoop;kafka;etl;data warehouse;bigquery;snowflake;pandas;numpy;scikit-learn;tensorflow;pytorch;machine learning;deep learning;statistiques;data visualisation;docker;kubernetes;terraform;ansible;linux;bash;aws;azure;gcp;google cloud;devops;ci/cd;git;github;gitlab;api rest;rest;graphql;agile;scrum;kanban;cybersécurité;réseau;autocad;solidworks;revit;catia;automates;hydraulique;pneumatique;électrotechnique;gmao;soudure;caces;habilitation électrique;permis b;permis c;fimo;ssiap;haccp;hygiène;relation client;service client;prospection;négociation;vente;merchandising;encaissement;caisse;inventaire;gestion des stocks;logistique;approvisionnement;import;export;douane;comptabilité;facturation;paie;fiscalité;audit;contrôle de gestion;budget;reporting;tableaux de bord;gestion de projet;project management;management;recrutement;ressources humaines;droit du travail;juridique;rédaction;traduction;accueil;secrétariat;standard téléphonique;prise de rendez-vous;planning;organisation;rigueur;autonomie;travail en équipe;communication;adaptabilité;polyvalence;ponctualité;créativité;leadership;résolution de problèmes;anglais;espagnol;allemand;italien;arabe;chinois;portugais;english;french;spanish;german;customer service;sales;negotiation;accounting;marketing;copywriting;teamwork;problem solving;time management;driving licence`.split(";");

const words = (text: string): string[] => plain(text).split(/[^a-z0-9+#./-]+/).map((w) => w.replace(/^[./-]+|[./-]+$/g, "")).filter(Boolean);
const stem = (w: string): string => w.replace(/(ements?|ations?|iques?|eurs?|euses?|trices?|antes?|ants?|ees?|es|er|ez|s|x|e)$/, "") || w;
const same = (a: string, b: string): boolean => a === b || (a.length > 4 && b.length > 4 && stem(a).length > 3 && stem(a) === stem(b));

/** Le terme (un ou plusieurs mots à la suite) est-il dans le texte ? */
export function contains(text: string[], term: string): boolean {
  const parts = words(term).filter((w) => !STOP.has(w) || w.length < 4);
  return parts.length > 0 && text.some((_, i) => parts.every((p, j) => text[i + j] !== undefined && same(text[i + j], p)));
}

export const cvText = (cv: Cv): string => [...Object.values(cv.fields), ...[...cv.exp, ...cv.edu, ...(cv.projects ?? [])].flatMap((r) => Object.values(r))].join("\n");

export interface Match { term: string; found: boolean }

/** Mots importants de l'annonce, du plus au moins utile, et leur présence dans le CV. */
export function matchAd(ad: string, cv: Cv, max = 24): Match[] {
  const adWords = words(ad);
  const terms: string[] = KNOWN.filter((k) => contains(adWords, k));
  const counts = new Map<string, number>();
  for (const w of adWords) if (w.length > 4 && !STOP.has(w) && !/^\d/.test(w)) counts.set(w, (counts.get(w) ?? 0) + 1);
  const repeated = [...counts].filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]).map(([w]) => w);
  for (const w of repeated) if (!terms.some((t) => words(t).some((x) => same(x, w)))) terms.push(adWord(ad, w));
  const mine = words(cvText(cv));
  // « Power BI » compte ; « BI » seul, déjà compris dedans, non.
  return terms.filter((t) => !terms.some((o) => o !== t && plain(o).length > plain(t).length && words(o).includes(plain(t)))).slice(0, max).map((term) => ({ term, found: contains(mine, term) }));
}

/** Rend le mot tel qu'il est écrit dans l'annonce, avec ses accents. */
function adWord(ad: string, word: string): string {
  return ad.match(/[\p{L}\d+#.-]+/gu)?.find((w) => plain(w).replace(/[.-]+$/, "") === word)?.toLowerCase() ?? word;
}

/** Intitulé du poste : la première ligne courte de l'annonce, sans les mentions H/F ni le type de contrat. */
export function adTitle(ad: string): string {
  const line = ad.split("\n").map((l) => l.trim()).find((l) => l.length > 4 && l.length < 90) ?? "";
  return line.replace(/\(?\b[HF]\s*\/\s*[HF](\/X)?\b\)?/gi, "").replace(/\b(CDI|CDD|stage|alternance|internship|full[- ]time|temps plein)\b/gi, "").replace(/[\s|–—-]+$/g, "").replace(/\s{2,}/g, " ").trim();
}

export type Check = [ok: boolean, id: "contact" | "title" | "dates" | "profile" | "tasks" | "numbers" | "skills" | "length"];

/** Points que les robots de tri et les recruteurs regardent en premier. */
export function review(cv: Cv, pages: number): Check[] {
  const f = cv.fields;
  const jobs = cv.exp.filter((r) => r.a || r.b);
  return [
    [!!(f.email && f.tel), "contact"],
    [!!f.titre, "title"],
    [jobs.every((r) => r.c), "dates"],
    [(f.profil ?? "").length >= 60, "profile"],
    [jobs.length > 0 && jobs.every((r) => r.d), "tasks"],
    [jobs.some((r) => /\d/.test(r.d ?? "")), "numbers"],
    [list(f.skills).length >= 4, "skills"],
    [pages <= 2, "length"],
  ];
}

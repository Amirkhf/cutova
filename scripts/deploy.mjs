#!/usr/bin/env node
/** Mise en ligne complète : fichiers d'IA manquants, stockage, base, site, puis contrôle. Se relance sans risque. Lancé par « mettre-en-ligne.command ». */
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { MODEL_CACHE_CONTROL } from "../security-headers.mjs";
import { mirrorFiles } from "./model-mirror.mjs";

const toml = readFileSync("wrangler.toml", "utf8");
const vars = Object.fromEntries([...toml.slice(toml.indexOf("[vars]")).matchAll(/^([A-Z_]+) = "(.*)"$/gm)].map((m) => [m[1], m[2]]));
const run = (args, env = {}) => execFileSync("npx", args, { stdio: "inherit", env: { ...process.env, ...env } });
const ask = (args) => { const r = spawnSync("npx", args, { encoding: "utf8" }); return { ok: r.status === 0, text: `${r.stdout}${r.stderr}` }; };
const say = (text) => console.log(`\n\x1b[1m${text}\x1b[0m`);
const wait = (s) => new Promise((ok) => setTimeout(ok, s * 1000));

say("1/6  Connexion à Cloudflare");
if (/not authenticated|not logged in/i.test(ask(["wrangler", "whoami"]).text)) run(["wrangler", "login"]);
else console.log("Déjà connecté.");

say("2/6  Fichiers d'IA");
for (const f of await mirrorFiles()) {
  const res = await fetch(`${vars.VITE_MODEL_BASE_URL}/${f.key}`, { method: "HEAD" });
  if (res.ok) continue;
  if (res.status !== 404) throw new Error(`${vars.VITE_MODEL_BASE_URL} répond ${res.status}`);
  console.log(`Envoi de ${f.key}`);
  run(["wrangler", "r2", "object", "put", `cutova-models/${f.key}`, "--remote", "--file", f.file, "--content-type", f.contentType, "--cache-control", MODEL_CACHE_CONTROL]);
}
console.log("Tout est en place.");

say("3/6  Stockage privé des projets");
if (ask(["wrangler", "r2", "bucket", "info", "cutova-projects"]).ok) console.log("Déjà créé.");
else run(["wrangler", "r2", "bucket", "create", "cutova-projects"]);

say("4/6  Base de données (si on vous demande de confirmer : touche Y puis Entrée)");
run(["wrangler", "d1", "migrations", "apply", "cutova-stats", "--remote"]);

say("5/6  Construction et envoi du site");
run(["wrangler", "deploy", "--config", "mailer/wrangler.toml"]);
execFileSync("npm", ["run", "build"], { stdio: "inherit", env: { ...process.env, ...vars, STRICT_DEPLOY: "1", CUTOVA_PRODUCTION: "1" } });
run(["wrangler", "pages", "deploy", "dist", "--project-name", "cutova", "--branch", "main", "--commit-dirty=true"]);

say("6/6  Contrôle");
const checks = [["/fr/outils/proteger-pdf/", 200, "Protéger un PDF"], ["/fr/", 200, 'id="outils"'], ["/api/auth/me", 401, ""], ["/api/projects", 401, ""]];
let bad = [];
for (let i = 0; i < 12; i++) {
  bad = [];
  for (const [path, status, text] of checks) {
    const res = await fetch(`${vars.SITE_URL}${path}`, { cache: "no-store" }).catch(() => null);
    if (res?.status !== status || !(await res.text()).includes(text)) bad.push(`${path} : ${res?.status ?? "pas de réponse"}`);
  }
  if (!bad.length) break;
  await wait(5);
}
const secrets = ask(["wrangler", "pages", "secret", "list", "--project-name", "cutova"]).text;
const missing = [["RESEND_API_KEY", "comptes et partage"], ["STRIPE_SECRET_KEY", "paiement"], ["AI_API_KEY", "IA pour CV"]].filter(([key]) => !secrets.includes(key));
if (missing.length) console.log(`Pas encore ouvert, clé à ajouter (DEPLOY.md) : ${missing.map(([, what]) => what).join(", ")}.`);
if (!/OWNER_EMAIL/.test(ask(["wrangler", "secret", "list", "--config", "mailer/wrangler.toml"]).text)) console.log("Formulaire de contact : adresse de réception à ajouter (mailer/wrangler.toml).");
if (bad.length) { say(`Le site est envoyé, mais ces pages ne répondent pas comme prévu :\n${bad.join("\n")}`); process.exit(1); }
say(`C'est en ligne : ${vars.SITE_URL}`);

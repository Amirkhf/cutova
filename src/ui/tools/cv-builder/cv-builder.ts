import { isFrench, tr } from "../../../i18n/tr.ts";
import type { MountOptions } from "../../../main.ts";
import { projectBar } from "../../cloud/project-bar.ts";
import { filePicker, h } from "../../dom.ts";
import { sheetStage } from "../../editors/sheet-stage.ts";
import { COLORS, inputs, loadState, rowList, type Field, type SheetTools } from "../../editors/sheet-editor.ts";
import { button, redraw, title } from "../../editors/studio.ts";
import type { IconName } from "../../editors/icons.ts";
import { SHEET_FONTS } from "../../../core/export/pdf-fonts.ts";
import { adPanel } from "./cv-ad.ts";
import { cvThumb, gallery, preview } from "./cv-gallery.ts";
import { readCvFile, type Imported } from "./cv-import.ts";
import type { Look } from "./cv-look.ts";
import { cleanCv, CV_KEY, EMPTY_CV, hasContent, MAIN_ORDER, SAMPLES, SECTIONS, type Cv, type PhotoShape } from "./cv-model.ts";
import { FACE_VIEW, readPhoto, shapePhoto, SHAPES } from "./cv-photo.ts";
import { CV_BLOCKS, sheet } from "./cv-sheet.ts";
import { allCvs, eraseCv, getCv, ID_KEY, saveCv, type SavedCv } from "./cv-store.ts";
import { designOf, type CvTemplate } from "./cv-templates.ts";
import "./cv-builder.css";

const FIELDS: Field[] = [["prenom", tr("Prénom", "First name")], ["nom", tr("Nom", "Last name")], ["titre", tr("Métier ou poste visé", "Job title"), "wide", tr("Le même que dans l'annonce", "The same as in the job ad")], ["email", "E-mail", "email"], ["tel", tr("Téléphone", "Phone"), "tel"], ["ville", tr("Ville", "City")], ["lien", tr("Lien (LinkedIn, site)", "Link (LinkedIn, website)")]];
const EXP: Field[] = [["a", tr("Poste", "Position")], ["b", tr("Entreprise, ville", "Company, city")], ["c", "Dates", "wide", tr("2023 à aujourd'hui", "2023 to present")], ["d", tr("Missions (une par ligne)", "Tasks (one per line)"), "area", tr("Un verbe, une action, un chiffre si possible", "A verb, an action, a figure if you can")]];
const EDU: Field[] = [["a", tr("Diplôme", "Degree")], ["b", tr("École, ville", "School, city")], ["c", "Dates", "wide"], ["d", tr("Précisions (facultatif)", "Details (optional)"), "area"]];
const PROJECTS: Field[] = [["a", tr("Nom du projet", "Project name")], ["b", tr("Outils, contexte", "Tools, context")], ["c", "Date", "wide"], ["d", tr("Ce que vous avez fait", "What you did"), "area"]];

type Tab = "mine" | "models" | "content" | "photo" | "style" | "ad";
const count = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;
const TABS: [Tab, string, IconName, string][] = [["mine", tr("Mes CV", "My resumes"), "folder", ""], ["models", tr("Modèles", "Templates"), "layout", ""], ["content", tr("Contenu", "Content"), "note-pencil", "st-tab--text"], ["photo", "Photo", "user-focus", "st-tab--uploads"], ["style", "Style", "palette", "st-tab--style"], ["ad", tr("Annonce", "Job ad"), "target", "st-tab--draw"]];

/** Choix à une seule réponse, présenté en boutons. */
const pills = <T extends string>(values: Record<T, string>, current: string, pick: (value: T) => void) => h("div.st-chips", {}, ...(Object.entries(values) as [T, string][]).map(([v, label]) => button(label, null, { pressed: v === current, onclick: () => pick(v), k: `pill-${v}` })));

const readId = (): string | null => { try { return localStorage.getItem(ID_KEY); } catch { return null; } };
const today = (ms: number) => new Date(ms).toLocaleDateString(isFrench ? "fr-FR" : "en-GB", { day: "numeric", month: "long", year: "numeric" });

export function mount({ file: firstFile }: MountOptions): HTMLElement {
  let cv = loadState<Cv>(CV_KEY, EMPTY_CV);
  let tab: Tab = hasContent(cv) ? "content" : "models";
  let pages = 1;
  /** Place du CV ouvert dans « Mes CV ». */
  let id = readId() ?? crypto.randomUUID();
  let name = "";
  let kept = "";
  const past: string[] = [JSON.stringify(cv)];
  let at = 0;

  const stage = sheetStage(CV_BLOCKS, 1.25);
  const status = h("p.st-status", { role: "status" });
  const undo = button(tr("Annuler", "Undo"), "arrow-u-up-left", { onclick: () => travel(-1) });
  const redo = button(tr("Rétablir", "Redo"), "arrow-u-up-right", { onclick: () => travel(1) });
  const download = button(tr("Télécharger", "Download"), "download-simple", { cls: "st-key", text: true, onclick: () => void exportPdf() });
  const rail = h("nav.st-rail", { aria: { label: tr("Outils du CV", "Resume tools") } });
  const body = h("div.st-panel-body");
  const panel = h("aside.st-panel", {}, body);
  const view = h("div.cv-view", { tabIndex: 0, role: "region", aria: { label: tr("Aperçu du CV", "Resume preview") } }, stage.el);
  const start = h("div.cv-start");
  const say = (message: string) => { status.textContent = message; };

  const cloud = projectBar<Cv>({
    kind: "cv",
    title: () => ["CV", cv.fields.prenom, cv.fields.nom].filter(Boolean).join(" "),
    read: () => cv,
    write: (data) => { cv = cleanCv(data); past.splice(0, past.length, JSON.stringify(cv)); at = 0; tab = tab === "models" ? "content" : tab; refresh(); },
    readonly: (on) => { panel.inert = on; rail.inert = on; root.classList.toggle("is-readonly", on); },
  });
  const root = h("div.dz.cvz", {}, h("header.st-top", {}, h("a.st-logo", { href: tr("/fr/", "/"), title: tr("Accueil", "Home"), aria: { label: tr("Accueil de Cutova", "Cutova home") } }, h("img", { src: "/favicon.svg", alt: "", width: 28, height: 28 })), undo, redo, status, h("div.st-actions", {}, ...cloud.nodes, download)), rail, panel, h("div.st-main", {}, cloud.banner, h("p.cv-example", {}, tr("Exemple. Vos informations prennent sa place dès que vous écrivez.", "Example. Your details take its place as you type.")), view), start);

  /* ── État ──────────────────────────────────────────────────────────── */
  let timer = 0;
  /** Une frappe redessine ; l'historique et l'enregistrement attendent une pause. */
  function update(): void {
    // CV vide : le modèle s'affiche rempli d'un exemple, pour voir ce que l'on choisit.
    const empty = !hasContent(cv);
    root.classList.toggle("is-example", empty);
    if (empty) void preview(designOf(cv), cv).then((node) => { if (!hasContent(cv)) { node.style.setProperty("--cv", cv.color); stage.show(node); } });
    else pages = stage.show(sheet(cv));
    if (JSON.stringify(cv) !== past[at]) cloud.touch();
    clearTimeout(timer);
    timer = window.setTimeout(remember, 500);
  }
  function remember(): void {
    const now = JSON.stringify(cv);
    if (now !== past[at]) { past.splice(at + 1, Infinity, now); if (past.length > 60) past.shift(); at = past.length - 1; cloud.changed(); }
    let saved = true;
    if (!cloud.remote) try { localStorage.setItem(CV_KEY, now); } catch { saved = false; }
    keep(now);
    undo.disabled = at === 0;
    redo.disabled = at === past.length - 1;
    say(`${pages} page${pages > 1 ? "s" : ""}. ${cloud.remote ? "" : saved ? tr("Enregistré sur cet appareil.", "Saved on this device.") : tr("Non enregistré : la mémoire du navigateur est pleine ou bloquée.", "Not saved: browser storage is full or blocked.")}`);
  }
  /** Range le CV ouvert dans « Mes CV ». */
  function keep(now: string): void {
    if (cloud.remote || !hasContent(cv) || now === kept) return;
    const first = !kept;
    kept = now;
    const item = { id, name: name || autoName(), updated: Date.now(), cv: JSON.parse(now) as Cv };
    try { localStorage.setItem(ID_KEY, id); } catch { /* mémoire bloquée : le CV reste ouvert */ }
    void (async () => {
      const old = first ? await getCv(id) : undefined;
      if (old) { name ||= old.name; item.name = name; if (JSON.stringify(old.cv) === now) return; }
      await saveCv(item);
    })().catch(() => { kept = ""; });
  }
  const autoName = () => ["CV", cv.fields.prenom, cv.fields.nom].filter(Boolean).join(" ");

  /** Ouvre un autre CV à la place de celui-ci, déjà rangé. */
  function open(next: Cv, item: { id: string; name: string } = { id: crypto.randomUUID(), name: "" }, saved = false): void {
    remember();
    cv = next;
    ({ id, name } = item);
    kept = saved ? JSON.stringify(cv) : "";
    try { localStorage.setItem(ID_KEY, id); } catch { /* voir keep() */ }
    past.splice(0, past.length, JSON.stringify(cv));
    at = 0;
    report = null;
    start.hidden = hasContent(cv);
    tab = hasContent(cv) ? "content" : "models";
    refresh();
    body.scrollTop = 0;
  }
  function openSaved(item: SavedCv): void {
    if (cloud.remote) location.assign(`${location.pathname}?cv=${encodeURIComponent(item.id)}`);
    else open(cleanCv(item.cv), item, true);
  }
  function openNew(): void {
    if (cloud.remote) { try { localStorage.removeItem(ID_KEY); localStorage.removeItem(CV_KEY); } catch { /* rien à oublier */ } location.assign(location.pathname); return; }
    open(structuredClone(EMPTY_CV));
    drawStart();
  }

  /** Les CV de cet appareil : ouvrir, renommer, copier, supprimer. */
  function mine(): HTMLElement {
    const list = h("ul.cv-mine");
    const draw = async () => {
      remember();
      const items = await allCvs();
      list.replaceChildren(...items.map((item) => {
        const label = h("input", { value: item.name, maxLength: 80, aria: { label: tr("Nom du CV", "Resume name") }, onchange: () => { item.name = label.value.trim() || item.name; if (item.id === id) name = item.name; void saveCv(item); } });
        return h("li", {}, h("button.cv-model", { type: "button", onclick: () => openSaved(item), aria: { pressed: String(item.id === id && !cloud.remote) } }, cvThumb(item.cv), h("span.sr-only", {}, `${tr("Ouvrir", "Open")} ${item.name}`)), label,
          h("div.cv-mine-do", {}, h("small", {}, today(item.updated)),
            button(`${tr("Copier", "Copy")} ${item.name}`, "copy", { onclick: () => void saveCv({ ...item, id: crypto.randomUUID(), name: `${item.name} ${tr("(copie)", "(copy)")}`, updated: Date.now() }).then(draw) }),
            button(`${tr("Supprimer", "Delete")} ${item.name}`, "trash", { onclick: () => { if (!confirm(tr(`Supprimer « ${item.name} » de cet appareil ?`, `Delete “${item.name}” from this device?`))) return; void eraseCv(item.id).then(() => { if (item.id === id && !cloud.remote) { cv = structuredClone(EMPTY_CV); openNew(); } else void draw(); }); } })));
      }));
      if (!items.length) list.replaceChildren(h("li.st-small", {}, tr("Rien pour l'instant. Votre CV se range ici tout seul.", "Nothing yet. Your resume is kept here automatically.")));
    };
    void draw().catch(() => { list.textContent = tr("La mémoire du navigateur est bloquée.", "Browser storage is blocked."); });
    return list;
  }

  function travel(by: number): void {
    remember();
    if (!past[at + by]) return;
    at += by;
    cv = JSON.parse(past[at]);
    refresh();
  }
  function refresh(): void { drawPanel(); update(); remember(); }

  async function renderPhoto(): Promise<void> {
    if (!cv.photoSource) return;
    cv.photo = await shapePhoto(cv.photoSource, cv.photoShape ?? "circle", cv.photoView ?? FACE_VIEW);
    update();
  }
  async function choosePhoto(file: File): Promise<void> {
    try {
      cv.photoSource = await readPhoto(file);
      cv.photoShape ??= designOf(cv).shape;
      cv.photoView = { ...FACE_VIEW };
      await renderPhoto();
      drawPanel();
    } catch {
      say(tr("Cette photo ne peut pas être lue. Essayez en JPG ou PNG.", "This photo cannot be read. Try JPG or PNG."));
    }
  }
  function useTemplate(t: CvTemplate): void {
    cv.template = t.id;
    cv.color = t.color;
    delete cv.font;
    cv.photoShape = t.shape;
    if (!start.hidden) tab = "content";
    start.hidden = true;
    refresh();
    void renderPhoto();
  }

  /* ── Ancien CV ─────────────────────────────────────────────────────── */
  let report: Imported | null = null;
  async function importCv(file: File): Promise<void> {
    say(tr("Lecture de votre CV…", "Reading your resume…"));
    try {
      const { found, look, photo } = await readCvFile(file);
      if (!found.fields.nom && !found.exp.length && !found.edu.length && !found.fields.skills) throw new Error("empty");
      // En ligne, le fichier remplace le contenu du projet ouvert ; sur l'appareil, il devient un CV de plus.
      if (cloud.remote && hasContent(cv) && !confirm(tr("Remplacer le contenu actuel par celui du fichier ?", "Replace the current content with the file?"))) return;
      const next: Cv = { ...structuredClone(EMPTY_CV), template: look ? "import" : cv.template, color: look?.accent ?? cv.color, look, fields: found.fields, exp: found.exp.length ? found.exp : [{}], edu: found.edu.length ? found.edu : [{}], projects: found.projects ?? [] };
      if (photo) {
        next.photoSource = await readPhoto(photo);
        next.photoShape = look?.shape ?? designOf(next).shape;
        // L'image a déjà le bon cadrage ; un léger zoom cache le bord de l'ancienne forme.
        next.photoView = { zoom: 1.02, x: 0.5, y: 0.5 };
        next.photo = await shapePhoto(next.photoSource, next.photoShape, next.photoView);
      }
      if (look) await fitLike(next, look, found);
      if (cloud.remote) { cv = next; tab = "content"; start.hidden = true; refresh(); }
      else open(next, { id: crypto.randomUUID(), name: file.name.replace(/\.\w+$/, "").slice(0, 80) });
      report = found;
      drawPanel();
    } catch (error) {
      const code = (error as Error).message;
      const text = code === "scan" ? tr("Ce PDF est une photo de CV : il ne contient pas de texte. Choisissez le fichier Word ou le PDF d'origine.", "This PDF is a picture of a resume: it holds no text. Choose the Word file or the original PDF.")
        : code === "format" ? tr("Choisissez un fichier PDF, Word (.docx) ou texte. Un ancien .doc doit d'abord être enregistré en .docx.", "Choose a PDF, Word (.docx) or text file. Save an old .doc as .docx first.")
          : tr("Nous n'avons pas réussi à lire ce CV. Essayez une autre version du fichier.", "We could not read this resume. Try another version of the file.");
      say(text);
      startNote.textContent = text;
    }
  }
  /** Nos lignes sont un peu plus ou moins hautes que dans le fichier : le CV garde le même nombre de pages. */
  async function fitLike(next: Cv, look: Look, found: Imported): Promise<void> {
    await Promise.all(look.fonts.flatMap((f) => [document.fonts.load(`16px "${f}"`), document.fonts.load(`700 16px "${f}"`)]));
    const wanted = Math.max(1, ...found.marks.lines.map((l) => l.page ?? 0));
    if (!found.marks.lines.some((l) => l.page)) return;
    for (next.scale = 1; next.scale > 0.86 && stage.show(sheet(next)) > wanted;) next.scale = Math.round((next.scale - 0.02) * 100) / 100;
  }
  const importButton = (main = false) => filePicker(tr("Importer mon ancien CV", "Import my old resume"), ".pdf,.docx,.txt,application/pdf", ([f]) => void importCv(f), { main });

  /* ── Panneaux ──────────────────────────────────────────────────────── */
  const tools: SheetTools<Cv> = { get state() { return cv; }, update, refresh, notify: say };
  const block = (name: string, open: boolean, ...content: (Node | null)[]) => { const d = h("details.cv-block", { open }, h("summary", {}, name), h("div", {}, ...content)); d.ontoggle = () => { if (d.open) opened.add(name); else opened.delete(name); }; return d; };
  const opened = new Set<string>([tr("Vous", "You"), SECTIONS.exp]);

  const PANELS: Record<Tab, () => (Node | null | false)[]> = {
    mine: () => [h("h2", {}, tr("Mes CV", "My resumes")), h("p.st-small", {}, tr("Gardés sur cet appareil. Pour les retrouver ailleurs, cliquez sur « Enregistrer en ligne ».", "Kept on this device. To find them elsewhere, click “Save online”.")), h("div.st-chips", {}, button(tr("Nouveau CV", "New resume"), "plus", { text: true, onclick: openNew }), importButton()), mine()],
    models: () => [h("h2", {}, tr("50 modèles", "50 templates")), h("p.st-small", {}, tr("Changez quand vous voulez : votre texte reste en place.", "Switch any time: your text stays in place.")), gallery(cv, useTemplate)],
    content: () => {
      const b = (name: string, ...content: (Node | null)[]) => block(name, opened.has(name), ...content);
      const area = (key: string, label: string, hint = "") => inputs([[key, label, "area", hint]], cv.fields, update);
      cv.projects ??= [];
      return [
        report && h("div.cv-report", {}, h("strong", {}, tr("Votre CV est importé. Relisez-le.", "Your resume is imported. Check it.")), h("p", {}, tr(`Trouvé : ${count(report.exp.length, "expérience")} et ${count(report.edu.length, "formation")}.`, `Found: ${count(report.exp.length, "job")} and ${count(report.edu.length, "degree")}.`)), cv.look ? h("p", {}, tr("La photo, les couleurs et la mise en page sont reprises de votre fichier. La police est la plus proche parmi les nôtres.", "Photo, colours and layout come from your file. The font is the closest one we have.")) : null, report.rest.length ? h("p", {}, `${tr("Non rangé :", "Not placed:")} ${report.rest.slice(0, 6).join(" / ")}`) : null, button("OK", null, { onclick: () => { report = null; drawPanel(); } })),
        h("div.st-chips", {}, importButton(), button(tr("Voir un exemple", "Show an example"), null, { onclick: () => { if (hasContent(cv) && !confirm(tr("Remplacer votre texte par l'exemple ?", "Replace your text with the example?"))) return; cv = { ...cv, ...structuredClone(SAMPLES[designOf(cv).sample]) }; refresh(); } }), button(tr("Tout effacer", "Clear all"), null, { onclick: () => { if (!confirm(tr("Effacer tout le texte et la photo ?", "Clear all text and the photo?"))) return; cv = { ...structuredClone(EMPTY_CV), template: cv.template, color: cv.color, look: cv.look }; refresh(); } })),
        b(tr("Vous", "You"), inputs(FIELDS, cv.fields, update), area("profil", tr("Profil (2 ou 3 phrases)", "Profile (2 or 3 sentences)"), tr("Qui vous êtes, ce que vous savez faire, ce que vous cherchez", "Who you are, what you can do, what you are looking for"))),
        b(SECTIONS.exp, rowList("", cv.exp, EXP, tools, tr("Ajouter une expérience", "Add experience"))),
        b(SECTIONS.edu, rowList("", cv.edu, EDU, tools, tr("Ajouter une formation", "Add education"))),
        b(SECTIONS.skills, area("skills", tr("Séparées par une virgule. Pour une note, écrivez « Excel 4/5 ».", "Separated by commas. For a rating, write “Excel 4/5”.")), area("langs", SECTIONS.langs), area("certs", tr("Certifications, permis", "Certifications, licences")), area("hobbies", SECTIONS.hobbies)),
        b(SECTIONS.projects, rowList("", cv.projects, PROJECTS, tools, tr("Ajouter un projet", "Add project"))),
        b(tr("Ordre des rubriques", "Section order"), sectionOrder()),
      ];
    },
    photo: () => {
      const view = cv.photoView ?? FACE_VIEW;
      const slider = (label: string, key: "zoom" | "x" | "y", min: number, max: number) => h("label.st-field", {}, label, h("input", { type: "range", min: String(min), max: String(max), step: "0.01", value: String(view[key]), oninput: (e) => { cv.photoView = { ...(cv.photoView ?? FACE_VIEW), [key]: Number((e.target as HTMLInputElement).value) }; void renderPhoto(); } }));
      return [
        h("h2", {}, tr("Votre photo", "Your photo")),
        cv.photo ? h("img.cv-shot", { src: cv.photo, alt: tr("Votre photo", "Your photo") }) : h("p.st-small", {}, tr("Facultative. Choisissez un visage net, de face, sur un fond simple.", "Optional. Pick a sharp, front-facing portrait on a plain background.")),
        filePicker(cv.photo ? tr("Changer la photo", "Change photo") : tr("Ajouter une photo", "Add a photo"), "image/*", ([f]) => void choosePhoto(f), { main: !cv.photo }),
        cv.photoSource ? h("div.cv-crop", {}, title(tr("Forme", "Shape")), pills<PhotoShape>(SHAPES, cv.photoShape ?? "circle", (v) => { cv.photoShape = v; void renderPhoto().then(drawPanel); }), title(tr("Cadrage", "Framing")), slider(tr("Zoom", "Zoom"), "zoom", 1, 3), slider(tr("Gauche et droite", "Left and right"), "x", 0, 1), slider(tr("Haut et bas", "Up and down"), "y", 0, 1),
          button(tr("Enlever le fond de la photo", "Remove the photo background"), "scissors", { text: true, cls: "st-soft", onclick: (e) => void cutOut(e.currentTarget as HTMLButtonElement) }),
          button(tr("Retirer la photo", "Remove photo"), "trash", { text: true, onclick: () => { cv.photo = ""; delete cv.photoSource; refresh(); } })) : null,
        h("p.st-small", {}, tr("Dans certains pays (Royaume-Uni, États-Unis, Canada), un CV n'a pas de photo.", "In some countries (UK, US, Canada), a resume has no photo.")),
      ];
    },
    style: () => {
      const t = designOf(cv);
      const scale = (by: number) => { cv.scale = Math.round(Math.min(1.25, Math.max(0.75, (cv.scale ?? 1) + by)) * 100) / 100; refresh(); };
      const custom = h("input", { type: "color", value: cv.color, oninput: () => { cv.color = custom.value; update(); }, aria: { label: tr("Autre couleur", "Other colour") } });
      const swatches = [...new Set([t.color, ...Object.keys(COLORS), "#0e7490", "#7c3aed", "#be123c", "#b45309", "#3f6212", "#111111"])];
      return [
        h("h2", {}, "Style"), title(tr("Couleur", "Colour")),
        h("div.st-swatches", {}, ...swatches.map((c) => { const s = h("button.st-swatch", { type: "button", title: COLORS[c] ?? c, onclick: () => { cv.color = c; refresh(); }, aria: { label: `${tr("Couleur", "Colour")} ${COLORS[c] ?? c}`, pressed: String(c === cv.color) } }); s.style.background = c; s.dataset.k = `c${c}`; return s; }), custom),
        title(tr("Police", "Font")),
        h("div.st-chips", {}, button(tr("Celle du modèle", "From the template"), null, { pressed: !cv.font, onclick: () => { delete cv.font; refresh(); } }), ...SHEET_FONTS.map((f) => { const b = button(f, null, { pressed: cv.font === f, onclick: () => { cv.font = f; refresh(); } }); b.style.fontFamily = `"${f}"`; return b; })),
        title(tr("Taille du texte", "Text size")),
        h("div.st-chips", {}, button(tr("Plus petit", "Smaller"), "minus", { onclick: () => scale(-0.05) }), h("span.cv-scale", {}, `${Math.round((cv.scale ?? 1) * 100)} %`), button(tr("Plus grand", "Larger"), "plus", { onclick: () => scale(0.05) })),
        button(tr("Faire tenir sur une page", "Fit on one page"), "resize", { text: true, cls: "st-soft", onclick: fitOnePage }),
      ];
    },
    ad: () => adPanel({ cv: () => cv, pages: () => pages, update, refresh, say }),
  };

  function sectionOrder(): HTMLElement {
    const order = [...new Set([...(cv.order ?? []), ...MAIN_ORDER])];
    const hidden = new Set(cv.hidden ?? []);
    const row = (id: string, move: boolean) => h("li", {}, h("label.st-check", {}, h("input", { type: "checkbox", checked: !hidden.has(id), onchange: (e) => { if ((e.target as HTMLInputElement).checked) hidden.delete(id); else hidden.add(id); cv.hidden = [...hidden]; update(); } }), SECTIONS[id]),
      ...(move ? [-1, 1].map((by) => { const i = order.indexOf(id); return button(`${by < 0 ? tr("Monter", "Move up") : tr("Descendre", "Move down")} : ${SECTIONS[id]}`, by < 0 ? "arrow-up" : "arrow-down", { disabled: !order[i + by], onclick: () => { order.splice(i, 1); order.splice(i + by, 0, id); cv.order = order; refresh(); } }); }) : []));
    return h("ul.cv-order", {}, ...order.map((id) => row(id, true)), ...["contact", "skills", "langs", "certs", "hobbies"].map((id) => row(id, false)));
  }

  function fitOnePage(): void {
    for (let s = 1.1; s >= 0.75; s -= 0.025) {
      cv.scale = Math.round(s * 1000) / 1000;
      if (stage.show(sheet(cv)) === 1) { refresh(); say(tr("Votre CV tient sur une page.", "Your resume fits on one page.")); return; }
    }
    refresh();
    say(tr("Il y a trop de texte pour une page. Raccourcissez les missions les plus anciennes.", "There is too much text for one page. Shorten the oldest jobs."));
  }

  async function cutOut(b: HTMLButtonElement): Promise<void> {
    b.disabled = true;
    say(tr("Le fond est en cours de retrait. La première fois, l'IA se télécharge.", "Removing the background. The AI downloads the first time."));
    try {
      const { cutOutImage } = await import("../../../core/inference/cut-out.ts");
      cv.photoSource = await cutOutImage(cv.photoSource!);
      await renderPhoto();
      drawPanel();
      say(tr("Le fond est retiré.", "Background removed."));
    } catch (error) {
      console.error(error);
      b.disabled = false;
      say(tr("Le fond n'a pas pu être retiré.", "The background could not be removed."));
    }
  }

  function drawPanel(): void {
    redraw(rail, ...TABS.map(([id, label, name, cls]) => button(label, name, { text: true, pressed: id === tab && !panel.hidden, cls: `st-tab ${cls}`, onclick: () => { panel.hidden = tab === id && !panel.hidden; tab = id; drawPanel(); body.scrollTop = 0; } })));
    redraw(body, ...PANELS[tab]());
    if (!panel.querySelector(".st-close")) panel.append(button(tr("Fermer le panneau", "Close panel"), "caret-left", { cls: "st-close", onclick: () => { panel.hidden = true; drawPanel(); } }));
  }

  async function exportPdf(): Promise<void> {
    if (!hasContent(cv)) { tab = "content"; panel.hidden = false; drawPanel(); body.querySelector<HTMLInputElement>("[name=prenom]")?.focus(); say(tr("Écrivez d'abord vos informations : la page montre un exemple.", "Fill in your details first: the page shows an example.")); return; }
    download.disabled = true;
    try {
      await stage.download(["CV", cv.fields.prenom, cv.fields.nom].filter(Boolean).join(" "));
      say(tr("Votre CV est téléchargé. Le texte reste lisible par les logiciels de tri.", "Your resume is downloaded. Its text stays readable by screening software."));
    } catch (error) {
      console.error(error);
      say(tr("Le PDF n'a pas pu être créé. Rechargez la page, puis réessayez.", "The PDF could not be created. Reload the page, then try again."));
    }
    download.disabled = false;
  }

  /* ── Écran de départ ───────────────────────────────────────────────── */
  const startNote = h("p.st-small", { role: "status" }, tr("PDF, Word ou texte. La lecture se fait sur votre appareil.", "PDF, Word or text. It is read on your device."));
  function drawStart(): void {
    const saved = h("section", { hidden: true }, h("h2", {}, tr("Mes CV", "My resumes")), mine());
    void allCvs().then((items) => { saved.hidden = !items.length; }).catch(() => undefined);
    start.replaceChildren(h("div.cv-start-in", {}, h("div.cv-start-top", {}, h("div", {}, h("h2", {}, tr("Votre CV, prêt en quelques minutes", "Your resume, ready in minutes")), h("p", {}, tr("Importez l'ancien pour ne rien retaper, ou choisissez un modèle ci-dessous.", "Import the old one so you retype nothing, or pick a template below."))), h("div.cv-start-do", {}, importButton(true), startNote)), saved, gallery(cv, useTemplate)));
  }
  drawStart();
  start.hidden = hasContent(cv) || cloud.opening;

  root.addEventListener("dragover", (e) => e.preventDefault());
  root.addEventListener("drop", (e) => { e.preventDefault(); const f = e.dataTransfer?.files[0]; if (f) void (f.type.startsWith("image/") ? choosePhoto(f) : importCv(f)); });
  root.addEventListener("keydown", (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); travel(e.shiftKey ? 1 : -1); } });
  if (matchMedia("(max-width: 900px)").matches) panel.hidden = true;
  requestAnimationFrame(() => {
    refresh();
    root.dataset.ready = "";
    void document.fonts.ready.then(() => { stage.show(sheet(cv)); });
    if (firstFile) void importCv(firstFile);
    // Depuis « Mes projets » : ?cv=…
    const asked = new URLSearchParams(location.search).get("cv");
    if (asked) { history.replaceState(null, "", location.pathname); void getCv(asked).then((item) => { if (item && item.id !== id) openSaved(item); }).catch(() => undefined); }
  });
  return root;
}

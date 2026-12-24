export function renderCvBuilder(onBack: () => void): HTMLElement {
  /* ── State ─────────────────────────────────────────────────────────────── */
  let activeTemplate: 1 | 2 | 3 = 1;
  let photoDataUrl = "";

  interface Experience {
    id: number;
    poste: string;
    entreprise: string;
    periode: string;
    description: string;
  }
  interface Formation {
    id: number;
    diplome: string;
    ecole: string;
    periode: string;
    ville: string;
  }

  let experiences: Experience[] = [{ id: 1, poste: "", entreprise: "", periode: "", description: "" }];
  let formations: Formation[] = [{ id: 1, diplome: "", ecole: "", periode: "", ville: "" }];
  let competences: string[] = [];
  let langues: string[] = [];
  let nextId = 2;

  /* ── Root ──────────────────────────────────────────────────────────────── */
  const root = document.createElement("div");
  root.className = "cvbuilder";

  /* ── Topbar ────────────────────────────────────────────────────────────── */
  const topbar = document.createElement("header");
  topbar.className = "cvbuilder-topbar";

  const tbLeft = document.createElement("div");
  tbLeft.className = "cvbuilder-topbar-left";
  const backBtn = document.createElement("button");
  backBtn.type = "button";
  backBtn.className = "cvbuilder-back";
  backBtn.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M12 5l-7 7 7 7"/></svg><span>Accueil</span>`;
  backBtn.addEventListener("click", onBack);
  tbLeft.append(backBtn);

  const tbCenter = document.createElement("div");
  tbCenter.className = "cvbuilder-topbar-center";
  const tbTitle = document.createElement("span");
  tbTitle.className = "cvbuilder-topbar-title";
  tbTitle.textContent = "Mon CV";
  tbCenter.append(tbTitle);

  const tbRight = document.createElement("div");
  tbRight.className = "cvbuilder-topbar-right";

  // Template buttons
  const templateBtns: HTMLButtonElement[] = [];
  const templateLabels = ["Classique", "Moderne", "Minimaliste"];
  const templateIcons = [
    '<rect x="4" y="3" width="16" height="18" rx="1"/><line x1="8" y1="8" x2="16" y2="8"/><line x1="8" y1="12" x2="16" y2="12"/><line x1="8" y1="16" x2="13" y2="16"/>',
    '<rect x="3" y="3" width="8" height="18" rx="1"/><rect x="13" y="3" width="8" height="18" rx="1"/>',
    '<line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="10" x2="20" y2="10"/><line x1="4" y1="14" x2="16" y2="14"/>',
  ];
  for (let i = 0; i < 3; i++) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `cvb-template-btn${i === 0 ? " cvb-template-btn--active" : ""}`;
    btn.title = templateLabels[i];
    btn.setAttribute("aria-label", `Template ${templateLabels[i]}`);
    btn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${templateIcons[i]}</svg>`;
    btn.addEventListener("click", () => {
      activeTemplate = (i + 1) as 1 | 2 | 3;
      templateBtns.forEach((b, j) => b.classList.toggle("cvb-template-btn--active", j === i));
      updatePreview();
    });
    templateBtns.push(btn);
    tbRight.append(btn);
  }

  const dlBtn = document.createElement("button");
  dlBtn.type = "button";
  dlBtn.className = "cvbuilder-download-btn";
  dlBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg><span>Télécharger PDF</span>`;
  dlBtn.addEventListener("click", downloadPdf);
  tbRight.append(dlBtn);

  topbar.append(tbLeft, tbCenter, tbRight);

  /* ── Body ──────────────────────────────────────────────────────────────── */
  const body = document.createElement("div");
  body.className = "cvbuilder-body";

  /* ── Form panel ────────────────────────────────────────────────────────── */
  const formPanel = document.createElement("div");
  formPanel.className = "cvbuilder-form";

  function field(label: string, type: "input" | "textarea" = "input", placeholder = "", rows = 3): { wrap: HTMLElement; el: HTMLInputElement | HTMLTextAreaElement } {
    const wrap = document.createElement("div");
    wrap.className = "cvb-field";
    const lbl = document.createElement("label");
    lbl.className = "cvb-field-label";
    lbl.textContent = label;
    let el: HTMLInputElement | HTMLTextAreaElement;
    if (type === "textarea") {
      el = document.createElement("textarea");
      (el as HTMLTextAreaElement).rows = rows;
    } else {
      el = document.createElement("input");
      (el as HTMLInputElement).type = "text";
    }
    el.className = "cvb-field-input";
    el.placeholder = placeholder;
    el.addEventListener("input", updatePreview);
    wrap.append(lbl, el);
    return { wrap, el };
  }

  function fieldRow(...fields: HTMLElement[]): HTMLElement {
    const row = document.createElement("div");
    row.className = "cvb-field-row";
    row.append(...fields);
    return row;
  }

  function section(title: string, content: HTMLElement, open = false): HTMLElement {
    const sec = document.createElement("div");
    sec.className = "cvb-section";
    const hdr = document.createElement("button");
    hdr.type = "button";
    hdr.className = "cvb-section-header";
    hdr.setAttribute("aria-expanded", String(open));
    const htitle = document.createElement("span");
    htitle.textContent = title;
    const chevron = document.createElement("span");
    chevron.className = "cvb-section-chevron";
    chevron.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>`;
    hdr.append(htitle, chevron);
    const bdy = document.createElement("div");
    bdy.className = "cvb-section-body";
    if (!open) bdy.style.display = "none";
    hdr.addEventListener("click", () => {
      const isOpen = bdy.style.display !== "none";
      bdy.style.display = isOpen ? "none" : "block";
      hdr.setAttribute("aria-expanded", String(!isOpen));
      chevron.classList.toggle("cvb-section-chevron--open", !isOpen);
    });
    if (open) chevron.classList.add("cvb-section-chevron--open");
    bdy.append(content);
    sec.append(hdr, bdy);
    return sec;
  }

  /* Identity */
  const { wrap: prenomW, el: prenomEl } = field("Prénom", "input", "Marie");
  const { wrap: nomW, el: nomEl } = field("Nom", "input", "Dupont");
  const { wrap: titreW, el: titreEl } = field("Titre professionnel", "input", "Développeur Full-Stack");
  const { wrap: emailW, el: emailEl } = field("Email", "input", "marie@exemple.com");
  const { wrap: telW, el: telEl } = field("Téléphone", "input", "+33 6 12 34 56 78");
  const { wrap: villeW, el: villeEl } = field("Ville", "input", "Paris");
  const { wrap: paysW, el: paysEl } = field("Pays", "input", "France");
  const { wrap: liW, el: liEl } = field("LinkedIn", "input", "linkedin.com/in/marie-dupont");

  // Photo
  const photoWrap = document.createElement("div");
  photoWrap.className = "cvb-field cvb-photo-field";
  const photoLbl = document.createElement("label");
  photoLbl.className = "cvb-field-label";
  photoLbl.textContent = "Photo";
  const photoRow = document.createElement("div");
  photoRow.className = "cvb-photo-row";
  const photoPreview = document.createElement("div");
  photoPreview.className = "cvb-photo-preview";
  photoPreview.innerHTML = `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#8e8a82" stroke-width="1.5"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/></svg>`;
  const photoInput = document.createElement("input");
  photoInput.type = "file";
  photoInput.accept = "image/*";
  photoInput.className = "cvb-photo-input";
  const photoBtn = document.createElement("label");
  photoBtn.className = "cvb-photo-btn";
  photoBtn.textContent = "Choisir une photo";
  photoBtn.style.cursor = "pointer";
  photoBtn.append(photoInput);
  photoInput.addEventListener("change", () => {
    const file = photoInput.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      photoDataUrl = e.target?.result as string;
      photoPreview.style.backgroundImage = `url(${photoDataUrl})`;
      photoPreview.style.backgroundSize = "cover";
      photoPreview.style.backgroundPosition = "center";
      photoPreview.innerHTML = "";
      updatePreview();
    };
    reader.readAsDataURL(file);
  });
  photoRow.append(photoPreview, photoBtn);
  photoWrap.append(photoLbl, photoRow);

  const identityContent = document.createElement("div");
  identityContent.append(
    fieldRow(prenomW, nomW),
    titreW,
    fieldRow(emailW, telW),
    fieldRow(villeW, paysW),
    liW,
    photoWrap,
  );
  formPanel.append(section("Identité", identityContent, true));

  /* Résumé */
  const { wrap: resumeW, el: resumeEl } = field("Résumé", "textarea", "En quelques mots sur vous, vos ambitions et ce qui vous distingue...", 4);
  const resumeContent = document.createElement("div");
  resumeContent.append(resumeW);
  formPanel.append(section("Résumé", resumeContent, true));

  /* Expériences */
  const expContent = document.createElement("div");
  expContent.className = "cvb-dynamic-list";

  function buildExpItem(exp: Experience): HTMLElement {
    const wrap = document.createElement("div");
    wrap.className = "cvb-dynamic-item";
    const { wrap: posteW, el: posteEl } = field("Poste", "input", "Chef de projet");
    const { wrap: entrW, el: entrEl } = field("Entreprise", "input", "Acme Corp");
    const { wrap: periW, el: periEl } = field("Période", "input", "Jan 2022 – Présent");
    const { wrap: descW, el: descEl } = field("Description", "textarea", "Responsabilités, réalisations...", 3);

    (posteEl as HTMLInputElement).value = exp.poste;
    (entrEl as HTMLInputElement).value = exp.entreprise;
    (periEl as HTMLInputElement).value = exp.periode;
    (descEl as HTMLTextAreaElement).value = exp.description;

    const sync = (): void => {
      const e = experiences.find((x) => x.id === exp.id);
      if (!e) return;
      e.poste = (posteEl as HTMLInputElement).value;
      e.entreprise = (entrEl as HTMLInputElement).value;
      e.periode = (periEl as HTMLInputElement).value;
      e.description = (descEl as HTMLTextAreaElement).value;
      updatePreview();
    };
    [posteEl, entrEl, periEl, descEl].forEach((el) => el.addEventListener("input", sync));

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "cvb-del-btn";
    delBtn.textContent = "Supprimer";
    delBtn.addEventListener("click", () => {
      experiences = experiences.filter((x) => x.id !== exp.id);
      wrap.remove();
      updatePreview();
    });

    wrap.append(fieldRow(posteW, entrW), periW, descW, delBtn);
    return wrap;
  }

  experiences.forEach((e) => expContent.append(buildExpItem(e)));
  const addExpBtn = document.createElement("button");
  addExpBtn.type = "button";
  addExpBtn.className = "cvb-add-btn";
  addExpBtn.textContent = "+ Ajouter une expérience";
  addExpBtn.addEventListener("click", () => {
    const exp: Experience = { id: nextId++, poste: "", entreprise: "", periode: "", description: "" };
    experiences.push(exp);
    const item = buildExpItem(exp);
    expContent.insertBefore(item, addExpBtn);
    updatePreview();
  });
  expContent.append(addExpBtn);
  formPanel.append(section("Expériences", expContent, true));

  /* Formation */
  const formContent = document.createElement("div");
  formContent.className = "cvb-dynamic-list";

  function buildFormItem(form: Formation): HTMLElement {
    const wrap = document.createElement("div");
    wrap.className = "cvb-dynamic-item";
    const { wrap: diplW, el: diplEl } = field("Diplôme", "input", "Master Informatique");
    const { wrap: ecolW, el: ecolEl } = field("École / Université", "input", "Sorbonne");
    const { wrap: periW, el: periEl } = field("Période", "input", "2018 – 2020");
    const { wrap: villW, el: villEl } = field("Ville", "input", "Paris");

    (diplEl as HTMLInputElement).value = form.diplome;
    (ecolEl as HTMLInputElement).value = form.ecole;
    (periEl as HTMLInputElement).value = form.periode;
    (villEl as HTMLInputElement).value = form.ville;

    const sync = (): void => {
      const f = formations.find((x) => x.id === form.id);
      if (!f) return;
      f.diplome = (diplEl as HTMLInputElement).value;
      f.ecole = (ecolEl as HTMLInputElement).value;
      f.periode = (periEl as HTMLInputElement).value;
      f.ville = (villEl as HTMLInputElement).value;
      updatePreview();
    };
    [diplEl, ecolEl, periEl, villEl].forEach((el) => el.addEventListener("input", sync));

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "cvb-del-btn";
    delBtn.textContent = "Supprimer";
    delBtn.addEventListener("click", () => {
      formations = formations.filter((x) => x.id !== form.id);
      wrap.remove();
      updatePreview();
    });

    wrap.append(fieldRow(diplW, ecolW), fieldRow(periW, villW), delBtn);
    return wrap;
  }

  formations.forEach((f) => formContent.append(buildFormItem(f)));
  const addFormBtn = document.createElement("button");
  addFormBtn.type = "button";
  addFormBtn.className = "cvb-add-btn";
  addFormBtn.textContent = "+ Ajouter une formation";
  addFormBtn.addEventListener("click", () => {
    const form: Formation = { id: nextId++, diplome: "", ecole: "", periode: "", ville: "" };
    formations.push(form);
    const item = buildFormItem(form);
    formContent.insertBefore(item, addFormBtn);
    updatePreview();
  });
  formContent.append(addFormBtn);
  formPanel.append(section("Formation", formContent));

  /* Compétences */
  const compContent = document.createElement("div");
  const compTagsEl = document.createElement("div");
  compTagsEl.className = "cvb-tags";

  function renderCompTags(): void {
    compTagsEl.innerHTML = "";
    competences.forEach((c, i) => {
      const tag = document.createElement("span");
      tag.className = "cvb-tag";
      tag.textContent = c;
      const x = document.createElement("button");
      x.type = "button";
      x.className = "cvb-tag-del";
      x.textContent = "×";
      x.addEventListener("click", () => { competences.splice(i, 1); renderCompTags(); updatePreview(); });
      tag.append(x);
      compTagsEl.append(tag);
    });
  }

  const compInputRow = document.createElement("div");
  compInputRow.className = "cvb-tag-input-row";
  const compInput = document.createElement("input");
  compInput.type = "text";
  compInput.className = "cvb-field-input";
  compInput.placeholder = "Ex: React, TypeScript...";
  const compAddBtn = document.createElement("button");
  compAddBtn.type = "button";
  compAddBtn.className = "cvb-tag-add-btn";
  compAddBtn.textContent = "Ajouter";
  const addComp = (): void => {
    const v = compInput.value.trim();
    if (v && !competences.includes(v)) { competences.push(v); renderCompTags(); updatePreview(); }
    compInput.value = "";
  };
  compAddBtn.addEventListener("click", addComp);
  compInput.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); addComp(); } });
  compInputRow.append(compInput, compAddBtn);
  compContent.append(compTagsEl, compInputRow);
  formPanel.append(section("Compétences", compContent));

  /* Langues */
  const langContent = document.createElement("div");
  const langTagsEl = document.createElement("div");
  langTagsEl.className = "cvb-tags";

  function renderLangTags(): void {
    langTagsEl.innerHTML = "";
    langues.forEach((l, i) => {
      const tag = document.createElement("span");
      tag.className = "cvb-tag";
      tag.textContent = l;
      const x = document.createElement("button");
      x.type = "button";
      x.className = "cvb-tag-del";
      x.textContent = "×";
      x.addEventListener("click", () => { langues.splice(i, 1); renderLangTags(); updatePreview(); });
      tag.append(x);
      langTagsEl.append(tag);
    });
  }

  const langInputRow = document.createElement("div");
  langInputRow.className = "cvb-tag-input-row";
  const langInput = document.createElement("input");
  langInput.type = "text";
  langInput.className = "cvb-field-input";
  langInput.placeholder = "Ex: Français — Natif";
  const langAddBtn = document.createElement("button");
  langAddBtn.type = "button";
  langAddBtn.className = "cvb-tag-add-btn";
  langAddBtn.textContent = "Ajouter";
  const addLang = (): void => {
    const v = langInput.value.trim();
    if (v && !langues.includes(v)) { langues.push(v); renderLangTags(); updatePreview(); }
    langInput.value = "";
  };
  langAddBtn.addEventListener("click", addLang);
  langInput.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); addLang(); } });
  langInputRow.append(langInput, langAddBtn);
  langContent.append(langTagsEl, langInputRow);
  formPanel.append(section("Langues", langContent));

  /* ── Preview panel ─────────────────────────────────────────────────────── */
  const previewArea = document.createElement("div");
  previewArea.className = "cvbuilder-preview-area";
  const previewSheet = document.createElement("div");
  previewSheet.className = "cvbuilder-preview-sheet";
  previewArea.append(previewSheet);

  /* ── Helpers ───────────────────────────────────────────────────────────── */
  function esc(s: string): string {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function getData() {
    return {
      prenom: (prenomEl as HTMLInputElement).value,
      nom: (nomEl as HTMLInputElement).value,
      titre: (titreEl as HTMLInputElement).value,
      email: (emailEl as HTMLInputElement).value,
      tel: (telEl as HTMLInputElement).value,
      ville: (villeEl as HTMLInputElement).value,
      pays: (paysEl as HTMLInputElement).value,
      linkedin: (liEl as HTMLInputElement).value,
      resume: (resumeEl as HTMLTextAreaElement).value,
    };
  }

  /* ── Template renderers ────────────────────────────────────────────────── */
  function renderClassique(d: ReturnType<typeof getData>): string {
    const expHtml = experiences
      .filter((e) => e.poste || e.entreprise)
      .map((e) => `
        <div style="margin-bottom:14px;">
          <div style="display:flex;justify-content:space-between;align-items:baseline;">
            <strong style="font-size:14px;color:#14161a;">${esc(e.poste)}</strong>
            <span style="font-size:12px;color:#5c6068;">${esc(e.periode)}</span>
          </div>
          <div style="font-size:13px;color:#5b4bff;margin:1px 0 4px;">${esc(e.entreprise)}</div>
          ${e.description ? `<div style="font-size:12px;color:#5c6068;line-height:1.5;">${esc(e.description).replace(/\n/g, "<br>")}</div>` : ""}
        </div>`)
      .join("");

    const formHtml = formations
      .filter((f) => f.diplome || f.ecole)
      .map((f) => `
        <div style="margin-bottom:10px;">
          <div style="display:flex;justify-content:space-between;align-items:baseline;">
            <strong style="font-size:14px;">${esc(f.diplome)}</strong>
            <span style="font-size:12px;color:#5c6068;">${esc(f.periode)}</span>
          </div>
          <div style="font-size:13px;color:#5c6068;">${esc(f.ecole)}${f.ville ? ` — ${esc(f.ville)}` : ""}</div>
        </div>`)
      .join("");

    const compHtml = competences.length
      ? competences.map((c) => `<span style="display:inline-block;background:#EDE8FF;color:#5b4bff;padding:3px 10px;border-radius:999px;font-size:12px;margin:3px 3px 3px 0;">${esc(c)}</span>`).join("")
      : "";

    const langHtml = langues.length
      ? langues.map((l) => `<span style="display:inline-block;background:#f0f0f0;color:#14161a;padding:3px 10px;border-radius:999px;font-size:12px;margin:3px 3px 3px 0;">${esc(l)}</span>`).join("")
      : "";

    const photoHtml = photoDataUrl
      ? `<img src="${photoDataUrl}" style="width:72px;height:72px;border-radius:50%;object-fit:cover;margin-bottom:12px;" alt="">`
      : "";

    function sec(title: string, content: string): string {
      if (!content) return "";
      return `
        <div style="margin-bottom:20px;">
          <h2 style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:#5b4bff;border-left:3px solid #5b4bff;padding-left:10px;margin:0 0 12px;">${esc(title)}</h2>
          ${content}
        </div>`;
    }

    return `
      <div style="font-family:'Inter','Helvetica Neue',Arial,sans-serif;color:#14161a;padding:48px;width:595px;box-sizing:border-box;min-height:842px;background:#fff;">
        <div style="display:flex;align-items:flex-start;gap:16px;margin-bottom:4px;">
          ${photoHtml}
          <div style="flex:1;">
            <h1 style="font-size:28px;font-weight:700;margin:0 0 4px;color:#1A1A2E;">${esc(d.prenom)} ${esc(d.nom)}</h1>
            ${d.titre ? `<div style="font-size:15px;color:#5b4bff;margin-bottom:8px;">${esc(d.titre)}</div>` : ""}
            <div style="font-size:12px;color:#5c6068;display:flex;flex-wrap:wrap;gap:12px;">
              ${d.email ? `<span>${esc(d.email)}</span>` : ""}
              ${d.tel ? `<span>${esc(d.tel)}</span>` : ""}
              ${d.ville || d.pays ? `<span>${[d.ville, d.pays].filter(Boolean).map(esc).join(", ")}</span>` : ""}
              ${d.linkedin ? `<span>${esc(d.linkedin)}</span>` : ""}
            </div>
          </div>
        </div>
        <hr style="border:none;border-top:2px solid #5b4bff;margin:16px 0 24px;">
        ${d.resume ? sec("Profil", `<p style="font-size:13px;color:#5c6068;line-height:1.6;margin:0;">${esc(d.resume).replace(/\n/g, "<br>")}</p>`) : ""}
        ${expHtml ? sec("Expériences", expHtml) : ""}
        ${formHtml ? sec("Formation", formHtml) : ""}
        ${compHtml ? sec("Compétences", `<div>${compHtml}</div>`) : ""}
        ${langHtml ? sec("Langues", `<div>${langHtml}</div>`) : ""}
      </div>`;
  }

  function renderModerne(d: ReturnType<typeof getData>): string {
    const expHtml = experiences
      .filter((e) => e.poste || e.entreprise)
      .map((e) => `
        <div style="margin-bottom:14px;padding-bottom:14px;border-bottom:1px solid #f0f0f0;">
          <div style="display:flex;justify-content:space-between;">
            <strong style="font-size:13px;">${esc(e.poste)}</strong>
            <span style="font-size:11px;color:#9ca3af;">${esc(e.periode)}</span>
          </div>
          <div style="font-size:12px;color:#5b4bff;margin:2px 0;">${esc(e.entreprise)}</div>
          ${e.description ? `<div style="font-size:11px;color:#6b7280;line-height:1.5;">${esc(e.description).replace(/\n/g, "<br>")}</div>` : ""}
        </div>`)
      .join("");

    const formHtml = formations
      .filter((f) => f.diplome || f.ecole)
      .map((f) => `
        <div style="margin-bottom:10px;">
          <div style="font-size:13px;font-weight:600;">${esc(f.diplome)}</div>
          <div style="font-size:11px;color:#9ca3af;">${esc(f.ecole)}${f.ville ? ` — ${esc(f.ville)}` : ""} ${f.periode ? `· ${esc(f.periode)}` : ""}</div>
        </div>`)
      .join("");

    const photoHtml = photoDataUrl
      ? `<img src="${photoDataUrl}" style="width:80px;height:80px;border-radius:50%;object-fit:cover;border:3px solid rgba(255,255,255,.3);margin-bottom:16px;" alt="">`
      : `<div style="width:80px;height:80px;border-radius:50%;background:rgba(255,255,255,.15);margin-bottom:16px;display:flex;align-items:center;justify-content:center;"><svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,.5)" stroke-width="1.5"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/></svg></div>`;

    const compHtml = competences.map((c) => `<div style="font-size:12px;padding:4px 0;color:rgba(255,255,255,.85);display:flex;align-items:center;gap:6px;"><span style="width:6px;height:6px;border-radius:50%;background:#a5b4fc;flex-shrink:0;"></span>${esc(c)}</div>`).join("");
    const langHtml = langues.map((l) => `<div style="font-size:12px;padding:3px 0;color:rgba(255,255,255,.75);">${esc(l)}</div>`).join("");

    function leftSec(title: string, content: string): string {
      return content ? `<div style="margin-bottom:20px;"><div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.1em;color:rgba(255,255,255,.5);margin-bottom:8px;">${esc(title)}</div>${content}</div>` : "";
    }
    function rightSec(title: string, content: string): string {
      return content ? `<div style="margin-bottom:20px;"><h2 style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:#5b4bff;margin:0 0 10px;">${esc(title)}</h2>${content}</div>` : "";
    }

    return `
      <div style="font-family:'Inter','Helvetica Neue',Arial,sans-serif;width:595px;box-sizing:border-box;min-height:842px;display:flex;">
        <div style="width:35%;background:#1A1A2E;padding:36px 24px;display:flex;flex-direction:column;align-items:center;text-align:center;">
          ${photoHtml}
          <h1 style="font-size:18px;font-weight:700;color:#fff;margin:0 0 4px;">${esc(d.prenom)}<br>${esc(d.nom)}</h1>
          ${d.titre ? `<div style="font-size:11px;color:#a5b4fc;margin:4px 0 16px;">${esc(d.titre)}</div>` : ""}
          <div style="width:100%;text-align:left;">
            ${leftSec("Contact", [
              d.email ? `<div style="font-size:11px;color:rgba(255,255,255,.7);margin-bottom:4px;word-break:break-all;">${esc(d.email)}</div>` : "",
              d.tel ? `<div style="font-size:11px;color:rgba(255,255,255,.7);margin-bottom:4px;">${esc(d.tel)}</div>` : "",
              (d.ville || d.pays) ? `<div style="font-size:11px;color:rgba(255,255,255,.7);">${[d.ville, d.pays].filter(Boolean).map(esc).join(", ")}</div>` : "",
            ].join(""))}
            ${compHtml ? leftSec("Compétences", compHtml) : ""}
            ${langHtml ? leftSec("Langues", langHtml) : ""}
          </div>
        </div>
        <div style="flex:1;padding:36px 32px;background:#fff;">
          ${d.resume ? rightSec("Profil", `<p style="font-size:12px;color:#5c6068;line-height:1.6;margin:0;">${esc(d.resume).replace(/\n/g, "<br>")}</p>`) : ""}
          ${expHtml ? rightSec("Expériences", expHtml) : ""}
          ${formHtml ? rightSec("Formation", formHtml) : ""}
        </div>
      </div>`;
  }

  function renderMinimaliste(d: ReturnType<typeof getData>): string {
    const expHtml = experiences
      .filter((e) => e.poste || e.entreprise)
      .map((e) => `
        <tr>
          <td style="width:30%;padding:0 16px 12px 0;vertical-align:top;">
            <div style="font-size:11px;color:#9ca3af;">${esc(e.periode)}</div>
            <div style="font-size:12px;color:#374151;">${esc(e.entreprise)}</div>
          </td>
          <td style="padding-bottom:12px;vertical-align:top;">
            <div style="font-size:13px;font-weight:600;">${esc(e.poste)}</div>
            ${e.description ? `<div style="font-size:12px;color:#6b7280;line-height:1.5;margin-top:3px;">${esc(e.description).replace(/\n/g, "<br>")}</div>` : ""}
          </td>
        </tr>`)
      .join("");

    const formHtml = formations
      .filter((f) => f.diplome || f.ecole)
      .map((f) => `
        <tr>
          <td style="width:30%;padding:0 16px 10px 0;vertical-align:top;font-size:11px;color:#9ca3af;">${esc(f.periode)}</td>
          <td style="padding-bottom:10px;vertical-align:top;">
            <div style="font-size:13px;font-weight:600;">${esc(f.diplome)}</div>
            <div style="font-size:12px;color:#6b7280;">${esc(f.ecole)}${f.ville ? `, ${esc(f.ville)}` : ""}</div>
          </td>
        </tr>`)
      .join("");

    function sec(title: string, content: string): string {
      return content ? `
        <div style="margin-bottom:24px;">
          <div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.12em;color:#9ca3af;margin-bottom:12px;">${esc(title)}</div>
          ${content}
        </div>` : "";
    }

    const compHtml = competences.length
      ? `<div>${competences.map((c) => `<span style="display:inline-block;border:1px solid #d1d5db;padding:2px 10px;border-radius:4px;font-size:12px;margin:3px 3px 3px 0;color:#374151;">${esc(c)}</span>`).join("")}</div>`
      : "";
    const langHtml = langues.length
      ? `<div style="font-size:12px;color:#6b7280;">${langues.map(esc).join("   ·   ")}</div>`
      : "";

    return `
      <div style="font-family:'Inter','Helvetica Neue',Arial,sans-serif;color:#14161a;padding:56px 56px 48px;width:595px;box-sizing:border-box;min-height:842px;background:#fff;">
        <h1 style="font-size:36px;font-weight:700;margin:0 0 2px;letter-spacing:-.02em;">${esc(d.prenom)} ${esc(d.nom)}</h1>
        ${d.titre ? `<div style="font-size:15px;color:#6b7280;margin-bottom:8px;">${esc(d.titre)}</div>` : ""}
        <div style="font-size:12px;color:#9ca3af;display:flex;flex-wrap:wrap;gap:12px;margin-bottom:4px;">
          ${[d.email, d.tel, [d.ville, d.pays].filter(Boolean).join(", "), d.linkedin].filter(Boolean).map(esc).join("   ·   ")}
        </div>
        <hr style="border:none;border-top:1px solid #e5e7eb;margin:16px 0 24px;">
        ${d.resume ? sec("Profil", `<p style="font-size:13px;color:#374151;line-height:1.6;margin:0;">${esc(d.resume).replace(/\n/g, "<br>")}</p>`) : ""}
        ${expHtml ? sec("Expériences", `<table style="width:100%;border-collapse:collapse;">${expHtml}</table>`) : ""}
        ${formHtml ? sec("Formation", `<table style="width:100%;border-collapse:collapse;">${formHtml}</table>`) : ""}
        ${compHtml ? sec("Compétences", compHtml) : ""}
        ${langHtml ? sec("Langues", langHtml) : ""}
      </div>`;
  }

  /* ── updatePreview ─────────────────────────────────────────────────────── */
  function updatePreview(): void {
    const d = getData();
    let html = "";
    if (activeTemplate === 1) html = renderClassique(d);
    else if (activeTemplate === 2) html = renderModerne(d);
    else html = renderMinimaliste(d);
    previewSheet.innerHTML = html;
  }

  updatePreview();

  /* ── downloadPdf ───────────────────────────────────────────────────────── */
  function downloadPdf(): void {
    const d = getData();
    let html = "";
    if (activeTemplate === 1) html = renderClassique(d);
    else if (activeTemplate === 2) html = renderModerne(d);
    else html = renderMinimaliste(d);

    const printWindow = window.open("", "_blank");
    if (!printWindow) { alert("Autorisez les popups pour télécharger le PDF."); return; }
    printWindow.document.write(`<!DOCTYPE html><html><head>
      <meta charset="utf-8">
      <title>Mon CV — Cutova</title>
      <style>
        @page { margin: 0; size: A4; }
        * { box-sizing: border-box; }
        body { margin: 0; padding: 0; }
        @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
      </style>
    </head><body>${html}</body></html>`);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => { printWindow.print(); printWindow.close(); }, 400);
  }

  /* ── Assemble ──────────────────────────────────────────────────────────── */
  body.append(formPanel, previewArea);
  root.append(topbar, body);
  return root;
}

import { api, type ApiError, me } from "../../core/cloud/api.ts";
import { isFrench, tr } from "../../i18n/tr.ts";
import { h } from "../dom.ts";
import { modal } from "./account.ts";

interface Share { id: string; role: "view" | "edit"; email: string | null; created_at: number; expires_at: number | null; people: number }
interface Comment { id: string; body: string; at: number; by: string; mine: boolean }
interface Version { version: number; at: number; by: string }
interface Options { id: string; /** Lettre du lien de partage. */ hash: string; owner: boolean; signedIn: boolean; /** Remet une ancienne version. */ restore: ((version: number) => Promise<void>) | null }

const time = (ms: number) => new Date(ms).toLocaleString(isFrench ? "fr-FR" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** Partage, commentaires et historique d'un projet en ligne. */
export function shareDialog({ id, hash, owner, signedIn, restore }: Options): Promise<void> {
  return modal<void>(tr("Partager", "Share"), (done) => {
    const note = h("p.cl-note", { role: "status" });
    const fail = (error: unknown) => { const { code } = error as ApiError; note.textContent = code === "invalid_email" ? tr("Cette adresse e-mail n'est pas complète.", "This email address is not complete.") : tr("Cela n'a pas marché. Vérifiez votre connexion, puis réessayez.", "That did not work. Check your connection, then try again."); };

    /* ── Liens ───────────────────────────────────────────────────────── */
    const role = h("select", { aria: { label: tr("Droit", "Permission") } }, h("option", { value: "view" }, tr("peut voir et commenter", "can view and comment")), h("option", { value: "edit" }, tr("peut modifier (avec le Pass Cutova)", "can edit (with the Cutova Pass)")));
    const email = h("input", { type: "email", placeholder: tr("E-mail, si le lien est pour une seule personne", "Email, if the link is for one person only"), aria: { label: tr("E-mail de la personne (facultatif)", "Person's email (optional)") } });
    // Un lien réservé à une adresse demande que les gens puissent prouver la leur.
    email.hidden = true;
    void me().then((account) => { email.hidden = !account?.reserve; });
    const days = h("select", { aria: { label: tr("Durée du lien", "Link duration") } }, h("option", { value: "0" }, tr("sans date de fin", "no end date")), h("option", { value: "7" }, tr("pendant 7 jours", "for 7 days")), h("option", { value: "30" }, tr("pendant 30 jours", "for 30 days")));
    const link = h("div.cl-link", { hidden: true });
    const list = h("ul.cl-list");
    async function create(): Promise<void> {
      note.textContent = "";
      try {
        const { token } = await api<{ token: string }>(`/projects/${id}/shares`, { method: "POST", body: { role: role.value, email: email.value.trim(), days: Number(days.value) } });
        const address = `${location.origin}${location.pathname}#${hash}=${token}`;
        const field = h("input", { value: address, readOnly: true, onfocus: () => field.select(), aria: { label: tr("Lien de partage", "Share link") } });
        const copy = h("button.btn.btn-primary", { type: "button", onclick: () => void navigator.clipboard.writeText(address).then(() => { copy.textContent = tr("Copié", "Copied"); }, () => field.select()) }, tr("Copier", "Copy"));
        const send = (name: string, to: string) => h("a.btn.btn-secondary", { href: to, target: "_blank", rel: "noopener noreferrer" }, name), text = encodeURIComponent(`${document.title.split(" | ")[0]} : ${address}`);
        link.replaceChildren(field, copy, send("WhatsApp", `https://wa.me/?text=${text}`), send("Gmail", `https://mail.google.com/mail/?view=cm&fs=1&body=${text}`), h("p.cl-note", {}, tr("Copiez-le maintenant : par sécurité, il ne sera plus affiché.", "Copy it now: for safety, it will not be shown again.")));
        link.hidden = false;
        copy.focus();
        await drawShares();
      } catch (error) { fail(error); }
    }
    async function drawShares(): Promise<void> {
      const { shares } = await api<{ shares: Share[] }>(`/projects/${id}/shares`);
      list.replaceChildren(...shares.map((s) => h("li", {}, h("span", {}, h("strong", {}, s.email ?? tr("Toute personne qui a le lien", "Anyone with the link")), h("small", {}, `${s.role === "edit" ? tr("peut modifier", "can edit") : tr("peut voir", "can view")}, ${tr("créé le", "created")} ${time(s.created_at)}${s.expires_at ? `, ${tr("jusqu'au", "until")} ${time(s.expires_at)}` : ""}${s.people ? `, ${s.people} ${tr(s.people > 1 ? "personnes" : "personne", s.people > 1 ? "people" : "person")}` : ""}`)),
        h("button.ed-small", { type: "button", onclick: () => void api(`/projects/${id}/shares/${s.id}`, { method: "DELETE" }).then(drawShares, fail) }, tr("Arrêter", "Stop")))));
    }

    /* ── Commentaires ────────────────────────────────────────────────── */
    const talk = h("ul.cl-list.cl-talk" as "ul");
    const say = h("textarea", { rows: 2, maxLength: 2000, placeholder: tr("Écrire un commentaire", "Write a comment"), aria: { label: tr("Commentaire", "Comment") } });
    async function drawComments(): Promise<void> {
      const { comments } = await api<{ comments: Comment[] }>(`/projects/${id}/comments`);
      talk.replaceChildren(...(comments.length ? comments.map((c) => h("li", {}, h("span", {}, h("strong", {}, c.by), h("small", {}, time(c.at)), h("p", {}, c.body)), c.mine ? h("button.ed-small", { type: "button", onclick: () => void api(`/projects/${id}/comments/${c.id}`, { method: "DELETE" }).then(drawComments, fail) }, tr("Effacer", "Delete")) : null)) : [h("li.cl-empty", {}, tr("Aucun commentaire pour l'instant.", "No comments yet."))]));
    }
    const comment = h("form.cl-say", { onsubmit: (e: Event) => { e.preventDefault(); if (say.value.trim()) void api(`/projects/${id}/comments`, { method: "POST", body: { body: say.value } }).then(() => { say.value = ""; return drawComments(); }).catch(fail); } }, say, h("button.btn.btn-secondary", { type: "submit" }, tr("Envoyer", "Send")));

    /* ── Historique ──────────────────────────────────────────────────── */
    const past = h("ul.cl-list");
    async function drawPast(): Promise<void> {
      const { versions } = await api<{ versions: Version[] }>(`/projects/${id}/versions`);
      past.replaceChildren(...versions.map((v, i) => h("li", {}, h("span", {}, h("strong", {}, time(v.at)), h("small", {}, v.by)), i ? h("button.ed-small", { type: "button", onclick: () => void restore!(v.version).then(() => done(), fail) }, tr("Remettre", "Restore")) : null)));
    }

    if (signedIn) { if (owner) void drawShares().catch(fail); void drawComments().catch(fail); if (restore) void drawPast().catch(fail); }
    return [
      h("h2", {}, tr("Partager ce projet", "Share this project")),
      owner ? h("div.cl-new", {}, h("div.cl-row", {}, h("span", {}, tr("La personne", "The person")), role, days), email, h("button.btn.btn-primary", { type: "button", onclick: () => void create() }, tr("Créer le lien", "Create the link")), link) : h("p.cl-note", {}, tr("Seule la personne qui a créé le projet peut le partager.", "Only the person who created the project can share it.")),
      note, owner ? list : null,
      h("h3", {}, tr("Commentaires", "Comments")), talk, comment,
      restore && h("details.cl-past", {}, h("summary", {}, tr("Versions précédentes", "Previous versions")), past),
    ];
  }, undefined, ".cl-wide");
}

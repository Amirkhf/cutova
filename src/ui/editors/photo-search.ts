import { api, type ApiError } from "../../core/cloud/api.ts";
import { tr } from "../../i18n/tr.ts";
import { h } from "../dom.ts";
import { button } from "./studio.ts";

/** Vraies photos livrées avec le site (public/photos et public/backgrounds, sources dans leurs SOURCES.md). */
const OWN: [file: string, name: string, words: string][] = [
  ["photos/portrait-1", tr("Portrait, cheveux bouclés", "Portrait, curly hair"), "femme visage mode beauté woman face people"], ["photos/portrait-2", tr("Portrait, bord de mer", "Portrait by the sea"), "femme visage people woman"], ["photos/foule", tr("Rue animée", "Busy street"), "ville gens monde people city crowd"],
  ["photos/oranges", tr("Jus d'orange", "Orange juice"), "fruit boisson été food drink summer fresh"], ["photos/vin", tr("Verre de vin", "Glass of wine"), "restaurant bar soirée drink"], ["photos/tournesols", tr("Tournesols", "Sunflowers"), "fleur printemps nature flower spring"],
  ["photos/casque", tr("Casque audio", "Headphones"), "musique produit music product"], ["photos/sac", tr("Sac en cuir", "Leather bag"), "mode produit boutique fashion product"], ["photos/baskets", tr("Baskets", "Sneakers"), "sport chaussures produit shoes fitness"], ["photos/neon", tr("Enseigne ouverte", "Open sign"), "magasin nuit boutique shop night neon"],
  ["photos/coccinelle", tr("Voiture ancienne", "Vintage car"), "auto car retro"], ["photos/roue", tr("Roue", "Wheel"), "auto voiture garage car"], ["photos/contrat", tr("Signature d'un contrat", "Signing a contract"), "travail bureau entreprise work office business"], ["photos/ecriture", tr("Lettre manuscrite", "Handwritten letter"), "papier écriture paper writing"],
  ["photos/chat", tr("Chat", "Cat"), "animal"], ["photos/chaton", tr("Chaton", "Kitten"), "animal chat cat"], ["photos/chiot", tr("Chiot", "Puppy"), "animal chien dog"],
  ["backgrounds/sea", tr("Mer calme", "Calm sea"), "plage vacances océan beach nature"], ["backgrounds/city", tr("Ville au coucher du soleil", "City at sunset"), "immeuble skyline"], ["backgrounds/field", tr("Champ et rayons", "Field and sunbeams"), "nature campagne vert"], ["backgrounds/dusk", tr("Montagnes au crépuscule", "Mountains at dusk"), "nature violet voyage travel"], ["backgrounds/sky", tr("Ciel bleu", "Blue sky"), "nuage cloud nature"], ["backgrounds/bokeh", tr("Lumières floues", "Blurred lights"), "fête nuit party night"],
];
const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

interface Found { id: string; title: string; by: string }
let query = "";

/** Recherche de photos : les nôtres tout de suite, puis des millions de photos du domaine public si on lance la recherche. */
export function photoPanel(pick: (photo: Blob, name: string) => void, extra: Partial<{ drag: (b: HTMLElement, load: () => Promise<Blob>) => void }> = {}): HTMLElement[] {
  const grid = h("div.st-tiles.st-tiles--two");
  const online = h("div.st-tiles.st-tiles--two");
  const note = h("p.st-small", { role: "status" });
  const more = button(tr("Voir plus", "See more"), null, { cls: "st-soft", onclick: () => void search(page + 1) });
  more.hidden = true;
  let page = 1;

  const tile = (thumb: string, full: string, name: string) => {
    const load = async () => { const res = await fetch(full); if (!res.ok) throw new Error("photo"); return res.blob(); };
    const b = h("button.st-tile.st-tile--photo", { type: "button", title: name, aria: { label: name }, onclick: () => { note.textContent = tr("Chargement de la photo…", "Loading the photo…"); load().then((blob) => { note.textContent = ""; pick(blob, name); }, () => { note.textContent = tr("Cette photo n'est plus disponible.", "This photo is no longer available."); }); } }, h("img", { src: thumb, alt: "", loading: "lazy" as const, width: 150, height: 100, onerror: () => b.remove() }));
    extra.drag?.(b, load);
    return b;
  };
  function own(): void {
    const words = plain(query).split(/\s+/).filter((w) => w.length > 1);
    const found = OWN.filter(([, name, keys]) => words.every((w) => plain(`${name} ${keys}`).includes(w.length > 4 ? w.slice(0, -1) : w)));
    grid.replaceChildren(...found.map(([file, name]) => tile(file.startsWith("back") ? `/${file}-thumb.webp` : `/${file}.webp`, `/${file}.webp`, name)));
  }
  async function search(p: number): Promise<void> {
    if (query.trim().length < 2) return;
    page = p;
    if (p === 1) online.replaceChildren();
    note.textContent = tr("Recherche…", "Searching…");
    try {
      const { photos } = await api<{ photos: Found[] }>(`/photos?q=${encodeURIComponent(query)}&page=${p}`);
      online.append(...photos.map((x) => tile(`/api/photos/thumb/${x.id}`, `/api/photos/full/${x.id}`, [x.title, x.by].filter(Boolean).join(", ") || query)));
      note.textContent = photos.length ? tr("Photos du domaine public, via Openverse.", "Public domain photos, via Openverse.") : tr("Rien trouvé en ligne. Essayez en anglais ou avec un mot plus simple.", "Nothing found online. Try a simpler word.");
      more.hidden = photos.length < 5;
    } catch (error) {
      more.hidden = true;
      note.textContent = (error as ApiError).code === "photos_busy" ? tr("Trop de recherches en ce moment. Réessayez dans quelques minutes.", "Too many searches right now. Try again in a few minutes.") : grid.childElementCount ? tr("La recherche en ligne n'est pas disponible ici. Voici nos photos.", "Online search is not available here. These are our photos.") : tr("La recherche en ligne n'est pas disponible ici. Importez votre photo.", "Online search is not available here. Import your own photo.");
    }
  }
  const field = h("input", { type: "search", value: query, placeholder: tr("Plage, bureau, café…", "Beach, office, coffee…"), oninput: () => { query = field.value; own(); }, aria: { label: tr("Chercher une photo", "Search photos") } });
  field.dataset.k = "photo-q";
  own();
  return [h("form.st-photos", { onsubmit: (e: Event) => { e.preventDefault(); void search(1); } }, field, button(tr("Chercher en ligne", "Search online"), "magnifying-glass", { text: true, cls: "st-soft", k: "photo-go", onclick: () => void search(1) })), note, grid, online, more];
}

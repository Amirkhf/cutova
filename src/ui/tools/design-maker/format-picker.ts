import { tr } from "../../../i18n/tr.ts";
import { h } from "../../dom.ts";
import { DESIGN_FORMATS, FORMAT_GROUPS, type Group } from "./formats.ts";

const groups = Object.keys(FORMAT_GROUPS) as Group[];
const inGroup = (group: Group) => Object.entries(DESIGN_FORMATS).filter(([, f]) => f.group === group);

/** Tous les formats, rangés par usage, avec un dessin de leur proportion. Le groupe du format actuel est ouvert. */
export function formatList(current: string, pick: (id: string) => void): HTMLElement[] {
  return groups.map((group) => h("details.st-formats", { open: DESIGN_FORMATS[current]?.group === group, name: "formats" }, h("summary", {}, FORMAT_GROUPS[group]),
    ...inGroup(group).map(([id, f]) => {
      const view = h("i", { aria: { hidden: "true" } });
      const k = 26 / Math.max(f.w, f.h);
      Object.assign(view.style, { width: `${Math.max(7, f.w * k)}px`, height: `${Math.max(7, f.h * k)}px` });
      return h("button", { type: "button", aria: { pressed: String(id === current) }, onclick: () => pick(id) }, h("span", {}, view), h("strong", {}, f.name), h("small", {}, f.note ?? `${f.w} × ${f.h}`));
    })));
}

/** La même liste dans un menu déroulant. */
export const formatOptions = (current: string): HTMLElement[] => groups.map((group) => h("optgroup", { label: FORMAT_GROUPS[group] }, ...inGroup(group).map(([id, f]) => h("option", { value: id, selected: id === current }, f.name))));
export const allFormats = tr("Tous les formats", "All formats");

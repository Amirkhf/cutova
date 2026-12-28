/**
 * Icônes et illustrations SVG maison. Les formes restent volontairement abstraites et
 * simples ; voir context.md > Décisions pour la note "à remplacer" par de vraies
 * photos libres de droits.
 */

export function uploadArrowIconMarkup(): string {
  return `<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
    <path d="M12 16V4" />
    <path d="M6.5 9.5 12 4l5.5 5.5" />
    <path d="M4.5 16v2.5A2 2 0 0 0 6.5 20.5h11a2 2 0 0 0 2-2V16" />
  </svg>`;
}

export function dragHandleIconMarkup(): string {
  return `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
    <path d="M8 8 4 12l4 4" />
    <path d="M16 8l4 4-4 4" />
    <path d="M4 12h16" />
  </svg>`;
}

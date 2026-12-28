/** Franchise en base : la TVA passe du CGI au CIBS le 1er janvier 2027 (ordonnance 2026-671). L'ancienne mention reste admise jusqu'au 30 juin 2028. */
export const noVat = date => `TVA non applicable, art. ${date >= '2027-01-01' ? 'L. 233-3 du CIBS' : '293 B du CGI'}.`;

/**
 * « Continuer avec ce fichier » : quels outils proposer. La liste dépend de ce que la personne vient de faire, puis du fichier
 * (poids, nombre de pages, plusieurs fichiers). Aucun accès au DOM : testé par tests/unit/suite.test.ts.
 */
const P = { // outil quitté : la suite, du plus utile au moins utile
  'resume-builder': 'merge-pdf compress-pdf protect-pdf pdf-to-jpg', 'cover-letter': 'sign-pdf merge-pdf compress-pdf protect-pdf',
  'invoice-generator': 'sign-pdf protect-pdf merge-pdf compress-pdf', 'write-document': 'compress-pdf merge-pdf sign-pdf protect-pdf watermark-pdf',
  'merge-pdf': 'organize-pdf watermark-pdf compress-pdf sign-pdf protect-pdf', 'split-pdf': 'merge-pdf compress-pdf pdf-to-word sign-pdf',
  'organize-pdf': 'watermark-pdf compress-pdf sign-pdf protect-pdf', 'watermark-pdf': 'protect-pdf compress-pdf sign-pdf merge-pdf',
  'sign-pdf': 'protect-pdf compress-pdf merge-pdf', 'edit-pdf': 'sign-pdf protect-pdf compress-pdf merge-pdf', 'protect-pdf': '',
  'coloring-page': 'merge-pdf compress-pdf', 'compress-pdf': 'sign-pdf protect-pdf merge-pdf', 'unlock-pdf': 'edit-pdf sign-pdf pdf-to-word compress-pdf merge-pdf', 'jpg-to-pdf': 'compress-pdf merge-pdf organize-pdf protect-pdf',
}, IM = {
  'remove-background': 'add-text-to-photo compress-image upscale-image jpg-to-pdf', 'upscale-image': 'enhance-photo remove-background compress-image add-text-to-photo',
  'compress-image': 'jpg-to-pdf blur-photo add-text-to-photo', 'convert-image': 'compress-image remove-background jpg-to-pdf',
  'blur-photo': 'compress-image add-text-to-photo jpg-to-pdf', 'enhance-photo': 'remove-background add-text-to-photo compress-image jpg-to-pdf',
  'add-text-to-photo': 'compress-image convert-image jpg-to-pdf', 'transparent-logo': 'upscale-image compress-image convert-image',
  'photo-measurements': 'remove-background compress-image convert-image',
  'transparent-signature': 'convert-image', 'profile-photo': 'compress-image convert-image jpg-to-pdf', 'pdf-to-jpg': 'compress-image blur-photo add-text-to-photo convert-image',
  'qr-code-generator': 'jpg-to-pdf convert-image',
}, V = {
  'video-editor': 'compress-video add-subtitles vertical-video extract-audio', 'trim-video': 'vertical-video remove-silences add-subtitles compress-video video-to-gif', 'vertical-video': 'add-subtitles compress-video trim-video',
  'teleprompter': 'remove-silences add-subtitles vertical-video compress-video',
  'remove-silences': 'add-subtitles vertical-video compress-video extract-audio',
  'add-subtitles': 'compress-video vertical-video video-to-gif', 'compress-video': 'trim-video add-subtitles video-to-gif extract-audio',
};
/** Outils qui prennent plusieurs fichiers d'un coup. */
const MANY = ['compress-image', 'convert-image', 'remove-background', 'jpg-to-pdf', 'merge-pdf'];
const LIGHT = { 'compress-pdf': 3e5, 'compress-image': 2e5, 'compress-video': 5e6 }, HEAVY = { 'compress-pdf': 5e6, 'compress-image': 2e6, 'compress-video': 5e7 };

/** `f` : { from, type, size, pages, count, via } ; `via` : outils déjà passés sur ce fichier. Renvoie au plus 4 outils. */
export function choices({ from, type, size = 0, pages, count = 1, via = [] }) {
  const list = type === 'application/pdf' ? P[from] ?? 'compress-pdf merge-pdf protect-pdf pdf-to-jpg'
    : /^image\/(png|jpeg|webp)$/.test(type) ? IM[from] ?? 'compress-image convert-image jpg-to-pdf'
      : type.startsWith('video/') ? V[from] ?? 'compress-video trim-video extract-audio' : '';
  const r = list.split(' ').filter(s => s && s !== from && !via.includes(s) && size >= (LIGHT[s] || 0) && !(pages === 1 && s === 'organize-pdf') && (count === 1 || MANY.includes(s)));
  const big = r.find(s => size > HEAVY[s]); // fichier lourd : l'alléger d'abord
  return (big ? [big, ...r.filter(s => s !== big)] : r).slice(0, 4);
}

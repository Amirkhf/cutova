/** Les dessins des modèles, par type : chaque modèle est une suite de pages (une seule, recto et verso, ou une présentation). */
import { CARDS } from './cards.js';
import { CARDS2 } from './cards2.js';
import { DECKS2 } from './decks.js';
import { INVITES } from './invites.js';
import { TYPES } from './list.js';
import { OLD, OLD_DECKS } from './old.js';
import { POSTS } from './posts.js';
import { POSTS2 } from './posts2.js';
import { BANNERS, CHANNELS, DIPLOMAS, THUMBS } from './wide.js';
const posts = { ...OLD, ...POSTS, ...POSTS2 }, SETS = { post: posts, story: posts, affiche: posts, carre: posts, carte: { ...OLD, ...CARDS, ...CARDS2 }, invitation: INVITES, miniature: { ...OLD, ...THUMBS }, banniere: { ...OLD, ...BANNERS }, chaine: { ...OLD, ...CHANNELS }, diplome: { ...OLD, ...DIPLOMAS }, presentation: { ...OLD_DECKS, ...DECKS2 } };
export const pagesOf = (type, id) => [SETS[TYPES[type]?.as || type]?.[id] || []].flat();

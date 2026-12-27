/** Liste de tous les modèles, sans dessin : lue par la page des modèles, les outils, seo/build.mjs et les scripts. */
/** Types : nom (fr, en), outil, largeur et hauteur de la miniature. */
export const TYPES = {
  cv: { n: ['CV', 'Resume'], tool: 'resume-builder', w: 595, h: 842 },
  carte: { n: ['Carte de visite', 'Business card'], tool: 'business-card-maker', w: 1004, h: 650 },
  post: { n: ['Post Instagram', 'Instagram post'], tool: 'instagram-post-maker', w: 1080, h: 1350 },
  story: { n: ['Story', 'Story'], tool: 'story-maker', w: 1080, h: 1920 },
  affiche: { n: ['Affiche', 'Poster'], tool: 'poster-maker', w: 1240, h: 1754 },
  flyer: { n: ['Flyer', 'Flyer'], tool: 'flyer-maker', w: 1240, h: 1754, as: 'affiche' },
  invitation: { n: ['Invitation', 'Invitation'], tool: 'invitation-maker', w: 620, h: 874 },
  miniature: { n: ['Miniature YouTube', 'YouTube thumbnail'], tool: 'youtube-thumbnail-maker', w: 1280, h: 720 },
  banniere: { n: ['Bannière LinkedIn', 'LinkedIn banner'], tool: 'linkedin-banner-maker', w: 1584, h: 396 },
  chaine: { n: ['Bannière YouTube', 'YouTube banner'], tool: 'youtube-banner-maker', w: 2560, h: 1440 },
  diplome: { n: ['Diplôme', 'Certificate'], tool: 'certificate-maker', w: 1754, h: 1240 },
  presentation: { n: ['Présentation', 'Presentation'], tool: 'presentation-maker', w: 1920, h: 1080 }
};
export const STYLES = { epure: ['Épuré', 'Clean'], elegant: ['Élégant', 'Elegant'], moderne: ['Moderne', 'Modern'], creatif: ['Créatif', 'Creative'], retro: ['Rétro', 'Retro'], joyeux: ['Joyeux', 'Cheerful'], sombre: ['Sombre', 'Dark'] };

/* identifiant | nom fr | nom en | styles | mots cherchés (fr et en) */
const CV = `
affiche|Affiche|Poster|creatif moderne|graphisme design artiste graphic artist
galerie|Galerie|Gallery|elegant epure|mode art fashion
nordique|Nordique|Nordic|epure moderne|architecte designer scandinave architect
metro|Métro|Metro|creatif joyeux|parcours ligne plan vente commerce sales timeline
bistro|Bistro|Bistro|retro creatif|cuisine restaurant serveur cuisinier chef waiter cook
arche|Arche|Arch|elegant|santé beauté esthétique infirmière beauty health nurse
terminal|Terminal|Terminal|sombre moderne|informatique développeur tech developer
horizon|Horizon|Horizon|creatif|voyage tourisme hôtel guide travel tourism
gazette|Gazette|Gazette|retro creatif|journal presse journaliste communication newspaper press writer
campus|Campus|Campus|joyeux moderne|étudiant stage étude student internship
premier|Premier emploi|First job|joyeux|étudiant lycéen débutant sans expérience job été student beginner no experience
stagiaire|Cahier|Notebook|joyeux creatif|stage étudiant scolaire 3e internship student school
alternance|Alternance|Apprenticeship|moderne joyeux|apprenti étudiant contrat student apprentice
direction|Direction|Executive|elegant sombre|cadre directeur manager dirigeant senior
diagonale|Contraste|Contrast|moderne|informatique ingénieur commercial tech
cartes|Cartes|Cards|moderne|informatique produit tech product
medaillon|Médaillon|Medallion|elegant|mode luxe vente fashion luxury
cadre|Cadre|Frame|elegant epure|droit finance comptable juriste law accountant
clinique|Clinique|Clinic|epure|santé médecin infirmier pharmacie health doctor nurse
boutique|Boutique|Boutique|moderne|vente vendeur magasin mode retail sales shop
lavande|Lavande|Lavender|epure joyeux|santé social petite enfance care childcare
ruban|Ruban|Ribbon|moderne|vente commercial accueil sales customer service
trio|Trio|Trio|moderne|logistique technique magasinier logistics
atelier|Atelier|Atelier|creatif moderne|artisan métier manuel craft trade
chantier|Chantier|Workshop|moderne|btp électricien plombier maçon construction builder electrician plumber
ingenieur|Ingénieur|Engineer|moderne epure|ingénieur technique industrie engineer industry
code|Code|Code|moderne|développeur web informatique developer software
pixel|Pixel|Pixel|moderne creatif|jeu vidéo informatique tech game developer
bloc|Bloc|Block|creatif moderne|graphisme design architecte graphic
vinyle|Vinyle|Vinyl|sombre retro|musique dj son artiste music sound
festival|Festival|Festival|joyeux creatif|événement culture animation event
soleil|Soleil|Sunshine|joyeux|animateur bafa colonie étudiant summer camp student
express|Express|Express|retro creatif|train transport chauffeur livreur driver delivery
jardin|Jardin|Garden|elegant creatif|nature paysagiste environnement landscape
rose|Rose poudré|Dusty rose|elegant|beauté esthétique coiffure santé beauty hair
signature|Signature|Signature|elegant epure|rédaction communication écriture writer
lettres|Belles lettres|Letters|elegant|professeur enseignant édition teacher publishing
papier|Papier|Paper|retro|voyage photographe travel photographer
equilibre|Équilibre|Balance|epure|cadre gestion ressources humaines management hr
0|Sauge|Sage|epure moderne|classique simple colonne classic
1|Clair|Light|epure|classique simple classic
3|Bandeau|Band|moderne|commercial tech
4|Orsay|Orsay|elegant epure|classique presse classic
5|Menthe|Mint|epure joyeux|santé social care
6|Repères|Timeline|moderne epure|parcours dates timeline
14|Texte pur|Plain text|epure|ats robot recrutement sans photo simple`;
const CARTE = `
barbier|Rasoir|Razor|retro sombre|barbier coiffeur coiffure salon barber hair
nappe|Da Lucia|Da Lucia|retro joyeux|pizza pizzeria restaurant italien italian
formes|Formes|Shapes|creatif joyeux|graphiste designer artiste graphic
focale|Focale|Focus|sombre moderne|photographe photo vidéaste photographer
maitre|Maître|Counsel|elegant sombre|avocat notaire cabinet conseil lawyer
gatsby|Velours|Velvet|retro sombre elegant|bar cocktail hôtel club
fournil|Fournil|Bakery|joyeux|boulangerie pâtisserie croissant bakery
cafe|Café|Coffee|joyeux|café fidélité restaurant loyalty coffee shop
orchidee|Pétale|Petal|elegant|fleuriste fleurs florist flowers
ondine|Ondine|Ondine|elegant epure|institut beauté esthétique rendez-vous spa beauty appointment
sauge|Sauge et Pierre|Sage and Stone|elegant|paysagiste jardin nature plante gardener landscape
axe|Axe|Axis|moderne epure|kiné ostéopathe santé physio health
plan|Plan|Blueprint|moderne|architecte architecture rénovation artisan architect
parvis|Parvis|Doorstep|moderne|immobilier agence maison real estate agent
eclair|Au courant|Live wire|moderne creatif|électricien dépannage artisan electrician
coach|Max Rep|Max Rep|sombre moderne|coach sport fitness salle musculation gym trainer
sillon|Sillon|Groove|creatif retro|dj musique disquaire soirée music
geant|Géant|Oversized|creatif moderne|rédacteur communication writer
souffle|Souffle|Breath|epure elegant|yoga méditation bien-être wellness
code|Code|Code|sombre moderne|développeur web informatique freelance developer
cartesombre|Lison|Lison|elegant|fleuriste boutique florist shop
carteclaire|Bleu net|Clean blue|epure moderne|conseil bureau simple consultant office`;
/* formats : p post, s story, a affiche et flyer ; le premier est celui de la vue « Tous » */
const POST = `
smash|Smash|Smash|joyeux moderne|burger restaurant fast food promotion menu|psa
latte|Doucement le matin|Slow morning|elegant epure|café coffee salon petit déjeuner|psa
soleil|Plein soleil|Full sun|elegant|été lunettes mode voyage summer fashion|psa
jazz|Jazz|Jazz|retro creatif|concert musique festival trompette music gig|aps
drop|Drop 01|Drop 01|moderne epure|baskets chaussures sortie produit vente sneakers launch|psa
cactus|Des prix qui piquent|Prickly prices|joyeux|soldes promotion jardinerie plante sale discount|psa
marche|Marché|Market|joyeux creatif retro|marché producteurs fruits légumes local market farmers|aps
lecture|Club de lecture|Book club|joyeux creatif|livre bibliothèque librairie book reading library|psa
scene|Live|Live|sombre creatif|concert festival soirée dj music gig night|aps
peinture|Peinture|Paint|creatif joyeux|artisan peintre travaux rénovation painter|pa
mode|Moins 50|50 off|moderne|soldes promotion mode boutique vêtements sale fashion|pas
expo|Équilibres|Balance|epure creatif retro|exposition art musée galerie exhibition museum|aps
gouter|Goûter|Teatime|joyeux retro|pâtisserie gâteau salon de thé cake bakery|psa
sushi|Midi à table|Lunch counter|sombre moderne|menu restaurant japonais prix sushi japanese|pas
panier|Tournoi de rue|Street tournament|creatif sombre|basket sport match tournoi basketball|aps
recital|Récital|Recital|elegant sombre|concert musique classique violon classical|aps
embauche|On recrute|We are hiring|moderne|recrutement emploi job offre hiring|psa
rayures|Vide-grenier|Garage sale|retro|brocante braderie quartier flea market|aps
cine|Ciné en plein air|Open-air cinema|retro sombre|film cinéma projection été movie night|aps
adoption|Cherche canapé|Needs a sofa|joyeux|chien refuge animal adoption dog shelter|psa
lagune|Pool party|Pool party|joyeux retro|piscine été fête anniversaire summer|sap
trail|Trail des cimes|Mountain trail|sombre moderne|course sport montagne randonnée running race|aps
recette|Recette|Recipe|joyeux|cuisine salade étapes cooking food|pa
loft|Loft|Loft|epure moderne|immobilier annonce appartement maison real estate|psa
podcast|Podcast|Podcast|sombre moderne|épisode audio radio micro episode|psa
polaroids|Polaroids|Polaroids|joyeux retro|souvenirs voyage photos vacances memories travel|spa
billet|Carte d’embarquement|Boarding pass|creatif|voyage avion annonce vacances travel flight|spa
maman|Merci maman|Thank you mum|elegant joyeux|fête des mères fleurs mother day flowers|psa
bol|Le bol du midi|Lunch bowl|joyeux retro|restaurant traiteur menu poke food|psa
voeux|Bonne année|Happy new year|elegant retro sombre|vœux nouvel an fête new year|psa
jour|Plus que 3 jours|3 days left|joyeux moderne|compte à rebours lancement billetterie countdown launch|spa
semaine|La semaine|This week|joyeux|planning horaires cours programme schedule timetable|psa
avis|Avis client|Customer review|elegant|témoignage étoiles boutique testimonial|psa
liste|Avant de partir|Before you go|joyeux|liste à faire voyage checklist todo|spa
respire|Respire|Breathe|epure elegant|yoga méditation bien-être calme wellness|spa
mots|On le garde|Keep it|epure moderne|citation phrase quote|psa
menu|Menu du jour|Today’s menu|elegant epure|restaurant bistrot carte plats|aps
perdu|Chat perdu|Lost cat|epure|animal recherche chien annonce lost pet|a
nuit|Nuit soul|Soul night|retro creatif|concert soirée musique party|aps
soldes|Soldes|Sale|joyeux retro|promotion boutique magasin discount shop|pas
concert|Concert de quartier|Local gig|sombre moderne|musique fête live|aps
brocante|Brocante|Flea market|retro elegant|vide-grenier marché voiture antiques|aps
arche|Boucles sublimées|Curls, celebrated|elegant retro|coiffure salon beauté hair beauty|psa
etapes|Trois étapes|Three steps|joyeux|recette tutoriel conseils recipe how-to|p
citation|Citation|Quote|moderne sombre|phrase motivation|ps`;
const REST = {
  invitation: `
esperluette|Esperluette|Ampersand|elegant epure|mariage wedding faire-part
promesse|Promesse|Promise|elegant|mariage fiançailles fleurs wedding engagement
lune|Lune|Moon|elegant sombre joyeux|naissance bébé faire-part baptême birth baby announcement
sixans|Six ans|Turning six|joyeux|anniversaire enfant kids birthday
cremaillere|Crémaillère|Housewarming|joyeux creatif|fête maison appartement party home
minuit|Minuit|Midnight|sombre elegant retro|soirée réveillon anniversaire party new year
table|Noces d’or|Golden wedding|elegant joyeux|anniversaire de mariage repas famille dîner déjeuner anniversary lunch dinner`,
  miniature: `
defi|Défi|Challenge|joyeux moderne|challenge sport jours days
duel|Duel|Versus|moderne creatif|comparatif test contre comparison
tuto|Tuto|Tutorial|moderne|tutoriel ordinateur how-to
aventure|Aventure|Adventure|sombre|voyage vlog montagne travel
verdict|Verdict|Verdict|moderne|avis test produit review
entretien|Entretien|Interview|sombre elegant|podcast interview invité guest
miniature|J’ai testé 30 jours|I tried it for 30 days|joyeux|vlog bilan test
duo|Ma première voiture|My first car|moderne|voiture budget car`,
  banniere: `
modules|Modules|Modules|creatif moderne|design graphisme
facade|Façade|Facade|epure moderne|architecture immobilier real estate
donnees|Données|Data|sombre moderne|data analyste finance informatique analyst
aurore|Aurore|Aurora|elegant moderne|coach communication
sousbois|Sous-bois|Woodland|sombre elegant|nature environnement forêt forest
ruban|En clair|Made clear|epure joyeux|métier simple job`,
  chaine: `
sillage|Sillage|Wake|elegant|voyage vlog mer travel
sommet|Sommet|Summit|sombre|montagne sport aventure mountain
console|Console|Console|sombre creatif|jeu vidéo gaming stream
chainephoto|Au large|Out at sea|epure elegant|voyage mer photo travel`,
  diplome: `
guilloche|Guilloché|Guilloche|elegant|officiel formation école official
medaille|Médaille|Medal|joyeux moderne|sport tournoi club
angle|Angle|Angle|moderne epure|attestation formation entreprise training
confettis|Bravo|Well done|joyeux|enfant école maternelle kids school
diplome|Classique|Classic|elegant retro|officiel formation
attestation|Attestation|Attestation|moderne|formation stage training`,
  presentation: `
deckrevue|Revue|Review|elegant epure|mémoire projet architecture exposé étude project
deckelan|Élan|Momentum|sombre moderne|entreprise business plan start-up pitch bilan
deckrecre|Récré|Break time|joyeux|école exposé enfant school
deckbleu|Rapport de stage|Internship report|epure moderne|stage étudiant oral soutenance student`
};
const read = (type, s) => s.trim().split('\n').map(l => { const [id, fr, en, st, kw, f] = l.split('|'); return { id, type, n: [fr, en], st: st.split(' '), kw, ...(f ? { f } : {}) } });
const FMT = { p: 'post', s: 'story', a: 'affiche' };
const posts = read('post', POST).map(m => ({ ...m, type: FMT[m.f[0]], types: [...m.f].flatMap(x => x === 'a' ? ['affiche', 'flyer'] : [FMT[x]]) }));
const one = (type, s) => read(type, s).map(m => ({ ...m, types: [type] }));
/** Tous les modèles : `type` est le format montré d'abord, `types` tous ceux où il existe. */
export const LIST = [...posts, ...one('cv', CV), ...one('carte', CARTE), ...Object.entries(REST).flatMap(([k, s]) => one(k, s))];
/** Modèles d'un type, ceux dessinés d'abord pour lui en premier. */
export const ofType = k => { const a = TYPES[k].as || k, l = LIST.filter(m => m.types.includes(k)); return [...l.filter(m => m.type === a), ...l.filter(m => m.type !== a)] };
/** Miniature : `k` est un type, ou « carre » pour les posts carrés. */
export const thumb = (k, id, L) => `/app/modeles/${L ? 'en' : 'fr'}/${TYPES[k]?.as || k}-${id}.webp`;
export const plain = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe');
/** Recherche : chaque mot doit se trouver dans le nom, le type, le style ou les mots liés. */
export const words = m => plain([...m.n, m.kw, ...m.types.flatMap(k => TYPES[k].n), ...m.st.flatMap(s => STYLES[s])].join(' '));
export const match = (hay, q) => plain(q).split(/\s+/).filter(Boolean).every(w => hay.includes(w) || w.length > 3 && /[sx]$/.test(w) && hay.includes(w.slice(0, -1)));

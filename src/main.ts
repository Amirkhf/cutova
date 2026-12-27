/** Aiguillage. Les pages du site (accueil, outils, compte) sont dans src/front ; la page espagnole et les archives, dans src/app.ts. */
const path = location.pathname;
void (/^\/(es\/?$|classic\/)/.test(path) ? import("./app.ts") : /^\/(account|fr\/compte)\/?$/.test(path) ? import("./front/pages.js") : import("./front/front.js"));
export {};

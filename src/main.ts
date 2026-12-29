/** Aiguillage. Les pages du site (accueil, outils, compte) sont dans src/front ; les archives, dans src/app.ts. */
const path = location.pathname;
if (!document.documentElement.hidden) void (path.startsWith("/classic/") ? import("./app.ts") : /^\/(account|fr\/compte)(\/[a-z]+)?\/?$/.test(path) ? import("./front/pages.js") : import("./front/front.js"));
export {};

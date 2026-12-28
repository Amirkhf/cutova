/**
 * Visites qui ne viennent pas d'une personne : robots, navigateurs pilotés (nos essais) et centres de données.
 * Lu pendant la requête seulement : ni le navigateur ni le réseau ne sont enregistrés.
 */
const ROBOT = /(?<!cu)bot\b|bot[/;-]|crawl|spider|slurp|headless|phantom|puppeteer|playwright|selenium|lighthouse|pagespeed|gtmetrix|pingdom|uptime|facebookexternalhit|bytespider|electron\/|claude|curl\/|wget|python|node-fetch|undici|go-http|java\/|okhttp/i;

/** Hébergeurs : Amazon, Google Cloud, Microsoft Azure, Oracle, OVH, Hetzner, DigitalOcean, Linode, Vultr, Scaleway, Contabo, Alibaba, Tencent, Anthropic. Les relais d'Apple (Cloudflare, Akamai, Fastly) n'y sont pas : de vraies personnes passent par eux. */
const DATA_CENTERS = new Set([16509, 14618, 396982, 15169, 8075, 31898, 16276, 24940, 14061, 63949, 20473, 12876, 51167, 45102, 132203, 399358]);

export function isOurTestOrRobot(request: Request): boolean {
  const agent = request.headers.get("User-Agent") ?? "";
  const asn = (request as Request & { cf?: { asn?: number } }).cf?.asn;
  return !agent || ROBOT.test(agent) || (asn !== undefined && DATA_CENTERS.has(asn));
}

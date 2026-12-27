/** Passage obligé de l'API, et nettoyage d'un projet reçu. */
import { expect, it } from "vitest";
import { clientKey } from "../../edge/ratelimit.ts";
import { onRequest } from "../../functions/api/_middleware.ts";
import { safeData } from "../../src/ui/cloud/safe-data.ts";

const SITE = "https://cutova.app";
const send = async (path: string, method: string, headers: Record<string, string> = {}) => (await onRequest({ request: new Request(SITE + path, { method, headers }), env: { SITE_URL: SITE }, next: async () => new Response("ok") }));

it("une écriture demande la même origine et l'en-tête maison", async () => {
  expect((await send("/api/auth/delete", "POST", { Origin: SITE, "X-Cutova": "1" })).status).toBe(200);
  expect((await send("/api/auth/delete", "POST", { Origin: SITE })).status).toBe(403);
  expect((await send("/api/auth/delete", "POST", { Origin: "https://evil.com", "X-Cutova": "1" })).status).toBe(403);
  expect((await send("/api/nouvelle-route", "PUT")).status).toBe(403);
  expect((await send("/api/event", "POST", { Origin: "https://evil.com" })).status).toBe(403);
  expect((await send("/api/event", "POST", { Origin: SITE })).status).toBe(200);
  expect((await send("/api/auth/verify", "POST", { Origin: SITE })).status).toBe(200);
  expect((await send("/api/billing/webhook", "POST")).status).toBe(200);
  expect((await send("/api/auth/me", "GET")).headers.get("X-Content-Type-Options")).toBe("nosniff");
});

it("compte une personne par bloc /64 en IPv6", () => {
  const key = (ip: string) => clientKey(new Request(SITE, { headers: { "CF-Connecting-IP": ip } }));
  expect(key("1.2.3.4")).toBe("1.2.3.4");
  expect(key("2001:db8:1:2:a:b:c:d")).toBe(key("2001:db8:1:2::9"));
  expect(key("2001:db8::1")).toBe("2001:db8:0:0::/64");
  expect(key("2001:db8:1:3::9")).not.toBe(key("2001:db8:1:2::9"));
});

it("retire une adresse piégée, même cachée derrière des espaces", () => {
  const pad = " ".repeat(100);
  expect(safeData({ a: `${pad}javascript:alert(1)`, b: `java${"\t".repeat(80)}script:alert(1)`, c: "data:image/svg+xml;base64,AA", d: "data:image/png;base64,AA", e: "Bonjour à tous" }))
    .toEqual({ a: "", b: "", c: "", d: "data:image/png;base64,AA", e: "Bonjour à tous" });
});

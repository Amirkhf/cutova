import { expect, test } from "vitest";
import { onRequest } from "../../functions/api/auth/google/callback.ts";
import { testEnv } from "./edge-kit.ts";

test("retour de Google : un cookie illisible est refusé proprement", async () => {
  const { env } = testEnv({ GOOGLE_CLIENT_ID: "id", GOOGLE_CLIENT_SECRET: "secret" });
  const res = await onRequest({ request: new Request("https://cutova.app/api/auth/google/callback?code=c&state=s", { headers: { Cookie: "__oauth_ctx=%E0%A4%A" } }), env });
  expect(res.status).toBe(400);
});

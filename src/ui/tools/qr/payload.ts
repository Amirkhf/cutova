/** Texte encodé dans le code QR, selon le type. */
export type QrKind = "url" | "text" | "wifi" | "contact";

const wifiEscape = (s: string) => s.replace(/([\\;,:"])/g, "\\$1");
const vcardEscape = (s: string) => s.replace(/([\\;,])/g, "\\$1").replace(/\n/g, "\\n");

export function qrPayload(kind: QrKind, f: Record<string, string | undefined>): string {
  const v = (key: string) => (f[key] ?? "").trim();
  if (kind === "url") return v("url") && !/^[a-z][a-z\d+.-]*:/i.test(v("url")) ? `https://${v("url")}` : v("url");
  if (kind === "text") return v("text");
  if (kind === "wifi") return v("ssid") ? `WIFI:T:${v("password") ? "WPA" : "nopass"};S:${wifiEscape(v("ssid"))};${v("password") ? `P:${wifiEscape(v("password"))};` : ""};` : "";
  if (!v("name")) return "";
  const rows: [string, string][] = [["FN", v("name")], ["ORG", v("org")], ["TEL", v("tel")], ["EMAIL", v("email")], ["URL", v("site")]];
  return ["BEGIN:VCARD", "VERSION:3.0", `N:${vcardEscape(v("name"))};;;;`, ...rows.filter(([, value]) => value).map(([key, value]) => `${key}:${vcardEscape(value)}`), "END:VCARD"].join("\r\n");
}

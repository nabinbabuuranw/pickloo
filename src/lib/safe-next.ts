/** Same-site return path only — an unsanitised redirect_url is an open redirect. */
export function safeNext(value: string | null | undefined, fallback = "/account"): string {
  if (!value) return fallback;
  const v = value.trim();
  if (!v.startsWith("/") || v.startsWith("//") || v.startsWith("/\\") || v.includes(":")) return fallback;
  if (/[\s\u0000-\u001f]/.test(v)) return fallback;
  return v;
}

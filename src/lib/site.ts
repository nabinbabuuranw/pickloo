/**
 * Canonical site URL. NEXT_PUBLIC_SITE_URL wins when it is a valid
 * non-localhost URL (set it to the custom domain when one exists).
 * Production NEVER publishes localhost in canonical/sitemap/robots/OG:
 * unset/invalid/localhost in production falls back to the live domain.
 * Local development keeps localhost.
 */
export const PRODUCTION_SITE_URL = "https://pickloo.vercel.app";

export function resolveSiteUrl(
  envUrl: string | undefined,
  nodeEnv: string | undefined,
): string {
  const fallback =
    nodeEnv === "production" ? PRODUCTION_SITE_URL : "http://localhost:3000";
  const raw = envUrl?.trim().replace(/\/+$/, "");
  if (!raw) return fallback;
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return fallback;
  }
  const isLocal =
    parsed.hostname === "localhost" ||
    parsed.hostname === "127.0.0.1" ||
    parsed.hostname.endsWith(".local");
  if (nodeEnv === "production" && isLocal) return PRODUCTION_SITE_URL;
  return raw;
}

export const SITE = {
  name: "PICKLOO",
  tagline: "We make everyday food exciting.",
  description:
    "PICKLOO — small-batch handcrafted chicken pickle made in Nepal. Spicy, masala-daar flavour for dal-bhat, noodles and snacks.",
  location: "Inaruwa-1, Sunsari, Nepal",
  phoneDisplay: "+977 9716311232",
  phoneHref: "tel:+9779716311232",
  whatsappHref: "https://wa.me/9779716311232",
  email: "iconiquepickloo@gmail.com",
  /** Food licence / DDA registration number. Blank hides the line on bills. */
  foodLicenceNo: "",
  instagram: "https://www.instagram.com/pickloo.np/",
  tiktok: "https://www.tiktok.com/@pickloo.np",
  url: resolveSiteUrl(process.env.NEXT_PUBLIC_SITE_URL, process.env.NODE_ENV),
  /** Real owner product photo used as the default social-share image. */
  ogImage: "/images/pickloo/hero-three-jars.jpg",
} as const;

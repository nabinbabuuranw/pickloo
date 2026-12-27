/**
 * Clerk auth (owner request 2026-12-27). Active only when the publishable
 * key env var is set; without keys the site renders exactly as before.
 * Keys come from Clerk dashboard -> Pickloo app -> API Keys and are set as
 * NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY + CLERK_SECRET_KEY (never in repo).
 */
/**
 * Plausible Clerk key format check. Guards against a masked/truncated key
 * (e.g. copied "sk_test_••••••" from a dashboard) being treated as real:
 * such a key makes Clerk middleware throw "secret-key-invalid" and 500
 * every visitor carrying a Clerk handshake token (seen live 2026-12-27).
 */
export function isPlausibleClerkPublishableKey(key: string | undefined): boolean {
  return Boolean(key && /^pk_(test|live)_[A-Za-z0-9+/=_-]{20,}$/.test(key.trim()));
}

export function isPlausibleClerkSecretKey(key: string | undefined): boolean {
  return Boolean(key && /^sk_(test|live)_[A-Za-z0-9]{20,}$/.test(key.trim()));
}

export const clerkConfigured = isPlausibleClerkPublishableKey(
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY,
);

/** Brand appearance: Pickloo yellow/red/charcoal, rounded cards. */
export const clerkAppearance = {
  variables: {
    colorPrimary: "#ED3D22",
    colorText: "#252525",
    colorTextSecondary: "rgba(37,37,37,0.65)",
    colorBackground: "#FFFFFF",
    colorInputBackground: "#FFF8F2",
    borderRadius: "1rem",
    fontFamily: "inherit",
  },
  elements: {
    card: "shadow-card border border-line rounded-[2rem]",
    formButtonPrimary:
      "bg-[#ED3D22] hover:bg-[#c9331c] text-white font-semibold rounded-full",
    footerActionLink: "text-[#ED3D22] hover:text-[#c9331c] font-semibold",
  },
} as const;

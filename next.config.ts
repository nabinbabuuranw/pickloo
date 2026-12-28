import type { NextConfig } from "next";

/**
 * Security headers. CSP is enforced AND report-only (same policy) during
 * the watch week after enforcement; drop report-only once clean. Clerk
 * hosted UI/scripts and Next inline bootstrap allowances are included.
 * Frame/nosniff/referrer/permissions are safe to enforce now. HSTS is also
 * set by Vercel in production (ignored over plain http locally).
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://*.clerk.accounts.dev https://*.clerk.com https://challenges.cloudflare.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self' https://*.clerk.accounts.dev https://*.clerk.com",
  "frame-src 'self' https://*.clerk.accounts.dev https://*.clerk.com https://challenges.cloudflare.com",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy-Report-Only", value: contentSecurityPolicy },
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  images: {
    // Only hosts we actually serve images from. A wildcard here turns
    // /_next/image into an open proxy on our own domain.
    remotePatterns: [
      { protocol: "https", hostname: "pickloo.vercel.app" },
      { protocol: "https", hostname: "dsscxfrltktlgh3e.public.blob.vercel-storage.com" }, // pickloo-images Blob store only
      { protocol: "https", hostname: "img.clerk.com" },
    ],
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  // Migration redirects from the old Zalient storefront slugs (Phase 0 audit §8).
  // lovely-medium-pickloo-500g and hot-large-pickloo-1000g already match the
  // new slugs exactly, so only the 250gm -> 250g slug needs a redirect.
  async redirects() {
    return [
      {
        source: "/products/cute-little-pickloo-250gm",
        destination: "/products/cute-little-pickloo-250g",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;

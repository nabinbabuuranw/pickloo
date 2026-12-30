import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { Header } from "@/components/header";
import { CartDrawer } from "@/components/cart-drawer";
import { SupportChat } from "@/components/support-chat";
import { Footer } from "@/components/footer";
import { StoreProvider } from "@/components/store-provider";
import { DemoProvider } from "@/components/demo-provider";
import { SITE } from "@/lib/site";
import { PageTransition } from "@/components/page-transition";
import { ScrollProgress } from "@/components/scroll-progress";
import { Marquee } from "@/components/marquee";
import { ClerkProvider } from "@clerk/nextjs";
import { clerkAppearance, clerkConfigured } from "@/lib/clerk";
import { NewYearBar } from "@/components/new-year-bar";
import { NewYearWish } from "@/components/new-year-wish";
import { countdownLabel, newYearPhase } from "@/lib/new-year";

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: {
    default: "PICKLOO — The Taste of Nepal, Reimagined",
    template: "%s | PICKLOO",
  },
  description: SITE.description,
  icons: {
    // Measured on Next 16.5.3: src/app/favicon.ico suppresses the
    // icon.svg file-convention link, so all three are named explicitly.
    // Files: public/favicon.ico (16/32/48), public/icon.svg (dark-mode
    // gold ring), public/apple-touch-icon.png (180) — npm run icons.
    icon: [
      { url: "/favicon.ico", sizes: "48x48", type: "image/x-icon" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  other: {
    "msapplication-TileColor": "#0a0a0a",
    "msapplication-config": "/browserconfig.xml",
  },
  openGraph: {
    type: "website",
    siteName: "PICKLOO",
    title: "PICKLOO — The Taste of Nepal, Reimagined",
    description: SITE.description,
    locale: "en_NP",
    url: SITE.url,
    images: [{ url: SITE.ogImage, alt: "Pickloo chicken pickle jars" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "PICKLOO — The Taste of Nepal, Reimagined",
    description: SITE.description,
    images: [SITE.ogImage],
  },
  robots: { index: true, follow: true },
};

/** Re-render at most once a minute so the New Year window opens and closes on
 *  its own. Without this a static build freezes the phase at build time. */
export const revalidate = 60;

export const viewport: Viewport = {
  themeColor: "#ffffff",
};

const organizationJsonLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": `${SITE.url}/#organization`,
  name: "PICKLOO",
  legalName: "PICKLOO",
  url: SITE.url,
  logo: `${SITE.url}/images/pickloo/logo-pickloo.jpg`,
  image: `${SITE.url}${SITE.ogImage}`,
  slogan: SITE.tagline,
  description: SITE.description,
  email: SITE.email,
  telephone: SITE.phoneDisplay,
  address: {
    "@type": "PostalAddress",
    streetAddress: "Inaruwa-1",
    addressLocality: "Inaruwa",
    addressRegion: "Sunsari, Koshi",
    addressCountry: "NP",
  },
  sameAs: [SITE.instagram, SITE.tiktok],
};

const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": `${SITE.url}/#website`,
  url: SITE.url,
  name: "PICKLOO",
  publisher: { "@id": `${SITE.url}/#organization` },
  inLanguage: "en-NP",
  potentialAction: {
    "@type": "SearchAction",
    target: {
      "@type": "EntryPoint",
      urlTemplate: `${SITE.url}/search?q={search_term_string}`,
    },
    "query-input": "required name=search_term_string",
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  const nyPhase = newYearPhase();
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col">
        <script
          dangerouslySetInnerHTML={{ __html: `try{if(localStorage.getItem("pickloo-ny2027-dismissed"))document.documentElement.dataset.nyDismissed="1"}catch(e){}` }}
        />
        <ScrollProgress />
        <noscript><style>{`[data-motion]{opacity:1!important;transform:none!important;filter:none!important;clip-path:none!important}`}</style></noscript>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }}
        />
        {clerkConfigured ? (
          <ClerkProvider appearance={clerkAppearance} signInUrl="/login" signUpUrl="/register">
            <DemoProvider>
              <StoreProvider>
                {nyPhase !== "off" && <NewYearBar phase={nyPhase} initialLabel={countdownLabel()} />}
                {nyPhase !== "off" && <NewYearWish />}
                <Header />
                <div className="flex-1"><PageTransition>{children}</PageTransition></div>
                <Marquee
                  speed={48}
                  direction="right"
                  gapRem={2}
                  className="border-y border-gold/40 bg-label-black py-3.5 text-sm font-black uppercase tracking-[0.2em] text-brand-yellow sm:text-base"
                  items={["250g", "500g", "1000g", "One flavour, three rituals", "Pickloo Family"]}
                />
                <Footer />
                <CartDrawer />
                <SupportChat />
              </StoreProvider>
            </DemoProvider>
          </ClerkProvider>
        ) : (
          <DemoProvider>
            <StoreProvider>
              {nyPhase !== "off" && <NewYearBar phase={nyPhase} initialLabel={countdownLabel()} />}
              {nyPhase !== "off" && <NewYearWish />}
              <Header />
              <div className="flex-1"><PageTransition>{children}</PageTransition></div>
                <Marquee
                  speed={48}
                  direction="right"
                  gapRem={2}
                  className="border-y border-gold/40 bg-label-black py-3.5 text-sm font-black uppercase tracking-[0.2em] text-brand-yellow sm:text-base"
                  items={["250g", "500g", "1000g", "One flavour, three rituals", "Pickloo Family"]}
                />
                <Footer />
                <CartDrawer />
                <SupportChat />
            </StoreProvider>
          </DemoProvider>
        )}
      </body>
    </html>
  );
}

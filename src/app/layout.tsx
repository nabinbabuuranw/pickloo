import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { StoreProvider } from "@/components/store-provider";
import { DemoProvider } from "@/components/demo-provider";
import { SITE } from "@/lib/site";
import { ClerkProvider } from "@clerk/nextjs";
import { clerkAppearance, clerkConfigured } from "@/lib/clerk";

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: {
    default: "PICKLOO — The Taste of Nepal, Reimagined",
    template: "%s | PICKLOO",
  },
  description: SITE.description,
  alternates: { canonical: "/" },
  icons: {
    icon: "/favicon.ico",
    apple: "/apple-touch-icon.png",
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

const organizationJsonLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "PICKLOO",
  slogan: SITE.tagline,
  telephone: SITE.phoneDisplay,
  address: {
    "@type": "PostalAddress",
    addressLocality: "Inaruwa-1, Sunsari",
    addressCountry: "NP",
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }}
        />
        {clerkConfigured ? (
          <ClerkProvider appearance={clerkAppearance} signInUrl="/login" signUpUrl="/register">
            <DemoProvider>
              <StoreProvider>
                <Header />
                <div className="flex-1">{children}</div>
                <Footer />
              </StoreProvider>
            </DemoProvider>
          </ClerkProvider>
        ) : (
          <DemoProvider>
            <StoreProvider>
              <Header />
              <div className="flex-1">{children}</div>
              <Footer />
            </StoreProvider>
          </DemoProvider>
        )}
      </body>
    </html>
  );
}

"use client";

import type { ReactNode } from "react";
import { ClerkProvider } from "@clerk/nextjs";
import { clerkAppearance, clerkConfigured } from "@/lib/clerk";

/**
 * Clerk provider, scoped to the surfaces that need a session: the
 * (clerk) route group (account/admin/department/auth pages) and the
 * signed-in header avatar. The public storefront renders without it,
 * so signed-out visitors download no Clerk JavaScript at all
 * (measured 218 KB / 39% of homepage JS before this move).
 */
export function ClerkScope({ children }: { children: ReactNode }) {
  if (!clerkConfigured) return <>{children}</>;
  return (
    <ClerkProvider appearance={clerkAppearance} signInUrl="/login" signUpUrl="/register">
      {children}
    </ClerkProvider>
  );
}

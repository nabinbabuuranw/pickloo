import type { ReactNode } from "react";
import { ClerkScope } from "@/components/clerk-scope";

/**
 * Authenticated surfaces only: account, admin, department dashboards
 * and the sign-in/sign-up pages. Route group, so URLs are unchanged.
 * Everything outside this group is provider-free.
 */
export default function ClerkLayout({ children }: { children: ReactNode }) {
  return <ClerkScope>{children}</ClerkScope>;
}

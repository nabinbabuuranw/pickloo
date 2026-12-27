"use client";

import { Show, UserButton } from "@clerk/nextjs";

/**
 * Signed-in avatar button. Loaded lazily (next/dynamic in header) so the
 * Clerk UI chunk is not in the storefront's initial bundle. ClerkProvider
 * itself stays in the root layout — account/admin/department pages and
 * this button need the session context; removing it per-route would
 * break auth state in the header.
 */
export default function HeaderAuth() {
  return (
    <Show when="signed-in">
      <UserButton />
    </Show>
  );
}

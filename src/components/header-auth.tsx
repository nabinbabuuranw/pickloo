"use client";

import { Show, UserButton } from "@clerk/nextjs";
import { useDashboardLink } from "./admin-dashboard-link";

/**
 * Signed-in avatar button. Loaded lazily (next/dynamic in header) so the
 * Clerk UI chunk is not in the storefront's initial bundle. ClerkProvider
 * itself stays in the root layout — account/admin/department pages and
 * this button need the session context; removing it per-route would
 * break auth state in the header.
 * Admin/staff also get a direct dashboard link in the account menu
 * (role verified server-side via /api/me/role).
 */
export default function HeaderAuth() {
  const { link } = useDashboardLink();
  return (
    <Show when="signed-in">
      <UserButton>
        {link ? (
          <UserButton.MenuItems>
            <UserButton.Link
              label={link.label}
              labelIcon={<span aria-hidden="true">▦</span>}
              href={link.href}
            />
          </UserButton.MenuItems>
        ) : null}
      </UserButton>
    </Show>
  );
}

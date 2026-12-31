"use client";

import { Show, UserButton } from "@clerk/nextjs";
import { useDashboardLink } from "./admin-dashboard-link";

/**
 * Signed-in avatar button. Loaded lazily (next/dynamic in header)
 * inside a lazy ClerkScope, so signed-out storefront visitors load
 * no Clerk JavaScript at all. Authenticated pages get their provider
 * from the (clerk) route group layout.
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

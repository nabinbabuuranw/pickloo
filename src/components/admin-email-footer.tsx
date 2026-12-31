"use client";

import { useUser } from "@clerk/nextjs";

/** Signed-in admin email. Split out so dashboard.tsx (also imported by
 *  the public track-order page) carries no Clerk import; loaded lazily
 *  inside the (clerk) route group's provider. */
export default function AdminEmailFooter() {
  const { user } = useUser();
  const email = user?.primaryEmailAddress?.emailAddress;
  if (!email) return null;
  return <p className="mb-1 truncate font-semibold text-white/80" title={email}>{email}</p>;
}

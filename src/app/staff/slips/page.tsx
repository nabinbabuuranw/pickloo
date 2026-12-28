import type { Metadata } from "next";
import { SlipsView } from "./slips-view";
import "./slips.css";

export const metadata: Metadata = {
  title: "Slips", robots: { index: false, follow: false },
};

export default async function SlipsPage({ searchParams }: {
  searchParams: Promise<{ ids?: string; type?: string }>;
}) {
  const sp = await searchParams;
  return <SlipsView ids={sp.ids ?? ""} type={sp.type === "packing" ? "packing" : "rider"} />;
}

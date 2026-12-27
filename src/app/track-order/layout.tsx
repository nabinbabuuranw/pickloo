import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "Track Order",
  description: "Track your Pickloo order with your order ID and phone number.",
  robots: { index: false, follow: false },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "Checkout", description: "Cash on Delivery checkout for Pickloo jars.",
  robots: { index: false },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

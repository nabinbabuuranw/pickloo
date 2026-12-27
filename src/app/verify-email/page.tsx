import type { Metadata } from "next";
import { VerifyEmailNotice } from "@/components/auth-forms";

export const metadata: Metadata = {
  title: "Verify Email",
  description: "Verify your Pickloo account email.",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <VerifyEmailNotice />;
}

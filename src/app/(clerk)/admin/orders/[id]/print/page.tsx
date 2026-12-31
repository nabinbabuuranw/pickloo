import type { Metadata } from "next";
import { BillPrintView } from "./bill-print-view";
import "./bill.css";

export const metadata: Metadata = {
  title: "Print bill",
  robots: { index: false, follow: false },
};

export default async function PrintBillPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <BillPrintView orderId={decodeURIComponent(id)} />;
}

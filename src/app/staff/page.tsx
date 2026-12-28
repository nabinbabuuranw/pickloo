import { StaffDesk } from "@/components/staff-desk";
export const metadata = { title: "Staff — PICKLOO", robots: { index: false, follow: false } };
export default function Page() {
  return (
    <main className="mx-auto max-w-[900px] px-4 py-6 sm:px-6">
      <div className="mb-4">
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-secondary-dark">Pickloo Staff</p>
        <h1 className="mt-1 text-2xl font-extrabold text-charcoal">Today&apos;s orders</h1>
      </div>
      <StaffDesk />
    </main>
  );
}

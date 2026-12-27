import { redirect } from "next/navigation";

/** Master-prompt alias: the admin overview lives at /admin. */
export default function AdminDashboardAlias() {
  redirect("/admin");
}

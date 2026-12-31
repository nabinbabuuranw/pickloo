import { redirect } from "next/navigation";

/** Zip-core route name; the checklist lives at /admin/launch. */
export default function LaunchReadinessAlias() {
  redirect("/admin/launch");
}

import { getActor } from "@/lib/server/rbac";
import { dbConfigured } from "@/lib/server/db";
import { modulesForRole } from "@/lib/roles";
import { json } from "@/lib/server/http";
export const dynamic = "force-dynamic";
export async function GET() {
  const actor = await getActor();
  return json({
    dbConfigured,
    signedIn: Boolean(actor),
    email: actor?.user.email ?? "",
    name: actor?.user.name ?? "",
    role: actor?.role ?? null,
    department: actor?.department ?? "",
    modules: modulesForRole(actor?.role),
  });
}

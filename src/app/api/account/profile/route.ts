import { getSessionUser } from "@/lib/server/auth";
import { guardDb, json } from "@/lib/server/http";

export const dynamic = "force-dynamic";

/** Profile comes from Clerk (name/email managed in the Clerk account). */
export async function GET() {
  const guard = guardDb();
  if (guard) return guard;
  const user = await getSessionUser();
  if (!user) return json({ error: "Sign in first." }, 401);
  return json({ profile: { name: user.name, email: user.email } });
}

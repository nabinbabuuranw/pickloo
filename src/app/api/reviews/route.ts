import { z } from "zod";
import { query } from "@/lib/server/db";
import { getSessionUser } from "@/lib/server/auth";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";
import { clientKey, rateLimit } from "@/lib/server/ratelimit";

export const dynamic = "force-dynamic";

/** Only approved (moderated) reviews are public. */
export async function GET(req: Request) {
  const guard = guardDb();
  if (guard) return guard;
  const slug = new URL(req.url).searchParams.get("product") ?? "";
  try {
    const rows = slug
      ? await query(
          `SELECT id, customer_name, product_slug, rating, title, body, created_at
             FROM reviews WHERE status = 'approved' AND product_slug = $1
            ORDER BY created_at DESC LIMIT 50`, [slug])
      : await query(
          `SELECT id, customer_name, product_slug, rating, title, body, created_at
             FROM reviews WHERE status = 'approved'
            ORDER BY created_at DESC LIMIT 50`);
    return json({ reviews: rows });
  } catch (err) {
    return serverError(err);
  }
}

const reviewSchema = z.object({
  productSlug: z.string().min(2).max(100),
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().max(150).optional(),
  body: z.string().trim().min(5).max(2000),
});

/** Signed-in customers submit reviews; they publish only after moderation. */
export async function POST(req: Request) {
  const guard = guardDb();
  if (guard) return guard;
  const limit = rateLimit(clientKey(req, "reviews"), 5, 10 * 60 * 1000);
  if (!limit.ok)
    return json({ error: "Too many reviews. Please wait and try again." }, 429);
  const user = await getSessionUser();
  if (!user) return json({ error: "Sign in to write a review." }, 401);
  const parsed = reviewSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "Invalid review" }, 400);
  try {
    const rows = await query(
      `INSERT INTO reviews (clerk_user_id, customer_name, product_slug, rating, title, body, status)
       VALUES ($1,$2,$3,$4,$5,$6,'pending') RETURNING id, status`,
      [user.userId, user.name || "Pickloo customer", parsed.data.productSlug,
       parsed.data.rating, parsed.data.title ?? "", parsed.data.body],
    );
    return json({ review: rows[0] }, 201);
  } catch (err) {
    return serverError(err);
  }
}

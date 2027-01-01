import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse, type NextRequest, type NextFetchEvent } from "next/server";
import { clerkConfigured, isPlausibleClerkSecretKey } from "@/lib/clerk";
import { isBlockedUserAgent } from "@/lib/blocked-agents";

// Account + department dashboards require sign-in once Clerk keys are set.
// /delivery is the PUBLIC delivery-areas page (Prompt 15); the staff
// delivery dashboard lives at /delivery-dashboard.
// Role authorisation itself is enforced server-side per API (RBAC);
// customers signing in still get 403 from department APIs.
const isProtectedRoute = createRouteMatcher([
  "/account(.*)", "/admin(.*)", "/api/admin(.*)", "/staff(.*)", "/support(.*)",
  "/inventory(.*)", "/delivery-dashboard(.*)", "/finance(.*)",
]);


function loginUrlFor(req: NextRequest): string {
  // Admin area gets the admin-branded sign-in; /admin/login itself is public.
  return req.nextUrl.pathname.startsWith("/admin") || req.nextUrl.pathname.startsWith("/api/admin")
    ? "/admin/login"
    : "/login";
}

// The admin layout guard needs the pathname (layouts don't receive it);
// propagate it as a request header on every pass-through response.
function withPathname(req: NextRequest): NextResponse {
  const headers = new Headers(req.headers);
  headers.set("x-pathname", req.nextUrl.pathname);
  return NextResponse.next({ request: { headers } });
}

function loginRedirectUrl(req: NextRequest): string {
  const url = new URL(loginUrlFor(req), req.url);
  // Return to the exact destination after sign-in (sanitised on login page).
  if (!req.nextUrl.pathname.startsWith("/api/"))
    url.searchParams.set("redirect_url", req.nextUrl.pathname + req.nextUrl.search);
  return url.toString();
}
const clerkHandler = clerkMiddleware(async (auth, req) => {
  if (req.nextUrl.pathname === "/admin/login") return withPathname(req);
  if (isProtectedRoute(req)) {
    await auth.protect({ unauthenticatedUrl: loginRedirectUrl(req) });
  }
  return withPathname(req);
});

/** Clerk session/handshake cookies cleared when verification fails. */
const CLERK_COOKIES = ["__session", "__client_uat", "__clerk_db_jwt", "__clerk_handshake"];

function isClerkVerificationError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /clerk|handshake|secret-key/i.test(message);
}

export default async function proxy(req: NextRequest, event: NextFetchEvent) {
  // Copying protection: declared AI training crawlers / AI answer
  // fetchers get 403 at the edge, before Clerk. Same shared list as
  // robots.txt (src/lib/blocked-agents.ts) so the two never drift.
  // /robots.txt and /llms.txt stay readable so those crawlers can see
  // the rules that disallow them. Search engines (Googlebot, Bingbot,
  // PetalBot), social previews and SEO tools are not on the list.
  const pathname = req.nextUrl.pathname;
  if (
    pathname !== "/robots.txt" &&
    pathname !== "/llms.txt" &&
    isBlockedUserAgent(req.headers.get("user-agent"))
  ) {
    return new NextResponse("Forbidden", {
      status: 403,
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
    });
  }
  // Both keys must be plausibly formatted; a masked/truncated secret key
  // otherwise makes Clerk throw on every handshake-token request (live
  // 500s on 2026-12-27). Without valid keys the storefront stays up and
  // protected APIs fail closed on their own auth checks.
  if (!clerkConfigured || !isPlausibleClerkSecretKey(process.env.CLERK_SECRET_KEY)) {
    return withPathname(req);
  }
  try {
    return await clerkHandler(req, event);
  } catch (error) {
    // auth.protect() redirects by throwing — never swallow that or any
    // non-Clerk error. Only a Clerk verification failure (invalid/rotated
    // secret key, stale handshake token) degrades gracefully: public
    // pages keep serving, protected pages go to /login, and the bad
    // cookies are cleared so the visitor is not stuck in a 500 loop.
    if (!isClerkVerificationError(error)) throw error;
    const response =
      isProtectedRoute(req) && req.nextUrl.pathname !== "/admin/login"
        ? NextResponse.redirect(loginRedirectUrl(req))
        : withPathname(req);
    for (const name of CLERK_COOKIES) {
      response.cookies.set(name, "", { path: "/", maxAge: 0 });
    }
    return response;
  }
}

export const config = {
  matcher: [
    // Skip Next.js internals and static files, unless found in search params
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Always run for API routes
    "/(api|trpc)(.*)",
  ],
};

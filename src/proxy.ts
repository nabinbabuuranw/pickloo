import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse, type NextRequest, type NextFetchEvent } from "next/server";
import { clerkConfigured, isPlausibleClerkSecretKey } from "@/lib/clerk";

// Account + department dashboards require sign-in once Clerk keys are set.
// Role authorisation itself is enforced server-side per API (RBAC);
// customers signing in still get 403 from department APIs.
const isProtectedRoute = createRouteMatcher([
  "/account(.*)", "/admin(.*)", "/staff(.*)", "/support(.*)",
  "/inventory(.*)", "/delivery(.*)", "/finance(.*)",
]);

const isAdminRoute = createRouteMatcher(["/admin(.*)"]);

function loginUrlFor(req: NextRequest): string {
  // Admin area gets the admin-branded sign-in; /admin/login itself is public.
  return req.nextUrl.pathname.startsWith("/admin")
    ? "/admin/login"
    : "/login";
}

const clerkHandler = clerkMiddleware(async (auth, req) => {
  if (req.nextUrl.pathname === "/admin/login") return;
  if (isProtectedRoute(req)) {
    await auth.protect({
      unauthenticatedUrl: new URL(loginUrlFor(req), req.url).toString(),
    });
  }
});

/** Clerk session/handshake cookies cleared when verification fails. */
const CLERK_COOKIES = ["__session", "__client_uat", "__clerk_db_jwt", "__clerk_handshake"];

function isClerkVerificationError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /clerk|handshake|secret-key/i.test(message);
}

export default async function proxy(req: NextRequest, event: NextFetchEvent) {
  // Both keys must be plausibly formatted; a masked/truncated secret key
  // otherwise makes Clerk throw on every handshake-token request (live
  // 500s on 2026-12-27). Without valid keys the storefront stays up and
  // protected APIs fail closed on their own auth checks.
  if (!clerkConfigured || !isPlausibleClerkSecretKey(process.env.CLERK_SECRET_KEY)) {
    return NextResponse.next();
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
        ? NextResponse.redirect(new URL(loginUrlFor(req), req.url))
        : NextResponse.next();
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

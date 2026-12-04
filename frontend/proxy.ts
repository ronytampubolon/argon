import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

// No path-based protection here (Clerk deprecated createRouteMatcher): every data access goes through
// api() in lib/api.ts, which sends users without a session to sign-in. This only picks the home page.
export default clerkMiddleware(async (auth, req) => {
  // Signed-out visitors (and crawlers) get the landing page at "/"; signed-in users get the dashboard.
  if (req.nextUrl.pathname === "/" && !(await auth()).userId) return NextResponse.rewrite(new URL("/landing", req.url));
});

export const config = {
  matcher: [
    // skip Next internals and static files
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};

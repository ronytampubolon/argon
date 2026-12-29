import { clerkMiddleware } from "@clerk/nextjs/server";

// No path-based protection here (Clerk deprecated createRouteMatcher): every data access goes through
// api() in lib/api.ts, which sends users without a session to sign-in.
export default clerkMiddleware();

export const config = {
  matcher: [
    // skip Next internals and static files
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|mp4|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};

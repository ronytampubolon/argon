import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

const isPublic = createRouteMatcher(["/landing", "/robots.txt", "/sitemap.xml", "/llms.txt", "/sign-in(.*)", "/sign-up(.*)", "/invitation/accept(.*)"]);

export default clerkMiddleware(async (auth, req) => {
  // Signed-out visitors (and crawlers) get the landing page at "/"; signed-in users get the dashboard.
  if (req.nextUrl.pathname === "/" && !(await auth()).userId) return NextResponse.rewrite(new URL("/landing", req.url));
  if (!isPublic(req)) await auth.protect();
});

export const config = {
  matcher: [
    // skip Next internals and static files
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};

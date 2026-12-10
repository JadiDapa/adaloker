import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

const isPublicRoute = createRouteMatcher(["/sign-in(.*)", "/sign-up(.*)"]);

export default clerkMiddleware(async (auth, req) => {
  const { userId } = await auth();

  if (isPublicRoute(req)) {
    // Already logged in: auth pages are redundant — send to the app.
    if (userId) return NextResponse.redirect(new URL("/", req.url));
    return NextResponse.next();
  }

  // Route API menegakkan auth sendiri (callback UploadThing datang tanpa session);
  // proxy hanya perlu jalan di sini supaya `auth()` tersedia.
  if (req.nextUrl.pathname.startsWith("/api/")) return NextResponse.next();

  if (!userId) {
    const signInUrl = new URL("/sign-in", req.url);
    signInUrl.searchParams.set("callbackUrl", req.nextUrl.pathname);
    return NextResponse.redirect(signInUrl);
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    // Everything except Next internals, static files (incl. PWA manifest), and API routes.
    "/((?!api|_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|webmanifest)).*)",
    "/api/uploadthing(.*)",
  ],
};

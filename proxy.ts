import { NextResponse, type NextRequest } from "next/server";

/**
 * Optimistic gate for the admin area: no session cookie → login screen.
 * This is a convenience only. Real authorisation happens on the server in
 * every admin page (requireAdminPage), action (requireAdmin) and route
 * handler, against the sessions table.
 *
 * It also slides the cookie's expiry forward on navigation so an active
 * admin is not signed out while the database session is being renewed.
 */

const COOKIE = process.env.NODE_ENV === "production" ? "__Host-bsk_session" : "bsk_session";
const TTL_SECONDS = 30 * 24 * 60 * 60;

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const token = request.cookies.get(COOKIE)?.value;
  const isLogin = pathname === "/admin/login";

  if (!token && !isLogin) {
    const url = new URL("/admin/login", request.url);
    if (pathname !== "/admin") url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }

  const response = NextResponse.next();
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  response.headers.set("Cache-Control", "private, no-store");

  if (token && request.method === "GET" && !isLogin) {
    response.cookies.set(COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: TTL_SECONDS,
    });
  }
  return response;
}

export const config = {
  matcher: ["/admin", "/admin/:path*", "/preview/:path*"],
};

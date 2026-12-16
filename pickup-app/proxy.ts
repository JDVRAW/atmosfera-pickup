import { NextResponse, type NextRequest } from "next/server";

/**
 * Optimistic gate for the staff dashboard: no session cookie → sign-in screen.
 * Real authorisation (signature + role) happens in every admin API route.
 */
export function proxy(req: NextRequest) {
  if (!req.cookies.get("atm_session") && req.nextUrl.pathname !== "/admin/login") {
    return NextResponse.redirect(new URL("/admin/login", req.url));
  }
  return NextResponse.next();
}

export const config = { matcher: ["/admin/:path*"] };

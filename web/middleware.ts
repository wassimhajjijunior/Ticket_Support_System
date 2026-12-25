import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * A UX guard, not the security boundary: the cookie only decides whether to
 * show the login page first. Every API call is still authorised by the
 * backend from the bearer token.
 */
export function middleware(request: NextRequest) {
  if (request.cookies.get("token")?.value) {
    return NextResponse.next();
  }

  const { pathname, search } = request.nextUrl;
  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set("from", `${pathname}${search}`);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ["/app/:path*"],
};

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  getAuthConfigState,
  sanitizeRedirectPath,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";
import { verifySessionTokenWithStore } from "@/lib/auth-store";

function isPublicAsset(pathname: string): boolean {
  return (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/icons") ||
    pathname.startsWith("/audio") ||
    pathname === "/manifest.webmanifest" ||
    pathname === "/sw.js" ||
    pathname === "/favicon.ico" ||
    pathname === "/icon.png" ||
    pathname === "/apple-icon.png"
  );
}

function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (isPublicAsset(pathname)) {
    return NextResponse.next();
  }

  if (
    pathname === "/api/auth/unlock" ||
    pathname === "/api/auth/lock" ||
    pathname.startsWith("/api/extension/")
  ) {
    return NextResponse.next();
  }

  const config = getAuthConfigState();

  if (config.status === "disabled") {
    if (pathname === "/kunci") {
      return NextResponse.redirect(
        new URL(
          sanitizeRedirectPath(request.nextUrl.searchParams.get("next")),
          request.url,
        ),
      );
    }
    return NextResponse.next();
  }

  if (config.status === "misconfigured") {
    if (pathname === "/kunci") {
      return NextResponse.next();
    }
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        { ok: false, error: "Konfigurasi keamanan server belum lengkap." },
        { status: 503 },
      );
    }
    return NextResponse.redirect(new URL("/kunci", request.url));
  }

  // Biarkan halaman /kunci memverifikasi status revokasi DB sendiri
  // untuk mencegah loop redirect saat cookie lama sudah dicabut.
  if (pathname === "/kunci") {
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionTokenWithStore(token);

  if (!session.authenticated) {
    if (pathname.startsWith("/api/")) {
      const response = NextResponse.json(
        { ok: false, error: session.error },
        { status: session.status },
      );
      if (session.status === 401) {
        clearSessionCookie(response);
      }
      return response;
    }

    const nextTarget = sanitizeRedirectPath(`${pathname}${search}`);
    const lockUrl = new URL("/kunci", request.url);
    lockUrl.searchParams.set("next", nextTarget);
    const response = NextResponse.redirect(lockUrl);
    if (session.status === 401) {
      clearSessionCookie(response);
    }
    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icon.png|apple-icon.png).*)",
  ],
};

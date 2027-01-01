import { NextResponse } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/auth";
import {
  type SessionVerificationResult,
  verifySessionTokenWithStore,
} from "@/lib/auth-store";

const EXTENSION_ORIGIN_PREFIXES = [
  "chrome-extension://",
  "moz-extension://",
] as const;

export function isAllowedExtensionOrigin(
  origin: string | null,
  requestUrl: string,
  forwardedHost?: string | null,
  hostHeader?: string | null,
): boolean {
  if (!origin) {
    return true;
  }

  const normalizedOrigin = origin.trim();
  if (
    EXTENSION_ORIGIN_PREFIXES.some((prefix) =>
      normalizedOrigin.startsWith(prefix),
    )
  ) {
    return true;
  }

  let fallbackHost = "";
  try {
    fallbackHost = new URL(requestUrl).host;
  } catch {
    return false;
  }

  const rawExpected = forwardedHost ?? hostHeader ?? fallbackHost;
  const expectedHost = rawExpected.split(",")[0]?.trim().toLowerCase() ?? "";
  if (!expectedHost) {
    return false;
  }

  try {
    const originHost = new URL(normalizedOrigin).host.toLowerCase();
    return originHost === expectedHost;
  } catch {
    return false;
  }
}

export function buildExtensionCorsHeaders(
  request: Request,
): Record<string, string> {
  const origin = request.headers.get("origin");
  const allowed = isAllowedExtensionOrigin(
    origin,
    request.url,
    request.headers.get("x-forwarded-host"),
    request.headers.get("host"),
  );

  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };

  if (origin && allowed) {
    headers["Access-Control-Allow-Origin"] = origin;
  }

  return headers;
}

export function extensionJson(
  request: Request,
  body: unknown,
  init?: ResponseInit,
): NextResponse {
  const corsHeaders = buildExtensionCorsHeaders(request);
  const mergedHeaders = new Headers(init?.headers);
  for (const [key, value] of Object.entries(corsHeaders)) {
    mergedHeaders.set(key, value);
  }
  return NextResponse.json(body, {
    ...init,
    headers: mergedHeaders,
  });
}

export function extensionOptionsResponse(request: Request): NextResponse {
  const origin = request.headers.get("origin");
  const allowed = isAllowedExtensionOrigin(
    origin,
    request.url,
    request.headers.get("x-forwarded-host"),
    request.headers.get("host"),
  );

  if (!allowed) {
    return NextResponse.json(
      { ok: false, error: "Origin tidak diizinkan." },
      { status: 403 },
    );
  }

  return new NextResponse(null, {
    status: 204,
    headers: buildExtensionCorsHeaders(request),
  });
}

export function extractBearerToken(request: Request): string | undefined {
  const authHeader = request.headers.get("authorization");
  if (!authHeader) return undefined;
  const match = /^Bearer\s+(\S+)$/i.exec(authHeader.trim());
  return match?.[1];
}

function extractCookieToken(request: Request): string | undefined {
  const cookieHeader = request.headers.get("cookie");
  if (!cookieHeader) return undefined;
  const pairs = cookieHeader.split(";");
  for (const pair of pairs) {
    const idx = pair.indexOf("=");
    if (idx === -1) continue;
    const name = pair.slice(0, idx).trim();
    if (name === SESSION_COOKIE_NAME) {
      return decodeURIComponent(pair.slice(idx + 1).trim());
    }
  }
  return undefined;
}

export async function requireExtensionAuth(
  request: Request,
): Promise<
  | { ok: true; token: string | undefined; session: SessionVerificationResult }
  | { ok: false; response: NextResponse }
> {
  const origin = request.headers.get("origin");
  const allowedOrigin = isAllowedExtensionOrigin(
    origin,
    request.url,
    request.headers.get("x-forwarded-host"),
    request.headers.get("host"),
  );

  if (!allowedOrigin) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: "Permintaan lintas-origin tidak diizinkan." },
        { status: 403 },
      ),
    };
  }

  const bearer = extractBearerToken(request);
  const isExtensionOrigin =
    origin !== null &&
    EXTENSION_ORIGIN_PREFIXES.some((prefix) => origin.startsWith(prefix));
  const token = bearer ?? (!isExtensionOrigin ? extractCookieToken(request) : undefined);

  const session = await verifySessionTokenWithStore(token);
  if (!session.authenticated) {
    return {
      ok: false,
      response: extensionJson(
        request,
        { ok: false, error: session.error },
        { status: session.status },
      ),
    };
  }

  return { ok: true, token, session };
}

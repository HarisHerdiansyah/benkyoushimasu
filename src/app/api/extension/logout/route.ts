import { revokeSessionByToken } from "@/lib/auth-server";
import {
  extensionJson,
  extensionOptionsResponse,
  extractBearerToken,
  isAllowedExtensionOrigin,
} from "@/lib/extension-auth";

export async function OPTIONS(request: Request) {
  return extensionOptionsResponse(request);
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (
    !isAllowedExtensionOrigin(
      origin,
      request.url,
      request.headers.get("x-forwarded-host"),
      request.headers.get("host"),
    )
  ) {
    return extensionJson(
      request,
      { ok: false, error: "Origin tidak diizinkan." },
      { status: 403 },
    );
  }

  const token = extractBearerToken(request);
  if (token) {
    await revokeSessionByToken(token);
  }

  return extensionJson(request, { ok: true });
}

import { getAuthConfigState } from "@/lib/auth";
import {
  checkUnlockRateLimit,
  clearUnlockFailures,
  createAuthenticatedSession,
  recordUnlockFailure,
  verifyPasscodeAgainstEnv,
} from "@/lib/auth-server";
import {
  extensionJson,
  extensionOptionsResponse,
  isAllowedExtensionOrigin,
} from "@/lib/extension-auth";
import { logSafeServerError } from "@/lib/prisma";

const MAX_PASSCODE_LENGTH = 256;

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

  const config = getAuthConfigState();
  if (config.status === "disabled") {
    return extensionJson(request, {
      ok: true,
      bypassed: true,
      token: null,
      expiresAtSec: null,
    });
  }
  if (config.status === "misconfigured") {
    return extensionJson(
      request,
      { ok: false, error: "Konfigurasi keamanan server belum lengkap." },
      { status: 503 },
    );
  }

  const rateLimit = await checkUnlockRateLimit(request);
  if (!rateLimit.allowed) {
    if (rateLimit.dbError) {
      return extensionJson(
        request,
        {
          ok: false,
          error: "Layanan autentikasi belum siap saat ini. Coba lagi nanti.",
        },
        { status: 503 },
      );
    }
    const retryAfter = String(rateLimit.retryAfterSeconds ?? 900);
    return extensionJson(
      request,
      {
        ok: false,
        error: "Terlalu banyak percobaan gagal. Silakan tunggu beberapa menit.",
      },
      {
        status: 429,
        headers: { "Retry-After": retryAfter },
      },
    );
  }

  let passcode = "";
  try {
    const body = (await request.json()) as { passcode?: unknown };
    if (
      typeof body.passcode !== "string" ||
      body.passcode.length > MAX_PASSCODE_LENGTH
    ) {
      return extensionJson(
        request,
        { ok: false, error: "Permintaan tidak valid." },
        { status: 400 },
      );
    }
    passcode = body.passcode;
  } catch {
    return extensionJson(
      request,
      { ok: false, error: "Permintaan tidak valid." },
      { status: 400 },
    );
  }

  const matches = await verifyPasscodeAgainstEnv(passcode);
  if (!matches) {
    const failure = await recordUnlockFailure(request);
    if (failure.locked) {
      return extensionJson(
        request,
        {
          ok: false,
          error:
            "Terlalu banyak percobaan gagal. Silakan tunggu beberapa menit.",
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(failure.retryAfterSeconds ?? 900),
          },
        },
      );
    }
    return extensionJson(
      request,
      { ok: false, error: "Kode akses tidak sesuai. Silakan coba lagi." },
      { status: 401 },
    );
  }

  await clearUnlockFailures(request);

  try {
    const { token, expiresAtSec } = await createAuthenticatedSession();
    return extensionJson(request, {
      ok: true,
      bypassed: false,
      token,
      expiresAtSec,
    });
  } catch (error) {
    logSafeServerError("api/extension/auth", error);
    return extensionJson(
      request,
      {
        ok: false,
        error: "Gagal membuat sesi. Pastikan database aktif lalu coba lagi.",
      },
      { status: 503 },
    );
  }
}

import { NextResponse } from "next/server";
import { getAuthConfigState, SESSION_COOKIE_NAME } from "@/lib/auth";
import {
  assertSameOrigin,
  buildSessionCookieOptions,
  checkUnlockRateLimit,
  clearUnlockFailures,
  createAuthenticatedSession,
  recordUnlockFailure,
  verifyPasscodeAgainstEnv,
} from "@/lib/auth-server";
import { logSafeServerError } from "@/lib/prisma";

const MAX_PASSCODE_LENGTH = 256;

export async function POST(request: Request) {
  const originError = assertSameOrigin(request);
  if (originError) return originError;

  const config = getAuthConfigState();
  if (config.status === "disabled") {
    return NextResponse.json({ ok: true, bypassed: true });
  }
  if (config.status === "misconfigured") {
    return NextResponse.json(
      { ok: false, error: "Konfigurasi keamanan server belum lengkap." },
      { status: 503 },
    );
  }

  const rateLimit = await checkUnlockRateLimit(request);
  if (!rateLimit.allowed) {
    if (rateLimit.dbError) {
      return NextResponse.json(
        {
          ok: false,
          error: "Layanan autentikasi belum siap saat ini. Coba lagi nanti.",
        },
        { status: 503 },
      );
    }
    const retryAfter = String(rateLimit.retryAfterSeconds ?? 900);
    return NextResponse.json(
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
      return NextResponse.json(
        { ok: false, error: "Permintaan tidak valid." },
        { status: 400 },
      );
    }
    passcode = body.passcode;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Permintaan tidak valid." },
      { status: 400 },
    );
  }

  const matches = await verifyPasscodeAgainstEnv(passcode);

  if (!matches) {
    const failure = await recordUnlockFailure(request);
    if (failure.locked) {
      return NextResponse.json(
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

    return NextResponse.json(
      { ok: false, error: "Kode akses tidak sesuai. Silakan coba lagi." },
      { status: 401 },
    );
  }

  await clearUnlockFailures(request);

  try {
    const { token } = await createAuthenticatedSession();
    const response = NextResponse.json({ ok: true });
    response.cookies.set(
      SESSION_COOKIE_NAME,
      token,
      buildSessionCookieOptions(),
    );
    return response;
  } catch (error) {
    logSafeServerError("api/auth/unlock", error);
    return NextResponse.json(
      {
        ok: false,
        error: "Gagal membuat sesi. Pastikan database aktif lalu coba lagi.",
      },
      { status: 503 },
    );
  }
}

import {
  constantTimeEqual,
  getAuthConfigState,
  sha256Hex,
  verifySignedSessionToken,
} from "@/lib/auth";
import { getPrisma, logSafeServerError } from "@/lib/prisma";

export type SessionVerificationResult =
  | { authenticated: true; bypassed: true }
  | { authenticated: true; sessionId: string }
  | { authenticated: false; status: 401 | 503; error: string };

export async function verifySessionTokenWithStore(
  token: string | undefined,
): Promise<SessionVerificationResult> {
  const config = getAuthConfigState();
  if (config.status === "disabled") {
    return { authenticated: true, bypassed: true };
  }
  if (config.status === "misconfigured") {
    return {
      authenticated: false,
      status: 503,
      error: "Konfigurasi keamanan server belum lengkap.",
    };
  }

  const verified = await verifySignedSessionToken(
    token,
    config.credentialFingerprintSource,
    config.signingSecret,
  );
  if (!verified.valid) {
    return {
      authenticated: false,
      status: 401,
      error: "Akses terkunci.",
    };
  }

  if (!process.env.DATABASE_URL?.trim()) {
    if (process.env.NODE_ENV === "production") {
      return {
        authenticated: false,
        status: 503,
        error: "Layanan sesi tidak tersedia saat ini.",
      };
    }
    return { authenticated: true, sessionId: verified.sessionId };
  }

  try {
    const prisma = getPrisma();
    const row = await prisma.authSession.findUnique({
      where: { id: verified.sessionId },
      select: {
        tokenHash: true,
        expiresAt: true,
        revokedAt: true,
      },
    });

    const tokenHash = await sha256Hex(token!);
    if (
      !row ||
      row.revokedAt !== null ||
      row.expiresAt <= new Date() ||
      !constantTimeEqual(row.tokenHash, tokenHash)
    ) {
      return {
        authenticated: false,
        status: 401,
        error: "Sesi tidak valid atau telah dikunci.",
      };
    }

    return { authenticated: true, sessionId: verified.sessionId };
  } catch (error) {
    logSafeServerError("auth-store/verify", error);
    return {
      authenticated: false,
      status: 503,
      error: "Gagal memverifikasi sesi ke database.",
    };
  }
}

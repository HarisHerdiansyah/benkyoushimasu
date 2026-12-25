import { randomBytes, scrypt as nodeScrypt, timingSafeEqual } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import {
  createSignedSessionToken,
  getAuthConfigState,
  parseSignedSessionToken,
  sanitizeRedirectPath,
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  sha256Hex,
  verifyPasscodeInput,
} from "@/lib/auth";
import {
  type SessionVerificationResult,
  verifySessionTokenWithStore,
} from "@/lib/auth-store";
import { getPrisma, logSafeServerError } from "@/lib/prisma";

export { type SessionVerificationResult, verifySessionTokenWithStore };

const SCRYPT_PARAMS = { N: 16384, r: 8, p: 1 } as const;
const SCRYPT_KEY_LENGTH = 32;
const SCRYPT_SALT_BYTES = 16;
const SCRYPT_HASH_REGEX = /^scrypt\$([a-f0-9]{32})\$([a-f0-9]{64})$/;

const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000;
const MAX_IP_FAILURES = 5;
const MAX_GLOBAL_FAILURES = 25;
const GLOBAL_RATE_LIMIT_KEY = "unlock:global";

interface MemoryRateLimitBucket {
  failedCount: number;
  windowStartAt: number;
  lockedUntil: number | null;
}

const memoryRateLimits = new Map<string, MemoryRateLimitBucket>();

function deriveScrypt(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    nodeScrypt(password, salt, SCRYPT_KEY_LENGTH, SCRYPT_PARAMS, (err, key) => {
      if (err) reject(err);
      else resolve(key);
    });
  });
}

export async function hashPasscodeScrypt(passcode: string): Promise<string> {
  const normalized = passcode.trim();
  if (!normalized) {
    throw new Error("Kode akses tidak boleh kosong.");
  }
  const salt = randomBytes(SCRYPT_SALT_BYTES);
  const derived = await deriveScrypt(normalized, salt);
  return `scrypt$${salt.toString("hex")}$${derived.toString("hex")}`;
}

export async function verifyPasscodeScrypt(
  input: string,
  storedHash: string,
): Promise<boolean> {
  const normalizedInput = input.trim();
  const match = SCRYPT_HASH_REGEX.exec(storedHash.trim());
  if (!normalizedInput || !match) return false;

  const salt = Buffer.from(match[1], "hex");
  const expectedKey = Buffer.from(match[2], "hex");
  const derivedKey = await deriveScrypt(normalizedInput, salt);

  if (derivedKey.length !== expectedKey.length) return false;
  return timingSafeEqual(derivedKey, expectedKey);
}

export async function verifyPasscodeAgainstEnv(
  input: string,
  env: Record<string, string | undefined> = process.env,
): Promise<boolean> {
  const passcodeHash = env.APP_PASSCODE_HASH?.trim();
  if (passcodeHash) {
    return verifyPasscodeScrypt(input, passcodeHash);
  }
  const passcode = env.APP_PASSCODE?.trim();
  if (passcode) {
    return verifyPasscodeInput(input, passcode);
  }
  return false;
}

export function checkSameOrigin(request: Request): boolean {
  const secFetchSite = request.headers.get("sec-fetch-site")?.toLowerCase();
  if (secFetchSite && secFetchSite !== "same-origin") {
    return false;
  }

  let fallbackHost = "";
  try {
    fallbackHost = new URL(request.url).host;
  } catch {
    return false;
  }

  const rawHost =
    request.headers.get("x-forwarded-host") ??
    request.headers.get("host") ??
    fallbackHost;
  const expectedHost = rawHost.split(",")[0]?.trim().toLowerCase() ?? "";
  if (!expectedHost) {
    return false;
  }

  const origin = request.headers.get("origin");
  if (origin) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      if (originHost !== expectedHost) {
        return false;
      }
    } catch {
      return false;
    }
    return true;
  }

  const referer = request.headers.get("referer");
  if (referer) {
    try {
      const refererHost = new URL(referer).host.toLowerCase();
      if (refererHost !== expectedHost) {
        return false;
      }
    } catch {
      return false;
    }
  }

  return true;
}

export function assertSameOrigin(request: Request): NextResponse | null {
  if (!checkSameOrigin(request)) {
    return NextResponse.json(
      { ok: false, error: "Permintaan lintas-origin tidak diizinkan." },
      { status: 403 },
    );
  }
  return null;
}

function extractClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "unknown";
}

async function getUnlockIpKey(request: Request): Promise<string> {
  const ip = extractClientIp(request);
  const config = getAuthConfigState();
  const secretSlice =
    config.status === "enabled" ? config.signingSecret.slice(0, 16) : "";
  const hash = await sha256Hex(`unlock-ip:${ip}:${secretSlice}`);
  return `ip:${hash}`;
}

function hasDatabaseUrl(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}

export async function checkUnlockRateLimit(
  request: Request,
): Promise<{
  allowed: boolean;
  retryAfterSeconds?: number;
  dbError?: boolean;
}> {
  const nowMs = Date.now();
  const ipKey = await getUnlockIpKey(request);

  if (!hasDatabaseUrl()) {
    if (process.env.NODE_ENV === "production") {
      return { allowed: false, retryAfterSeconds: 60, dbError: true };
    }
    for (const key of [ipKey, GLOBAL_RATE_LIMIT_KEY]) {
      const bucket = memoryRateLimits.get(key);
      if (bucket?.lockedUntil && bucket.lockedUntil > nowMs) {
        return {
          allowed: false,
          retryAfterSeconds: Math.max(
            1,
            Math.ceil((bucket.lockedUntil - nowMs) / 1000),
          ),
        };
      }
    }
    return { allowed: true };
  }

  try {
    const prisma = getPrisma();
    const rows = await prisma.authRateLimit.findMany({
      where: { key: { in: [ipKey, GLOBAL_RATE_LIMIT_KEY] } },
      select: { key: true, lockedUntil: true },
    });

    let latestLockMs = 0;
    for (const row of rows) {
      if (row.lockedUntil) {
        const lockMs = row.lockedUntil.getTime();
        if (lockMs > nowMs && lockMs > latestLockMs) {
          latestLockMs = lockMs;
        }
      }
    }

    if (latestLockMs > nowMs) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil((latestLockMs - nowMs) / 1000)),
      };
    }

    return { allowed: true };
  } catch (error) {
    logSafeServerError("auth-server/checkUnlockRateLimit", error);
    if (process.env.NODE_ENV === "production") {
      return { allowed: false, retryAfterSeconds: 60, dbError: true };
    }
    return { allowed: true };
  }
}

function updateMemoryBucket(key: string, maxFailures: number, nowMs: number) {
  const existing = memoryRateLimits.get(key);
  if (!existing || nowMs - existing.windowStartAt > RATE_LIMIT_WINDOW_MS) {
    const failedCount = 1;
    const lockedUntil =
      failedCount >= maxFailures ? nowMs + LOCKOUT_DURATION_MS : null;
    memoryRateLimits.set(key, {
      failedCount,
      windowStartAt: nowMs,
      lockedUntil,
    });
    return lockedUntil;
  }

  const failedCount = existing.failedCount + 1;
  const lockedUntil =
    failedCount >= maxFailures ? nowMs + LOCKOUT_DURATION_MS : null;
  memoryRateLimits.set(key, {
    failedCount,
    windowStartAt: existing.windowStartAt,
    lockedUntil,
  });
  return lockedUntil;
}

export async function recordUnlockFailure(
  request: Request,
): Promise<{ locked: boolean; retryAfterSeconds?: number }> {
  const now = new Date();
  const nowMs = now.getTime();
  const ipKey = await getUnlockIpKey(request);

  if (!hasDatabaseUrl()) {
    const ipLock = updateMemoryBucket(ipKey, MAX_IP_FAILURES, nowMs);
    const globalLock = updateMemoryBucket(
      GLOBAL_RATE_LIMIT_KEY,
      MAX_GLOBAL_FAILURES,
      nowMs,
    );
    const maxLock = Math.max(ipLock ?? 0, globalLock ?? 0);
    if (maxLock > nowMs) {
      return {
        locked: true,
        retryAfterSeconds: Math.max(1, Math.ceil((maxLock - nowMs) / 1000)),
      };
    }
    return { locked: false };
  }

  try {
    const prisma = getPrisma();
    const nowIso = now.toISOString();
    const windowCutoffIso = new Date(
      nowMs - RATE_LIMIT_WINDOW_MS,
    ).toISOString();
    const lockUntilIso = new Date(nowMs + LOCKOUT_DURATION_MS).toISOString();
    const targets: readonly { key: string; maxFailures: number }[] = [
      { key: ipKey, maxFailures: MAX_IP_FAILURES },
      { key: GLOBAL_RATE_LIMIT_KEY, maxFailures: MAX_GLOBAL_FAILURES },
    ];

    let maxRetryAfterSec = 0;
    let anyLocked = false;
    for (const target of targets) {
      const initialLockIso = target.maxFailures <= 1 ? lockUntilIso : null;
      const rows = await prisma.$queryRaw<
        { isLocked: boolean; retryAfterSeconds: number }[]
      >`
        INSERT INTO "auth_rate_limits" ("key", "failed_count", "window_start_at", "locked_until", "updated_at")
        VALUES (${target.key}, 1, ${nowIso}::timestamp, ${initialLockIso}::timestamp, ${nowIso}::timestamp)
        ON CONFLICT ("key") DO UPDATE SET
          "failed_count" = CASE
            WHEN "auth_rate_limits"."window_start_at" < ${windowCutoffIso}::timestamp THEN 1
            ELSE "auth_rate_limits"."failed_count" + 1
          END,
          "window_start_at" = CASE
            WHEN "auth_rate_limits"."window_start_at" < ${windowCutoffIso}::timestamp THEN ${nowIso}::timestamp
            ELSE "auth_rate_limits"."window_start_at"
          END,
          "locked_until" = CASE
            WHEN (
              CASE
                WHEN "auth_rate_limits"."window_start_at" < ${windowCutoffIso}::timestamp THEN 1
                ELSE "auth_rate_limits"."failed_count" + 1
              END
            ) >= ${target.maxFailures} THEN ${lockUntilIso}::timestamp
            ELSE NULL
          END,
          "updated_at" = ${nowIso}::timestamp
        RETURNING
          "locked_until" IS NOT NULL AND "locked_until" > ${nowIso}::timestamp AS "isLocked",
          GREATEST(0, CEIL(EXTRACT(EPOCH FROM (COALESCE("locked_until", ${nowIso}::timestamp) - ${nowIso}::timestamp))))::int AS "retryAfterSeconds"
      `;

      const row = rows[0];
      if (row?.isLocked) {
        anyLocked = true;
        if (row.retryAfterSeconds > maxRetryAfterSec) {
          maxRetryAfterSec = row.retryAfterSeconds;
        }
      }
    }

    if (anyLocked) {
      return {
        locked: true,
        retryAfterSeconds: Math.max(1, maxRetryAfterSec),
      };
    }

    return { locked: false };
  } catch (error) {
    logSafeServerError("auth-server/recordUnlockFailure", error);
    return { locked: false };
  }
}

export async function clearUnlockFailures(request: Request): Promise<void> {
  const ipKey = await getUnlockIpKey(request);
  if (!hasDatabaseUrl()) {
    memoryRateLimits.delete(ipKey);
    return;
  }

  try {
    const prisma = getPrisma();
    await prisma.authRateLimit.deleteMany({
      where: { key: ipKey },
    });
  } catch (error) {
    logSafeServerError("auth-server/clearUnlockFailures", error);
  }
}

export function buildSessionCookieOptions(maxAge = SESSION_MAX_AGE_SECONDS) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  };
}

export async function createAuthenticatedSession(): Promise<{
  token: string;
  sessionId: string;
  expiresAtSec: number;
}> {
  const config = getAuthConfigState();
  if (config.status !== "enabled") {
    throw new Error("Autentikasi tidak aktif atau belum dikonfigurasi.");
  }

  const created = await createSignedSessionToken({
    credential: config.credentialFingerprintSource,
    signingSecret: config.signingSecret,
  });

  if (hasDatabaseUrl()) {
    const prisma = getPrisma();
    const tokenHash = await sha256Hex(created.token);
    await prisma.authSession.create({
      data: {
        id: created.sessionId,
        tokenHash,
        expiresAt: new Date(created.expiresAtSec * 1000),
      },
    });
    // Opportunistic cleanup of expired sessions
    await prisma.authSession
      .deleteMany({
        where: { expiresAt: { lt: new Date() } },
      })
      .catch(() => undefined);
  } else if (process.env.NODE_ENV === "production") {
    throw new Error("DATABASE_URL wajib diatur di produksi untuk menyimpan sesi.");
  }

  return created;
}

export async function revokeSessionByToken(
  token: string | undefined,
): Promise<void> {
  if (!token || !hasDatabaseUrl()) return;

  try {
    const prisma = getPrisma();
    const parsed = parseSignedSessionToken(token);
    const tokenHash = await sha256Hex(token);
    await prisma.authSession.updateMany({
      where: {
        OR: parsed
          ? [{ id: parsed.sessionId }, { tokenHash }]
          : [{ tokenHash }],
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });
  } catch (error) {
    logSafeServerError("auth-server/revokeSessionByToken", error);
  }
}

export const verifyCurrentRequestSession = cache(
  async (): Promise<SessionVerificationResult> => {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    return verifySessionTokenWithStore(token);
  },
);

export async function requireAuthenticatedApi(
  request: Request,
): Promise<NextResponse | null> {
  const originError = assertSameOrigin(request);
  if (originError) return originError;

  const session = await verifyCurrentRequestSession();
  if (!session.authenticated) {
    const response = NextResponse.json(
      { ok: false, error: session.error },
      { status: session.status },
    );
    if (session.status === 401) {
      response.cookies.set(
        SESSION_COOKIE_NAME,
        "",
        buildSessionCookieOptions(0),
      );
    }
    return response;
  }

  return null;
}

export async function requireAuthenticatedPage(
  nextPath?: string,
): Promise<void> {
  const session = await verifyCurrentRequestSession();
  if (!session.authenticated) {
    if (nextPath) {
      const safeNext = sanitizeRedirectPath(nextPath);
      redirect(`/kunci?next=${encodeURIComponent(safeNext)}`);
    }
    redirect("/kunci");
  }
}

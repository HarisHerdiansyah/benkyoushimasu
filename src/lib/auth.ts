export const SESSION_COOKIE_NAME = "benkyou_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 hari
export const MIN_PRODUCTION_AUTH_SECRET_LENGTH = 32;

const encoder = new TextEncoder();
const DUMMY_ORIGIN = "https://benkyoushimasu.invalid";
const CONTROL_CHAR_REGEX = /[\u0000-\u001f\u007f]/;
const SESSION_TOKEN_REGEX = /^v2\.([a-f0-9]{32})\.(\d+)\.([a-f0-9]{64})$/;

export type AuthConfigState =
  | { status: "disabled" }
  | { status: "misconfigured"; reason: string }
  | {
      status: "enabled";
      credentialFingerprintSource: string;
      signingSecret: string;
    };

export interface ParsedSessionToken {
  sessionId: string;
  expiresAtSec: number;
  signature: string;
}

function bufferToHex(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let hex = "";
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, "0");
  }
  return hex;
}

export function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return bufferToHex(digest);
}

async function hmacSha256Hex(message: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(message),
  );
  return bufferToHex(signature);
}

export function generateSessionId(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let hex = "";
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, "0");
  }
  return hex;
}

export function getAuthConfigState(
  env: Record<string, string | undefined> = process.env,
): AuthConfigState {
  const passcodeHash = env.APP_PASSCODE_HASH?.trim() ?? "";
  const passcode = env.APP_PASSCODE?.trim() ?? "";
  const credential = passcodeHash || passcode;
  const authSecret = env.APP_AUTH_SECRET?.trim() ?? "";
  const isProd = env.NODE_ENV === "production";

  if (!credential) {
    if (isProd) {
      return {
        status: "misconfigured",
        reason: "APP_PASSCODE atau APP_PASSCODE_HASH wajib diatur di produksi.",
      };
    }
    return { status: "disabled" };
  }

  if (isProd && authSecret.length < MIN_PRODUCTION_AUTH_SECRET_LENGTH) {
    return {
      status: "misconfigured",
      reason:
        "APP_AUTH_SECRET wajib diisi minimal 32 karakter acak di produksi.",
    };
  }

  return {
    status: "enabled",
    credentialFingerprintSource: credential,
    signingSecret: authSecret || credential,
  };
}

export function isPasscodeEnabled(
  env: Record<string, string | undefined> = process.env,
): boolean {
  return Boolean(
    env.APP_PASSCODE_HASH?.trim() || env.APP_PASSCODE?.trim(),
  );
}

export function isAuthRequired(
  env: Record<string, string | undefined> = process.env,
): boolean {
  return getAuthConfigState(env).status !== "disabled";
}

export function sanitizeRedirectPath(nextPath?: string | null): string {
  if (!nextPath) return "/belajar";
  const trimmed = nextPath.trim();
  if (!trimmed) return "/belajar";
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return "/belajar";
  if (trimmed.includes("\\") || CONTROL_CHAR_REGEX.test(trimmed)) {
    return "/belajar";
  }

  let resolved: URL;
  try {
    resolved = new URL(trimmed, DUMMY_ORIGIN);
  } catch {
    return "/belajar";
  }

  if (resolved.origin !== DUMMY_ORIGIN) {
    return "/belajar";
  }

  if (
    resolved.pathname === "/kunci" ||
    resolved.pathname.startsWith("/kunci/")
  ) {
    return "/belajar";
  }

  return `${resolved.pathname}${resolved.search}${resolved.hash}`;
}

export function parseSignedSessionToken(
  token: string | undefined,
): ParsedSessionToken | null {
  if (!token) return null;
  const match = SESSION_TOKEN_REGEX.exec(token);
  if (!match) return null;

  const expiresAtSec = Number(match[2]);
  if (!Number.isSafeInteger(expiresAtSec) || expiresAtSec <= 0) {
    return null;
  }

  return {
    sessionId: match[1],
    expiresAtSec,
    signature: match[3],
  };
}

export async function createSignedSessionToken(options: {
  credential: string;
  signingSecret: string;
  sessionId?: string;
  expiresAtSec?: number;
}): Promise<{ token: string; sessionId: string; expiresAtSec: number }> {
  const sessionId = options.sessionId ?? generateSessionId();
  const expiresAtSec =
    options.expiresAtSec ??
    Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS;
  const credHash = await sha256Hex(options.credential.trim());
  const signature = await hmacSha256Hex(
    `benkyoushimasu:v2:${sessionId}:${expiresAtSec}:${credHash}`,
    options.signingSecret.trim(),
  );

  return {
    token: `v2.${sessionId}.${expiresAtSec}.${signature}`,
    sessionId,
    expiresAtSec,
  };
}

export async function verifySignedSessionToken(
  token: string | undefined,
  credential: string,
  signingSecret: string,
  nowSec = Math.floor(Date.now() / 1000),
): Promise<
  { valid: true; sessionId: string; expiresAtSec: number } | { valid: false }
> {
  const parsed = parseSignedSessionToken(token);
  if (!parsed) return { valid: false };
  if (parsed.expiresAtSec <= nowSec) return { valid: false };

  const expected = await createSignedSessionToken({
    credential,
    signingSecret,
    sessionId: parsed.sessionId,
    expiresAtSec: parsed.expiresAtSec,
  });

  if (!constantTimeEqual(parsed.signature, expected.token.split(".")[3])) {
    return { valid: false };
  }

  return {
    valid: true,
    sessionId: parsed.sessionId,
    expiresAtSec: parsed.expiresAtSec,
  };
}

export async function verifyPasscodeInput(
  input: string,
  expected: string,
): Promise<boolean> {
  const normalizedInput = input.trim();
  const normalizedExpected = expected.trim();
  if (!normalizedInput || !normalizedExpected) return false;
  const [inputHash, expectedHash] = await Promise.all([
    sha256Hex(normalizedInput),
    sha256Hex(normalizedExpected),
  ]);
  return constantTimeEqual(inputHash, expectedHash);
}

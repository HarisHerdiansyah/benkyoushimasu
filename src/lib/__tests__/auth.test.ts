import { describe, expect, it } from "vitest";
import {
  createSignedSessionToken,
  getAuthConfigState,
  isPasscodeEnabled,
  sanitizeRedirectPath,
  verifyPasscodeInput,
  verifySignedSessionToken,
} from "@/lib/auth";
import {
  checkSameOrigin,
  hashPasscodeScrypt,
  verifyPasscodeScrypt,
} from "@/lib/auth-server";

const TEST_SECRET = "a".repeat(48);

describe("Utilitas autentikasi kode akses", () => {
  it("mendeteksi status aktif APP_PASSCODE dan APP_PASSCODE_HASH dengan benar", () => {
    expect(isPasscodeEnabled({})).toBe(false);
    expect(isPasscodeEnabled({ APP_PASSCODE: "" })).toBe(false);
    expect(isPasscodeEnabled({ APP_PASSCODE: "   " })).toBe(false);
    expect(isPasscodeEnabled({ APP_PASSCODE: "rahasia123" })).toBe(true);
    expect(isPasscodeEnabled({ APP_PASSCODE_HASH: "scrypt$00$00" })).toBe(true);
  });

  it("menerapkan fail-closed dan panjang minimal secret di mode produksi", () => {
    expect(getAuthConfigState({ NODE_ENV: "development" }).status).toBe(
      "disabled",
    );
    expect(getAuthConfigState({ NODE_ENV: "production" }).status).toBe(
      "misconfigured",
    );
    expect(
      getAuthConfigState({
        NODE_ENV: "production",
        APP_PASSCODE: "rahasia-panjang",
        APP_AUTH_SECRET: "pendek",
      }).status,
    ).toBe("misconfigured");
    expect(
      getAuthConfigState({
        NODE_ENV: "production",
        APP_PASSCODE: "rahasia-panjang",
        APP_AUTH_SECRET: TEST_SECRET,
      }).status,
    ).toBe("enabled");
  });

  it("memvalidasi token sesi v2 dan menolak token modifikasi, kedaluwarsa, atau kredensial berubah", async () => {
    const nowSec = 1_700_000_000;
    const created = await createSignedSessionToken({
      credential: "benkyou123",
      signingSecret: TEST_SECRET,
      expiresAtSec: nowSec + 3600,
    });

    const valid = await verifySignedSessionToken(
      created.token,
      "benkyou123",
      TEST_SECRET,
      nowSec,
    );
    expect(valid.valid).toBe(true);
    if (valid.valid) {
      expect(valid.sessionId).toBe(created.sessionId);
    }

    expect(
      (
        await verifySignedSessionToken(
          `${created.token}0`,
          "benkyou123",
          TEST_SECRET,
          nowSec,
        )
      ).valid,
    ).toBe(false);
    expect(
      (
        await verifySignedSessionToken(
          created.token,
          "benkyou123",
          TEST_SECRET,
          nowSec + 3600,
        )
      ).valid,
    ).toBe(false);
    expect(
      (
        await verifySignedSessionToken(
          created.token,
          "ganti456",
          TEST_SECRET,
          nowSec,
        )
      ).valid,
    ).toBe(false);
    expect(
      (
        await verifySignedSessionToken(
          created.token,
          "benkyou123",
          "b".repeat(48),
          nowSec,
        )
      ).valid,
    ).toBe(false);
    expect(
      (
        await verifySignedSessionToken(
          undefined,
          "benkyou123",
          TEST_SECRET,
          nowSec,
        )
      ).valid,
    ).toBe(false);
  });

  it("membandingkan input kode akses plaintext dengan aman", async () => {
    expect(await verifyPasscodeInput("benkyou123", "benkyou123")).toBe(true);
    expect(await verifyPasscodeInput(" benkyou123 ", "benkyou123")).toBe(true);
    expect(await verifyPasscodeInput("salah", "benkyou123")).toBe(false);
    expect(await verifyPasscodeInput("", "benkyou123")).toBe(false);
  });

  it("melakukan hash dan verifikasi kode akses dengan scrypt", async () => {
    const hash = await hashPasscodeScrypt("kode-sangat-kuat-123");
    expect(hash.startsWith("scrypt$")).toBe(true);
    expect(await verifyPasscodeScrypt("kode-sangat-kuat-123", hash)).toBe(true);
    expect(await verifyPasscodeScrypt(" kode-sangat-kuat-123 ", hash)).toBe(
      true,
    );
    expect(await verifyPasscodeScrypt("kode-salah", hash)).toBe(false);
    expect(await verifyPasscodeScrypt("kode-sangat-kuat-123", "invalid")).toBe(
      false,
    );
  });

  it("memfilter path redirect termasuk open redirect backslash dan control chars", () => {
    expect(sanitizeRedirectPath("/latihan?tab=materi")).toBe(
      "/latihan?tab=materi",
    );
    expect(sanitizeRedirectPath("/progres")).toBe("/progres");
    expect(sanitizeRedirectPath("//evil.com")).toBe("/belajar");
    expect(sanitizeRedirectPath("/\\evil.com")).toBe("/belajar");
    expect(sanitizeRedirectPath("/belajar\r\nSet-Cookie:a=b")).toBe("/belajar");
    expect(sanitizeRedirectPath("https://evil.com")).toBe("/belajar");
    expect(sanitizeRedirectPath("javascript:alert(1)")).toBe("/belajar");
    expect(sanitizeRedirectPath("/kunci")).toBe("/belajar");
    expect(sanitizeRedirectPath("/kunci?next=/progres")).toBe("/belajar");
    expect(sanitizeRedirectPath(null)).toBe("/belajar");
  });

  it("memvalidasi header same-origin untuk perlindungan CSRF", () => {
    const sameOriginReq = new Request("https://app.example.com/api/auth/lock", {
      method: "POST",
      headers: {
        host: "app.example.com",
        origin: "https://app.example.com",
        "sec-fetch-site": "same-origin",
      },
    });
    expect(checkSameOrigin(sameOriginReq)).toBe(true);

    const crossOriginReq = new Request(
      "https://app.example.com/api/auth/lock",
      {
        method: "POST",
        headers: {
          host: "app.example.com",
          origin: "https://evil.com",
        },
      },
    );
    expect(checkSameOrigin(crossOriginReq)).toBe(false);

    const crossSiteFetchReq = new Request(
      "https://app.example.com/api/auth/lock",
      {
        method: "POST",
        headers: {
          host: "app.example.com",
          "sec-fetch-site": "cross-site",
        },
      },
    );
    expect(checkSameOrigin(crossSiteFetchReq)).toBe(false);

    const nullOriginReq = new Request("https://app.example.com/api/auth/lock", {
      method: "POST",
      headers: {
        host: "app.example.com",
        origin: "null",
      },
    });
    expect(checkSameOrigin(nullOriginReq)).toBe(false);
  });
});

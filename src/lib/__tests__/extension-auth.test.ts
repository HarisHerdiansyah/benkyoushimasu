import { describe, expect, it } from "vitest";
import {
  extractBearerToken,
  isAllowedExtensionOrigin,
} from "../extension-auth";

describe("isAllowedExtensionOrigin", () => {
  const reqUrl = "https://benkyoushimasu.vercel.app/api/extension/drill";

  it("allows Chromium and Firefox extension origins", () => {
    expect(
      isAllowedExtensionOrigin("chrome-extension://abcdefghijklmnop", reqUrl),
    ).toBe(true);
    expect(
      isAllowedExtensionOrigin("moz-extension://1234-5678-abcd", reqUrl),
    ).toBe(true);
  });

  it("allows null origin and same-origin requests", () => {
    expect(isAllowedExtensionOrigin(null, reqUrl)).toBe(true);
    expect(
      isAllowedExtensionOrigin("https://benkyoushimasu.vercel.app", reqUrl),
    ).toBe(true);
  });

  it("rejects arbitrary third-party web origins", () => {
    expect(isAllowedExtensionOrigin("https://evil.example.com", reqUrl)).toBe(
      false,
    );
    expect(isAllowedExtensionOrigin("http://evil.example.com", reqUrl)).toBe(
      false,
    );
  });
});

describe("extractBearerToken", () => {
  it("extracts bearer token case-insensitively", () => {
    const req = new Request("https://benkyoushimasu.vercel.app/api/extension/drill", {
      headers: { Authorization: "Bearer v2.abc123.9999.sig" },
    });
    expect(extractBearerToken(req)).toBe("v2.abc123.9999.sig");
  });

  it("returns undefined for missing or non-bearer authorization", () => {
    const reqNone = new Request("https://benkyoushimasu.vercel.app/api/extension/drill");
    const reqBasic = new Request("https://benkyoushimasu.vercel.app/api/extension/drill", {
      headers: { Authorization: "Basic dXNlcjpwYXNz" },
    });
    expect(extractBearerToken(reqNone)).toBeUndefined();
    expect(extractBearerToken(reqBasic)).toBeUndefined();
  });
});

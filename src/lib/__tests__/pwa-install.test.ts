import { describe, expect, it } from "vitest";
import {
  isInstallDismissedRecently,
  isIosSafariUserAgent,
  PWA_DISMISS_COOLDOWN_MS,
} from "../pwa-install";

describe("isIosSafariUserAgent", () => {
  it("detects iPhone Safari", () => {
    const ua =
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
    expect(isIosSafariUserAgent(ua)).toBe(true);
  });

  it("detects iPad Safari", () => {
    const ua =
      "Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
    expect(isIosSafariUserAgent(ua)).toBe(true);
  });

  it("detects iPadOS desktop-class Safari via touch points", () => {
    const ua =
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15";
    expect(isIosSafariUserAgent(ua, 5)).toBe(true);
    expect(isIosSafariUserAgent(ua, 0)).toBe(false);
  });

  it("excludes non-Safari browsers on iOS", () => {
    const crios =
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/126.0.6478.108 Mobile/15E148 Safari/604.1";
    const fxios =
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/127.0 Mobile/15E148 Safari/605.1.15";
    const edgios =
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 EdgiOS/126.0.2592.56 Mobile/15E148 Safari/605.1.15";

    expect(isIosSafariUserAgent(crios)).toBe(false);
    expect(isIosSafariUserAgent(fxios)).toBe(false);
    expect(isIosSafariUserAgent(edgios)).toBe(false);
  });

  it("returns false for Android Chrome and Desktop Chrome", () => {
    const androidChrome =
      "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36";
    const desktopChrome =
      "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

    expect(isIosSafariUserAgent(androidChrome)).toBe(false);
    expect(isIosSafariUserAgent(desktopChrome)).toBe(false);
  });
});

describe("isInstallDismissedRecently", () => {
  const nowMs = 1_800_000_000_000;

  it("returns false for null, empty, invalid, zero, or negative values", () => {
    expect(isInstallDismissedRecently(null, nowMs)).toBe(false);
    expect(isInstallDismissedRecently("", nowMs)).toBe(false);
    expect(isInstallDismissedRecently("   ", nowMs)).toBe(false);
    expect(isInstallDismissedRecently("abc", nowMs)).toBe(false);
    expect(isInstallDismissedRecently("0", nowMs)).toBe(false);
    expect(isInstallDismissedRecently("-1000", nowMs)).toBe(false);
  });

  it("returns true when dismissed within cooldown period", () => {
    const oneDayAgo = String(nowMs - 24 * 60 * 60 * 1000);
    expect(isInstallDismissedRecently(oneDayAgo, nowMs)).toBe(true);
  });

  it("returns false when cooldown has expired", () => {
    const exactBoundary = String(nowMs - PWA_DISMISS_COOLDOWN_MS);
    const eightDaysAgo = String(nowMs - 8 * 24 * 60 * 60 * 1000);
    expect(isInstallDismissedRecently(exactBoundary, nowMs)).toBe(false);
    expect(isInstallDismissedRecently(eightDaysAgo, nowMs)).toBe(false);
  });

  it("returns false for future timestamps", () => {
    const future = String(nowMs + 60_000);
    expect(isInstallDismissedRecently(future, nowMs)).toBe(false);
  });
});

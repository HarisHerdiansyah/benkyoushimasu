import type { ExtensionSettings } from "./types";

export const DEFAULT_SERVER_URL = "https://benkyoushimasu.vercel.app";

export const DEFAULT_SETTINGS: ExtensionSettings = {
  serverUrl: DEFAULT_SERVER_URL,
  enabled: true,
  intervalMinutes: 45,
  questionCount: 5,
  scriptFilter: "mixed",
  excludedDomains: ["meet.google.com", "zoom.us", "teams.microsoft.com"],
  snoozedUntil: null,
};

export function normalizeServerUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    const isLocalhost =
      parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
    if (parsed.protocol !== "https:" && !(parsed.protocol === "http:" && isLocalhost)) {
      return null;
    }
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return null;
  }
}

export function normalizeRomaji(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[\s\-''’]+/g, "");
}

export function isHttpUrl(urlString: string | undefined): boolean {
  if (!urlString) return false;
  try {
    const parsed = new URL(urlString);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    // Browser extension stores block content scripts
    if (
      host === "chrome.google.com" ||
      host === "chromewebstore.google.com" ||
      host === "addons.mozilla.org" ||
      host === "microsoftedge.microsoft.com"
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function isDomainExcluded(
  urlString: string | undefined,
  excludedDomains: readonly string[],
): boolean {
  if (!urlString) return true;
  try {
    const hostname = new URL(urlString).hostname.toLowerCase();
    for (const rawDomain of excludedDomains) {
      const domain = rawDomain.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
      if (!domain) continue;
      if (hostname === domain || hostname.endsWith(`.${domain}`)) {
        return true;
      }
    }
    return false;
  } catch {
    return true;
  }
}

export function createSessionId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `ext-${crypto.randomUUID()}`;
  }
  return `ext-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

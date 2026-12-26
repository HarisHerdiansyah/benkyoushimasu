export const PWA_DISMISS_STORAGE_KEY = "benkyou-pwa-install-dismissed-at";
export const PWA_DISMISS_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: "accepted" | "dismissed";
    platform: string;
  }>;
  prompt(): Promise<void>;
}

export interface PwaInstallSnapshot {
  readonly canNativeInstall: boolean;
  readonly isIosSafari: boolean;
  readonly isStandalone: boolean;
  readonly isDismissed: boolean;
  readonly isPrompting: boolean;
}

const SERVER_SNAPSHOT: PwaInstallSnapshot = Object.freeze({
  canNativeInstall: false,
  isIosSafari: false,
  isStandalone: false,
  isDismissed: true,
  isPrompting: false,
});

interface NavigatorWithStandalone extends Navigator {
  readonly standalone?: boolean;
}

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let isInstalledThisSession = false;
let isPrompting = false;
let isListenerAttached = false;
let hasClientSnapshot = false;
let currentSnapshot: PwaInstallSnapshot = SERVER_SNAPSHOT;
const listeners = new Set<() => void>();

export function isIosSafariUserAgent(
  userAgent: string,
  maxTouchPoints = 0,
): boolean {
  const isIosDevice =
    /iPhone|iPad|iPod/i.test(userAgent) ||
    (/Macintosh/i.test(userAgent) && maxTouchPoints > 1);
  if (!isIosDevice) {
    return false;
  }

  const isWebKitSafari =
    /AppleWebKit/i.test(userAgent) && /Safari/i.test(userAgent);
  const isNonSafariWrapper =
    /CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo|GSA/i.test(userAgent);

  return isWebKitSafari && !isNonSafariWrapper;
}

export function isInstallDismissedRecently(
  storedTimestamp: string | null,
  nowMs = Date.now(),
  cooldownMs = PWA_DISMISS_COOLDOWN_MS,
): boolean {
  if (!storedTimestamp || !storedTimestamp.trim()) {
    return false;
  }

  const parsed = Number(storedTimestamp);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return false;
  }

  return nowMs >= parsed && nowMs - parsed < cooldownMs;
}

function detectStandaloneMode(): boolean {
  if (isInstalledThisSession) {
    return true;
  }

  const standaloneMedia =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(display-mode: standalone)").matches;
  const iosStandalone =
    (window.navigator as NavigatorWithStandalone).standalone === true;
  const trustedWebActivity =
    typeof document !== "undefined" &&
    document.referrer.startsWith("android-app://");

  return standaloneMedia || iosStandalone || trustedWebActivity;
}

function readStoredDismissTimestamp(): string | null {
  try {
    return window.localStorage.getItem(PWA_DISMISS_STORAGE_KEY);
  } catch {
    return null;
  }
}

function saveDismissTimestamp(timestampMs: number): void {
  try {
    window.localStorage.setItem(PWA_DISMISS_STORAGE_KEY, String(timestampMs));
  } catch {
    // Abaikan error storage (mis. private browsing / kuota penuh).
  }
}

function computeClientSnapshot(): PwaInstallSnapshot {
  const isStandalone = detectStandaloneMode();
  const isIosSafari = isIosSafariUserAgent(
    window.navigator.userAgent,
    window.navigator.maxTouchPoints ?? 0,
  );
  const isDismissed = isInstallDismissedRecently(readStoredDismissTimestamp());

  return {
    canNativeInstall: !isStandalone && deferredPrompt !== null,
    isIosSafari,
    isStandalone,
    isDismissed,
    isPrompting,
  };
}

function areSnapshotsEqual(
  a: PwaInstallSnapshot,
  b: PwaInstallSnapshot,
): boolean {
  return (
    a.canNativeInstall === b.canNativeInstall &&
    a.isIosSafari === b.isIosSafari &&
    a.isStandalone === b.isStandalone &&
    a.isDismissed === b.isDismissed &&
    a.isPrompting === b.isPrompting
  );
}

function updateSnapshot(): void {
  if (typeof window === "undefined") {
    return;
  }

  const next = computeClientSnapshot();
  if (hasClientSnapshot && areSnapshotsEqual(currentSnapshot, next)) {
    return;
  }

  currentSnapshot = next;
  hasClientSnapshot = true;

  for (const listener of listeners) {
    listener();
  }
}

export function initPwaInstallListener(): void {
  if (typeof window === "undefined" || isListenerAttached) {
    return;
  }

  isListenerAttached = true;

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    updateSnapshot();
  });

  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    isInstalledThisSession = true;
    isPrompting = false;
    updateSnapshot();
  });

  if (typeof window.matchMedia === "function") {
    const mediaQuery = window.matchMedia("(display-mode: standalone)");
    if (typeof mediaQuery.addEventListener === "function") {
      mediaQuery.addEventListener("change", updateSnapshot);
    }
  }

  window.addEventListener("storage", (event) => {
    if (event.key === PWA_DISMISS_STORAGE_KEY || event.key === null) {
      updateSnapshot();
    }
  });

  updateSnapshot();
}

export function subscribePwaInstall(listener: () => void): () => void {
  initPwaInstallListener();
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

export function getPwaInstallSnapshot(): PwaInstallSnapshot {
  if (typeof window === "undefined") {
    return SERVER_SNAPSHOT;
  }

  if (!hasClientSnapshot) {
    currentSnapshot = computeClientSnapshot();
    hasClientSnapshot = true;
  }

  return currentSnapshot;
}

export function getPwaInstallServerSnapshot(): PwaInstallSnapshot {
  return SERVER_SNAPSHOT;
}

export function dismissPwaInstall(): void {
  if (typeof window === "undefined") {
    return;
  }

  saveDismissTimestamp(Date.now());
  updateSnapshot();
}

export async function triggerPwaInstall(): Promise<
  "accepted" | "dismissed" | "unavailable"
> {
  if (!deferredPrompt || isPrompting) {
    return "unavailable";
  }

  const promptEvent = deferredPrompt;
  isPrompting = true;
  updateSnapshot();

  try {
    await promptEvent.prompt();
    const choice = await promptEvent.userChoice;
    deferredPrompt = null;

    if (choice.outcome === "accepted") {
      isInstalledThisSession = true;
    } else {
      saveDismissTimestamp(Date.now());
    }

    return choice.outcome;
  } catch {
    deferredPrompt = null;
    return "dismissed";
  } finally {
    isPrompting = false;
    updateSnapshot();
  }
}

import {
  addAlarmListener,
  addLifecycleListeners,
  addRuntimeMessageListener,
  alarmsClear,
  alarmsCreate,
  queryActiveTab,
  sendMessageToTab,
  setBadge,
  storageGet,
  storageRemove,
  storageSet,
} from "./browser-api";
import type {
  DrillBatch,
  DrillSummary,
  EvidenceSubmission,
  ExtensionSettings,
  PendingDrillPayload,
  PublicAuthState,
  RuntimeRequest,
  StoredAuthState,
} from "./types";
import {
  createSessionId,
  DEFAULT_SETTINGS,
  isDomainExcluded,
  isHttpUrl,
  normalizeServerUrl,
} from "./utils";

const ALARM_NAME = "benkyou-drill-tick";
const KEY_SETTINGS = "benkyou_ext_settings";
const KEY_AUTH = "benkyou_ext_auth";
const KEY_SUMMARY = "benkyou_ext_last_summary";
const KEY_PENDING = "benkyou_ext_pending_drill";

async function loadSettings(): Promise<ExtensionSettings> {
  const stored = await storageGet<Record<string, Partial<ExtensionSettings>>>(
    KEY_SETTINGS,
  );
  const raw = stored[KEY_SETTINGS];
  return {
    ...DEFAULT_SETTINGS,
    ...(raw ?? {}),
    excludedDomains: Array.isArray(raw?.excludedDomains)
      ? raw.excludedDomains
      : DEFAULT_SETTINGS.excludedDomains,
  };
}

async function saveSettings(
  patch: Partial<ExtensionSettings>,
): Promise<ExtensionSettings> {
  const current = await loadSettings();
  const merged: ExtensionSettings = {
    ...current,
    ...patch,
    intervalMinutes: Math.max(
      5,
      Math.min(240, Math.round(patch.intervalMinutes ?? current.intervalMinutes)),
    ),
    questionCount: Math.max(
      3,
      Math.min(8, Math.round(patch.questionCount ?? current.questionCount)),
    ),
  };
  await storageSet({ [KEY_SETTINGS]: merged });
  await syncAlarm(merged);
  return merged;
}

async function loadAuth(): Promise<StoredAuthState> {
  const stored = await storageGet<Record<string, StoredAuthState>>(KEY_AUTH);
  return (
    stored[KEY_AUTH] ?? {
      connected: false,
      token: null,
      bypassed: false,
      connectedAt: null,
    }
  );
}

function toPublicAuth(auth: StoredAuthState): PublicAuthState {
  return {
    connected: auth.connected,
    bypassed: auth.bypassed,
    connectedAt: auth.connectedAt,
  };
}

async function syncAlarm(settingsOverride?: ExtensionSettings): Promise<void> {
  const [settings, auth] = await Promise.all([
    settingsOverride ? Promise.resolve(settingsOverride) : loadSettings(),
    loadAuth(),
  ]);

  await alarmsClear(ALARM_NAME);
  if (!auth.connected || !settings.enabled) {
    return;
  }

  alarmsCreate(ALARM_NAME, {
    delayInMinutes: settings.intervalMinutes,
    periodInMinutes: settings.intervalMinutes,
  });
}

function buildAuthHeaders(auth: StoredAuthState): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (auth.token) {
    headers.Authorization = `Bearer ${auth.token}`;
  }
  return headers;
}

async function fetchDrillFromServer(): Promise<{
  ok: boolean;
  batch?: DrillBatch;
  unauthorized?: boolean;
  error?: string;
}> {
  const [settings, auth] = await Promise.all([loadSettings(), loadAuth()]);
  if (!auth.connected) {
    return { ok: false, unauthorized: true, error: "Belum terhubung ke server." };
  }

  const baseUrl = normalizeServerUrl(settings.serverUrl);
  if (!baseUrl) {
    return { ok: false, error: "URL server tidak valid." };
  }

  const url = `${baseUrl}/api/extension/drill?count=${settings.questionCount}&script=${encodeURIComponent(settings.scriptFilter)}`;

  try {
    const response = await fetch(url, {
      method: "GET",
      headers: buildAuthHeaders(auth),
    });

    if (response.status === 401) {
      await storageSet({
        [KEY_AUTH]: {
          connected: false,
          token: null,
          bypassed: false,
          connectedAt: null,
        } satisfies StoredAuthState,
      });
      await alarmsClear(ALARM_NAME);
      await setBadge("!", "#dc2626");
      return {
        ok: false,
        unauthorized: true,
        error: "Sesi berakhir atau dikunci. Silakan hubungkan kembali.",
      };
    }

    const payload = (await response.json().catch(() => ({}))) as {
      ok?: boolean;
      batch?: DrillBatch;
      error?: string;
    };

    if (!response.ok || !payload.ok || !payload.batch) {
      return {
        ok: false,
        error: payload.error ?? "Gagal mengambil soal dari server.",
      };
    }

    await storageSet({ [KEY_SUMMARY]: payload.batch.summary });
    return { ok: true, batch: payload.batch };
  } catch {
    return {
      ok: false,
      error: "Tidak dapat terhubung ke server Benkyoushimasu.",
    };
  }
}

async function showDrillOnActiveTab(
  fromScheduler: boolean,
): Promise<{
  ok: boolean;
  shownInTab?: boolean;
  queuedInBadge?: boolean;
  error?: string;
}> {
  const [settings, auth] = await Promise.all([loadSettings(), loadAuth()]);
  if (!auth.connected) {
    return { ok: false, error: "Belum terhubung ke server." };
  }

  if (
    fromScheduler &&
    settings.snoozedUntil &&
    settings.snoozedUntil > Date.now()
  ) {
    return { ok: true, shownInTab: false };
  }

  if (fromScheduler && settings.snoozedUntil && settings.snoozedUntil <= Date.now()) {
    await saveSettings({ snoozedUntil: null });
  }

  const activeTab = await queryActiveTab();
  if (
    fromScheduler &&
    activeTab?.url &&
    isDomainExcluded(activeTab.url, settings.excludedDomains)
  ) {
    return { ok: true, shownInTab: false };
  }

  const fetched = await fetchDrillFromServer();
  if (!fetched.ok || !fetched.batch || fetched.batch.items.length === 0) {
    return { ok: false, error: fetched.error ?? "Soal latihan belum tersedia." };
  }

  const sessionId = createSessionId();

  if (activeTab?.id && isHttpUrl(activeTab.url)) {
    const delivered = await sendMessageToTab<{ ok?: boolean }>(activeTab.id, {
      type: "SHOW_DRILL_WIDGET",
      sessionId,
      batch: fetched.batch,
    });

    if (delivered.ok) {
      await storageRemove(KEY_PENDING);
      await setBadge("");
      return { ok: true, shownInTab: true };
    }
  }

  // Fallback: queue in pending storage + show badge on extension icon
  const pending: PendingDrillPayload = {
    sessionId,
    batch: fetched.batch,
    createdAt: Date.now(),
  };
  await storageSet({ [KEY_PENDING]: pending });
  await setBadge(String(fetched.batch.items.length));
  return {
    ok: true,
    shownInTab: false,
    queuedInBadge: true,
    error: fromScheduler
      ? undefined
      : "Tab aktif tidak mendukung tampilan melayang (mis. halaman sistem browser). Kuis siap dibuka lewat popup.",
  };
}

async function handleLogin(serverUrl: string, passcode: string) {
  const normalizedUrl = normalizeServerUrl(serverUrl);
  if (!normalizedUrl) {
    return {
      ok: false,
      error: "URL server harus memakai HTTPS (atau http://localhost untuk lokal).",
    };
  }

  try {
    const response = await fetch(`${normalizedUrl}/api/extension/auth`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ passcode }),
    });

    const payload = (await response.json().catch(() => ({}))) as {
      ok?: boolean;
      token?: string | null;
      bypassed?: boolean;
      error?: string;
    };

    if (!response.ok || !payload.ok) {
      return {
        ok: false,
        error: payload.error ?? "Kode akses tidak sesuai atau server menolak.",
      };
    }

    const nextAuth: StoredAuthState = {
      connected: true,
      token: payload.token ?? null,
      bypassed: Boolean(payload.bypassed),
      connectedAt: Date.now(),
    };

    await storageSet({ [KEY_AUTH]: nextAuth });
    const nextSettings = await saveSettings({ serverUrl: normalizedUrl });
    await setBadge("");

    // Prime unlocked summary immediately
    const initial = await fetchDrillFromServer();

    return {
      ok: true,
      auth: toPublicAuth(nextAuth),
      settings: nextSettings,
      lastSummary: initial.batch?.summary ?? null,
    };
  } catch {
    return {
      ok: false,
      error: "Gagal terhubung ke server. Periksa URL dan koneksi internet.",
    };
  }
}

async function handleLogout() {
  const [settings, auth] = await Promise.all([loadSettings(), loadAuth()]);
  const baseUrl = normalizeServerUrl(settings.serverUrl);

  if (baseUrl && auth.token) {
    await fetch(`${baseUrl}/api/extension/logout`, {
      method: "POST",
      headers: buildAuthHeaders(auth),
    }).catch(() => undefined);
  }

  await storageSet({
    [KEY_AUTH]: {
      connected: false,
      token: null,
      bypassed: false,
      connectedAt: null,
    } satisfies StoredAuthState,
  });
  await storageRemove([KEY_PENDING, KEY_SUMMARY]);
  await alarmsClear(ALARM_NAME);
  await setBadge("");

  return { ok: true };
}

async function handleSubmitEvidence(payload: EvidenceSubmission) {
  const [settings, auth] = await Promise.all([loadSettings(), loadAuth()]);
  if (!auth.connected) {
    return { ok: false, persisted: false, error: "Belum terhubung." };
  }

  const baseUrl = normalizeServerUrl(settings.serverUrl);
  if (!baseUrl) {
    return { ok: false, persisted: false, error: "URL server tidak valid." };
  }

  try {
    const response = await fetch(`${baseUrl}/api/extension/evidence`, {
      method: "POST",
      headers: buildAuthHeaders(auth),
      body: JSON.stringify(payload),
    });

    const data = (await response.json().catch(() => ({}))) as {
      ok?: boolean;
      result?: { persisted: boolean; recordedItemsCount: number };
      error?: string;
    };

    if (!response.ok || !data.ok) {
      return {
        ok: false,
        persisted: false,
        error: data.error ?? "Gagal menyimpan bukti latihan.",
      };
    }

    return { ok: true, persisted: true, result: data.result };
  } catch {
    return {
      ok: false,
      persisted: false,
      error: "Koneksi gagal saat menyimpan bukti latihan.",
    };
  }
}

addLifecycleListeners(() => {
  void syncAlarm();
});

addAlarmListener((alarm) => {
  if (alarm.name === ALARM_NAME) {
    void showDrillOnActiveTab(true);
  }
});

addRuntimeMessageListener(async (rawMessage) => {
  const message = rawMessage as RuntimeRequest | null;
  if (!message || typeof message !== "object" || !("type" in message)) {
    return { ok: false, error: "Pesan tidak dikenali." };
  }

  switch (message.type) {
    case "EXT_GET_STATE": {
      const [settings, auth, extras] = await Promise.all([
        loadSettings(),
        loadAuth(),
        storageGet<{
          [KEY_SUMMARY]?: DrillSummary;
          [KEY_PENDING]?: PendingDrillPayload;
        }>([KEY_SUMMARY, KEY_PENDING]),
      ]);
      return {
        ok: true,
        auth: toPublicAuth(auth),
        settings,
        lastSummary: extras[KEY_SUMMARY] ?? null,
        pendingDrill: extras[KEY_PENDING] ?? null,
      };
    }

    case "EXT_LOGIN":
      return handleLogin(message.serverUrl, message.passcode);

    case "EXT_LOGOUT":
      return handleLogout();

    case "EXT_UPDATE_SETTINGS": {
      const next = await saveSettings(message.settings);
      return { ok: true, settings: next };
    }

    case "EXT_SNOOZE": {
      const minutes = Math.max(5, Math.min(480, Math.round(message.minutes)));
      const next = await saveSettings({
        snoozedUntil: Date.now() + minutes * 60_000,
      });
      await setBadge("");
      return { ok: true, settings: next };
    }

    case "EXT_CLEAR_SNOOZE": {
      const next = await saveSettings({ snoozedUntil: null });
      return { ok: true, settings: next };
    }

    case "EXT_CONSUME_PENDING": {
      await storageRemove(KEY_PENDING);
      await setBadge("");
      return { ok: true };
    }

    case "EXT_FETCH_DRILL": {
      const fetched = await fetchDrillFromServer();
      if (!fetched.ok || !fetched.batch) {
        return fetched;
      }
      await storageRemove(KEY_PENDING);
      await setBadge("");
      return {
        ok: true,
        sessionId: createSessionId(),
        batch: fetched.batch,
      };
    }

    case "EXT_SHOW_ON_ACTIVE_TAB":
      return showDrillOnActiveTab(false);

    case "EXT_SUBMIT_EVIDENCE":
      return handleSubmitEvidence(message.payload);

    default:
      return { ok: false, error: "Aksi tidak didukung." };
  }
});

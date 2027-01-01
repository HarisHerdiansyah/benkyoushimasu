export interface ExtTab {
  id?: number;
  url?: string;
  active?: boolean;
}

export interface ExtAlarm {
  name: string;
}

interface ExtStorageArea {
  get(
    keys: string | string[] | Record<string, unknown>,
    callback?: (items: Record<string, unknown>) => void,
  ): Promise<Record<string, unknown>> | void;
  set(
    items: Record<string, unknown>,
    callback?: () => void,
  ): Promise<void> | void;
  remove(keys: string | string[], callback?: () => void): Promise<void> | void;
}

interface ExtRuntime {
  lastError?: { message?: string };
  sendMessage(
    message: unknown,
    callback?: (response: unknown) => void,
  ): Promise<unknown> | void;
  onMessage: {
    addListener(
      callback: (
        message: unknown,
        sender: unknown,
        sendResponse: (response?: unknown) => void,
      ) => boolean | void | Promise<unknown>,
    ): void;
  };
  onInstalled: {
    addListener(callback: () => void): void;
  };
  onStartup: {
    addListener(callback: () => void): void;
  };
}

interface ExtAlarms {
  create(name: string, alarmInfo: { delayInMinutes?: number; periodInMinutes?: number }): void;
  clear(name: string, callback?: (wasCleared: boolean) => void): Promise<boolean> | void;
  onAlarm: {
    addListener(callback: (alarm: ExtAlarm) => void): void;
  };
}

interface ExtTabs {
  query(
    queryInfo: { active?: boolean; lastFocusedWindow?: boolean; currentWindow?: boolean },
    callback?: (tabs: ExtTab[]) => void,
  ): Promise<ExtTab[]> | void;
  sendMessage(
    tabId: number,
    message: unknown,
    callback?: (response: unknown) => void,
  ): Promise<unknown> | void;
}

interface ExtAction {
  setBadgeText(details: { text: string }): Promise<void> | void;
  setBadgeBackgroundColor(details: { color: string }): Promise<void> | void;
}

interface BrowserNamespace {
  storage?: { local: ExtStorageArea };
  runtime?: ExtRuntime;
  alarms?: ExtAlarms;
  tabs?: ExtTabs;
  action?: ExtAction;
}

function getApi(): BrowserNamespace {
  const g = globalThis as unknown as {
    browser?: BrowserNamespace;
    chrome?: BrowserNamespace;
  };
  return g.browser ?? g.chrome ?? {};
}

export async function storageGet<T = Record<string, unknown>>(
  keys: string | string[],
): Promise<T> {
  const api = getApi();
  const local = api.storage?.local;
  if (!local) return {} as T;

  return new Promise<T>((resolve) => {
    try {
      const maybePromise = local.get(keys, (items) => {
        resolve((items ?? {}) as T);
      });
      if (maybePromise && typeof (maybePromise as Promise<unknown>).then === "function") {
        (maybePromise as Promise<Record<string, unknown>>)
          .then((items) => resolve((items ?? {}) as T))
          .catch(() => resolve({} as T));
      }
    } catch {
      resolve({} as T);
    }
  });
}

export async function storageSet(items: Record<string, unknown>): Promise<void> {
  const api = getApi();
  const local = api.storage?.local;
  if (!local) return;

  return new Promise<void>((resolve) => {
    try {
      const maybePromise = local.set(items, () => resolve());
      if (maybePromise && typeof (maybePromise as Promise<unknown>).then === "function") {
        (maybePromise as Promise<void>).then(() => resolve()).catch(() => resolve());
      }
    } catch {
      resolve();
    }
  });
}

export async function storageRemove(keys: string | string[]): Promise<void> {
  const api = getApi();
  const local = api.storage?.local;
  if (!local) return;

  return new Promise<void>((resolve) => {
    try {
      const maybePromise = local.remove(keys, () => resolve());
      if (maybePromise && typeof (maybePromise as Promise<unknown>).then === "function") {
        (maybePromise as Promise<void>).then(() => resolve()).catch(() => resolve());
      }
    } catch {
      resolve();
    }
  });
}

export async function alarmsClear(name: string): Promise<void> {
  const api = getApi();
  const alarms = api.alarms;
  if (!alarms) return;

  return new Promise<void>((resolve) => {
    try {
      const maybePromise = alarms.clear(name, () => resolve());
      if (maybePromise && typeof (maybePromise as Promise<unknown>).then === "function") {
        (maybePromise as Promise<boolean>).then(() => resolve()).catch(() => resolve());
      }
    } catch {
      resolve();
    }
  });
}

export function alarmsCreate(
  name: string,
  info: { delayInMinutes?: number; periodInMinutes?: number },
): void {
  const api = getApi();
  api.alarms?.create(name, info);
}

export function addAlarmListener(listener: (alarm: ExtAlarm) => void): void {
  const api = getApi();
  api.alarms?.onAlarm.addListener(listener);
}

export async function queryActiveTab(): Promise<ExtTab | null> {
  const api = getApi();
  const tabs = api.tabs;
  if (!tabs) return null;

  return new Promise<ExtTab | null>((resolve) => {
    try {
      const maybePromise = tabs.query(
        { active: true, lastFocusedWindow: true },
        (result) => resolve(result?.[0] ?? null),
      );
      if (maybePromise && typeof (maybePromise as Promise<unknown>).then === "function") {
        (maybePromise as Promise<ExtTab[]>)
          .then((result) => resolve(result?.[0] ?? null))
          .catch(() => resolve(null));
      }
    } catch {
      resolve(null);
    }
  });
}

export async function sendMessageToTab<T = unknown>(
  tabId: number,
  message: unknown,
): Promise<{ ok: boolean; response?: T }> {
  const api = getApi();
  const tabs = api.tabs;
  if (!tabs) return { ok: false };

  return new Promise((resolve) => {
    try {
      const maybePromise = tabs.sendMessage(tabId, message, (response) => {
        if (api.runtime?.lastError) {
          resolve({ ok: false });
          return;
        }
        resolve({ ok: true, response: response as T });
      });
      if (maybePromise && typeof (maybePromise as Promise<unknown>).then === "function") {
        (maybePromise as Promise<unknown>)
          .then((response) => resolve({ ok: true, response: response as T }))
          .catch(() => resolve({ ok: false }));
      }
    } catch {
      resolve({ ok: false });
    }
  });
}

export async function sendRuntimeMessage<T = unknown>(
  message: unknown,
): Promise<T> {
  const api = getApi();
  const runtime = api.runtime;
  if (!runtime) {
    throw new Error("Runtime API tidak tersedia.");
  }

  return new Promise<T>((resolve, reject) => {
    try {
      const maybePromise = runtime.sendMessage(message, (response) => {
        if (runtime.lastError) {
          reject(new Error(runtime.lastError.message ?? "Gagal mengirim pesan."));
          return;
        }
        resolve(response as T);
      });
      if (maybePromise && typeof (maybePromise as Promise<unknown>).then === "function") {
        (maybePromise as Promise<T>).then(resolve).catch(reject);
      }
    } catch (error) {
      reject(error);
    }
  });
}

export function addRuntimeMessageListener(
  handler: (message: unknown) => Promise<unknown>,
): void {
  const api = getApi();
  api.runtime?.onMessage.addListener((message, _sender, sendResponse) => {
    handler(message)
      .then((result) => sendResponse(result))
      .catch((err) =>
        sendResponse({
          ok: false,
          error: err instanceof Error ? err.message : "Terjadi kesalahan internal.",
        }),
      );
    return true;
  });
}

export function addLifecycleListeners(onBoot: () => void): void {
  const api = getApi();
  api.runtime?.onInstalled.addListener(onBoot);
  api.runtime?.onStartup.addListener(onBoot);
}

export async function setBadge(text: string, color = "#ea580c"): Promise<void> {
  const api = getApi();
  const action = api.action;
  if (!action) return;
  try {
    await action.setBadgeText({ text });
    if (text) {
      await action.setBadgeBackgroundColor({ color });
    }
  } catch {
    // Abaikan jika browser membatasi badge.
  }
}

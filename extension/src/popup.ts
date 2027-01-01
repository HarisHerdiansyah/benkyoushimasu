import { sendRuntimeMessage } from "./browser-api";
import type {
  DrillBatch,
  DrillSummary,
  ExtensionSettings,
  PendingDrillPayload,
  PublicAuthState,
  ScriptFilter,
} from "./types";
import { DEFAULT_SETTINGS, escapeHtml, normalizeRomaji } from "./utils";

interface PopupState {
  loading: boolean;
  auth: PublicAuthState;
  settings: ExtensionSettings;
  lastSummary: DrillSummary | null;
  pendingDrill: PendingDrillPayload | null;
  activeTab: "drill" | "settings";
  statusMessage: { kind: "ok" | "err"; text: string } | null;
  busy: boolean;
  // Active inline quiz inside popup
  quiz: {
    sessionId: string;
    batch: DrillBatch;
    index: number;
    correctCount: number;
    savedCount: number;
    revealedCount: number;
    answered: boolean;
    isCorrect: boolean;
    givenAnswer: string;
    startedAt: number;
  } | null;
}

const state: PopupState = {
  loading: true,
  auth: { connected: false, bypassed: false, connectedAt: null },
  settings: { ...DEFAULT_SETTINGS },
  lastSummary: null,
  pendingDrill: null,
  activeTab: "drill",
  statusMessage: null,
  busy: false,
  quiz: null,
};

const appEl = document.getElementById("app") as HTMLDivElement;

function formatSnoozeRemaining(snoozedUntil: number | null): string | null {
  if (!snoozedUntil || snoozedUntil <= Date.now()) return null;
  const mins = Math.max(1, Math.ceil((snoozedUntil - Date.now()) / 60_000));
  return `${mins} menit lagi`;
}

function startQuiz(sessionId: string, batch: DrillBatch): void {
  state.quiz = {
    sessionId,
    batch,
    index: 0,
    correctCount: 0,
    savedCount: 0,
    revealedCount: 0,
    answered: false,
    isCorrect: false,
    givenAnswer: "",
    startedAt: performance.now(),
  };
  state.lastSummary = batch.summary;
  state.pendingDrill = null;
  state.statusMessage = null;
  render();
}

async function fetchAndStartQuiz(): Promise<void> {
  if (state.busy) return;
  state.busy = true;
  state.statusMessage = null;
  render();
  try {
    const res = await sendRuntimeMessage<{
      ok: boolean;
      sessionId?: string;
      batch?: DrillBatch;
      unauthorized?: boolean;
      error?: string;
    }>({ type: "EXT_FETCH_DRILL" });

    if (!res.ok || !res.batch || !res.sessionId) {
      if (res.unauthorized) {
        state.auth.connected = false;
      }
      state.statusMessage = {
        kind: "err",
        text: res.error ?? "Gagal memuat soal latihan.",
      };
      return;
    }

    startQuiz(res.sessionId, res.batch);
  } catch (err) {
    state.statusMessage = {
      kind: "err",
      text: err instanceof Error ? err.message : "Terjadi kesalahan.",
    };
  } finally {
    state.busy = false;
    render();
  }
}

function renderLoginView(): void {
  appEl.innerHTML = `
    <div class="header">
      <div class="brand">
        <span class="mark">あ</span>
        <div>
          <p class="brand-title">Benkyoushimasu</p>
          <p class="brand-sub">Latihan Baca Cepat · MV3</p>
        </div>
      </div>
    </div>
    <main class="main">
      <div class="card">
        <p style="margin:0;font-weight:700;font-size:14px;">Hubungkan ke Akun Anda</p>
        <p class="muted">Masukkan alamat aplikasi Benkyoushimasu dan kode akses agar soal mengikuti progres belajar terkini.</p>
        ${
          state.statusMessage
            ? `<div class="alert ${state.statusMessage.kind}">${escapeHtml(state.statusMessage.text)}</div>`
            : ""
        }
        <form id="login-form" style="display:flex;flex-direction:column;gap:10px;">
          <div class="field">
            <label class="label" for="server-url">URL Server</label>
            <input id="server-url" class="input mono" type="url" required value="${escapeHtml(state.settings.serverUrl)}" placeholder="https://benkyoushimasu.vercel.app" />
          </div>
          <div class="field">
            <label class="label" for="passcode">Kode Akses (Passcode)</label>
            <input id="passcode" class="input" type="password" autocomplete="current-password" placeholder="Masukkan kode akses..." />
          </div>
          <button type="submit" class="btn" ${state.busy ? "disabled" : ""}>
            ${state.busy ? "Menghubungkan..." : "Hubungkan"}
          </button>
        </form>
      </div>
    </main>
  `;

  const form = document.getElementById("login-form") as HTMLFormElement | null;
  form?.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (state.busy) return;

    const urlInput = document.getElementById("server-url") as HTMLInputElement;
    const passInput = document.getElementById("passcode") as HTMLInputElement;

    state.busy = true;
    state.statusMessage = null;
    render();

    try {
      const res = await sendRuntimeMessage<{
        ok: boolean;
        auth?: PublicAuthState;
        settings?: ExtensionSettings;
        lastSummary?: DrillSummary | null;
        error?: string;
      }>({
        type: "EXT_LOGIN",
        serverUrl: urlInput.value.trim(),
        passcode: passInput.value,
      });

      if (!res.ok || !res.auth) {
        state.statusMessage = {
          kind: "err",
          text: res.error ?? "Gagal menghubungkan ke server.",
        };
      } else {
        state.auth = res.auth;
        if (res.settings) state.settings = res.settings;
        state.lastSummary = res.lastSummary ?? null;
        state.statusMessage = { kind: "ok", text: "Berhasil terhubung." };
      }
    } catch (err) {
      state.statusMessage = {
        kind: "err",
        text: err instanceof Error ? err.message : "Gagal terhubung.",
      };
    } finally {
      state.busy = false;
      render();
    }
  });
}

function renderQuizView(): void {
  const quiz = state.quiz;
  if (!quiz) return;

  const items = quiz.batch.items;
  const isDone = quiz.index >= items.length;

  if (isDone) {
    appEl.innerHTML = `
      <div class="header">
        <div class="brand">
          <span class="mark">あ</span>
          <div>
            <p class="brand-title">Ringkasan Sesi</p>
            <p class="brand-sub">${items.length} soal selesai</p>
          </div>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" id="back-home">Tutup</button>
      </div>
      <main class="main">
        <div class="card" style="text-align:center;">
          <p class="score-big">${quiz.correctCount} / ${items.length}</p>
          <p class="muted">Bukti latihan disinkronkan ke progres & riwayat Anda (${quiz.savedCount} tersimpan).</p>
          <div class="grid-2" style="margin-top:6px;">
            <button type="button" class="btn btn-secondary" id="back-home-2">Kembali</button>
            <button type="button" class="btn" id="quiz-again" ${state.busy ? "disabled" : ""}>
              ${state.busy ? "Memuat..." : "Latih Lagi"}
            </button>
          </div>
        </div>
      </main>
    `;

    const close = () => {
      state.quiz = null;
      render();
    };
    document.getElementById("back-home")?.addEventListener("click", close);
    document.getElementById("back-home-2")?.addEventListener("click", close);
    document.getElementById("quiz-again")?.addEventListener("click", () => {
      void fetchAndStartQuiz();
    });
    return;
  }

  const current = items[quiz.index];
  const hintChips = current.segments
    .map((seg, i) => {
      const revealed = quiz.answered || i < quiz.revealedCount;
      return `<span class="hint-chip mono ${revealed ? "revealed" : ""}">${
        revealed ? `${escapeHtml(seg.char)}=${escapeHtml(seg.romaji)}` : "·"
      }</span>`;
    })
    .join("");
  const breakdown = current.segments
    .map((seg) => `${seg.char}(${seg.romaji})`)
    .join(" · ");

  appEl.innerHTML = `
    <div class="header">
      <div class="brand">
        <span class="mark">あ</span>
        <div>
          <p class="brand-title">Latihan Baca Cepat</p>
          <p class="brand-sub mono">${quiz.index + 1} / ${items.length}</p>
        </div>
      </div>
      <button type="button" class="btn btn-secondary btn-sm" id="quit-quiz">Selesai</button>
    </div>
    <main class="main">
      <div class="card">
        <div class="row">
          <span class="badge ${current.source === "vocab" ? "badge-vocab" : ""}">
            ${current.source === "vocab" ? "Kosakata" : "Latihan Baca"}
          </span>
          <span class="muted mono">${current.moraCount} mora</span>
        </div>

        <div class="stage">
          <p class="kana">${escapeHtml(current.kana)}</p>
          <div class="hint-row">${hintChips}</div>
        </div>

        ${
          !quiz.answered
            ? `
          <form id="quiz-form" class="inline-form">
            <input
              id="quiz-input"
              class="input mono"
              type="text"
              placeholder="Ketik romaji..."
              autocomplete="off"
              autocapitalize="none"
              spellcheck="false"
              value="${escapeHtml(quiz.givenAnswer)}"
            />
            <button type="submit" class="btn">Periksa</button>
          </form>
          <div class="row">
            <button type="button" class="link-btn" id="quiz-hint">
              ${quiz.revealedCount < current.segments.length ? "Intip 1 huruf" : "Semua huruf terbuka"}
            </button>
            <span class="muted mono">Enter</span>
          </div>
        `
            : `
          <div class="alert ${quiz.isCorrect ? "ok" : "err"}">
            <p style="margin:0 0 4px;font-weight:700;">
              ${
                quiz.isCorrect
                  ? `Benar! (${escapeHtml(current.displayRomaji)})`
                  : `Kurang tepat — jawaban: ${escapeHtml(current.displayRomaji)}`
              }
            </p>
            ${
              current.meaningId
                ? `<p style="margin:0 0 4px;">Arti: <strong>${escapeHtml(current.meaningId)}</strong></p>`
                : ""
            }
            <p class="mono" style="margin:0;font-size:11px;">${escapeHtml(breakdown)}</p>
          </div>
          <button type="button" class="btn" id="quiz-next">
            ${quiz.index + 1 >= items.length ? "Lihat Ringkasan" : "Soal Berikutnya →"}
          </button>
        `
        }
      </div>
    </main>
  `;

  document.getElementById("quit-quiz")?.addEventListener("click", () => {
    state.quiz = null;
    render();
  });

  if (!quiz.answered) {
    const input = document.getElementById("quiz-input") as HTMLInputElement | null;
    const form = document.getElementById("quiz-form") as HTMLFormElement | null;
    input?.focus();

    document.getElementById("quiz-hint")?.addEventListener("click", () => {
      if (quiz.revealedCount < current.segments.length) {
        quiz.givenAnswer = input?.value ?? "";
        quiz.revealedCount += 1;
        render();
      }
    });

    form?.addEventListener("submit", (event) => {
      event.preventDefault();
      const normalized = normalizeRomaji(input?.value ?? "");
      if (!normalized) return;

      const isCorrect = current.acceptedAnswers.includes(normalized);
      const responseTimeMs = Math.max(
        0,
        Math.round(performance.now() - quiz.startedAt),
      );

      quiz.answered = true;
      quiz.isCorrect = isCorrect;
      quiz.givenAnswer = normalized;
      if (isCorrect) quiz.correctCount += 1;

      void sendRuntimeMessage<{ ok?: boolean; persisted?: boolean }>({
        type: "EXT_SUBMIT_EVIDENCE",
        payload: {
          sessionId: quiz.sessionId,
          source: current.source,
          vocabId: current.vocabId,
          kanaItemIds: current.kanaItemIds,
          isCorrect,
          supportLevel: quiz.revealedCount > 0 ? "hint" : "none",
          expectedAnswer: current.displayRomaji,
          givenAnswer: normalized,
          responseTimeMs,
        },
      })
        .then((res) => {
          if (res?.ok && res?.persisted) {
            quiz.savedCount += 1;
          }
        })
        .catch(() => undefined);

      render();
    });
  } else {
    const nextBtn = document.getElementById("quiz-next") as HTMLButtonElement | null;
    nextBtn?.addEventListener("click", () => {
      quiz.index += 1;
      quiz.answered = false;
      quiz.isCorrect = false;
      quiz.givenAnswer = "";
      quiz.revealedCount = 0;
      quiz.startedAt = performance.now();
      render();
    });
    nextBtn?.focus();
  }
}

function renderConnectedView(): void {
  const snoozeText = formatSnoozeRemaining(state.settings.snoozedUntil);
  const summary = state.lastSummary;

  appEl.innerHTML = `
    <div class="header">
      <div class="brand">
        <span class="mark">あ</span>
        <div>
          <p class="brand-title">Benkyoushimasu</p>
          <p class="brand-sub">Terhubung · ${state.settings.enabled ? `Tiap ${state.settings.intervalMinutes}m` : "Jadwal mati"}</p>
        </div>
      </div>
    </div>

    <div class="tabs">
      <button type="button" class="tab-btn ${state.activeTab === "drill" ? "active" : ""}" data-tab="drill">Latihan</button>
      <button type="button" class="tab-btn ${state.activeTab === "settings" ? "active" : ""}" data-tab="settings">Jadwal & Pengaturan</button>
    </div>

    <main class="main">
      ${
        state.statusMessage
          ? `<div class="alert ${state.statusMessage.kind}">${escapeHtml(state.statusMessage.text)}</div>`
          : ""
      }

      ${
        state.activeTab === "drill"
          ? `
        <div class="card">
          <div class="stat-grid">
            <div class="stat-box">
              <p class="stat-val">${summary ? summary.unlockedHiraganaCount : "–"}</p>
              <p class="stat-label">Hiragana</p>
            </div>
            <div class="stat-box">
              <p class="stat-val">${summary ? summary.unlockedKatakanaCount : "–"}</p>
              <p class="stat-label">Katakana</p>
            </div>
            <div class="stat-box">
              <p class="stat-val">${summary ? summary.completedUnitsCount : "–"}</p>
              <p class="stat-label">Unit Selesai</p>
            </div>
          </div>

          ${
            summary?.fallbackStarterUsed
              ? `<p class="muted">Belum ada unit selesai — menggunakan 5 vokal dasar (あいうえお) untuk pemanasan.</p>`
              : `<p class="muted">Soal (3–6 mora) disusun otomatis dari huruf yang sudah Anda buka di Benkyoushimasu.</p>`
          }

          ${
            state.pendingDrill
              ? `<button type="button" class="btn" id="open-pending">Buka Kuis Terjadwal (${state.pendingDrill.batch.items.length} Soal)</button>`
              : `<button type="button" class="btn" id="start-popup-quiz" ${state.busy ? "disabled" : ""}>${
                  state.busy ? "Memuat Soal..." : `Mulai Kuis Sekarang (${state.settings.questionCount} Soal)`
                }</button>`
          }

          <button type="button" class="btn btn-secondary" id="show-in-tab" ${state.busy ? "disabled" : ""}>
            Munculkan Kartu di Tab Aktif
          </button>
        </div>

        <div class="card">
          <div class="row">
            <div>
              <p style="margin:0;font-weight:600;">Status Pengingat</p>
              <p class="muted">${
                snoozeText
                  ? `Ditunda (${snoozeText})`
                  : state.settings.enabled
                    ? `Aktif setiap ${state.settings.intervalMinutes} menit`
                    : "Jadwal otomatis nonaktif"
              }</p>
            </div>
            ${
              snoozeText
                ? `<button type="button" class="btn btn-secondary btn-sm" id="clear-snooze">Aktifkan</button>`
                : `<button type="button" class="btn btn-secondary btn-sm" id="quick-snooze">Tunda 30m</button>`
            }
          </div>
        </div>
      `
          : `
        <form id="settings-form" class="card">
          <label class="toggle-row">
            <span style="font-weight:600;">Aktifkan jadwal otomatis</span>
            <input id="opt-enabled" type="checkbox" ${state.settings.enabled ? "checked" : ""} />
          </label>

          <div class="grid-2">
            <div class="field">
              <label class="label" for="opt-interval">Interval Muncul</label>
              <select id="opt-interval" class="select">
                ${[15, 30, 45, 60, 90]
                  .map(
                    (m) =>
                      `<option value="${m}" ${state.settings.intervalMinutes === m ? "selected" : ""}>Tiap ${m} menit</option>`,
                  )
                  .join("")}
              </select>
            </div>

            <div class="field">
              <label class="label" for="opt-count">Jumlah Soal</label>
              <select id="opt-count" class="select">
                ${[4, 5]
                  .map(
                    (c) =>
                      `<option value="${c}" ${state.settings.questionCount === c ? "selected" : ""}>${c} soal</option>`,
                  )
                  .join("")}
              </select>
            </div>
          </div>

          <div class="field">
            <label class="label" for="opt-script">Jenis Huruf</label>
            <select id="opt-script" class="select">
              <option value="mixed" ${state.settings.scriptFilter === "mixed" ? "selected" : ""}>Campuran (Hiragana + Katakana)</option>
              <option value="hiragana" ${state.settings.scriptFilter === "hiragana" ? "selected" : ""}>Hiragana saja</option>
              <option value="katakana" ${state.settings.scriptFilter === "katakana" ? "selected" : ""}>Katakana saja</option>
            </select>
          </div>

          <div class="field">
            <label class="label" for="opt-excluded">Situs Pengecualian (1 domain per baris)</label>
            <textarea id="opt-excluded" class="textarea mono" placeholder="meet.google.com&#10;zoom.us">${escapeHtml(state.settings.excludedDomains.join("\n"))}</textarea>
          </div>

          <button type="submit" class="btn" ${state.busy ? "disabled" : ""}>Simpan Pengaturan</button>
        </form>

        <div class="card">
          <p class="muted mono" style="word-break:break-all;">Server: ${escapeHtml(state.settings.serverUrl)}</p>
          <button type="button" class="btn btn-danger" id="logout-btn" ${state.busy ? "disabled" : ""}>Putuskan Koneksi</button>
        </div>
      `
      }
    </main>
  `;

  appEl.querySelectorAll<HTMLButtonElement>("[data-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.activeTab = btn.dataset.tab === "settings" ? "settings" : "drill";
      state.statusMessage = null;
      render();
    });
  });

  if (state.activeTab === "drill") {
    document.getElementById("open-pending")?.addEventListener("click", async () => {
      if (!state.pendingDrill) return;
      const pending = state.pendingDrill;
      await sendRuntimeMessage({ type: "EXT_CONSUME_PENDING" });
      startQuiz(pending.sessionId, pending.batch);
    });

    document.getElementById("start-popup-quiz")?.addEventListener("click", () => {
      void fetchAndStartQuiz();
    });

    document.getElementById("show-in-tab")?.addEventListener("click", async () => {
      if (state.busy) return;
      state.busy = true;
      state.statusMessage = null;
      render();
      try {
        const res = await sendRuntimeMessage<{
          ok: boolean;
          shownInTab?: boolean;
          error?: string;
        }>({ type: "EXT_SHOW_ON_ACTIVE_TAB" });
        if (res.ok && res.shownInTab) {
          window.close();
          return;
        }
        state.statusMessage = {
          kind: res.ok ? "ok" : "err",
          text:
            res.error ??
            "Kartu tidak bisa ditampilkan di tab ini. Mulai kuis langsung di popup saja.",
        };
      } finally {
        state.busy = false;
        render();
      }
    });

    document.getElementById("quick-snooze")?.addEventListener("click", async () => {
      const res = await sendRuntimeMessage<{
        ok: boolean;
        settings?: ExtensionSettings;
      }>({ type: "EXT_SNOOZE", minutes: 30 });
      if (res.ok && res.settings) {
        state.settings = res.settings;
        state.statusMessage = { kind: "ok", text: "Jadwal ditunda 30 menit." };
        render();
      }
    });

    document.getElementById("clear-snooze")?.addEventListener("click", async () => {
      const res = await sendRuntimeMessage<{
        ok: boolean;
        settings?: ExtensionSettings;
      }>({ type: "EXT_CLEAR_SNOOZE" });
      if (res.ok && res.settings) {
        state.settings = res.settings;
        state.statusMessage = { kind: "ok", text: "Jadwal aktif kembali." };
        render();
      }
    });
  } else {
    document
      .getElementById("settings-form")
      ?.addEventListener("submit", async (event) => {
        event.preventDefault();
        const enabled = (document.getElementById("opt-enabled") as HTMLInputElement).checked;
        const intervalMinutes = Number(
          (document.getElementById("opt-interval") as HTMLSelectElement).value,
        );
        const questionCount = Number(
          (document.getElementById("opt-count") as HTMLSelectElement).value,
        );
        const scriptFilter = (
          document.getElementById("opt-script") as HTMLSelectElement
        ).value as ScriptFilter;
        const excludedDomains = (
          document.getElementById("opt-excluded") as HTMLTextAreaElement
        ).value
          .split(/\r?\n/)
          .map((line) => line.trim())
          .filter(Boolean);

        const res = await sendRuntimeMessage<{
          ok: boolean;
          settings?: ExtensionSettings;
        }>({
          type: "EXT_UPDATE_SETTINGS",
          settings: {
            enabled,
            intervalMinutes,
            questionCount,
            scriptFilter,
            excludedDomains,
          },
        });
        if (res.ok && res.settings) {
          state.settings = res.settings;
          state.statusMessage = { kind: "ok", text: "Pengaturan disimpan." };
          render();
        }
      });

    document.getElementById("logout-btn")?.addEventListener("click", async () => {
      state.busy = true;
      render();
      try {
        await sendRuntimeMessage({ type: "EXT_LOGOUT" });
        state.auth = { connected: false, bypassed: false, connectedAt: null };
        state.lastSummary = null;
        state.pendingDrill = null;
        state.quiz = null;
        state.statusMessage = { kind: "ok", text: "Koneksi diputus." };
      } finally {
        state.busy = false;
        render();
      }
    });
  }
}

function render(): void {
  if (state.loading) {
    appEl.innerHTML = `<main class="main"><p class="muted">Memuat...</p></main>`;
    return;
  }
  if (!state.auth.connected) {
    renderLoginView();
    return;
  }
  if (state.quiz) {
    renderQuizView();
    return;
  }
  renderConnectedView();
}

async function init(): Promise<void> {
  render();
  try {
    const res = await sendRuntimeMessage<{
      ok: boolean;
      auth?: PublicAuthState;
      settings?: ExtensionSettings;
      lastSummary?: DrillSummary | null;
      pendingDrill?: PendingDrillPayload | null;
    }>({ type: "EXT_GET_STATE" });

    if (res.ok) {
      if (res.auth) state.auth = res.auth;
      if (res.settings) state.settings = res.settings;
      state.lastSummary = res.lastSummary ?? null;
      state.pendingDrill = res.pendingDrill ?? null;
    }
  } finally {
    state.loading = false;
    render();
  }
}

void init();

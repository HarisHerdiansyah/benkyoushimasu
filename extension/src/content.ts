import {
  addRuntimeMessageListener,
  sendRuntimeMessage,
} from "./browser-api";
import type { DrillBatch, DrillItem, RuntimeRequest } from "./types";
import { escapeHtml, normalizeRomaji } from "./utils";

const HOST_ID = "benkyoushimasu-drill-host";

const WIDGET_CSS = `
:host {
  all: initial;
}
*, *::before, *::after {
  box-sizing: border-box;
}
.bk-wrap {
  position: fixed;
  right: 20px;
  bottom: 20px;
  z-index: 2147483647;
  width: min(360px, calc(100vw - 24px));
  font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  color: #1c1917;
  --bk-bg: #ffffff;
  --bk-surface: #f8f7f4;
  --bk-border: #e7e5e4;
  --bk-muted: #78716c;
  --bk-primary: #ea580c;
  --bk-primary-hover: #c2410c;
  --bk-ok-bg: #ecfdf5;
  --bk-ok-border: #6ee7b7;
  --bk-ok-text: #065f46;
  --bk-err-bg: #fef2f2;
  --bk-err-border: #fca5a5;
  --bk-err-text: #991b1b;
  animation: bk-slide-up 220ms cubic-bezier(0.16, 1, 0.3, 1);
}
@media (prefers-color-scheme: dark) {
  .bk-wrap {
    color: #f5f5f4;
    --bk-bg: #1c1917;
    --bk-surface: #292524;
    --bk-border: #44403c;
    --bk-muted: #a8a29e;
    --bk-ok-bg: rgba(16, 185, 129, 0.14);
    --bk-ok-border: rgba(52, 211, 153, 0.45);
    --bk-ok-text: #6ee7b7;
    --bk-err-bg: rgba(239, 68, 68, 0.14);
    --bk-err-border: rgba(248, 113, 113, 0.45);
    --bk-err-text: #fca5a5;
  }
}
@keyframes bk-slide-up {
  from { opacity: 0; transform: translateY(14px) scale(0.98); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}
.bk-card {
  background: var(--bk-bg);
  border: 1px solid var(--bk-border);
  border-radius: 16px;
  box-shadow: 0 18px 40px rgba(0, 0, 0, 0.18);
  overflow: hidden;
}
.bk-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 12px 14px;
  border-bottom: 1px solid var(--bk-border);
  background: var(--bk-surface);
}
.bk-brand {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.bk-mark {
  width: 26px;
  height: 26px;
  border-radius: 8px;
  background: var(--bk-primary);
  color: #ffffff;
  font-weight: 700;
  font-size: 14px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.bk-title {
  font-size: 13px;
  font-weight: 700;
  margin: 0;
}
.bk-step {
  font-size: 11px;
  color: var(--bk-muted);
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}
.bk-header-actions {
  display: flex;
  align-items: center;
  gap: 4px;
}
.bk-icon-btn {
  border: 1px solid transparent;
  background: transparent;
  color: var(--bk-muted);
  font-size: 11px;
  font-weight: 600;
  padding: 4px 8px;
  border-radius: 7px;
  cursor: pointer;
}
.bk-icon-btn:hover {
  background: var(--bk-border);
  color: inherit;
}
.bk-progress {
  height: 3px;
  background: var(--bk-border);
}
.bk-progress-fill {
  height: 100%;
  background: var(--bk-primary);
  transition: width 220ms ease;
}
.bk-body {
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.bk-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.bk-badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  border: 1px solid var(--bk-border);
  background: var(--bk-surface);
}
.bk-badge-vocab {
  border-color: rgba(234, 88, 12, 0.35);
  color: var(--bk-primary);
}
.bk-mora {
  font-size: 11px;
  color: var(--bk-muted);
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}
.bk-stage {
  background: var(--bk-surface);
  border: 1px solid var(--bk-border);
  border-radius: 12px;
  padding: 18px 12px;
  text-align: center;
}
.bk-kana {
  font-size: 32px;
  font-weight: 700;
  letter-spacing: 0.04em;
  line-height: 1.25;
  margin: 0;
  word-break: keep-all;
}
.bk-hint-row {
  margin-top: 8px;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 4px;
  min-height: 20px;
}
.bk-hint-chip {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
  padding: 1px 6px;
  border-radius: 6px;
  background: var(--bk-bg);
  border: 1px solid var(--bk-border);
  color: var(--bk-muted);
}
.bk-hint-chip.revealed {
  color: var(--bk-primary);
  border-color: rgba(234, 88, 12, 0.45);
}
.bk-form {
  display: flex;
  gap: 8px;
}
.bk-input {
  flex: 1;
  min-width: 0;
  height: 38px;
  padding: 0 12px;
  border-radius: 9px;
  border: 1px solid var(--bk-border);
  background: var(--bk-bg);
  color: inherit;
  font-size: 14px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  outline: none;
}
.bk-input:focus {
  border-color: var(--bk-primary);
  box-shadow: 0 0 0 3px rgba(234, 88, 12, 0.18);
}
.bk-btn {
  height: 38px;
  padding: 0 14px;
  border-radius: 9px;
  border: 0;
  background: var(--bk-primary);
  color: #ffffff;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
}
.bk-btn:hover:not(:disabled) {
  background: var(--bk-primary-hover);
}
.bk-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.bk-btn-secondary {
  background: var(--bk-surface);
  color: inherit;
  border: 1px solid var(--bk-border);
}
.bk-btn-secondary:hover:not(:disabled) {
  background: var(--bk-border);
}
.bk-tools {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.bk-link-btn {
  border: 0;
  background: transparent;
  padding: 2px 0;
  font-size: 12px;
  color: var(--bk-muted);
  cursor: pointer;
}
.bk-link-btn:hover {
  color: var(--bk-primary);
}
.bk-feedback {
  border-radius: 10px;
  padding: 10px 12px;
  border: 1px solid var(--bk-border);
  font-size: 12px;
  line-height: 1.5;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.bk-feedback.ok {
  background: var(--bk-ok-bg);
  border-color: var(--bk-ok-border);
  color: var(--bk-ok-text);
}
.bk-feedback.err {
  background: var(--bk-err-bg);
  border-color: var(--bk-err-border);
  color: var(--bk-err-text);
}
.bk-feedback-title {
  font-weight: 700;
  font-size: 13px;
  margin: 0;
}
.bk-meaning {
  color: inherit;
  margin: 0;
}
.bk-breakdown {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
  opacity: 0.9;
}
.bk-summary {
  text-align: center;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 8px 0;
}
.bk-score {
  font-size: 28px;
  font-weight: 800;
  color: var(--bk-primary);
  margin: 0;
}
.bk-sub {
  font-size: 12px;
  color: var(--bk-muted);
  margin: 0;
  line-height: 1.5;
}
.bk-actions-row {
  display: flex;
  gap: 8px;
  margin-top: 4px;
}
.bk-actions-row .bk-btn {
  flex: 1;
}
`;

interface WidgetSessionState {
  sessionId: string;
  batch: DrillBatch;
  index: number;
  correctCount: number;
  revealedCount: number;
  answered: boolean;
  isCorrect: boolean;
  givenAnswer: string;
  startedAt: number;
  savedCount: number;
  loadingMore: boolean;
}

let activeHost: HTMLDivElement | null = null;

function unmountWidget(): void {
  if (activeHost) {
    activeHost.remove();
    activeHost = null;
  }
}

function mountDrillWidget(sessionId: string, batch: DrillBatch): void {
  unmountWidget();

  const host = document.createElement("div");
  host.id = HOST_ID;
  const shadow = host.attachShadow({ mode: "open" });

  const styleEl = document.createElement("style");
  styleEl.textContent = WIDGET_CSS;
  shadow.appendChild(styleEl);

  const root = document.createElement("div");
  root.className = "bk-wrap";
  // Prevent site shortcuts (YouTube, X, Gmail) while typing inside widget
  for (const eventName of ["keydown", "keyup", "keypress"] as const) {
    root.addEventListener(eventName, (event) => {
      event.stopPropagation();
    });
  }
  shadow.appendChild(root);

  const state: WidgetSessionState = {
    sessionId,
    batch,
    index: 0,
    correctCount: 0,
    revealedCount: 0,
    answered: false,
    isCorrect: false,
    givenAnswer: "",
    startedAt: performance.now(),
    savedCount: 0,
    loadingMore: false,
  };

  const render = () => {
    const items = state.batch.items;
    const isFinished = state.index >= items.length;
    const progressPct = isFinished
      ? 100
      : Math.round((state.index / Math.max(1, items.length)) * 100);

    if (isFinished) {
      root.innerHTML = `
        <div class="bk-card" role="dialog" aria-label="Ringkasan latihan Benkyoushimasu">
          <div class="bk-header">
            <div class="bk-brand">
              <span class="bk-mark">あ</span>
              <div>
                <p class="bk-title">Sesi Cepat Selesai</p>
                <span class="bk-step">${items.length} soal dikerjakan</span>
              </div>
            </div>
            <button type="button" class="bk-icon-btn" data-action="close" aria-label="Tutup">×</button>
          </div>
          <div class="bk-progress"><div class="bk-progress-fill" style="width:100%"></div></div>
          <div class="bk-body">
            <div class="bk-summary">
              <p class="bk-score">${state.correctCount} / ${items.length}</p>
              <p class="bk-sub">Progres bacaan telah disinkronkan ke Benkyoushimasu (${state.savedCount} tersimpan).</p>
              <div class="bk-actions-row">
                <button type="button" class="bk-btn bk-btn-secondary" data-action="close">Tutup</button>
                <button type="button" class="bk-btn" data-action="more" ${state.loadingMore ? "disabled" : ""}>
                  ${state.loadingMore ? "Memuat..." : "5 Soal Lagi"}
                </button>
              </div>
            </div>
          </div>
        </div>
      `;

      root.querySelector('[data-action="close"]')?.addEventListener("click", unmountWidget);
      root.querySelector('[data-action="more"]')?.addEventListener("click", async () => {
        if (state.loadingMore) return;
        state.loadingMore = true;
        render();
        try {
          const res = await sendRuntimeMessage<{
            ok: boolean;
            sessionId?: string;
            batch?: DrillBatch;
          }>({ type: "EXT_FETCH_DRILL" });
          if (res.ok && res.batch && res.sessionId) {
            state.sessionId = res.sessionId;
            state.batch = res.batch;
            state.index = 0;
            state.correctCount = 0;
            state.revealedCount = 0;
            state.answered = false;
            state.savedCount = 0;
            state.startedAt = performance.now();
          }
        } finally {
          state.loadingMore = false;
          render();
        }
      });
      return;
    }

    const current: DrillItem = items[state.index];
    const sourceBadge =
      current.source === "vocab"
        ? `<span class="bk-badge bk-badge-vocab">Kosakata</span>`
        : `<span class="bk-badge">Latihan Baca</span>`;

    const hintChips = current.segments
      .map((seg, i) => {
        const revealed = state.answered || i < state.revealedCount;
        return `<span class="bk-hint-chip ${revealed ? "revealed" : ""}">${
          revealed ? `${escapeHtml(seg.char)}=${escapeHtml(seg.romaji)}` : "·"
        }</span>`;
      })
      .join("");

    const breakdownText = current.segments
      .map((seg) => `${seg.char}(${seg.romaji})`)
      .join(" · ");

    root.innerHTML = `
      <div class="bk-card" role="dialog" aria-label="Latihan baca Benkyoushimasu">
        <div class="bk-header">
          <div class="bk-brand">
            <span class="bk-mark">あ</span>
            <div>
              <p class="bk-title">Latihan Baca Cepat</p>
              <span class="bk-step">${state.index + 1} / ${items.length}</span>
            </div>
          </div>
          <div class="bk-header-actions">
            <button type="button" class="bk-icon-btn" data-action="snooze" title="Tunda 15 menit">Tunda 15m</button>
            <button type="button" class="bk-icon-btn" data-action="close" aria-label="Tutup">×</button>
          </div>
        </div>
        <div class="bk-progress"><div class="bk-progress-fill" style="width:${progressPct}%"></div></div>
        <div class="bk-body">
          <div class="bk-meta">
            ${sourceBadge}
            <span class="bk-mora">${current.moraCount} mora</span>
          </div>

          <div class="bk-stage">
            <p class="bk-kana">${escapeHtml(current.kana)}</p>
            <div class="bk-hint-row">${hintChips}</div>
          </div>

          ${
            !state.answered
              ? `
            <form class="bk-form" data-form="answer">
              <input
                type="text"
                class="bk-input"
                name="romaji"
                placeholder="Ketik romaji..."
                autocomplete="off"
                autocapitalize="none"
                spellcheck="false"
                value="${escapeHtml(state.givenAnswer)}"
              />
              <button type="submit" class="bk-btn">Periksa</button>
            </form>
            <div class="bk-tools">
              <button type="button" class="bk-link-btn" data-action="hint">
                ${state.revealedCount < current.segments.length ? "Intip 1 huruf" : "Semua huruf terbuka"}
              </button>
              <span class="bk-step">Tekan Enter</span>
            </div>
          `
              : `
            <div class="bk-feedback ${state.isCorrect ? "ok" : "err"}" role="status">
              <p class="bk-feedback-title">
                ${
                  state.isCorrect
                    ? `Benar! (${escapeHtml(current.displayRomaji)})`
                    : `Kurang tepat — jawaban: ${escapeHtml(current.displayRomaji)}`
                }
              </p>
              ${
                current.meaningId
                  ? `<p class="bk-meaning">Arti: <strong>${escapeHtml(current.meaningId)}</strong></p>`
                  : ""
              }
              <div class="bk-breakdown">${escapeHtml(breakdownText)}</div>
            </div>
            <button type="button" class="bk-btn" data-action="next">
              ${state.index + 1 >= items.length ? "Lihat Ringkasan" : "Soal Berikutnya →"}
            </button>
          `
          }
        </div>
      </div>
    `;

    root.querySelector('[data-action="close"]')?.addEventListener("click", unmountWidget);
    root.querySelector('[data-action="snooze"]')?.addEventListener("click", () => {
      void sendRuntimeMessage({ type: "EXT_SNOOZE", minutes: 15 });
      unmountWidget();
    });

    if (!state.answered) {
      const input = root.querySelector<HTMLInputElement>('input[name="romaji"]');
      const form = root.querySelector<HTMLFormElement>('form[data-form="answer"]');

      input?.focus();

      root.querySelector('[data-action="hint"]')?.addEventListener("click", () => {
        if (state.revealedCount < current.segments.length) {
          state.givenAnswer = input?.value ?? "";
          state.revealedCount += 1;
          render();
        }
      });

      form?.addEventListener("submit", (event) => {
        event.preventDefault();
        const raw = input?.value ?? "";
        const normalized = normalizeRomaji(raw);
        if (!normalized) return;

        const isCorrect = current.acceptedAnswers.includes(normalized);
        const responseTimeMs = Math.max(
          0,
          Math.round(performance.now() - state.startedAt),
        );

        state.answered = true;
        state.isCorrect = isCorrect;
        state.givenAnswer = normalized;
        if (isCorrect) state.correctCount += 1;

        void sendRuntimeMessage<{ ok?: boolean; persisted?: boolean }>({
          type: "EXT_SUBMIT_EVIDENCE",
          payload: {
            sessionId: state.sessionId,
            source: current.source,
            vocabId: current.vocabId,
            kanaItemIds: current.kanaItemIds,
            isCorrect,
            supportLevel: state.revealedCount > 0 ? "hint" : "none",
            expectedAnswer: current.displayRomaji,
            givenAnswer: normalized,
            responseTimeMs,
          },
        })
          .then((res) => {
            if (res?.ok && res?.persisted) {
              state.savedCount += 1;
            }
          })
          .catch(() => undefined);

        render();
      });
    } else {
      const nextBtn = root.querySelector<HTMLButtonElement>('[data-action="next"]');
      const advance = () => {
        state.index += 1;
        state.answered = false;
        state.isCorrect = false;
        state.givenAnswer = "";
        state.revealedCount = 0;
        state.startedAt = performance.now();
        render();
      };
      nextBtn?.addEventListener("click", advance);
      nextBtn?.focus();
    }
  };

  render();
  document.documentElement.appendChild(host);
  activeHost = host;
}

addRuntimeMessageListener(async (rawMessage) => {
  const message = rawMessage as RuntimeRequest | null;
  if (message && message.type === "SHOW_DRILL_WIDGET") {
    mountDrillWidget(message.sessionId, message.batch);
    return { ok: true };
  }
  return { ok: false };
});

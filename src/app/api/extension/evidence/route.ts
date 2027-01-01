import { getKanaById, getVocabById } from "@/content/registry";
import { commitExtensionDrillEvidence } from "@/db/repositories/extension";
import type { SupportLevel } from "@/domain/mastery/checkpoint-evaluator";
import {
  extensionJson,
  extensionOptionsResponse,
  requireExtensionAuth,
} from "@/lib/extension-auth";
import { logSafeServerError } from "@/lib/prisma";

const MAX_ID_LENGTH = 128;
const MAX_ANSWER_LENGTH = 256;
const MAX_RESPONSE_TIME_MS = 3_600_000;
const VALID_SUPPORT_LEVELS = new Set<SupportLevel>([
  "none",
  "hint",
  "romaji",
]);

export async function OPTIONS(request: Request) {
  return extensionOptionsResponse(request);
}

export async function POST(request: Request) {
  const auth = await requireExtensionAuth(request);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return extensionJson(
      request,
      { ok: false, error: "Format data permintaan tidak valid." },
      { status: 400 },
    );
  }

  if (!body || typeof body !== "object") {
    return extensionJson(
      request,
      { ok: false, error: "Payload bukti latihan tidak valid." },
      { status: 400 },
    );
  }

  const record = body as Record<string, unknown>;
  const sessionId =
    typeof record.sessionId === "string" ? record.sessionId.trim() : "";
  const source = record.source === "vocab" ? "vocab" : record.source === "generated" ? "generated" : null;
  const vocabId =
    typeof record.vocabId === "string" ? record.vocabId.trim() : undefined;
  const rawKanaIds = Array.isArray(record.kanaItemIds)
    ? record.kanaItemIds.filter(
        (id): id is string =>
          typeof id === "string" && id.trim().length > 0 && id.length <= MAX_ID_LENGTH,
      )
    : [];
  const isCorrect = record.isCorrect;
  const supportLevel = record.supportLevel as SupportLevel;
  const expectedAnswer =
    typeof record.expectedAnswer === "string" ? record.expectedAnswer : "";
  const givenAnswer =
    typeof record.givenAnswer === "string" ? record.givenAnswer : "";
  const responseTimeMs = record.responseTimeMs;

  if (!sessionId || sessionId.length > MAX_ID_LENGTH) {
    return extensionJson(
      request,
      { ok: false, error: "sessionId tidak valid." },
      { status: 400 },
    );
  }
  if (!source) {
    return extensionJson(
      request,
      { ok: false, error: "source harus 'vocab' atau 'generated'." },
      { status: 400 },
    );
  }
  if (source === "vocab" && (!vocabId || !getVocabById(vocabId))) {
    return extensionJson(
      request,
      { ok: false, error: "vocabId tidak ditemukan." },
      { status: 400 },
    );
  }
  if (source === "generated") {
    if (
      rawKanaIds.length === 0 ||
      rawKanaIds.length > 10 ||
      !rawKanaIds.every((id) => Boolean(getKanaById(id)))
    ) {
      return extensionJson(
        request,
        { ok: false, error: "kanaItemIds tidak valid." },
        { status: 400 },
      );
    }
  }
  if (typeof isCorrect !== "boolean") {
    return extensionJson(
      request,
      { ok: false, error: "isCorrect harus bertipe boolean." },
      { status: 400 },
    );
  }
  if (!VALID_SUPPORT_LEVELS.has(supportLevel)) {
    return extensionJson(
      request,
      { ok: false, error: "supportLevel tidak valid." },
      { status: 400 },
    );
  }
  if (
    expectedAnswer.length > MAX_ANSWER_LENGTH ||
    givenAnswer.length > MAX_ANSWER_LENGTH
  ) {
    return extensionJson(
      request,
      { ok: false, error: "Panjang jawaban melebihi batas." },
      { status: 400 },
    );
  }
  if (
    typeof responseTimeMs !== "number" ||
    !Number.isFinite(responseTimeMs) ||
    responseTimeMs < 0 ||
    responseTimeMs > MAX_RESPONSE_TIME_MS
  ) {
    return extensionJson(
      request,
      { ok: false, error: "responseTimeMs tidak valid." },
      { status: 400 },
    );
  }

  try {
    const result = await commitExtensionDrillEvidence({
      sessionId,
      source,
      vocabId,
      kanaItemIds: rawKanaIds,
      isCorrect,
      supportLevel,
      expectedAnswer,
      givenAnswer,
      responseTimeMs,
    });
    return extensionJson(request, { ok: true, result });
  } catch (error) {
    logSafeServerError("api/extension/evidence", error);
    return extensionJson(
      request,
      {
        ok: false,
        persisted: false,
        error: "Bukti latihan belum dapat disimpan ke database saat ini.",
      },
      { status: 503 },
    );
  }
}

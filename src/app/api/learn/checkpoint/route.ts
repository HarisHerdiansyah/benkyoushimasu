import { NextResponse } from "next/server";
import { getLearningItemById, getUnitById } from "@/content/registry";
import { commitLearnCheckpoint } from "@/db/repositories/learn";
import type {
  LearnCompetency,
  LearnSegment,
  StagedEvidence,
} from "@/domain/session/types";
import { requireAuthenticatedApi } from "@/lib/auth-server";
import { logSafeServerError } from "@/lib/prisma";

const MAX_EVIDENCES_PER_CHECKPOINT = 100;
const MAX_ID_LENGTH = 128;
const MAX_ANSWER_LENGTH = 256;
const MAX_RESPONSE_TIME_MS = 3_600_000;

const VALID_SEGMENTS = new Set<LearnSegment>([
  "recall",
  "new_learning",
  "mixed_practice",
]);

const VALID_COMPETENCIES = new Set<LearnCompetency>([
  "visual_recognition",
  "sound_recognition",
  "recall",
  "reading",
  "listening",
  "handwriting",
]);

const VALID_SUPPORT_LEVELS = new Set<StagedEvidence["supportLevel"]>([
  "none",
  "hint",
  "romaji",
  "tracing",
]);

function isValidEvidence(value: unknown): value is StagedEvidence {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;

  if (
    typeof record.exerciseId !== "string" ||
    !record.exerciseId.trim() ||
    record.exerciseId.length > MAX_ID_LENGTH
  ) {
    return false;
  }
  if (!VALID_SEGMENTS.has(record.segment as LearnSegment)) return false;
  if (
    typeof record.itemId !== "string" ||
    record.itemId.length > MAX_ID_LENGTH ||
    !getLearningItemById(record.itemId)
  ) {
    return false;
  }
  if (!VALID_COMPETENCIES.has(record.competency as LearnCompetency)) {
    return false;
  }
  if (
    typeof record.activityType !== "string" ||
    !record.activityType.trim() ||
    record.activityType.length > MAX_ID_LENGTH
  ) {
    return false;
  }
  if (typeof record.isCorrect !== "boolean") return false;
  if (
    !VALID_SUPPORT_LEVELS.has(
      record.supportLevel as StagedEvidence["supportLevel"],
    )
  ) {
    return false;
  }
  if (
    typeof record.expectedAnswer !== "string" ||
    record.expectedAnswer.length > MAX_ANSWER_LENGTH
  ) {
    return false;
  }
  if (
    typeof record.givenAnswer !== "string" ||
    record.givenAnswer.length > MAX_ANSWER_LENGTH
  ) {
    return false;
  }
  if (record.confusedWithItemId !== undefined && record.confusedWithItemId !== null) {
    if (
      typeof record.confusedWithItemId !== "string" ||
      record.confusedWithItemId.length > MAX_ID_LENGTH ||
      !getLearningItemById(record.confusedWithItemId)
    ) {
      return false;
    }
  }
  if (
    typeof record.responseTimeMs !== "number" ||
    !Number.isFinite(record.responseTimeMs) ||
    record.responseTimeMs < 0 ||
    record.responseTimeMs > MAX_RESPONSE_TIME_MS
  ) {
    return false;
  }

  return true;
}

export async function POST(request: Request) {
  const authError = await requireAuthenticatedApi(request);
  if (authError) return authError;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Format data permintaan tidak valid." },
      { status: 400 },
    );
  }

  if (!body || typeof body !== "object") {
    return NextResponse.json(
      { ok: false, error: "Data checkpoint tidak valid." },
      { status: 400 },
    );
  }

  const record = body as Record<string, unknown>;
  const sessionId =
    typeof record.sessionId === "string" ? record.sessionId.trim() : "";
  const unitId = typeof record.unitId === "string" ? record.unitId.trim() : "";
  const skippedRecall = Boolean(record.skippedRecall);
  const rawEvidences = record.evidences;

  if (!sessionId || sessionId.length > MAX_ID_LENGTH) {
    return NextResponse.json(
      { ok: false, error: "sessionId tidak valid." },
      { status: 400 },
    );
  }

  if (!unitId || unitId.length > MAX_ID_LENGTH || !getUnitById(unitId)) {
    return NextResponse.json(
      { ok: false, error: "Unit pembelajaran tidak ditemukan." },
      { status: 400 },
    );
  }

  if (
    !Array.isArray(rawEvidences) ||
    rawEvidences.length > MAX_EVIDENCES_PER_CHECKPOINT ||
    rawEvidences.some((item) => !isValidEvidence(item))
  ) {
    return NextResponse.json(
      { ok: false, error: "Daftar bukti latihan (evidences) tidak valid." },
      { status: 400 },
    );
  }

  try {
    const result = await commitLearnCheckpoint({
      sessionId,
      unitId,
      skippedRecall,
      evidences: rawEvidences,
    });

    return NextResponse.json({ ok: true, result });
  } catch (error) {
    logSafeServerError("api/learn/checkpoint", error);
    return NextResponse.json(
      {
        ok: false,
        retryable: true,
        error:
          "Gagal menyimpan progres ke database. Silakan coba simpan ulang beberapa saat lagi.",
      },
      { status: 503 },
    );
  }
}

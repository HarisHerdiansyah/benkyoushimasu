import { NextResponse } from "next/server";
import { getLearningItemById } from "@/content/registry";
import { commitPracticeEvidence } from "@/db/repositories/practice";
import type {
  CompetencyType,
  ErrorPatternDelta,
  SupportLevel,
} from "@/domain/mastery/checkpoint-evaluator";
import { requireAuthenticatedApi } from "@/lib/auth-server";
import { logSafeServerError } from "@/lib/prisma";

const MAX_ID_LENGTH = 128;
const MAX_ANSWER_LENGTH = 256;
const MAX_RESPONSE_TIME_MS = 3_600_000;

const VALID_COMPETENCIES = new Set<CompetencyType>([
  "visual_recognition",
  "sound_recognition",
  "recall",
  "handwriting",
  "reading",
  "listening",
]);

const VALID_SUPPORT_LEVELS = new Set<SupportLevel>([
  "none",
  "hint",
  "romaji",
  "tracing",
  "copying",
]);

const VALID_ERROR_TYPES = new Set<ErrorPatternDelta["errorType"]>([
  "confusion_pair",
  "wrong_answer",
  "stroke_order",
  "stroke_direction",
  "stroke_count",
  "shape_proportion",
]);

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
      { ok: false, error: "Data bukti latihan tidak valid." },
      { status: 400 },
    );
  }

  const record = body as Record<string, unknown>;
  const sessionId =
    typeof record.sessionId === "string" ? record.sessionId.trim() : "";
  const itemId = typeof record.itemId === "string" ? record.itemId.trim() : "";
  const competency = record.competency as CompetencyType;
  const activityType =
    typeof record.activityType === "string" ? record.activityType.trim() : "";
  const isCorrect = record.isCorrect;
  const supportLevel = record.supportLevel as SupportLevel;
  const expectedAnswer =
    typeof record.expectedAnswer === "string" ? record.expectedAnswer : "";
  const givenAnswer =
    typeof record.givenAnswer === "string" ? record.givenAnswer : "";
  const rawConfusedWithItemId = record.confusedWithItemId;
  const errorType =
    typeof record.errorType === "string" &&
    VALID_ERROR_TYPES.has(record.errorType as ErrorPatternDelta["errorType"])
      ? (record.errorType as ErrorPatternDelta["errorType"])
      : undefined;
  const responseTimeMs = record.responseTimeMs;

  if (!sessionId || sessionId.length > MAX_ID_LENGTH) {
    return NextResponse.json(
      { ok: false, error: "sessionId tidak valid." },
      { status: 400 },
    );
  }
  if (!itemId || itemId.length > MAX_ID_LENGTH || !getLearningItemById(itemId)) {
    return NextResponse.json(
      { ok: false, error: "itemId tidak ditemukan." },
      { status: 400 },
    );
  }
  if (!VALID_COMPETENCIES.has(competency)) {
    return NextResponse.json(
      { ok: false, error: "competency tidak valid." },
      { status: 400 },
    );
  }
  if (!activityType || activityType.length > MAX_ID_LENGTH) {
    return NextResponse.json(
      { ok: false, error: "activityType tidak valid." },
      { status: 400 },
    );
  }
  if (typeof isCorrect !== "boolean") {
    return NextResponse.json(
      { ok: false, error: "isCorrect harus bertipe boolean." },
      { status: 400 },
    );
  }
  if (!VALID_SUPPORT_LEVELS.has(supportLevel)) {
    return NextResponse.json(
      { ok: false, error: "supportLevel tidak valid." },
      { status: 400 },
    );
  }
  if (
    expectedAnswer.length > MAX_ANSWER_LENGTH ||
    givenAnswer.length > MAX_ANSWER_LENGTH
  ) {
    return NextResponse.json(
      { ok: false, error: "Panjang jawaban melebihi batas yang diizinkan." },
      { status: 400 },
    );
  }

  let confusedWithItemId: string | null = null;
  if (rawConfusedWithItemId !== undefined && rawConfusedWithItemId !== null) {
    if (
      typeof rawConfusedWithItemId !== "string" ||
      rawConfusedWithItemId.length > MAX_ID_LENGTH ||
      !getLearningItemById(rawConfusedWithItemId)
    ) {
      return NextResponse.json(
        { ok: false, error: "confusedWithItemId tidak valid." },
        { status: 400 },
      );
    }
    confusedWithItemId = rawConfusedWithItemId;
  }

  if (
    typeof responseTimeMs !== "number" ||
    !Number.isFinite(responseTimeMs) ||
    responseTimeMs < 0 ||
    responseTimeMs > MAX_RESPONSE_TIME_MS
  ) {
    return NextResponse.json(
      { ok: false, error: "responseTimeMs tidak valid." },
      { status: 400 },
    );
  }

  try {
    const result = await commitPracticeEvidence({
      sessionId,
      itemId,
      competency,
      activityType,
      isCorrect,
      supportLevel,
      expectedAnswer,
      givenAnswer,
      confusedWithItemId,
      errorType,
      responseTimeMs,
    });

    return NextResponse.json({ ok: true, result });
  } catch (error) {
    logSafeServerError("api/practice/evidence", error);
    return NextResponse.json(
      {
        ok: false,
        persisted: false,
        error: "Bukti latihan belum dapat disimpan ke database saat ini.",
      },
      { status: 503 },
    );
  }
}

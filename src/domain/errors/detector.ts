import { getLearningItemById } from "@/content/registry";
import type { CompetencyType } from "@/domain/mastery/checkpoint-evaluator";
import type { ActiveErrorSummary } from "@/domain/review/scheduler";

export interface ClassifiedErrorItem {
  itemId: string;
  competency: CompetencyType;
  status: ActiveErrorSummary["status"];
  headlineId: string;
  detailId: string;
  practiceHref: string;
}

export interface AdaptiveFeedbackResult {
  tone: "success" | "gentle" | "deep";
  title: string;
  message: string;
  contrastTip?: string;
  isRepeatedPattern: boolean;
}

function competencyToAbilityParam(
  competency: CompetencyType,
): "recognition" | "recall" | "handwriting" | "reading" | "listening" {
  if (competency === "handwriting") return "handwriting";
  if (competency === "recall") return "recall";
  if (competency === "reading") return "reading";
  if (competency === "listening") return "listening";
  return "recognition";
}

function competencyLabel(competency: CompetencyType): string {
  switch (competency) {
    case "visual_recognition":
      return "Pengenalan Visual";
    case "sound_recognition":
      return "Pengenalan Suara";
    case "recall":
      return "Ingatan (Recall)";
    case "handwriting":
      return "Menulis Tangan";
    case "reading":
      return "Membaca Dasar";
    case "listening":
      return "Mendengarkan Dasar";
  }
}

function formatErrorHeadline(pattern: ActiveErrorSummary): string {
  const item = getLearningItemById(pattern.itemId);
  const label = item ? `${item.displayText} (${item.romaji})` : pattern.itemId;
  const confused = pattern.confusedWithItemId
    ? getLearningItemById(pattern.confusedWithItemId)
    : undefined;

  if (pattern.errorType === "confusion_pair" && confused) {
    return `Sering tertukar: ${label} dan ${confused.displayText} (${confused.romaji})`;
  }
  if (pattern.errorType === "stroke_order") {
    return `Urutan goresan ${label} perlu diperbaiki`;
  }
  if (pattern.errorType === "stroke_direction") {
    return `Arah goresan ${label} sering berlawanan`;
  }
  if (pattern.errorType === "stroke_count") {
    return `Jumlah goresan ${label} sering kurang atau lebih`;
  }
  if (pattern.errorType === "shape_proportion") {
    return `Bentuk dan proporsi ${label} perlu dirapikan`;
  }
  return `Perlu penguatan pada ${label}`;
}

export function classifyErrorPatterns(
  patterns: readonly ActiveErrorSummary[],
): {
  recurring: ClassifiedErrorItem[];
  improving: ClassifiedErrorItem[];
  resolved: ClassifiedErrorItem[];
} {
  const recurring: ClassifiedErrorItem[] = [];
  const improving: ClassifiedErrorItem[] = [];
  const resolved: ClassifiedErrorItem[] = [];

  for (const pattern of patterns) {
    if (pattern.status === "incidental") continue;
    const ability = competencyToAbilityParam(pattern.competency);
    const classified: ClassifiedErrorItem = {
      itemId: pattern.itemId,
      competency: pattern.competency,
      status: pattern.status,
      headlineId: formatErrorHeadline(pattern),
      detailId: `${competencyLabel(pattern.competency)} · ${pattern.recentOccurrences} kali terjadi`,
      practiceHref: `/latihan/sesi?ability=${ability}&item=${pattern.itemId}${
        ability === "handwriting" ? "&mode=copying" : ""
      }`,
    };

    if (pattern.status === "recurring") recurring.push(classified);
    else if (pattern.status === "improving") improving.push(classified);
    else if (pattern.status === "resolved") resolved.push(classified);
  }

  return { recurring, improving, resolved };
}

export interface BuildAdaptiveFeedbackParams {
  itemId: string;
  competency: CompetencyType;
  isCorrect: boolean;
  expectedLabel: string;
  baseExplanation: string;
  confusedWithItemId?: string | null;
  priorErrorCount?: number;
  supportUsed?: boolean;
}

export function buildAdaptiveFeedback({
  itemId,
  isCorrect,
  expectedLabel,
  baseExplanation,
  confusedWithItemId,
  priorErrorCount = 0,
  supportUsed = false,
}: BuildAdaptiveFeedbackParams): AdaptiveFeedbackResult {
  if (isCorrect) {
    if (priorErrorCount >= 2) {
      return {
        tone: "success",
        title: "Bagus! Kemajuan terlihat",
        message: `Kesalahan yang sebelumnya berulang mulai membaik. ${baseExplanation}`,
        isRepeatedPattern: false,
      };
    }
    if (supportUsed) {
      return {
        tone: "success",
        title: "Tepat dengan bantuan",
        message: "Coba ingat kembali tanpa bantuan di kesempatan berikutnya.",
        isRepeatedPattern: false,
      };
    }
    return {
      tone: "success",
      title: "Tepat!",
      message: baseExplanation,
      isRepeatedPattern: false,
    };
  }

  const target = getLearningItemById(itemId);
  const confused = confusedWithItemId
    ? getLearningItemById(confusedWithItemId)
    : undefined;

  const contrastTip =
    target && confused && target.id !== confused.id
      ? `Perbandingan: ${target.displayText} (${target.romaji}) — ${target.noteId} | Sedangkan ${confused.displayText} (${confused.romaji}) — ${confused.noteId}`
      : undefined;

  const isRepeatedPattern = priorErrorCount >= 1;

  if (isRepeatedPattern) {
    return {
      tone: "deep",
      title: `Perlu perhatian — jawaban benar: ${expectedLabel}`,
      message: `${baseExplanation} Pola ini akan diprioritaskan pada pengulangan dan rekomendasi Latihan agar cepat mantap.`,
      contrastTip,
      isRepeatedPattern: true,
    };
  }

  return {
    tone: "gentle",
    title: `Kurang tepat — jawaban benar: ${expectedLabel}`,
    message: baseExplanation,
    contrastTip,
    isRepeatedPattern: false,
  };
}

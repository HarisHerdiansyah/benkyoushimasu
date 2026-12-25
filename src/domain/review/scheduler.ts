import type {
  CompetencyType,
  ErrorPatternStatus,
  MasteryStatus,
  RomajiStage,
} from "@/domain/mastery/checkpoint-evaluator";

export type BacklogLevel = "low" | "growing" | "high";

export interface ReviewCandidate {
  itemId: string;
  competency: CompetencyType;
  masteryStatus: MasteryStatus;
  romajiStage?: RomajiStage;
  accuracyScore: number;
  stabilityDays?: number;
  nextReviewAt: string | null;
  lastPracticedAt: string | null;
}

export interface ActiveErrorSummary {
  itemId: string;
  competency: CompetencyType;
  status: ErrorPatternStatus;
  recentOccurrences: number;
  confusedWithItemId: string | null;
  errorType: string;
}

export interface PrioritizedReviewItem {
  itemId: string;
  competency: CompetencyType;
  priorityScore: number;
  isOverdue: boolean;
  overdueDays: number;
  hasRecurringError: boolean;
  reasonId: string;
}

export interface ReviewBacklogReport {
  level: BacklogLevel;
  dueCount: number;
  urgentCount: number;
  recommendedRecallCount: number;
  shouldPauseNewLearningSuggestion: boolean;
  guidanceId: string;
  topDueItems: PrioritizedReviewItem[];
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function scoreReviewPriority(
  candidate: ReviewCandidate,
  activeErrors: readonly ActiveErrorSummary[],
  now: Date,
): PrioritizedReviewItem {
  const nowMs = now.getTime();
  let isOverdue = false;
  let overdueDays = 0;
  let timeScore = 0;

  if (candidate.nextReviewAt) {
    const dueMs = Date.parse(candidate.nextReviewAt);
    if (!Number.isNaN(dueMs) && dueMs <= nowMs) {
      isOverdue = true;
      overdueDays = Number(((nowMs - dueMs) / MS_PER_DAY).toFixed(2));
      const stability = Math.max(1, candidate.stabilityDays ?? 1);
      // Capped so long absences never produce punitive unbounded scores (PRD §11.5)
      timeScore = Math.min(45, 20 + (overdueDays / stability) * 15);
    }
  }

  let masteryScore = 5;
  if (candidate.masteryStatus === "not_yet_mastered") masteryScore = 35;
  else if (candidate.masteryStatus === "developing") masteryScore = 20;

  if (candidate.accuracyScore < 0.65) {
    masteryScore += 15;
  }
  if (candidate.romajiStage === "maintenance") {
    masteryScore += 15;
  }

  const matchingErrors = activeErrors.filter(
    (err) =>
      err.itemId === candidate.itemId &&
      err.competency === candidate.competency,
  );
  const hasRecurringError = matchingErrors.some(
    (err) => err.status === "recurring",
  );
  const hasImprovingError = matchingErrors.some(
    (err) => err.status === "improving",
  );

  let errorScore = 0;
  if (hasRecurringError) errorScore = 30;
  else if (hasImprovingError) errorScore = 12;

  const priorityScore = Math.round(timeScore + masteryScore + errorScore);

  let reasonId = "Perlu dijaga agar tetap kuat";
  if (hasRecurringError) {
    reasonId = "Memiliki pola kesalahan berulang";
  } else if (isOverdue && candidate.masteryStatus !== "mastered") {
    reasonId = "Waktunya diulang dan masih berkembang";
  } else if (isOverdue) {
    reasonId = "Sudah memasuki jadwal pengulangan";
  } else if (candidate.accuracyScore < 0.65) {
    reasonId = "Akurasi masih perlu diperkuat";
  }

  return {
    itemId: candidate.itemId,
    competency: candidate.competency,
    priorityScore,
    isOverdue,
    overdueDays,
    hasRecurringError,
    reasonId,
  };
}

export function classifyReviewBacklog(
  candidates: readonly ReviewCandidate[],
  activeErrors: readonly ActiveErrorSummary[],
  now: Date,
): ReviewBacklogReport {
  const scored = candidates
    .map((candidate) => scoreReviewPriority(candidate, activeErrors, now))
    .sort((a, b) => b.priorityScore - a.priorityScore);

  const dueItems = scored.filter((item) => item.isOverdue);
  const urgentItems = scored.filter(
    (item) =>
      item.hasRecurringError || (item.isOverdue && item.priorityScore >= 75),
  );

  let level: BacklogLevel = "low";
  let recommendedRecallCount = 4;
  let shouldPauseNewLearningSuggestion = false;
  let guidanceId =
    "Beban pengulangan ringan. Anda dapat melanjutkan materi baru dengan nyaman.";

  if (dueItems.length >= 13 || urgentItems.length >= 6) {
    level = "high";
    recommendedRecallCount = 8;
    shouldPauseNewLearningSuggestion = true;
    guidanceId =
      "Cukup banyak materi yang waktunya diulang. Disarankan fokus memperkuat pengulangan dulu sebelum materi baru — namun tidak ada penalti jika Anda memilih lanjut.";
  } else if (dueItems.length >= 6 || urgentItems.length >= 3) {
    level = "growing";
    recommendedRecallCount = 6;
    shouldPauseNewLearningSuggestion = false;
    guidanceId =
      "Ada beberapa materi yang siap diulang. Porsi Sesi Recall otomatis ditambah agar ingatan tetap kuat.";
  }

  return {
    level,
    dueCount: dueItems.length,
    urgentCount: urgentItems.length,
    recommendedRecallCount,
    shouldPauseNewLearningSuggestion,
    guidanceId,
    topDueItems: dueItems.slice(0, 8),
  };
}

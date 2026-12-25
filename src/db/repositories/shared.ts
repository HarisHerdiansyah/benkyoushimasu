import type {
  CompetencyType,
  ErrorPatternStatus,
  MasteryStatus,
  RomajiStage,
} from "@/generated/prisma/client";
import {
  classifyReviewBacklog,
  type ActiveErrorSummary,
  type ReviewBacklogReport,
} from "@/domain/review/scheduler";

export const EMPTY_BACKLOG_REPORT: ReviewBacklogReport = {
  level: "low",
  dueCount: 0,
  urgentCount: 0,
  recommendedRecallCount: 4,
  shouldPauseNewLearningSuggestion: false,
  guidanceId:
    "Beban pengulangan ringan. Anda dapat melanjutkan materi baru dengan nyaman.",
  topDueItems: [],
};

export function toUtcDayStart(date: Date): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
}

export interface ErrorPatternRowLike {
  itemId: string;
  competency: CompetencyType;
  status: ErrorPatternStatus;
  recentOccurrences: number;
  confusedWithItemId: string | null;
  errorType: string;
}

export function buildErrorSummariesAndCounts(
  errorRows: readonly ErrorPatternRowLike[],
): {
  activeErrors: ActiveErrorSummary[];
  errorCountByKey: Record<string, number>;
} {
  const activeErrors: ActiveErrorSummary[] = errorRows.map((row) => ({
    itemId: row.itemId,
    competency: row.competency,
    status: row.status,
    recentOccurrences: row.recentOccurrences,
    confusedWithItemId: row.confusedWithItemId,
    errorType: row.errorType,
  }));

  const errorCountByKey: Record<string, number> = {};
  for (const row of errorRows) {
    const key = `${row.itemId}:${row.competency}`;
    errorCountByKey[key] = (errorCountByKey[key] ?? 0) + row.recentOccurrences;
  }

  return { activeErrors, errorCountByKey };
}

export interface CompetencyBacklogRowLike {
  itemId: string;
  competency: CompetencyType;
  masteryStatus: MasteryStatus;
  romajiStage: RomajiStage;
  accuracyScore: number;
  stabilityDays: number;
  nextReviewAt: Date | null;
  lastPracticedAt: Date | null;
}

export function buildBacklogReportFromRows(
  competencies: readonly CompetencyBacklogRowLike[],
  activeErrors: readonly ActiveErrorSummary[],
  now: Date,
): ReviewBacklogReport {
  return classifyReviewBacklog(
    competencies.map((row) => ({
      itemId: row.itemId,
      competency: row.competency,
      masteryStatus: row.masteryStatus,
      romajiStage: row.romajiStage,
      accuracyScore: row.accuracyScore,
      stabilityDays: row.stabilityDays,
      nextReviewAt: row.nextReviewAt ? row.nextReviewAt.toISOString() : null,
      lastPracticedAt: row.lastPracticedAt
        ? row.lastPracticedAt.toISOString()
        : null,
    })),
    activeErrors,
    now,
  );
}

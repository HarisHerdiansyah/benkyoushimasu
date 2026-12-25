import type { CompetencyType } from "@/content/types";
import {
  buildCompetencyBreakdown,
  buildConsistencyCalendar,
  buildCurriculumProgressSummary,
  buildHistorySummary,
  buildMasteryTrendSeries,
  toUtcDateIso,
  type CompetencyBreakdownItem,
  type ConsistencyCalendarData,
  type EvidenceDailyStatInput,
  type HistorySummary,
  type MasteryTrendSeries,
  type MaterialProgressSummary,
} from "@/domain/analytics/progress-history";
import {
  buildFoundationOverviewFromRows,
  type FoundationOverview,
} from "@/db/repositories/overview";
import { getPrisma, logSafeServerError } from "@/lib/prisma";

const MAX_PROGRESS_EVIDENCE_ROWS = 5000;
const MAX_HISTORY_ERROR_PATTERNS = 200;

export interface ProgressDashboardData {
  overview: FoundationOverview;
  curriculumProgress: MaterialProgressSummary[];
  competencyBreakdown: CompetencyBreakdownItem[];
  trendSeries: MasteryTrendSeries;
  consistencyCalendar: ConsistencyCalendarData;
}

export interface HistoryDashboardData {
  dbConnected: boolean;
  dbStatusMessage: string | null;
  summary: HistorySummary;
}

function buildEmptyProgressData(
  now: Date,
  dbStatusMessage: string,
): ProgressDashboardData {
  const overview: FoundationOverview = {
    dbConnected: false,
    dbStatusMessage,
    completedUnitIds: [],
    completedCountsByMaterial: {
      hiragana: 0,
      katakana: 0,
      vocabulary: 0,
    },
    competencyCounts: {
      mastered: 0,
      developing: 0,
      notYetMastered: 0,
    },
    competencyDetails: [],
    activeErrorCount: 0,
    activeDaysCount: 0,
  };

  return {
    overview,
    curriculumProgress: buildCurriculumProgressSummary([]),
    competencyBreakdown: buildCompetencyBreakdown([]),
    trendSeries: buildMasteryTrendSeries({
      dailyActivities: [],
      evidenceDailyStats: [],
      transitions: [],
      now,
    }),
    consistencyCalendar: buildConsistencyCalendar([], now),
  };
}

export async function getProgressDashboardData(): Promise<ProgressDashboardData> {
  const now = new Date();
  const disconnectedMessage =
    "Database belum terhubung saat ini. Mode pratinjau aktif dan progres belum dapat disimpan.";

  if (!process.env.DATABASE_URL?.trim()) {
    return buildEmptyProgressData(now, disconnectedMessage);
  }

  try {
    const prisma = getPrisma();
    const ninetyDaysAgo = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 89),
    );
    const fourteenDaysAgo = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 13),
    );

    // Execute all independent reads in one parallel batch and reuse competencyRows
    const [
      completedUnits,
      competencyRows,
      activeErrorCount,
      activeDaysCount,
      dailyRows,
      transitionRows,
      evidenceRows,
    ] = await Promise.all([
      prisma.unitProgress.findMany({
        where: { status: "completed" },
        select: { unitId: true },
      }),
      prisma.competencyState.findMany({
        orderBy: [{ masteryStatus: "asc" }, { accuracyScore: "asc" }],
        select: {
          id: true,
          itemId: true,
          competency: true,
          masteryStatus: true,
          accuracyScore: true,
          totalAttempts: true,
          nextReviewAt: true,
        },
      }),
      prisma.errorPattern.count({
        where: { status: { in: ["recurring", "improving"] } },
      }),
      prisma.dailyActivity.count(),
      prisma.dailyActivity.findMany({
        where: { activityDate: { gte: ninetyDaysAgo } },
        orderBy: { activityDate: "asc" },
        select: {
          activityDate: true,
          learnUnitsCompleted: true,
          practiceItemsCompleted: true,
        },
      }),
      prisma.masteryTransition.findMany({
        where: { createdAt: { gte: fourteenDaysAgo } },
        select: {
          fromStatus: true,
          toStatus: true,
          createdAt: true,
        },
      }),
      prisma.evidenceLog.findMany({
        where: {
          createdAt: { gte: fourteenDaysAgo },
          supportLevel: { not: "tracing" },
        },
        orderBy: { createdAt: "desc" },
        take: MAX_PROGRESS_EVIDENCE_ROWS,
        select: {
          createdAt: true,
          isCorrect: true,
        },
      }),
    ]);

    const overview = buildFoundationOverviewFromRows({
      completedUnits,
      competencyRows,
      activeErrorCount,
      activeDaysCount,
      now,
    });
    const curriculumProgress = buildCurriculumProgressSummary(
      overview.completedUnitIds,
    );

    const dailyActivities = dailyRows.map((row) => ({
      dateIso: toUtcDateIso(row.activityDate),
      learnUnitsCompleted: row.learnUnitsCompleted,
      practiceItemsCompleted: row.practiceItemsCompleted,
    }));

    const evidenceBuckets = new Map<string, EvidenceDailyStatInput>();
    for (const row of evidenceRows) {
      const dateIso = toUtcDateIso(row.createdAt);
      const current = evidenceBuckets.get(dateIso) ?? {
        dateIso,
        total: 0,
        correct: 0,
      };
      current.total += 1;
      if (row.isCorrect) current.correct += 1;
      evidenceBuckets.set(dateIso, current);
    }

    return {
      overview,
      curriculumProgress,
      competencyBreakdown: buildCompetencyBreakdown(
        competencyRows.map((row) => ({
          competency: row.competency as CompetencyType,
          masteryStatus: row.masteryStatus,
          accuracyScore: row.accuracyScore,
        })),
      ),
      trendSeries: buildMasteryTrendSeries({
        dailyActivities,
        evidenceDailyStats: Array.from(evidenceBuckets.values()),
        transitions: transitionRows,
        now,
        days: 14,
      }),
      consistencyCalendar: buildConsistencyCalendar(dailyActivities, now, 12),
    };
  } catch (error) {
    logSafeServerError("db/progress-history/getProgressDashboardData", error);
    return buildEmptyProgressData(now, disconnectedMessage);
  }
}

export async function getHistoryDashboardData(): Promise<HistoryDashboardData> {
  const emptySummary = buildHistorySummary({
    errorPatterns: [],
    transitions: [],
  });

  if (!process.env.DATABASE_URL?.trim()) {
    return {
      dbConnected: false,
      dbStatusMessage:
        "Database belum terhubung saat ini. Mode pratinjau aktif dan riwayat belum dapat ditampilkan.",
      summary: emptySummary,
    };
  }

  try {
    const prisma = getPrisma();
    const now = new Date();
    const [errorRows, transitionRows] = await Promise.all([
      prisma.errorPattern.findMany({
        orderBy: [{ recentOccurrences: "desc" }, { lastSeenAt: "desc" }],
        take: MAX_HISTORY_ERROR_PATTERNS,
        select: {
          id: true,
          itemId: true,
          competency: true,
          errorType: true,
          confusedWithItemId: true,
          totalOccurrences: true,
          recentOccurrences: true,
          resolvedStreak: true,
          status: true,
          lastSeenAt: true,
        },
      }),
      prisma.masteryTransition.findMany({
        orderBy: { createdAt: "desc" },
        take: 60,
        select: {
          id: true,
          itemId: true,
          competency: true,
          fromStatus: true,
          toStatus: true,
          reason: true,
          createdAt: true,
        },
      }),
    ]);

    return {
      dbConnected: true,
      dbStatusMessage: null,
      summary: buildHistorySummary({
        errorPatterns: errorRows.map((row) => ({
          id: row.id,
          itemId: row.itemId,
          competency: row.competency as CompetencyType,
          errorType: row.errorType,
          confusedWithItemId: row.confusedWithItemId,
          totalOccurrences: row.totalOccurrences,
          recentOccurrences: row.recentOccurrences,
          resolvedStreak: row.resolvedStreak,
          status: row.status,
          lastSeenAt: row.lastSeenAt,
        })),
        transitions: transitionRows.map((row) => ({
          id: row.id,
          itemId: row.itemId,
          competency: row.competency as CompetencyType,
          fromStatus: row.fromStatus,
          toStatus: row.toStatus,
          reason: row.reason,
          createdAt: row.createdAt,
        })),
        now,
      }),
    };
  } catch (error) {
    logSafeServerError("db/progress-history/getHistoryDashboardData", error);
    return {
      dbConnected: false,
      dbStatusMessage:
        "Database belum terhubung saat ini. Mode pratinjau aktif dan riwayat belum dapat ditampilkan.",
      summary: emptySummary,
    };
  }
}

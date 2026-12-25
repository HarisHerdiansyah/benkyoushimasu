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
  getFoundationOverview,
  type FoundationOverview,
} from "@/db/repositories/overview";
import { getPrisma } from "@/lib/prisma";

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

export async function getProgressDashboardData(): Promise<ProgressDashboardData> {
  const now = new Date();
  const overview = await getFoundationOverview();
  const curriculumProgress = buildCurriculumProgressSummary(
    overview.completedUnitIds,
  );

  if (!overview.dbConnected) {
    return {
      overview,
      curriculumProgress,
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

  try {
    const prisma = getPrisma();
    const ninetyDaysAgo = new Date(
      Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth(),
        now.getUTCDate() - 89,
      ),
    );
    const fourteenDaysAgo = new Date(
      Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth(),
        now.getUTCDate() - 13,
      ),
    );

    const [dailyRows, transitionRows, competencyRows, evidenceRows] =
      await Promise.all([
        prisma.dailyActivity.findMany({
          where: { activityDate: { gte: ninetyDaysAgo } },
          orderBy: { activityDate: "asc" },
        }),
        prisma.masteryTransition.findMany({
          where: { createdAt: { gte: fourteenDaysAgo } },
          select: {
            fromStatus: true,
            toStatus: true,
            createdAt: true,
          },
        }),
        prisma.competencyState.findMany({
          select: {
            competency: true,
            masteryStatus: true,
            accuracyScore: true,
          },
        }),
        prisma.evidenceLog.findMany({
          where: {
            createdAt: { gte: fourteenDaysAgo },
            supportLevel: { not: "tracing" },
          },
          select: {
            createdAt: true,
            isCorrect: true,
          },
        }),
      ]);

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
  } catch {
    return {
      overview,
      curriculumProgress,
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
      }),
      prisma.masteryTransition.findMany({
        orderBy: { createdAt: "desc" },
        take: 60,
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
  } catch {
    return {
      dbConnected: false,
      dbStatusMessage:
        "Database belum terhubung saat ini. Mode pratinjau aktif dan riwayat belum dapat ditampilkan.",
      summary: emptySummary,
    };
  }
}

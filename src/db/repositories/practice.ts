import { ALL_UNITS, getLearningItemById } from "@/content/registry";
import {
  aggregateErrorPatterns,
  computeNextErrorPatternStatus,
  evaluateCompetencyUpdate,
  type CompetencyType,
  type ErrorPatternDelta,
  type ExistingCompetencyState,
  type RomajiStage,
  type SupportLevel,
} from "@/domain/mastery/checkpoint-evaluator";
import { composePracticeBatch } from "@/domain/practice/practice-composer";
import type {
  PracticeExercise,
  PracticeOverallSummary,
  PracticeRecommendation,
  PracticeSessionConfig,
} from "@/domain/practice/types";
import {
  buildPracticeRecommendations,
  buildStarterPracticeRecommendations,
} from "@/domain/recommendations/practice-recommender";
import {
  type ActiveErrorSummary,
  type ReviewBacklogReport,
} from "@/domain/review/scheduler";
import { buildRomajiStageMap } from "@/domain/scaffolding/progressive-romaji";
import type { PriorCompetencySnapshot } from "@/domain/session/types";
import { getPrisma, logSafeServerError } from "@/lib/prisma";
import {
  buildBacklogReportFromRows,
  buildErrorSummariesAndCounts,
  EMPTY_BACKLOG_REPORT,
  toUtcDayStart,
} from "@/db/repositories/shared";

export interface PracticeHubState {
  dbConnected: boolean;
  dbStatusMessage: string | null;
  completedUnitIds: string[];
  learnedItemIds: string[];
  learnedCountsByMaterial: {
    hiragana: number;
    katakana: number;
    vocabulary: number;
  };
  overallSummary: PracticeOverallSummary;
  competencySnapshots: PriorCompetencySnapshot[];
  romajiStageByKanaId: Record<string, RomajiStage>;
  recommendations: PracticeRecommendation[];
  activeErrors: ActiveErrorSummary[];
  errorCountByKey: Record<string, number>;
  backlogReport: ReviewBacklogReport;
}

function collectLearnedItems(completedUnitIds: readonly string[]): {
  learnedItemIds: string[];
  learnedCountsByMaterial: {
    hiragana: number;
    katakana: number;
    vocabulary: number;
  };
} {
  const completedSet = new Set(completedUnitIds);
  const seen = new Set<string>();
  const ordered: string[] = [];
  const counts = { hiragana: 0, katakana: 0, vocabulary: 0 };

  for (const unit of ALL_UNITS) {
    if (!completedSet.has(unit.id)) continue;
    for (const itemId of unit.targetItemIds) {
      if (!seen.has(itemId)) {
        seen.add(itemId);
        ordered.push(itemId);
        if (unit.materialId === "hiragana") counts.hiragana += 1;
        else if (unit.materialId === "katakana") counts.katakana += 1;
        else counts.vocabulary += 1;
      }
    }
  }
  return { learnedItemIds: ordered, learnedCountsByMaterial: counts };
}

export async function getPracticeHubState(): Promise<PracticeHubState> {
  const emptyCounts = { hiragana: 0, katakana: 0, vocabulary: 0 };
  const emptySummary: PracticeOverallSummary = {
    completedUnitsCount: 0,
    totalUnitsCount: ALL_UNITS.length,
    learnedItemsCount: 0,
    totalPracticeCount: 0,
    todayPracticeCount: 0,
    overallAccuracyPercent: null,
    activeCompetenciesCount: 0,
  };

  if (!process.env.DATABASE_URL?.trim()) {
    return {
      dbConnected: false,
      dbStatusMessage:
        "Database belum terhubung saat ini. Mode pratinjau aktif dan progres belum dapat disimpan.",
      completedUnitIds: [],
      learnedItemIds: [],
      learnedCountsByMaterial: emptyCounts,
      overallSummary: emptySummary,
      competencySnapshots: [],
      romajiStageByKanaId: {},
      recommendations: buildStarterPracticeRecommendations(0),
      activeErrors: [],
      errorCountByKey: {},
      backlogReport: EMPTY_BACKLOG_REPORT,
    };
  }

  try {
    const prisma = getPrisma();
    const now = new Date();
    const todayUtc = toUtcDayStart(now);

    const [
      completedUnits,
      competencies,
      errorPatterns,
      practiceStats,
      todayActivity,
    ] = await Promise.all([
      prisma.unitProgress.findMany({
        where: { status: "completed" },
        select: { unitId: true },
      }),
      prisma.competencyState.findMany({
        select: {
          itemId: true,
          competency: true,
          masteryStatus: true,
          romajiStage: true,
          accuracyScore: true,
          stabilityDays: true,
          nextReviewAt: true,
          lastPracticedAt: true,
        },
        orderBy: { accuracyScore: "asc" },
      }),
      prisma.errorPattern.findMany({
        where: { status: { in: ["incidental", "recurring", "improving"] } },
        orderBy: { recentOccurrences: "desc" },
        select: {
          itemId: true,
          competency: true,
          status: true,
          recentOccurrences: true,
          confusedWithItemId: true,
          errorType: true,
        },
      }),
      prisma.evidenceLog.groupBy({
        by: ["supportLevel", "isCorrect"],
        where: { source: "practice" },
        _count: { _all: true },
      }),
      prisma.dailyActivity.findUnique({
        where: { activityDate: todayUtc },
        select: { practiceItemsCompleted: true },
      }),
    ]);

    let totalPracticeCount = 0;
    let nonTracingTotal = 0;
    let nonTracingCorrect = 0;
    for (const bucket of practiceStats) {
      const count = bucket._count._all;
      totalPracticeCount += count;
      if (bucket.supportLevel !== "tracing") {
        nonTracingTotal += count;
        if (bucket.isCorrect) {
          nonTracingCorrect += count;
        }
      }
    }

    const completedUnitIds = completedUnits.map((unit) => unit.unitId);
    const { learnedItemIds, learnedCountsByMaterial } =
      collectLearnedItems(completedUnitIds);

    const overallSummary: PracticeOverallSummary = {
      completedUnitsCount: completedUnitIds.length,
      totalUnitsCount: ALL_UNITS.length,
      learnedItemsCount: learnedItemIds.length,
      totalPracticeCount,
      todayPracticeCount: todayActivity?.practiceItemsCompleted ?? 0,
      overallAccuracyPercent:
        nonTracingTotal > 0
          ? Math.round((nonTracingCorrect / nonTracingTotal) * 100)
          : null,
      activeCompetenciesCount: competencies.length,
    };

    const { activeErrors, errorCountByKey } =
      buildErrorSummariesAndCounts(errorPatterns);

    const competencySnapshots: PriorCompetencySnapshot[] = competencies.map(
      (row) => ({
        itemId: row.itemId,
        competency: row.competency,
        masteryStatus: row.masteryStatus,
        romajiStage: row.romajiStage,
        accuracyScore: row.accuracyScore,
        nextReviewAt: row.nextReviewAt ? row.nextReviewAt.toISOString() : null,
        lastPracticedAt: row.lastPracticedAt
          ? row.lastPracticedAt.toISOString()
          : null,
      }),
    );

    const romajiStageByKanaId = buildRomajiStageMap(competencySnapshots);

    const backlogReport = buildBacklogReportFromRows(
      competencies,
      activeErrors,
      now,
    );

    const recommendations = buildPracticeRecommendations({
      learnedItemIds,
      competencySnapshots,
      activeErrors,
      backlogReport,
      maxRecommendations: 4,
    });

    return {
      dbConnected: true,
      dbStatusMessage: null,
      completedUnitIds,
      learnedItemIds,
      learnedCountsByMaterial,
      overallSummary,
      competencySnapshots,
      romajiStageByKanaId,
      recommendations,
      activeErrors,
      errorCountByKey,
      backlogReport,
    };
  } catch (error) {
    logSafeServerError("db/practice/getPracticeHubState", error);
    return {
      dbConnected: false,
      dbStatusMessage:
        "Database belum terhubung saat ini. Mode pratinjau aktif dan progres belum dapat disimpan.",
      completedUnitIds: [],
      learnedItemIds: [],
      learnedCountsByMaterial: emptyCounts,
      overallSummary: emptySummary,
      competencySnapshots: [],
      romajiStageByKanaId: {},
      recommendations: buildStarterPracticeRecommendations(0),
      activeErrors: [],
      errorCountByKey: {},
      backlogReport: EMPTY_BACKLOG_REPORT,
    };
  }
}

export function buildPracticeInitialBatch(
  config: PracticeSessionConfig,
  state: PracticeHubState,
): { exercises: PracticeExercise[]; seed: number } {
  const now = new Date();
  const seed = (now.getTime() % 1_000_000) + 313;
  const exercises = composePracticeBatch({
    config,
    competencySnapshots: state.competencySnapshots,
    learnedItemIds: state.learnedItemIds,
    batchSize: 6,
    batchIndex: 0,
    seed,
    now,
  });
  return { exercises, seed };
}

export interface CommitPracticeEvidenceInput {
  sessionId: string;
  itemId: string;
  competency: CompetencyType;
  activityType: string;
  isCorrect: boolean;
  supportLevel: SupportLevel;
  expectedAnswer: string;
  givenAnswer: string;
  confusedWithItemId?: string | null;
  errorType?: ErrorPatternDelta["errorType"];
  responseTimeMs: number;
  metadata?: Record<string, string | number | boolean | null>;
  now?: Date;
}

export interface CommitPracticeEvidenceResult {
  persisted: true;
  tracingOnly: boolean;
  masteryStatus: "not_yet_mastered" | "developing" | "mastered" | null;
  transitioned: boolean;
}

export async function commitPracticeEvidence(
  input: CommitPracticeEvidenceInput,
): Promise<CommitPracticeEvidenceResult> {
  const learningItem = getLearningItemById(input.itemId);
  if (!learningItem) {
    throw new Error(`Item '${input.itemId}' tidak valid.`);
  }

  const now = input.now ?? new Date();
  const activityDate = toUtcDayStart(now);
  const tracingOnly = input.supportLevel === "tracing";
  const prisma = getPrisma();

  return prisma.$transaction(
    async (tx) => {
    await tx.evidenceLog.create({
      data: {
        source: "practice",
        sessionId: input.sessionId,
        unitId: null,
        itemId: input.itemId,
        competency: input.competency,
        activityType: input.activityType,
        isCorrect: input.isCorrect,
        supportLevel: input.supportLevel,
        expectedAnswer: input.expectedAnswer,
        givenAnswer: input.givenAnswer,
        responseTimeMs: Math.max(0, Math.round(input.responseTimeMs)),
        metadata: input.metadata ?? {},
        createdAt: now,
      },
    });

    let masteryStatus: "not_yet_mastered" | "developing" | "mastered" | null =
      null;
    let transitioned = false;

    if (!tracingOnly) {
      const id = `${input.itemId}:${input.competency}`;
      const existingRow = await tx.competencyState.findUnique({
        where: { id },
      });
      const distinctActivities = await tx.evidenceLog.findMany({
        where: {
          itemId: input.itemId,
          competency: input.competency,
        },
        distinct: ["activityType"],
        select: { activityType: true },
      });
      const recurringCount = await tx.errorPattern.count({
        where: {
          itemId: input.itemId,
          competency: input.competency,
          status: "recurring",
        },
      });

      const currentState: ExistingCompetencyState | null = existingRow
        ? {
            itemId: existingRow.itemId,
            itemType: existingRow.itemType,
            competency: existingRow.competency,
            masteryStatus: existingRow.masteryStatus,
            romajiStage: existingRow.romajiStage,
            accuracyScore: existingRow.accuracyScore,
            consistencyScore: existingRow.consistencyScore,
            independenceScore: existingRow.independenceScore,
            retentionScore: existingRow.retentionScore,
            transferScore: existingRow.transferScore,
            stabilityDays: existingRow.stabilityDays,
            totalAttempts: existingRow.totalAttempts,
            consecutiveCorrect: existingRow.consecutiveCorrect,
            nextReviewAt: existingRow.nextReviewAt,
            lastPracticedAt: existingRow.lastPracticedAt,
          }
        : null;

      const evaluated = evaluateCompetencyUpdate(
        currentState,
        [
          {
            itemId: input.itemId,
            competency: input.competency,
            isCorrect: input.isCorrect,
            supportLevel: input.supportLevel,
            confusedWithItemId: input.confusedWithItemId ?? null,
          },
        ],
        now,
        {
          distinctActivityTypesCount: distinctActivities.length,
          hasRecurringError: recurringCount > 0,
        },
      );

      masteryStatus = evaluated.nextState.masteryStatus;

      await tx.competencyState.upsert({
        where: { id },
        create: {
          id,
          itemId: input.itemId,
          itemType: learningItem.itemType,
          competency: input.competency,
          ...evaluated.nextState,
        },
        update: {
          ...evaluated.nextState,
        },
      });

      if (evaluated.transition) {
        transitioned = true;
        await tx.masteryTransition.create({
          data: {
            itemId: input.itemId,
            competency: input.competency,
            fromStatus: evaluated.transition.fromStatus,
            toStatus: evaluated.transition.toStatus,
            reason: evaluated.transition.reason,
            createdAt: now,
          },
        });
      }

      const { errorDeltas, correctSignals } = aggregateErrorPatterns([
        {
          itemId: input.itemId,
          competency: input.competency,
          isCorrect: input.isCorrect,
          supportLevel: input.supportLevel,
          confusedWithItemId: input.confusedWithItemId ?? null,
          errorType: input.errorType,
        },
      ]);

      for (const delta of errorDeltas) {
        const existingPattern = await tx.errorPattern.findUnique({
          where: { id: delta.id },
        });
        const totalOccurrences =
          (existingPattern?.totalOccurrences ?? 0) + delta.occurrencesToAdd;
        const recentOccurrences =
          (existingPattern?.recentOccurrences ?? 0) + delta.occurrencesToAdd;
        const nextStatus = computeNextErrorPatternStatus(totalOccurrences, 0);

        await tx.errorPattern.upsert({
          where: { id: delta.id },
          create: {
            id: delta.id,
            itemId: delta.itemId,
            competency: delta.competency,
            errorType: delta.errorType,
            confusedWithItemId: delta.confusedWithItemId,
            totalOccurrences: delta.occurrencesToAdd,
            recentOccurrences: delta.occurrencesToAdd,
            resolvedStreak: 0,
            status: nextStatus,
            firstSeenAt: now,
            lastSeenAt: now,
          },
          update: {
            totalOccurrences,
            recentOccurrences,
            resolvedStreak: 0,
            status: nextStatus,
            lastSeenAt: now,
          },
        });
      }

      for (const signal of correctSignals) {
        const activePatterns = await tx.errorPattern.findMany({
          where: {
            itemId: signal.itemId,
            competency: signal.competency,
            status: { in: ["incidental", "recurring", "improving"] },
          },
        });
        for (const pattern of activePatterns) {
          const nextStreak = pattern.resolvedStreak + signal.correctCount;
          const nextStatus = computeNextErrorPatternStatus(
            pattern.totalOccurrences,
            nextStreak,
          );
          await tx.errorPattern.update({
            where: { id: pattern.id },
            data: { resolvedStreak: nextStreak, status: nextStatus },
          });
        }
      }
    }

    await tx.dailyActivity.upsert({
      where: { activityDate },
      create: {
        activityDate,
        learnUnitsCompleted: 0,
        practiceItemsCompleted: 1,
      },
      update: {
        practiceItemsCompleted: { increment: 1 },
      },
    });

    return {
      persisted: true,
      tracingOnly,
      masteryStatus,
      transitioned,
    };
    },
    { maxWait: 10_000, timeout: 25_000 },
  );
}

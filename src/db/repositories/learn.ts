import {
  getLearningItemById,
  getUnitById,
  getUnitsByMaterial,
} from "@/content/registry";
import {
  aggregateErrorPatterns,
  computeNextErrorPatternStatus,
  evaluateCompetencyUpdate,
  type ExistingCompetencyState,
} from "@/domain/mastery/checkpoint-evaluator";
import {
  evaluateUnitReadiness,
  type UnitReadinessResult,
} from "@/domain/readiness/evaluator";
import {
  classifyReviewBacklog,
  type ActiveErrorSummary,
  type ReviewBacklogReport,
} from "@/domain/review/scheduler";
import { buildRomajiStageMap } from "@/domain/scaffolding/progressive-romaji";
import { composeLearnSession } from "@/domain/session/learn-composer";
import type {
  LearnCompetency,
  LearnSessionPlan,
  PriorCompetencySnapshot,
  StagedEvidence,
} from "@/domain/session/types";
import { getPrisma } from "@/lib/prisma";

export interface LearnPathState {
  dbConnected: boolean;
  dbStatusMessage: string | null;
  completedUnitIds: string[];
  competencySnapshots: PriorCompetencySnapshot[];
  activeErrors: ActiveErrorSummary[];
  errorCountByKey: Record<string, number>;
  backlogReport: ReviewBacklogReport;
}

const EMPTY_BACKLOG_REPORT: ReviewBacklogReport = {
  level: "low",
  dueCount: 0,
  urgentCount: 0,
  recommendedRecallCount: 4,
  shouldPauseNewLearningSuggestion: false,
  guidanceId:
    "Beban pengulangan ringan. Anda dapat melanjutkan materi baru dengan nyaman.",
  topDueItems: [],
};

export async function getLearnPathState(): Promise<LearnPathState> {
  const emptyState: LearnPathState = {
    dbConnected: false,
    dbStatusMessage: null,
    completedUnitIds: [],
    competencySnapshots: [],
    activeErrors: [],
    errorCountByKey: {},
    backlogReport: EMPTY_BACKLOG_REPORT,
  };

  if (!process.env.DATABASE_URL?.trim()) {
    return {
      ...emptyState,
      dbStatusMessage:
        "Database belum terhubung saat ini. Mode pratinjau aktif dan progres belum dapat disimpan.",
    };
  }

  try {
    const prisma = getPrisma();
    const now = new Date();
    const [completedUnits, competencies, errorRows] = await Promise.all([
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
      }),
      prisma.errorPattern.findMany({
        where: { status: { in: ["incidental", "recurring", "improving"] } },
        select: {
          itemId: true,
          competency: true,
          status: true,
          recentOccurrences: true,
          confusedWithItemId: true,
          errorType: true,
        },
      }),
    ]);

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

    const backlogReport = classifyReviewBacklog(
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

    return {
      dbConnected: true,
      dbStatusMessage: null,
      completedUnitIds: completedUnits.map((unit) => unit.unitId),
      competencySnapshots: competencies.map((row) => ({
        itemId: row.itemId,
        competency: row.competency,
        masteryStatus: row.masteryStatus,
        romajiStage: row.romajiStage,
        accuracyScore: row.accuracyScore,
        nextReviewAt: row.nextReviewAt ? row.nextReviewAt.toISOString() : null,
        lastPracticedAt: row.lastPracticedAt
          ? row.lastPracticedAt.toISOString()
          : null,
      })),
      activeErrors,
      errorCountByKey,
      backlogReport,
    };
  } catch {
    return {
      ...emptyState,
      dbStatusMessage:
        "Database belum terhubung saat ini. Mode pratinjau aktif dan progres belum dapat disimpan.",
    };
  }
}

export function evaluateCurrentUnitReadiness(
  unitId: string,
  state: LearnPathState,
): UnitReadinessResult | null {
  const unit = getUnitById(unitId);
  if (!unit) return null;

  const completedSet = new Set(state.completedUnitIds);
  const materialUnits = getUnitsByMaterial(unit.materialId);
  const priorUnits = materialUnits.filter(
    (candidate) => candidate.order < unit.order && completedSet.has(candidate.id),
  );
  const activeErrorItemIds = state.activeErrors
    .filter((err) => err.status === "recurring")
    .map((err) => err.itemId);

  return evaluateUnitReadiness({
    unit,
    completedUnitIds: state.completedUnitIds,
    priorUnits,
    competencySnapshots: state.competencySnapshots,
    activeErrorItemIds,
  });
}

export function buildUnitSessionPlan(
  unitId: string,
  state: LearnPathState,
): LearnSessionPlan | null {
  const unit = getUnitById(unitId);
  if (!unit) return null;

  const completedSet = new Set(state.completedUnitIds);
  const materialUnits = getUnitsByMaterial(unit.materialId);
  const priorUnits = materialUnits.filter(
    (candidate) => candidate.order < unit.order && completedSet.has(candidate.id),
  );
  const nextUnit =
    materialUnits.find((candidate) => candidate.order === unit.order + 1) ??
    null;

  const now = new Date();
  const seed = (now.getTime() % 1_000_000) + unit.order * 97;

  const plan = composeLearnSession({
    unit,
    priorUnits,
    competencySnapshot: state.competencySnapshots,
    activeErrorPatterns: state.activeErrors,
    romajiStageByKanaId: buildRomajiStageMap(state.competencySnapshots),
    recallTargetCount: state.backlogReport.recommendedRecallCount,
    nextUnitId: nextUnit?.id ?? null,
    seed,
    now,
  });

  return {
    ...plan,
    sessionInstanceId: crypto.randomUUID(),
  };
}

export interface CommitLearnCheckpointInput {
  sessionId: string;
  unitId: string;
  skippedRecall?: boolean;
  evidences: StagedEvidence[];
  now?: Date;
}

export interface CommitLearnCheckpointResult {
  unitId: string;
  completionCount: number;
  totalAnswered: number;
  correctCount: number;
  accuracyPercent: number;
  transitionsCount: number;
}

export async function commitLearnCheckpoint(
  input: CommitLearnCheckpointInput,
): Promise<CommitLearnCheckpointResult> {
  const unit = getUnitById(input.unitId);
  if (!unit) {
    throw new Error(`Unit '${input.unitId}' tidak ditemukan.`);
  }

  for (const ev of input.evidences) {
    if (!getLearningItemById(ev.itemId)) {
      throw new Error(`Item '${ev.itemId}' tidak valid.`);
    }
  }

  const now = input.now ?? new Date();
  const activityDate = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );

  const prisma = getPrisma();

  return prisma.$transaction(async (tx) => {
    // 1. Upsert unit progress atomically
    const unitProgress = await tx.unitProgress.upsert({
      where: { unitId: input.unitId },
      create: {
        unitId: input.unitId,
        status: "completed",
        completionCount: 1,
        firstCompletedAt: now,
        lastCompletedAt: now,
      },
      update: {
        status: "completed",
        completionCount: { increment: 1 },
        lastCompletedAt: now,
      },
    });

    // 2. Insert all confirmed evidence logs
    if (input.evidences.length > 0) {
      await tx.evidenceLog.createMany({
        data: input.evidences.map((ev) => ({
          source: "learn_checkpoint",
          sessionId: input.sessionId,
          unitId: input.unitId,
          itemId: ev.itemId,
          competency: ev.competency,
          activityType: ev.activityType,
          isCorrect: ev.isCorrect,
          supportLevel: ev.supportLevel,
          expectedAnswer: ev.expectedAnswer,
          givenAnswer: ev.givenAnswer,
          responseTimeMs: Math.max(0, Math.round(ev.responseTimeMs)),
          metadata: {
            segment: ev.segment,
            exerciseId: ev.exerciseId,
            confusedWithItemId: ev.confusedWithItemId ?? null,
            skippedRecall: Boolean(input.skippedRecall),
          },
          createdAt: now,
        })),
      });
    }

    // 3. Group evidences by (itemId, competency) & update competency_states
    const groups = new Map<
      string,
      { itemId: string; competency: LearnCompetency; items: StagedEvidence[] }
    >();
    for (const ev of input.evidences) {
      const key = `${ev.itemId}:${ev.competency}`;
      const existingGroup = groups.get(key);
      if (existingGroup) {
        existingGroup.items.push(ev);
      } else {
        groups.set(key, {
          itemId: ev.itemId,
          competency: ev.competency,
          items: [ev],
        });
      }
    }

    let transitionsCount = 0;

    for (const [id, group] of groups.entries()) {
      const [existingRow, distinctActivities, recurringCount] =
        await Promise.all([
          tx.competencyState.findUnique({ where: { id } }),
          tx.evidenceLog.findMany({
            where: {
              itemId: group.itemId,
              competency: group.competency,
            },
            distinct: ["activityType"],
            select: { activityType: true },
          }),
          tx.errorPattern.count({
            where: {
              itemId: group.itemId,
              competency: group.competency,
              status: "recurring",
            },
          }),
        ]);

      const currentState: ExistingCompetencyState | null = existingRow
        ? {
            itemId: existingRow.itemId,
            itemType: existingRow.itemType,
            competency: group.competency,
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
        group.items,
        now,
        {
          distinctActivityTypesCount: distinctActivities.length,
          hasRecurringError: recurringCount > 0,
        },
      );

      const learningItem = getLearningItemById(group.itemId);
      await tx.competencyState.upsert({
        where: { id },
        create: {
          id,
          itemId: group.itemId,
          itemType: learningItem?.itemType ?? "kana",
          competency: group.competency,
          ...evaluated.nextState,
        },
        update: {
          ...evaluated.nextState,
        },
      });

      if (evaluated.transition) {
        transitionsCount += 1;
        await tx.masteryTransition.create({
          data: {
            itemId: group.itemId,
            competency: group.competency,
            fromStatus: evaluated.transition.fromStatus,
            toStatus: evaluated.transition.toStatus,
            reason: evaluated.transition.reason,
            createdAt: now,
          },
        });
      }
    }

    // 4. Update error patterns & recovery streaks
    const { errorDeltas, correctSignals } = aggregateErrorPatterns(
      input.evidences,
    );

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
          data: {
            resolvedStreak: nextStreak,
            status: nextStatus,
          },
        });
      }
    }

    // 5. Update daily activity log
    await tx.dailyActivity.upsert({
      where: { activityDate },
      create: {
        activityDate,
        learnUnitsCompleted: 1,
        practiceItemsCompleted: 0,
      },
      update: {
        learnUnitsCompleted: { increment: 1 },
      },
    });

    const totalAnswered = input.evidences.length;
    const correctCount = input.evidences.filter((ev) => ev.isCorrect).length;
    const accuracyPercent =
      totalAnswered > 0 ? Math.round((correctCount / totalAnswered) * 100) : 0;

    return {
      unitId: input.unitId,
      completionCount: unitProgress.completionCount,
      totalAnswered,
      correctCount,
      accuracyPercent,
      transitionsCount,
    };
  });
}

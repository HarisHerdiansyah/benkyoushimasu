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
import type { Prisma } from "@/generated/prisma/client";
import { getPrisma, logSafeServerError } from "@/lib/prisma";
import {
  buildBacklogReportFromRows,
  buildErrorSummariesAndCounts,
  EMPTY_BACKLOG_REPORT,
  toUtcDayStart,
} from "@/db/repositories/shared";

export interface LearnPathState {
  dbConnected: boolean;
  dbStatusMessage: string | null;
  completedUnitIds: string[];
  competencySnapshots: PriorCompetencySnapshot[];
  activeErrors: ActiveErrorSummary[];
  errorCountByKey: Record<string, number>;
  backlogReport: ReviewBacklogReport;
}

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

    const { activeErrors, errorCountByKey } =
      buildErrorSummariesAndCounts(errorRows);

    const backlogReport = buildBacklogReportFromRows(
      competencies,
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
  } catch (error) {
    logSafeServerError("db/learn/getLearnPathState", error);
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
  const activityDate = toUtcDayStart(now);

  const prisma = getPrisma();

  try {
    return await prisma.$transaction(
      async (tx) => {
        // 0. Idempotency check per sessionId
        const existingCommit = await tx.learnCheckpointCommit.findUnique({
          where: { sessionId: input.sessionId },
        });
        if (existingCommit) {
          return {
            unitId: existingCommit.unitId,
            completionCount: existingCommit.completionCount,
            totalAnswered: existingCommit.totalAnswered,
            correctCount: existingCommit.correctCount,
            accuracyPercent: existingCommit.accuracyPercent,
            transitionsCount: existingCommit.transitionsCount,
          };
        }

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

      // 3. Group non-tracing mastery evidences by (itemId, competency) & batch-load state
      const masteryEvidences = input.evidences.filter(
        (ev) => ev.supportLevel !== "tracing",
      );
      const groups = new Map<
        string,
        { itemId: string; competency: LearnCompetency; items: StagedEvidence[] }
      >();
      for (const ev of masteryEvidences) {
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

      const groupIds = Array.from(groups.keys());
      const uniqueItemIds = Array.from(
        new Set(masteryEvidences.map((ev) => ev.itemId)),
      );

      type MutableErrorPattern = {
        id: string;
        itemId: string;
        competency: Prisma.ErrorPatternCreateManyInput["competency"];
        errorType: string;
        confusedWithItemId: string | null;
        totalOccurrences: number;
        recentOccurrences: number;
        resolvedStreak: number;
        status: Prisma.ErrorPatternCreateManyInput["status"];
        firstSeenAt: Date;
        lastSeenAt: Date;
        isNew: boolean;
        dirty: boolean;
      };

      let transitionsCount = 0;
      const patternsById = new Map<string, MutableErrorPattern>();

      if (groupIds.length > 0) {
        // Sequential batched reads inside interactive transaction (3 round-trips total)
        const existingCompetencyRows = await tx.competencyState.findMany({
          where: { id: { in: groupIds } },
        });
        const distinctActivityRows = await tx.evidenceLog.findMany({
          where: { itemId: { in: uniqueItemIds } },
          distinct: ["itemId", "competency", "activityType"],
          select: { itemId: true, competency: true, activityType: true },
        });
        const existingErrorRows = await tx.errorPattern.findMany({
          where: { itemId: { in: uniqueItemIds } },
        });

        const existingById = new Map(
          existingCompetencyRows.map((row) => [row.id, row]),
        );

        const distinctCountByKey = new Map<string, number>();
        for (const row of distinctActivityRows) {
          const key = `${row.itemId}:${row.competency}`;
          distinctCountByKey.set(key, (distinctCountByKey.get(key) ?? 0) + 1);
        }

        const recurringKeys = new Set<string>();
        for (const row of existingErrorRows) {
          if (row.status === "recurring") {
            recurringKeys.add(`${row.itemId}:${row.competency}`);
          }
          patternsById.set(row.id, {
            id: row.id,
            itemId: row.itemId,
            competency: row.competency,
            errorType: row.errorType,
            confusedWithItemId: row.confusedWithItemId,
            totalOccurrences: row.totalOccurrences,
            recentOccurrences: row.recentOccurrences,
            resolvedStreak: row.resolvedStreak,
            status: row.status,
            firstSeenAt: row.firstSeenAt,
            lastSeenAt: row.lastSeenAt,
            isNew: false,
            dirty: false,
          });
        }

        const competenciesToCreate: Prisma.CompetencyStateCreateManyInput[] =
          [];
        const competenciesToUpdate: {
          id: string;
          data: Prisma.CompetencyStateUpdateInput;
        }[] = [];
        const transitionsToCreate: Prisma.MasteryTransitionCreateManyInput[] =
          [];

        for (const [id, group] of groups.entries()) {
          const existingRow = existingById.get(id);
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
              distinctActivityTypesCount: distinctCountByKey.get(id) ?? 0,
              hasRecurringError: recurringKeys.has(id),
            },
          );

          if (existingRow) {
            competenciesToUpdate.push({
              id,
              data: { ...evaluated.nextState },
            });
          } else {
            const learningItem = getLearningItemById(group.itemId);
            competenciesToCreate.push({
              id,
              itemId: group.itemId,
              itemType: learningItem?.itemType ?? "kana",
              competency: group.competency,
              ...evaluated.nextState,
            });
          }

          if (evaluated.transition) {
            transitionsCount += 1;
            transitionsToCreate.push({
              itemId: group.itemId,
              competency: group.competency,
              fromStatus: evaluated.transition.fromStatus,
              toStatus: evaluated.transition.toStatus,
              reason: evaluated.transition.reason,
              createdAt: now,
            });
          }
        }

        if (competenciesToCreate.length > 0) {
          await tx.competencyState.createMany({ data: competenciesToCreate });
        }
        for (const item of competenciesToUpdate) {
          await tx.competencyState.update({
            where: { id: item.id },
            data: item.data,
          });
        }
        if (transitionsToCreate.length > 0) {
          await tx.masteryTransition.createMany({ data: transitionsToCreate });
        }

        // 4. Update error patterns & recovery streaks in memory, then batch write
        const { errorDeltas, correctSignals } =
          aggregateErrorPatterns(masteryEvidences);

        for (const delta of errorDeltas) {
          const existingPattern = patternsById.get(delta.id);
          if (existingPattern) {
            const totalOccurrences =
              existingPattern.totalOccurrences + delta.occurrencesToAdd;
            existingPattern.totalOccurrences = totalOccurrences;
            existingPattern.recentOccurrences += delta.occurrencesToAdd;
            existingPattern.resolvedStreak = 0;
            existingPattern.status = computeNextErrorPatternStatus(
              totalOccurrences,
              0,
            );
            existingPattern.lastSeenAt = now;
            existingPattern.dirty = true;
          } else {
            patternsById.set(delta.id, {
              id: delta.id,
              itemId: delta.itemId,
              competency: delta.competency,
              errorType: delta.errorType,
              confusedWithItemId: delta.confusedWithItemId,
              totalOccurrences: delta.occurrencesToAdd,
              recentOccurrences: delta.occurrencesToAdd,
              resolvedStreak: 0,
              status: computeNextErrorPatternStatus(delta.occurrencesToAdd, 0),
              firstSeenAt: now,
              lastSeenAt: now,
              isNew: true,
              dirty: true,
            });
          }
        }

        for (const signal of correctSignals) {
          for (const pattern of patternsById.values()) {
            if (
              pattern.itemId === signal.itemId &&
              pattern.competency === signal.competency &&
              (pattern.status === "incidental" ||
                pattern.status === "recurring" ||
                pattern.status === "improving")
            ) {
              const nextStreak = pattern.resolvedStreak + signal.correctCount;
              pattern.resolvedStreak = nextStreak;
              pattern.status = computeNextErrorPatternStatus(
                pattern.totalOccurrences,
                nextStreak,
              );
              pattern.dirty = true;
            }
          }
        }

        const newErrorPatterns: Prisma.ErrorPatternCreateManyInput[] = [];
        const updatedErrorPatterns: MutableErrorPattern[] = [];
        for (const pattern of patternsById.values()) {
          if (!pattern.dirty) continue;
          if (pattern.isNew) {
            newErrorPatterns.push({
              id: pattern.id,
              itemId: pattern.itemId,
              competency: pattern.competency,
              errorType: pattern.errorType,
              confusedWithItemId: pattern.confusedWithItemId,
              totalOccurrences: pattern.totalOccurrences,
              recentOccurrences: pattern.recentOccurrences,
              resolvedStreak: pattern.resolvedStreak,
              status: pattern.status,
              firstSeenAt: pattern.firstSeenAt,
              lastSeenAt: pattern.lastSeenAt,
            });
          } else {
            updatedErrorPatterns.push(pattern);
          }
        }

        if (newErrorPatterns.length > 0) {
          await tx.errorPattern.createMany({ data: newErrorPatterns });
        }
        for (const pattern of updatedErrorPatterns) {
          await tx.errorPattern.update({
            where: { id: pattern.id },
            data: {
              totalOccurrences: pattern.totalOccurrences,
              recentOccurrences: pattern.recentOccurrences,
              resolvedStreak: pattern.resolvedStreak,
              status: pattern.status,
              lastSeenAt: pattern.lastSeenAt,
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

      const totalAnswered = masteryEvidences.length;
      const correctCount = masteryEvidences.filter((ev) => ev.isCorrect).length;
      const accuracyPercent =
        totalAnswered > 0 ? Math.round((correctCount / totalAnswered) * 100) : 0;

      await tx.learnCheckpointCommit.create({
        data: {
          sessionId: input.sessionId,
          unitId: input.unitId,
          completionCount: unitProgress.completionCount,
          totalAnswered,
          correctCount,
          accuracyPercent,
          transitionsCount,
          committedAt: now,
        },
      });

      return {
        unitId: input.unitId,
        completionCount: unitProgress.completionCount,
        totalAnswered,
        correctCount,
        accuracyPercent,
        transitionsCount,
      };
    },
    { maxWait: 10_000, timeout: 25_000 },
  );
  } catch (error) {
    if ((error as { code?: unknown } | null)?.code === "P2002") {
      const existingCommit = await prisma.learnCheckpointCommit.findUnique({
        where: { sessionId: input.sessionId },
      });
      if (existingCommit) {
        return {
          unitId: existingCommit.unitId,
          completionCount: existingCommit.completionCount,
          totalAnswered: existingCommit.totalAnswered,
          correctCount: existingCommit.correctCount,
          accuracyPercent: existingCommit.accuracyPercent,
          transitionsCount: existingCommit.transitionsCount,
        };
      }
    }
    throw error;
  }
}

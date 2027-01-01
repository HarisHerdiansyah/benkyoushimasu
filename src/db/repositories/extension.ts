import {
  ALL_UNITS,
  getKanaById,
  getLearningItemById,
  getVocabById,
} from "@/content/registry";
import { toUtcDayStart } from "@/db/repositories/shared";
import {
  composeExtensionDrillBatch,
  type ExtensionDrillBatch,
  type ExtensionScriptFilter,
} from "@/domain/extension/drill-composer";
import {
  aggregateErrorPatterns,
  computeNextErrorPatternStatus,
  evaluateCompetencyUpdate,
  type CompetencyType,
  type ExistingCompetencyState,
  type SupportLevel,
} from "@/domain/mastery/checkpoint-evaluator";
import type { PriorCompetencySnapshot } from "@/domain/session/types";
import { getPrisma, logSafeServerError } from "@/lib/prisma";

export interface CommitExtensionEvidenceInput {
  sessionId: string;
  source: "vocab" | "generated";
  vocabId?: string;
  kanaItemIds?: string[];
  isCorrect: boolean;
  supportLevel: SupportLevel;
  expectedAnswer: string;
  givenAnswer: string;
  responseTimeMs: number;
}

export interface CommitExtensionEvidenceResult {
  persisted: boolean;
  recordedItemsCount: number;
  transitionedCount: number;
}

function collectUnlockedKanaIds(completedUnitIds: readonly string[]): string[] {
  const completedSet = new Set(completedUnitIds);
  const seen = new Set<string>();
  const unlocked: string[] = [];

  for (const unit of ALL_UNITS) {
    if (!completedSet.has(unit.id)) continue;
    if (unit.materialId !== "hiragana" && unit.materialId !== "katakana") {
      continue;
    }
    for (const itemId of unit.targetItemIds) {
      if (!seen.has(itemId) && getKanaById(itemId)) {
        seen.add(itemId);
        unlocked.push(itemId);
      }
    }
  }

  return unlocked;
}

export async function getExtensionDrillBatch(options: {
  count?: number;
  scriptFilter?: ExtensionScriptFilter;
  seed?: number;
}): Promise<{ dbConnected: boolean; batch: ExtensionDrillBatch }> {
  const now = new Date();

  if (!process.env.DATABASE_URL?.trim()) {
    return {
      dbConnected: false,
      batch: composeExtensionDrillBatch({
        unlockedKanaIds: [],
        completedUnitsCount: 0,
        competencySnapshots: [],
        activeErrorItemIds: [],
        count: options.count,
        scriptFilter: options.scriptFilter,
        seed: options.seed,
        now,
      }),
    };
  }

  try {
    const prisma = getPrisma();
    const [completedUnits, competencies, errorPatterns] = await Promise.all([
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
        select: { itemId: true },
      }),
    ]);

    const completedUnitIds = completedUnits.map((row) => row.unitId);
    const unlockedKanaIds = collectUnlockedKanaIds(completedUnitIds);

    const competencySnapshots: PriorCompetencySnapshot[] = competencies.map(
      (row) => ({
        itemId: row.itemId,
        competency: row.competency as CompetencyType,
        masteryStatus:
          row.masteryStatus as PriorCompetencySnapshot["masteryStatus"],
        romajiStage: row.romajiStage as PriorCompetencySnapshot["romajiStage"],
        accuracyScore: row.accuracyScore,
        stabilityDays: row.stabilityDays,
        nextReviewAt: row.nextReviewAt?.toISOString() ?? null,
        lastPracticedAt: row.lastPracticedAt?.toISOString() ?? null,
      }),
    );

    const activeErrorItemIds = errorPatterns.map((row) => row.itemId);

    const batch = composeExtensionDrillBatch({
      unlockedKanaIds,
      completedUnitsCount: completedUnitIds.length,
      competencySnapshots,
      activeErrorItemIds,
      count: options.count,
      scriptFilter: options.scriptFilter,
      seed: options.seed,
      now,
    });

    return { dbConnected: true, batch };
  } catch (error) {
    logSafeServerError("repositories/extension/getExtensionDrillBatch", error);
    throw error;
  }
}

export async function commitExtensionDrillEvidence(
  input: CommitExtensionEvidenceInput,
): Promise<CommitExtensionEvidenceResult> {
  if (!process.env.DATABASE_URL?.trim()) {
    throw new Error("Database tidak tersedia untuk menyimpan bukti latihan.");
  }

  interface TargetEntry {
    itemId: string;
    itemType: "kana" | "vocab";
    competency: CompetencyType;
    activityType: string;
  }

  const targets: TargetEntry[] = [];

  if (input.source === "vocab") {
    const vocab = input.vocabId ? getVocabById(input.vocabId) : undefined;
    if (!vocab) {
      throw new Error("Kosakata tidak ditemukan di katalog.");
    }
    targets.push({
      itemId: vocab.id,
      itemType: "vocab",
      competency: "reading",
      activityType: "reading",
    });
  } else {
    const rawIds = Array.from(new Set(input.kanaItemIds ?? []));
    const validKanas = rawIds
      .map((id) => getKanaById(id))
      .filter((item): item is NonNullable<typeof item> => Boolean(item));
    const primaryKanas = validKanas.filter(
      (item) => item.category !== "sokuon" && item.category !== "choonpu",
    );
    const chosen = (primaryKanas.length > 0 ? primaryKanas : validKanas).slice(
      0,
      4,
    );
    if (chosen.length === 0) {
      throw new Error("Daftar karakter kana tidak valid.");
    }
    for (const kana of chosen) {
      const summary = getLearningItemById(kana.id);
      if (!summary) continue;
      targets.push({
        itemId: kana.id,
        itemType: summary.itemType,
        competency: "recall",
        activityType: "recall",
      });
    }
  }

  const prisma = getPrisma();
  const now = new Date();
  const activityDate = toUtcDayStart(now);

  return prisma.$transaction(
    async (tx) => {
      await tx.evidenceLog.createMany({
        data: targets.map((target) => ({
          sessionId: input.sessionId,
          source: "practice",
          itemId: target.itemId,
          itemType: target.itemType,
          competency: target.competency,
          activityType: target.activityType,
          isCorrect: input.isCorrect,
          supportLevel: input.supportLevel,
          expectedAnswer: input.expectedAnswer,
          givenAnswer: input.givenAnswer,
          confusedWithItemId: null,
          responseTimeMs: Math.max(0, Math.round(input.responseTimeMs)),
          createdAt: now,
        })),
      });

      const compIds = targets.map((t) => `${t.itemId}:${t.competency}`);
      const targetItemIds = targets.map((t) => t.itemId);
      const targetCompetencies = Array.from(
        new Set(targets.map((t) => t.competency)),
      );

      const [existingCompRows, activityPairs, activeErrorRows] =
        await Promise.all([
          tx.competencyState.findMany({
            where: { id: { in: compIds } },
          }),
          tx.evidenceLog.groupBy({
            by: ["itemId", "competency", "activityType"],
            where: {
              itemId: { in: targetItemIds },
              competency: { in: targetCompetencies },
              supportLevel: { not: "tracing" },
            },
          }),
          tx.errorPattern.findMany({
            where: {
              itemId: { in: targetItemIds },
              competency: { in: targetCompetencies },
              status: { in: ["incidental", "recurring", "improving"] },
            },
          }),
        ]);

      const existingCompMap = new Map(
        existingCompRows.map((row) => [row.id, row]),
      );

      const activityCountMap = new Map<string, number>();
      for (const pair of activityPairs) {
        const key = `${pair.itemId}:${pair.competency}`;
        activityCountMap.set(key, (activityCountMap.get(key) ?? 0) + 1);
      }

      const recurringKeySet = new Set<string>();
      const activeErrorsByKey = new Map<string, typeof activeErrorRows>();
      for (const row of activeErrorRows) {
        const key = `${row.itemId}:${row.competency}`;
        if (row.status === "recurring") {
          recurringKeySet.add(key);
        }
        const list = activeErrorsByKey.get(key) ?? [];
        list.push(row);
        activeErrorsByKey.set(key, list);
      }

      let transitionedCount = 0;

      for (const target of targets) {
        const compId = `${target.itemId}:${target.competency}`;
        const existingRow = existingCompMap.get(compId);
        const currentState: ExistingCompetencyState | null = existingRow
          ? {
              itemId: existingRow.itemId,
              itemType: existingRow.itemType as "kana" | "vocab",
              competency: existingRow.competency as CompetencyType,
              masteryStatus:
                existingRow.masteryStatus as ExistingCompetencyState["masteryStatus"],
              romajiStage:
                existingRow.romajiStage as ExistingCompetencyState["romajiStage"],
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
              itemId: target.itemId,
              competency: target.competency,
              isCorrect: input.isCorrect,
              supportLevel: input.supportLevel,
              confusedWithItemId: null,
            },
          ],
          now,
          {
            distinctActivityTypesCount: activityCountMap.get(compId) ?? 1,
            hasRecurringError: recurringKeySet.has(compId),
          },
        );

        await tx.competencyState.upsert({
          where: { id: compId },
          create: {
            id: compId,
            itemId: target.itemId,
            itemType: target.itemType,
            competency: target.competency,
            ...evaluated.nextState,
          },
          update: {
            ...evaluated.nextState,
          },
        });

        if (evaluated.transition) {
          transitionedCount += 1;
          await tx.masteryTransition.create({
            data: {
              itemId: target.itemId,
              competency: target.competency,
              fromStatus: evaluated.transition.fromStatus,
              toStatus: evaluated.transition.toStatus,
              reason: evaluated.transition.reason,
              createdAt: now,
            },
          });
        }
      }

      const { errorDeltas, correctSignals } = aggregateErrorPatterns(
        targets.map((target) => ({
          itemId: target.itemId,
          competency: target.competency,
          isCorrect: input.isCorrect,
          supportLevel: input.supportLevel,
          confusedWithItemId: null,
        })),
      );

      if (errorDeltas.length > 0) {
        const deltaIds = errorDeltas.map((d) => d.id);
        const existingDeltaRows = await tx.errorPattern.findMany({
          where: { id: { in: deltaIds } },
        });
        const existingDeltaMap = new Map(
          existingDeltaRows.map((row) => [row.id, row]),
        );

        for (const delta of errorDeltas) {
          const existingPattern = existingDeltaMap.get(delta.id);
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
      }

      for (const signal of correctSignals) {
        const key = `${signal.itemId}:${signal.competency}`;
        const activePatterns = activeErrorsByKey.get(key) ?? [];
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
        recordedItemsCount: targets.length,
        transitionedCount,
      };
    },
    { maxWait: 10_000, timeout: 25_000 },
  );
}

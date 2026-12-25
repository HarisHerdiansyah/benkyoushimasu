import { getLearningItemById } from "@/content/registry";
import type { UnitDefinition } from "@/content/types";
import type { PriorCompetencySnapshot } from "@/domain/session/types";

export type ReadinessLevel =
  | "locked"
  | "ready"
  | "ready_with_scaffolding"
  | "review_recommended";

export interface UnitReadinessResult {
  level: ReadinessLevel;
  canStart: boolean;
  readinessScore: number;
  missingPrerequisiteIds: string[];
  scaffoldingRecommended: boolean;
  weakItemIds: string[];
  summaryId: string;
}

const READINESS_COMPETENCIES = new Set([
  "visual_recognition",
  "sound_recognition",
  "recall",
  "reading",
  "listening",
]);

export interface EvaluateUnitReadinessParams {
  unit: UnitDefinition;
  completedUnitIds: readonly string[];
  priorUnits: readonly UnitDefinition[];
  competencySnapshots: readonly PriorCompetencySnapshot[];
  activeErrorItemIds?: readonly string[];
}

export function evaluateUnitReadiness({
  unit,
  completedUnitIds,
  priorUnits,
  competencySnapshots,
  activeErrorItemIds = [],
}: EvaluateUnitReadinessParams): UnitReadinessResult {
  const completedSet = new Set(completedUnitIds);
  const missingPrerequisiteIds = unit.prerequisiteUnitIds.filter(
    (id) => !completedSet.has(id),
  );

  if (missingPrerequisiteIds.length > 0) {
    return {
      level: "locked",
      canStart: false,
      readinessScore: 0,
      missingPrerequisiteIds,
      scaffoldingRecommended: false,
      weakItemIds: [],
      summaryId: "Selesaikan unit prasyarat terlebih dahulu sebelum membuka unit ini.",
    };
  }

  if (unit.prerequisiteUnitIds.length === 0 || priorUnits.length === 0) {
    return {
      level: "ready",
      canStart: true,
      readinessScore: 100,
      missingPrerequisiteIds: [],
      scaffoldingRecommended: false,
      weakItemIds: [],
      summaryId: "Fondasi awal siap dimulai.",
    };
  }

  const errorItemSet = new Set(activeErrorItemIds);
  const snapshotsByItem = new Map<string, PriorCompetencySnapshot[]>();
  for (const row of competencySnapshots) {
    // PRD §9.5: One weak productive skill (e.g. handwriting) must not block progression.
    if (!READINESS_COMPETENCIES.has(row.competency)) continue;
    const list = snapshotsByItem.get(row.itemId) ?? [];
    list.push(row);
    snapshotsByItem.set(row.itemId, list);
  }

  const seenItemIds = new Set<string>();
  const prereqItemIds: string[] = [];
  for (const prereq of priorUnits) {
    for (const itemId of prereq.targetItemIds) {
      if (!seenItemIds.has(itemId)) {
        seenItemIds.add(itemId);
        prereqItemIds.push(itemId);
      }
    }
  }

  let totalScore = 0;
  const weakItemIds: string[] = [];

  for (const itemId of prereqItemIds) {
    const rows = snapshotsByItem.get(itemId) ?? [];
    const itemScore =
      rows.length > 0
        ? rows.reduce((sum, row) => sum + row.accuracyScore, 0) / rows.length
        : 0.7;

    totalScore += itemScore;
    if (itemScore < 0.65 || errorItemSet.has(itemId)) {
      weakItemIds.push(itemId);
    }
  }

  const readinessScore =
    prereqItemIds.length > 0
      ? Math.round((totalScore / prereqItemIds.length) * 100)
      : 100;

  const limitedWeakIds = weakItemIds.slice(0, 5);
  const weakLabels = limitedWeakIds
    .slice(0, 3)
    .map((id) => getLearningItemById(id)?.displayText)
    .filter(Boolean)
    .join(", ");

  if (readinessScore >= 75 && limitedWeakIds.length <= 1) {
    return {
      level: "ready",
      canStart: true,
      readinessScore,
      missingPrerequisiteIds: [],
      scaffoldingRecommended: false,
      weakItemIds: limitedWeakIds,
      summaryId: "Fondasi materi sebelumnya sudah baik untuk melanjutkan.",
    };
  }

  if (readinessScore >= 50) {
    return {
      level: "ready_with_scaffolding",
      canStart: true,
      readinessScore,
      missingPrerequisiteIds: [],
      scaffoldingRecommended: true,
      weakItemIds: limitedWeakIds,
      summaryId: weakLabels
        ? `Anda siap lanjut. Karakter ${weakLabels} masih berkembang sehingga akan tetap diberi bantuan dan diulang di awal sesi.`
        : "Anda siap lanjut. Beberapa karakter sebelumnya akan tetap diulang di awal sesi sebagai penguatan.",
    };
  }

  return {
    level: "review_recommended",
    canStart: true,
    readinessScore,
    missingPrerequisiteIds: [],
    scaffoldingRecommended: true,
    weakItemIds: limitedWeakIds,
    summaryId: weakLabels
      ? `Disarankan memperkuat ${weakLabels} terlebih dahulu, tetapi Anda tetap bebas melanjutkan ke unit ini dengan bantuan tambahan.`
      : "Disarankan mengulang materi sebelumnya sebentar, namun Anda tetap dapat melanjutkan ke unit ini.",
  };
}

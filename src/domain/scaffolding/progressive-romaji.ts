import type { VocabSegment } from "@/content/types";
import type { RomajiStage } from "@/domain/mastery/checkpoint-evaluator";
import type { PriorCompetencySnapshot } from "@/domain/session/types";

export type SegmentRomajiVisibility = "visible" | "peekable" | "hidden";

export type RomajiDisplayContext = "intro" | "reading" | "recall";

export interface ResolvedRomajiSegment {
  char: string;
  romaji: string;
  kanaItemId: string;
  stage: RomajiStage;
  visibility: SegmentRomajiVisibility;
}

const STAGE_RANK: Record<RomajiStage, number> = {
  newly_introduced: 0,
  maintenance: 1,
  familiarization: 2,
  provisional: 3,
  independent: 4,
};

const STAGE_LABELS_ID: Record<RomajiStage, string> = {
  newly_introduced: "Baru diperkenalkan",
  familiarization: "Pengakraban",
  provisional: "Sementara (bisa diintip)",
  independent: "Mandiri",
  maintenance: "Perlu penguatan sementara",
};

export function resolveSegmentVisibility(
  stage: RomajiStage,
  context: RomajiDisplayContext,
): SegmentRomajiVisibility {
  if (context === "intro") {
    return "visible";
  }

  if (
    stage === "newly_introduced" ||
    stage === "familiarization" ||
    stage === "maintenance"
  ) {
    return "visible";
  }

  if (stage === "provisional") {
    return "peekable";
  }

  return "hidden";
}

export function computeWeakestRomajiStage(
  stages: readonly RomajiStage[],
): RomajiStage {
  if (stages.length === 0) {
    return "newly_introduced";
  }

  let weakest = stages[0];
  for (let i = 1; i < stages.length; i++) {
    const candidate = stages[i];
    if (STAGE_RANK[candidate] < STAGE_RANK[weakest]) {
      weakest = candidate;
    }
  }
  return weakest;
}

export function buildRomajiStageMap(
  snapshots: readonly PriorCompetencySnapshot[],
): Record<string, RomajiStage> {
  const byItem = new Map<string, RomajiStage[]>();
  for (const snapshot of snapshots) {
    if (!snapshot.romajiStage) continue;
    const list = byItem.get(snapshot.itemId) ?? [];
    list.push(snapshot.romajiStage);
    byItem.set(snapshot.itemId, list);
  }

  const result: Record<string, RomajiStage> = {};
  for (const [itemId, stages] of byItem.entries()) {
    result[itemId] = computeWeakestRomajiStage(stages);
  }
  return result;
}

export function resolveWordRomajiSegments(
  segments: readonly VocabSegment[],
  romajiStageByKanaId: Readonly<Record<string, RomajiStage>> | undefined,
  context: RomajiDisplayContext,
): ResolvedRomajiSegment[] {
  return segments.map((segment) => {
    const stage: RomajiStage =
      romajiStageByKanaId?.[segment.kanaItemId] ?? "newly_introduced";
    return {
      char: segment.char,
      romaji: segment.romaji,
      kanaItemId: segment.kanaItemId,
      stage,
      visibility: resolveSegmentVisibility(stage, context),
    };
  });
}

export function getRomajiStageLabelId(stage: RomajiStage): string {
  return STAGE_LABELS_ID[stage];
}

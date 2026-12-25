import { describe, expect, it } from "vitest";
import { HIRAGANA_UNITS } from "@/content/hiragana/curriculum";
import { evaluateUnitReadiness } from "@/domain/readiness/evaluator";

describe("Readiness Evaluator (Readiness vs Mastery)", () => {
  const unit1 = HIRAGANA_UNITS[0];
  const unit2 = HIRAGANA_UNITS[1];

  it("mengunci unit bila prerequisite unit belum diselesaikan", () => {
    const result = evaluateUnitReadiness({
      unit: unit2,
      completedUnitIds: [],
      priorUnits: [],
      competencySnapshots: [],
    });

    expect(result.level).toBe("locked");
    expect(result.canStart).toBe(false);
    expect(result.missingPrerequisiteIds).toEqual([unit1.id]);
  });

  it("tetap membuka unit berikutnya dengan status 'ready' walaupun handwriting masih lemah", () => {
    const snapshots = unit1.targetItemIds.flatMap((itemId) => [
      {
        itemId,
        competency: "visual_recognition",
        masteryStatus: "developing" as const,
        accuracyScore: 0.9,
        nextReviewAt: null,
        lastPracticedAt: null,
      },
      {
        itemId,
        competency: "handwriting",
        masteryStatus: "not_yet_mastered" as const,
        accuracyScore: 0.1,
        nextReviewAt: null,
        lastPracticedAt: null,
      },
    ]);

    const result = evaluateUnitReadiness({
      unit: unit2,
      completedUnitIds: [unit1.id],
      priorUnits: [unit1],
      competencySnapshots: snapshots,
    });

    expect(result.canStart).toBe(true);
    expect(result.level).toBe("ready");
  });

  it("memberi status 'ready_with_scaffolding' saat sebagian karakter masih berkembang", () => {
    const snapshots = unit1.targetItemIds.map((itemId, idx) => ({
      itemId,
      competency: "visual_recognition",
      masteryStatus: "developing" as const,
      accuracyScore: idx < 2 ? 0.45 : 0.8,
      nextReviewAt: null,
      lastPracticedAt: null,
    }));

    const result = evaluateUnitReadiness({
      unit: unit2,
      completedUnitIds: [unit1.id],
      priorUnits: [unit1],
      competencySnapshots: snapshots,
    });

    expect(result.canStart).toBe(true);
    expect(result.level).toBe("ready_with_scaffolding");
    expect(result.scaffoldingRecommended).toBe(true);
    expect(result.weakItemIds.length).toBeGreaterThanOrEqual(2);
  });

  it("memberi saran lunak 'review_recommended' namun tetap tidak memblokir saat rata-rata < 50%", () => {
    const snapshots = unit1.targetItemIds.map((itemId) => ({
      itemId,
      competency: "recall",
      masteryStatus: "not_yet_mastered" as const,
      accuracyScore: 0.3,
      nextReviewAt: null,
      lastPracticedAt: null,
    }));

    const result = evaluateUnitReadiness({
      unit: unit2,
      completedUnitIds: [unit1.id],
      priorUnits: [unit1],
      competencySnapshots: snapshots,
    });

    expect(result.canStart).toBe(true);
    expect(result.level).toBe("review_recommended");
    expect(result.scaffoldingRecommended).toBe(true);
  });
});

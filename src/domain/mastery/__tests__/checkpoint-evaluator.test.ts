import { describe, expect, it } from "vitest";
import {
  aggregateErrorPatterns,
  computeNextErrorPatternStatus,
  evaluateCompetencyUpdate,
  type ExistingCompetencyState,
  type MasteryEvidenceInput,
} from "@/domain/mastery/checkpoint-evaluator";

function makeEvidence(
  overrides: Partial<MasteryEvidenceInput & { exerciseId?: string; segment?: string; activityType?: string; expectedAnswer?: string; givenAnswer?: string; responseTimeMs?: number }> = {},
): MasteryEvidenceInput & { exerciseId: string } {
  return {
    exerciseId: "ex-1",
    itemId: "hira-a",
    competency: "visual_recognition",
    isCorrect: true,
    supportLevel: "none",
    ...overrides,
  };
}

describe("Checkpoint Mastery Evaluator", () => {
  it("tidak mempromosikan ke mastered pada sesi pertama walau akurasi 100%", () => {
    const now = new Date("2026-12-25T10:00:00Z");
    const result = evaluateCompetencyUpdate(
      null,
      [makeEvidence(), makeEvidence({ exerciseId: "ex-2" })],
      now,
    );

    expect(result.nextState.masteryStatus).toBe("developing");
    expect(result.transition).toEqual({
      fromStatus: "not_yet_mastered",
      toStatus: "developing",
      reason: expect.stringContaining("Mulai menunjukkan pengenalan"),
    });
  });

  it("menahan status agar tidak mastered jika bantuan (hint) digunakan", () => {
    const previous: ExistingCompetencyState = {
      itemId: "hira-a",
      itemType: "kana",
      competency: "visual_recognition",
      masteryStatus: "developing",
      romajiStage: "familiarization",
      accuracyScore: 0.9,
      consistencyScore: 0.85,
      independenceScore: 0.5,
      retentionScore: 0.6,
      transferScore: 0.5,
      stabilityDays: 2,
      totalAttempts: 4,
      consecutiveCorrect: 3,
      nextReviewAt: new Date("2026-12-24T10:00:00Z"),
      lastPracticedAt: new Date("2026-12-23T10:00:00Z"),
    };

    const result = evaluateCompetencyUpdate(
      previous,
      [
        makeEvidence({ supportLevel: "hint" }),
        makeEvidence({ exerciseId: "ex-2", supportLevel: "hint" }),
      ],
      new Date("2026-12-25T10:00:00Z"),
    );

    expect(result.nextState.masteryStatus).toBe("developing");
    expect(result.nextState.independenceScore).toBeLessThan(0.8);
  });

  it("mempromosikan developing ke mastered setelah jeda retensi >= 24 jam dengan bukti mandiri kuat", () => {
    const previous: ExistingCompetencyState = {
      itemId: "hira-a",
      itemType: "kana",
      competency: "visual_recognition",
      masteryStatus: "developing",
      romajiStage: "provisional",
      accuracyScore: 0.9,
      consistencyScore: 0.85,
      independenceScore: 0.9,
      retentionScore: 0.25,
      transferScore: 0.25,
      stabilityDays: 2,
      totalAttempts: 4,
      consecutiveCorrect: 3,
      nextReviewAt: new Date("2026-12-24T10:00:00Z"),
      lastPracticedAt: new Date("2026-12-23T10:00:00Z"),
    };

    const result = evaluateCompetencyUpdate(
      previous,
      [makeEvidence(), makeEvidence({ exerciseId: "ex-2" })],
      new Date("2026-12-25T10:00:00Z"),
    );

    expect(result.nextState.masteryStatus).toBe("mastered");
    expect(result.nextState.romajiStage).toBe("independent");
    expect(result.nextState.stabilityDays).toBeGreaterThan(previous.stabilityDays);
    expect(result.transition?.toStatus).toBe("mastered");
  });

  it("menurunkan status mastered ke developing dan masuk romajiStage maintenance saat performa turun", () => {
    const previous: ExistingCompetencyState = {
      itemId: "hira-a",
      itemType: "kana",
      competency: "visual_recognition",
      masteryStatus: "mastered",
      romajiStage: "independent",
      accuracyScore: 0.95,
      consistencyScore: 0.95,
      independenceScore: 0.95,
      retentionScore: 0.85,
      transferScore: 0.75,
      stabilityDays: 10,
      totalAttempts: 8,
      consecutiveCorrect: 6,
      nextReviewAt: new Date("2026-12-25T10:00:00Z"),
      lastPracticedAt: new Date("2026-12-20T10:00:00Z"),
    };

    const result = evaluateCompetencyUpdate(
      previous,
      [
        makeEvidence({ isCorrect: false, givenAnswer: "o", confusedWithItemId: "hira-o" }),
        makeEvidence({ exerciseId: "ex-2", isCorrect: false, givenAnswer: "o", confusedWithItemId: "hira-o" }),
      ],
      new Date("2026-12-25T10:00:00Z"),
    );

    expect(result.nextState.masteryStatus).toBe("developing");
    expect(result.nextState.romajiStage).toBe("maintenance");
    expect(result.nextState.stabilityDays).toBeLessThan(previous.stabilityDays);
    expect(result.transition?.fromStatus).toBe("mastered");
    expect(result.transition?.toStatus).toBe("developing");
  });

  it("mengagregasi pola kesalahan confusion_pair dan menghitung status resolusi", () => {
    const { errorDeltas, correctSignals } = aggregateErrorPatterns([
      makeEvidence({
        isCorrect: false,
        givenAnswer: "o",
        confusedWithItemId: "hira-o",
      }),
      makeEvidence({
        exerciseId: "ex-2",
        isCorrect: false,
        givenAnswer: "o",
        confusedWithItemId: "hira-o",
      }),
      makeEvidence({
        exerciseId: "ex-3",
        isCorrect: false,
        itemId: "hira-i",
        givenAnswer: "u",
        confusedWithItemId: null,
      }),
      makeEvidence({ exerciseId: "ex-4", isCorrect: true }),
    ]);

    expect(errorDeltas).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "hira-a:visual_recognition:hira-o",
          errorType: "confusion_pair",
          confusedWithItemId: "hira-o",
          occurrencesToAdd: 2,
        }),
        expect.objectContaining({
          id: "hira-i:visual_recognition:general",
          errorType: "wrong_answer",
          confusedWithItemId: null,
          occurrencesToAdd: 1,
        }),
      ]),
    );
    expect(correctSignals).toEqual([
      { itemId: "hira-a", competency: "visual_recognition", correctCount: 1 },
    ]);

    expect(computeNextErrorPatternStatus(1, 0)).toBe("incidental");
    expect(computeNextErrorPatternStatus(2, 0)).toBe("recurring");
    expect(computeNextErrorPatternStatus(2, 2)).toBe("improving");
    expect(computeNextErrorPatternStatus(2, 4)).toBe("resolved");
  });

  it("mengabaikan bukti Tracing dari perhitungan mastery (PRD §7.3A)", () => {
    const now = new Date("2026-12-25T10:00:00Z");
    const result = evaluateCompetencyUpdate(
      null,
      [
        makeEvidence({
          competency: "handwriting",
          supportLevel: "tracing",
          isCorrect: true,
        }),
      ],
      now,
    );

    expect(result.nextState.masteryStatus).toBe("not_yet_mastered");
    expect(result.nextState.totalAttempts).toBe(0);
    expect(result.transition).toBeNull();
  });

  it("membatasi Copying maksimal pada developing dan mengizinkan Free Recall mencapai mastered", () => {
    const previous: ExistingCompetencyState = {
      itemId: "hira-sa",
      itemType: "kana",
      competency: "handwriting",
      masteryStatus: "developing",
      romajiStage: "familiarization",
      accuracyScore: 0.9,
      consistencyScore: 0.85,
      independenceScore: 0.4,
      retentionScore: 0.6,
      transferScore: 0.5,
      stabilityDays: 2,
      totalAttempts: 4,
      consecutiveCorrect: 3,
      nextReviewAt: new Date("2026-12-24T10:00:00Z"),
      lastPracticedAt: new Date("2026-12-23T10:00:00Z"),
    };

    const copyingRes = evaluateCompetencyUpdate(
      previous,
      [
        makeEvidence({
          itemId: "hira-sa",
          competency: "handwriting",
          supportLevel: "copying",
          isCorrect: true,
        }),
      ],
      new Date("2026-12-25T10:00:00Z"),
    );
    expect(copyingRes.nextState.masteryStatus).toBe("developing");

    const independentPrev: ExistingCompetencyState = {
      ...previous,
      independenceScore: 0.9,
    };
    const freeRecallRes = evaluateCompetencyUpdate(
      independentPrev,
      [
        makeEvidence({
          itemId: "hira-sa",
          competency: "handwriting",
          supportLevel: "none",
          isCorrect: true,
        }),
      ],
      new Date("2026-12-25T10:00:00Z"),
    );
    expect(freeRecallRes.nextState.masteryStatus).toBe("mastered");
  });

  it("meningkatkan skor transfer saat variasi aktivitas bertambah dan menahan mastered bila transfer belum cukup", () => {
    const previous: ExistingCompetencyState = {
      itemId: "hira-a",
      itemType: "kana",
      competency: "visual_recognition",
      masteryStatus: "developing",
      romajiStage: "provisional",
      accuracyScore: 0.9,
      consistencyScore: 0.9,
      independenceScore: 0.9,
      retentionScore: 0.6,
      transferScore: 0,
      stabilityDays: 2,
      totalAttempts: 5,
      consecutiveCorrect: 4,
      nextReviewAt: new Date("2026-12-24T10:00:00Z"),
      lastPracticedAt: new Date("2026-12-23T10:00:00Z"),
    };

    const singleActivity = evaluateCompetencyUpdate(
      previous,
      [makeEvidence({ isCorrect: true })],
      new Date("2026-12-25T10:00:00Z"),
      { distinctActivityTypesCount: 1 },
    );
    expect(singleActivity.nextState.transferScore).toBeGreaterThanOrEqual(0.25);

    const multiActivity = evaluateCompetencyUpdate(
      previous,
      [makeEvidence({ isCorrect: true })],
      new Date("2026-12-25T10:00:00Z"),
      { distinctActivityTypesCount: 2 },
    );
    expect(multiActivity.nextState.transferScore).toBeGreaterThan(
      singleActivity.nextState.transferScore,
    );
    expect(multiActivity.nextState.masteryStatus).toBe("mastered");
  });

  it("menurunkan status mastered dan mengunci stabilityDays=1 jika terdapat kesalahan berulang aktif", () => {
    const mastered: ExistingCompetencyState = {
      itemId: "hira-a",
      itemType: "kana",
      competency: "visual_recognition",
      masteryStatus: "mastered",
      romajiStage: "independent",
      accuracyScore: 0.9,
      consistencyScore: 0.9,
      independenceScore: 0.9,
      retentionScore: 0.8,
      transferScore: 0.6,
      stabilityDays: 12,
      totalAttempts: 8,
      consecutiveCorrect: 5,
      nextReviewAt: new Date("2026-12-25T10:00:00Z"),
      lastPracticedAt: new Date("2026-12-20T10:00:00Z"),
    };

    const demoted = evaluateCompetencyUpdate(
      mastered,
      [makeEvidence({ isCorrect: true })],
      new Date("2026-12-25T10:00:00Z"),
      { hasRecurringError: true },
    );

    expect(demoted.nextState.masteryStatus).toBe("developing");
    expect(demoted.nextState.romajiStage).toBe("maintenance");
    expect(demoted.nextState.stabilityDays).toBe(1);
    expect(demoted.transition?.reason).toContain("kesalahan berulang");
  });
});

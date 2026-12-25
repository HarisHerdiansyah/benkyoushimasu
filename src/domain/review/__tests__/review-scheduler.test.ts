import { describe, expect, it } from "vitest";
import {
  classifyReviewBacklog,
  scoreReviewPriority,
  type ActiveErrorSummary,
  type ReviewCandidate,
} from "@/domain/review/scheduler";

const NOW = new Date("2026-12-25T12:00:00Z");

function makeCandidate(
  overrides: Partial<ReviewCandidate> = {},
): ReviewCandidate {
  return {
    itemId: "hira-a",
    competency: "visual_recognition",
    masteryStatus: "developing",
    accuracyScore: 0.8,
    stabilityDays: 2,
    nextReviewAt: "2026-12-26T12:00:00Z",
    lastPracticedAt: "2026-12-24T12:00:00Z",
    ...overrides,
  };
}

describe("Hybrid Review Scheduler & Backlog Classifier", () => {
  it("memberi prioritas lebih tinggi untuk item terlambat + lemah + pola kesalahan berulang", () => {
    const errors: ActiveErrorSummary[] = [
      {
        itemId: "hira-o",
        competency: "visual_recognition",
        status: "recurring",
        recentOccurrences: 3,
        confusedWithItemId: "hira-a",
        errorType: "confusion_pair",
      },
    ];

    const strong = scoreReviewPriority(
      makeCandidate({
        itemId: "hira-i",
        masteryStatus: "mastered",
        accuracyScore: 0.96,
        nextReviewAt: "2027-01-05T12:00:00Z",
      }),
      errors,
      NOW,
    );

    const urgent = scoreReviewPriority(
      makeCandidate({
        itemId: "hira-o",
        masteryStatus: "not_yet_mastered",
        accuracyScore: 0.4,
        nextReviewAt: "2026-12-20T12:00:00Z",
      }),
      errors,
      NOW,
    );

    expect(urgent.priorityScore).toBeGreaterThan(strong.priorityScore);
    expect(urgent.isOverdue).toBe(true);
    expect(urgent.hasRecurringError).toBe(true);
  });

  it("membatasi skor keterlambatan saat pengguna lama tidak belajar (non-punitive)", () => {
    const veryLate = scoreReviewPriority(
      makeCandidate({
        nextReviewAt: "2026-06-01T12:00:00Z",
        stabilityDays: 1,
      }),
      [],
      NOW,
    );
    const moderateLate = scoreReviewPriority(
      makeCandidate({
        nextReviewAt: "2026-12-10T12:00:00Z",
        stabilityDays: 1,
      }),
      [],
      NOW,
    );

    expect(Number.isFinite(veryLate.priorityScore)).toBe(true);
    expect(veryLate.priorityScore).toBe(moderateLate.priorityScore);
  });

  it("mengklasifikasikan kondisi backlog low, growing, dan high dengan tepat", () => {
    const makeDue = (count: number) =>
      Array.from({ length: count }, (_, idx) =>
        makeCandidate({
          itemId: `hira-${idx}`,
          masteryStatus: "developing",
          nextReviewAt: "2026-12-20T12:00:00Z",
        }),
      );

    const low = classifyReviewBacklog(makeDue(2), [], NOW);
    expect(low.level).toBe("low");
    expect(low.recommendedRecallCount).toBe(4);
    expect(low.shouldPauseNewLearningSuggestion).toBe(false);

    const growing = classifyReviewBacklog(makeDue(7), [], NOW);
    expect(growing.level).toBe("growing");
    expect(growing.recommendedRecallCount).toBe(6);

    const high = classifyReviewBacklog(makeDue(15), [], NOW);
    expect(high.level).toBe("high");
    expect(high.recommendedRecallCount).toBe(8);
    expect(high.shouldPauseNewLearningSuggestion).toBe(true);
  });
});

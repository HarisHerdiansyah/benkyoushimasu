import { describe, expect, it } from "vitest";
import { buildPracticeRecommendations } from "@/domain/recommendations/practice-recommender";
import type { ReviewBacklogReport } from "@/domain/review/scheduler";

const GROWING_BACKLOG: ReviewBacklogReport = {
  level: "growing",
  dueCount: 6,
  urgentCount: 2,
  recommendedRecallCount: 6,
  shouldPauseNewLearningSuggestion: false,
  guidanceId: "Ada beberapa materi yang siap diulang.",
  topDueItems: [
    {
      itemId: "hira-i",
      competency: "recall",
      priorityScore: 70,
      isOverdue: true,
      overdueDays: 2,
      hasRecurringError: false,
      reasonId: "Waktunya diulang dan masih berkembang",
    },
  ],
};

describe("Unified Smart Practice Recommender", () => {
  it("memprioritaskan pola kesalahan > jadwal ulang > kompetensi lemah tanpa duplikat", () => {
    const recs = buildPracticeRecommendations({
      learnedItemIds: ["hira-a", "hira-i", "hira-u", "hira-e", "hira-o"],
      competencySnapshots: [
        {
          itemId: "hira-u",
          competency: "handwriting",
          masteryStatus: "not_yet_mastered",
          accuracyScore: 0.4,
          nextReviewAt: null,
          lastPracticedAt: null,
        },
        {
          itemId: "hira-a",
          competency: "visual_recognition",
          masteryStatus: "developing",
          accuracyScore: 0.5,
          nextReviewAt: null,
          lastPracticedAt: null,
        },
      ],
      activeErrors: [
        {
          itemId: "hira-a",
          competency: "visual_recognition",
          status: "recurring",
          recentOccurrences: 3,
          confusedWithItemId: "hira-o",
          errorType: "confusion_pair",
        },
      ],
      backlogReport: GROWING_BACKLOG,
      maxRecommendations: 4,
    });

    expect(recs[0].badge).toBe("Pola Kesalahan");
    expect(recs[1].badge).toBe("Perlu Diulang");
    expect(recs[2].badge).toBe("Perlu Diperkuat");
    expect(recs.length).toBeLessThanOrEqual(4);
    expect(new Set(recs.map((r) => r.href)).size).toBe(recs.length);
  });
});

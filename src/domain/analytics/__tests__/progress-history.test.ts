import { describe, expect, it } from "vitest";
import {
  buildCompetencyBreakdown,
  buildConsistencyCalendar,
  buildCurriculumProgressSummary,
  buildHistorySummary,
  buildMasteryTrendSeries,
} from "../progress-history";

describe("domain/analytics/progress-history", () => {
  const now = new Date("2026-12-25T12:00:00Z");

  it("summarizes curriculum progression across all 3 materials and chapter milestones", () => {
    const summary = buildCurriculumProgressSummary(["hira-u01", "kata-u01"]);
    const hira = summary.find((m) => m.materialId === "hiragana")!;
    const kata = summary.find((m) => m.materialId === "katakana")!;
    const vocab = summary.find((m) => m.materialId === "vocabulary")!;

    expect(hira.completedUnitsCount).toBe(1);
    expect(hira.totalUnitsCount).toBe(17);
    expect(hira.status).toBe("in_progress");
    expect(hira.nextUnit?.id).toBe("hira-u02");
    expect(hira.nextUnit?.isUnlocked).toBe(true);
    expect(hira.chapterMilestones[0].status).toBe("in_progress");

    expect(kata.completedUnitsCount).toBe(1);
    expect(kata.nextUnit?.id).toBe("kata-u02");

    expect(vocab.completedUnitsCount).toBe(0);
    expect(vocab.nextUnit?.id).toBe("vocab-u01");
    expect(vocab.nextUnit?.isUnlocked).toBe(true);
  });

  it("aggregates all 6 competencies with average accuracy", () => {
    const breakdown = buildCompetencyBreakdown([
      {
        competency: "visual_recognition",
        masteryStatus: "mastered",
        accuracyScore: 0.9,
      },
      {
        competency: "visual_recognition",
        masteryStatus: "developing",
        accuracyScore: 0.7,
      },
      {
        competency: "reading",
        masteryStatus: "not_yet_mastered",
        accuracyScore: 0.5,
      },
    ]);

    expect(breakdown.length).toBe(6);
    const vis = breakdown.find((b) => b.competency === "visual_recognition")!;
    expect(vis.mastered).toBe(1);
    expect(vis.developing).toBe(1);
    expect(vis.total).toBe(2);
    expect(vis.averageAccuracyPercent).toBe(80);

    const reading = breakdown.find((b) => b.competency === "reading")!;
    expect(reading.notYetMastered).toBe(1);
    expect(reading.averageAccuracyPercent).toBe(50);

    const listening = breakdown.find((b) => b.competency === "listening")!;
    expect(listening.total).toBe(0);
    expect(listening.averageAccuracyPercent).toBe(0);
  });

  it("builds a 14-day mastery trend series with promotions and regressions", () => {
    const series = buildMasteryTrendSeries({
      dailyActivities: [
        {
          dateIso: "2026-12-25",
          learnUnitsCompleted: 1,
          practiceItemsCompleted: 5,
        },
      ],
      evidenceDailyStats: [
        { dateIso: "2026-12-25", total: 10, correct: 8 },
      ],
      transitions: [
        {
          fromStatus: "not_yet_mastered",
          toStatus: "developing",
          createdAt: new Date("2026-12-25T09:00:00Z"),
        },
        {
          fromStatus: "mastered",
          toStatus: "developing",
          createdAt: new Date("2026-12-24T09:00:00Z"),
        },
      ],
      now,
      days: 14,
    });

    expect(series.points.length).toBe(14);
    expect(series.totalPromotions).toBe(1);
    expect(series.totalRegressions).toBe(1);
    expect(series.totalActivities).toBe(6);
    expect(series.points[13].accuracyPercent).toBe(80);
    expect(series.points[0].accuracyPercent).toBeNull();
  });

  it("builds an 84-day (12-week) non-punitive consistency calendar", () => {
    const calendar = buildConsistencyCalendar(
      [
        {
          dateIso: "2026-12-24",
          learnUnitsCompleted: 1,
          practiceItemsCompleted: 4,
        },
        {
          dateIso: "2026-12-25",
          learnUnitsCompleted: 0,
          practiceItemsCompleted: 2,
        },
      ],
      now,
      12,
    );

    expect(calendar.weeks.length).toBe(12);
    for (const week of calendar.weeks) {
      expect(week.length).toBe(7);
    }
    expect(calendar.totalActiveDays).toBe(2);
    expect(calendar.activeDaysLast30).toBe(2);
    expect(calendar.totalLearnUnits).toBe(1);
    expect(calendar.totalPracticeItems).toBe(6);
    expect(calendar.lastActiveLabelId).toBe("Hari ini");

    const emptyCalendar = buildConsistencyCalendar([], now, 12);
    expect(emptyCalendar.lastActiveLabelId).toBe("Belum ada aktivitas");
  });

  it("builds history summary for error patterns and mastery transitions", () => {
    const summary = buildHistorySummary({
      errorPatterns: [
        {
          id: "err-1",
          itemId: "hira-a",
          competency: "visual_recognition",
          errorType: "confusion_pair",
          confusedWithItemId: "hira-o",
          totalOccurrences: 3,
          recentOccurrences: 3,
          resolvedStreak: 0,
          status: "recurring",
          lastSeenAt: new Date("2026-12-25T10:00:00Z"),
        },
        {
          id: "err-2",
          itemId: "vocab-koohii",
          competency: "reading",
          errorType: "wrong_answer",
          confusedWithItemId: null,
          totalOccurrences: 2,
          recentOccurrences: 1,
          resolvedStreak: 4,
          status: "resolved",
          lastSeenAt: new Date("2026-12-24T10:00:00Z"),
        },
      ],
      transitions: [
        {
          id: "tr-1",
          itemId: "hira-a",
          competency: "visual_recognition",
          fromStatus: "not_yet_mastered",
          toStatus: "developing",
          reason: "Konsistensi meningkat.",
          createdAt: new Date("2026-12-25T10:00:00Z"),
        },
        {
          id: "tr-2",
          itemId: "kata-shi",
          competency: "recall",
          fromStatus: "mastered",
          toStatus: "developing",
          reason: "Kesalahan berulang terdeteksi.",
          createdAt: new Date("2026-12-23T10:00:00Z"),
        },
      ],
      now,
    });

    expect(summary.counts).toEqual({
      recurringCount: 1,
      improvingCount: 0,
      resolvedCount: 1,
      incidentalCount: 0,
      promotionsCount: 1,
      regressionsCount: 1,
    });
    expect(summary.errors[0].status).toBe("recurring");
    expect(summary.errors[0].confusedWithLabel).toBe("お (o)");
    expect(summary.errors[1].displayText).toBe("コーヒー");
    expect(summary.transitions[0].direction).toBe("up");
    expect(summary.transitions[1].direction).toBe("down");
  });
});

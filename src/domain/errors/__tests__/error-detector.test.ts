import { describe, expect, it } from "vitest";
import {
  buildAdaptiveFeedback,
  classifyErrorPatterns,
} from "@/domain/errors/detector";

describe("Error Pattern Detector & Adaptive Feedback", () => {
  it("memisahkan recurring dan improving serta mengabaikan incidental", () => {
    const classified = classifyErrorPatterns([
      {
        itemId: "hira-a",
        competency: "visual_recognition",
        status: "recurring",
        recentOccurrences: 3,
        confusedWithItemId: "hira-o",
        errorType: "confusion_pair",
      },
      {
        itemId: "hira-i",
        competency: "visual_recognition",
        status: "incidental",
        recentOccurrences: 1,
        confusedWithItemId: null,
        errorType: "wrong_answer",
      },
      {
        itemId: "hira-sa",
        competency: "handwriting",
        status: "improving",
        recentOccurrences: 2,
        confusedWithItemId: null,
        errorType: "stroke_order",
      },
    ]);

    expect(classified.recurring).toHaveLength(1);
    expect(classified.recurring[0].headlineId).toContain("あ");
    expect(classified.recurring[0].headlineId).toContain("お");
    expect(classified.improving).toHaveLength(1);
    expect(classified.resolved).toHaveLength(0);
  });

  it("menghasilkan perbandingan karakter dan coaching mendalam untuk kesalahan berulang", () => {
    const result = buildAdaptiveFeedback({
      itemId: "hira-a",
      competency: "visual_recognition",
      isCorrect: false,
      expectedLabel: "a",
      baseExplanation: "Karakter あ dibaca a.",
      confusedWithItemId: "hira-o",
      priorErrorCount: 2,
    });

    expect(result.tone).toBe("deep");
    expect(result.isRepeatedPattern).toBe(true);
    expect(result.contrastTip).toContain("あ");
    expect(result.contrastTip).toContain("お");
    expect(result.message).toContain("diprioritaskan");
  });

  it("memberi apresiasi pemulihan saat menjawab benar setelah kesalahan berulang", () => {
    const result = buildAdaptiveFeedback({
      itemId: "hira-a",
      competency: "visual_recognition",
      isCorrect: true,
      expectedLabel: "a",
      baseExplanation: "Karakter あ dibaca a.",
      priorErrorCount: 2,
    });

    expect(result.tone).toBe("success");
    expect(result.title).toContain("Kemajuan terlihat");
  });
});

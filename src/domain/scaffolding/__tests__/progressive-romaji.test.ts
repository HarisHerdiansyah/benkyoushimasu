import { describe, expect, it } from "vitest";
import {
  buildRomajiStageMap,
  computeWeakestRomajiStage,
  resolveSegmentVisibility,
  resolveWordRomajiSegments,
} from "../progressive-romaji";

describe("domain/scaffolding/progressive-romaji", () => {
  it("resolves visibility across all 5 romaji stages and display contexts", () => {
    expect(resolveSegmentVisibility("independent", "intro")).toBe("visible");
    expect(resolveSegmentVisibility("provisional", "intro")).toBe("visible");

    expect(resolveSegmentVisibility("newly_introduced", "reading")).toBe(
      "visible",
    );
    expect(resolveSegmentVisibility("familiarization", "reading")).toBe(
      "visible",
    );
    expect(resolveSegmentVisibility("maintenance", "reading")).toBe("visible");
    expect(resolveSegmentVisibility("provisional", "reading")).toBe("peekable");
    expect(resolveSegmentVisibility("independent", "reading")).toBe("hidden");

    expect(resolveSegmentVisibility("provisional", "recall")).toBe("peekable");
    expect(resolveSegmentVisibility("independent", "recall")).toBe("hidden");
  });

  it("picks the weakest stage across multiple competencies of the same kana", () => {
    expect(computeWeakestRomajiStage([])).toBe("newly_introduced");
    expect(
      computeWeakestRomajiStage(["independent", "provisional"]),
    ).toBe("provisional");
    expect(
      computeWeakestRomajiStage(["independent", "maintenance", "provisional"]),
    ).toBe("maintenance");
    expect(
      computeWeakestRomajiStage(["familiarization", "newly_introduced"]),
    ).toBe("newly_introduced");
  });

  it("resolves word segments independently per character", () => {
    const stageMap = buildRomajiStageMap([
      {
        itemId: "hira-sa",
        competency: "visual_recognition",
        masteryStatus: "mastered",
        romajiStage: "independent",
        accuracyScore: 0.95,
        nextReviewAt: null,
        lastPracticedAt: null,
      },
      {
        itemId: "hira-ku",
        competency: "visual_recognition",
        masteryStatus: "developing",
        romajiStage: "provisional",
        accuracyScore: 0.8,
        nextReviewAt: null,
        lastPracticedAt: null,
      },
      {
        itemId: "hira-ra",
        competency: "visual_recognition",
        masteryStatus: "not_yet_mastered",
        romajiStage: "newly_introduced",
        accuracyScore: 0.4,
        nextReviewAt: null,
        lastPracticedAt: null,
      },
    ]);

    const resolved = resolveWordRomajiSegments(
      [
        { char: "さ", romaji: "sa", kanaItemId: "hira-sa" },
        { char: "く", romaji: "ku", kanaItemId: "hira-ku" },
        { char: "ら", romaji: "ra", kanaItemId: "hira-ra" },
      ],
      stageMap,
      "reading",
    );

    expect(resolved.map((s) => s.visibility)).toEqual([
      "hidden",
      "peekable",
      "visible",
    ]);
  });
});

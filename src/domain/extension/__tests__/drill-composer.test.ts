import { describe, expect, it } from "vitest";
import { HIRAGANA_ITEMS } from "@/content/hiragana/items";
import { KATAKANA_ITEMS } from "@/content/katakana/items";
import { composeExtensionDrillBatch } from "../drill-composer";

describe("composeExtensionDrillBatch", () => {
  it("falls back to 5 starter Hiragana vowels when no units are completed and keeps length >= 3 mora", () => {
    const batch = composeExtensionDrillBatch({
      unlockedKanaIds: [],
      completedUnitsCount: 0,
      competencySnapshots: [],
      count: 5,
      seed: 101,
    });

    expect(batch.summary.fallbackStarterUsed).toBe(true);
    expect(batch.summary.unlockedHiraganaCount).toBe(0);
    expect(batch.items.length).toBe(5);

    const starterIds = new Set([
      "hira-a",
      "hira-i",
      "hira-u",
      "hira-e",
      "hira-o",
    ]);
    for (const item of batch.items) {
      expect(item.moraCount).toBeGreaterThanOrEqual(3);
      expect(item.moraCount).toBeLessThanOrEqual(6);
      expect(item.acceptedAnswers.length).toBeGreaterThan(0);
      for (const kanaId of item.kanaItemIds) {
        expect(starterIds.has(kanaId)).toBe(true);
      }
    }
  });

  it("mixes real vocabulary (>= 3 mora) and phonotactic generated drills strictly from unlocked kana", () => {
    const first20Hiragana = HIRAGANA_ITEMS.slice(0, 20).map((i) => i.id);
    const unlockedSet = new Set(first20Hiragana);

    const batch = composeExtensionDrillBatch({
      unlockedKanaIds: first20Hiragana,
      completedUnitsCount: 4,
      competencySnapshots: [],
      count: 5,
      seed: 2027,
    });

    expect(batch.summary.fallbackStarterUsed).toBe(false);
    expect(batch.summary.unlockedHiraganaCount).toBe(20);
    expect(batch.items.length).toBe(5);

    const hasVocab = batch.items.some((item) => item.source === "vocab");
    const hasGenerated = batch.items.some((item) => item.source === "generated");
    expect(hasVocab).toBe(true);
    expect(hasGenerated).toBe(true);

    for (const item of batch.items) {
      expect(item.moraCount).toBeGreaterThanOrEqual(3);
      for (const kanaId of item.kanaItemIds) {
        expect(unlockedSet.has(kanaId)).toBe(true);
      }
      if (item.source === "vocab") {
        expect(item.vocabId).toBeTruthy();
        expect(item.meaningId).toBeTruthy();
      }
    }
  });

  it("enforces Japanese phonotactics (no leading ん/ン, っ/ッ, or ー; sokuon doubles next consonant)", () => {
    const allHiragana = HIRAGANA_ITEMS.map((i) => i.id);
    const allKatakana = KATAKANA_ITEMS.map((i) => i.id);
    const unlocked = [...allHiragana, ...allKatakana];

    for (let seed = 1; seed <= 15; seed++) {
      const batch = composeExtensionDrillBatch({
        unlockedKanaIds: unlocked,
        completedUnitsCount: 30,
        competencySnapshots: [],
        count: 8,
        seed,
      });

      for (const item of batch.items) {
        expect(item.moraCount).toBeGreaterThanOrEqual(3);
        const firstChar = item.kana[0];
        expect(["ん", "ン", "っ", "ッ", "ー"]).not.toContain(firstChar);

        if (item.source === "generated") {
          const lastChar = item.kana[item.kana.length - 1];
          expect(["っ", "ッ"]).not.toContain(lastChar);
          for (let i = 0; i < item.segments.length; i++) {
            const seg = item.segments[i];
            if (seg.char === "っ" || seg.char === "ッ") {
              const nextSeg = item.segments[i + 1];
              expect(nextSeg).toBeDefined();
              expect(seg.romaji).toBe(nextSeg.romaji[0]);
            }
          }
        }
      }
    }
  });

  it("respects scriptFilter when katakana is requested", () => {
    const unlocked = [
      ...HIRAGANA_ITEMS.slice(0, 15).map((i) => i.id),
      ...KATAKANA_ITEMS.slice(0, 20).map((i) => i.id),
    ];

    const batch = composeExtensionDrillBatch({
      unlockedKanaIds: unlocked,
      completedUnitsCount: 7,
      competencySnapshots: [],
      count: 5,
      scriptFilter: "katakana",
      seed: 42,
    });

    expect(batch.items.length).toBe(5);
    for (const item of batch.items) {
      expect(item.script).toBe("katakana");
    }
  });
});

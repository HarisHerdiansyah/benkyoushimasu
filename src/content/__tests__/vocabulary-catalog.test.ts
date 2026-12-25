import { describe, expect, it } from "vitest";
import { getKanaById, getUnitById } from "@/content/registry";
import {
  VOCAB_CHAPTERS,
  VOCAB_UNITS,
} from "@/content/vocabulary/curriculum";
import { VOCAB_ITEMS } from "@/content/vocabulary/items";

function collectTransitivePrereqKana(unitId: string): Set<string> {
  const visitedUnits = new Set<string>();
  const kanaIds = new Set<string>();
  const stack = [unitId];

  while (stack.length > 0) {
    const currentId = stack.pop()!;
    if (visitedUnits.has(currentId)) continue;
    visitedUnits.add(currentId);

    const unit = getUnitById(currentId);
    if (!unit) continue;

    if (unit.materialId === "hiragana" || unit.materialId === "katakana") {
      for (const itemId of unit.targetItemIds) {
        kanaIds.add(itemId);
      }
    }

    for (const prereqId of unit.prerequisiteUnitIds) {
      if (!visitedUnits.has(prereqId)) {
        stack.push(prereqId);
      }
    }
  }

  return kanaIds;
}

describe("content/vocabulary catalog", () => {
  it("contains 90 unique vocabulary items across 9 chapters and 18 units", () => {
    expect(VOCAB_ITEMS.length).toBe(90);
    expect(VOCAB_CHAPTERS.length).toBe(9);
    expect(VOCAB_UNITS.length).toBe(18);

    const vocabIds = new Set(VOCAB_ITEMS.map((v) => v.id));
    expect(vocabIds.size).toBe(90);

    const unitIds = new Set(VOCAB_UNITS.map((u) => u.id));
    expect(unitIds.size).toBe(18);

    const mappedUnits = VOCAB_CHAPTERS.flatMap((c) => c.unitIds);
    expect(mappedUnits.length).toBe(18);
    for (const id of mappedUnits) {
      expect(unitIds.has(id)).toBe(true);
    }
  });

  it("has valid segments, matching requiredKanaIds, and valid confusionIds", () => {
    const vocabIds = new Set(VOCAB_ITEMS.map((v) => v.id));

    for (const vocab of VOCAB_ITEMS) {
      expect(vocab.segments.length).toBeGreaterThan(0);
      expect(vocab.segments.map((s) => s.char).join("")).toBe(vocab.kana);

      for (const seg of vocab.segments) {
        expect(
          getKanaById(seg.kanaItemId),
          `Segmen kana '${seg.kanaItemId}' tidak ditemukan pada ${vocab.id}`,
        ).toBeDefined();
      }

      const uniqueSegmentIds = Array.from(
        new Set(vocab.segments.map((s) => s.kanaItemId)),
      );
      expect(vocab.requiredKanaIds).toEqual(uniqueSegmentIds);

      for (const confusedId of vocab.confusionIds) {
        expect(confusedId).not.toBe(vocab.id);
        expect(vocabIds.has(confusedId)).toBe(true);
      }
    }
  });

  it("ensures every vocab unit's required kana is covered by its transitive prerequisites", () => {
    const byId = new Map(VOCAB_ITEMS.map((v) => [v.id, v]));
    const coveredVocab = new Set<string>();

    for (const unit of VOCAB_UNITS) {
      const allowedKana = collectTransitivePrereqKana(unit.id);
      for (const vocabId of unit.targetItemIds) {
        const vocab = byId.get(vocabId);
        expect(vocab, `Vocab '${vocabId}' tidak ditemukan di ${unit.id}`).toBeDefined();
        coveredVocab.add(vocabId);

        for (const kanaId of vocab!.requiredKanaIds) {
          expect(
            allowedKana.has(kanaId),
            `Unit ${unit.id} kata '${vocab!.kana}' butuh '${kanaId}' yang belum ada di prerequisiteUnitIds`,
          ).toBe(true);
        }
      }
    }

    expect(coveredVocab.size).toBe(90);
  });
});

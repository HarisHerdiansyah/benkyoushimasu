import { describe, expect, it } from "vitest";
import {
  KATAKANA_CHAPTERS,
  KATAKANA_UNITS,
} from "@/content/katakana/curriculum";
import { KATAKANA_ITEMS } from "@/content/katakana/items";
import { getKanaStrokeData } from "@/content/strokes";

describe("content/katakana catalog", () => {
  it("contains 106 unique Katakana items covering all categories", () => {
    expect(KATAKANA_ITEMS.length).toBe(106);

    const ids = new Set(KATAKANA_ITEMS.map((item) => item.id));
    expect(ids.size).toBe(106);

    const byCategory = {
      gojuon: KATAKANA_ITEMS.filter((i) => i.category === "gojuon").length,
      dakuten: KATAKANA_ITEMS.filter((i) => i.category === "dakuten").length,
      handakuten: KATAKANA_ITEMS.filter((i) => i.category === "handakuten")
        .length,
      yoon: KATAKANA_ITEMS.filter((i) => i.category === "yoon").length,
      sokuon: KATAKANA_ITEMS.filter((i) => i.category === "sokuon").length,
      choonpu: KATAKANA_ITEMS.filter((i) => i.category === "choonpu").length,
    };

    expect(byCategory).toEqual({
      gojuon: 46,
      dakuten: 20,
      handakuten: 5,
      yoon: 33,
      sokuon: 1,
      choonpu: 1,
    });
  });

  it("has valid non-self-referencing confusion groups", () => {
    const ids = new Set(KATAKANA_ITEMS.map((item) => item.id));
    for (const item of KATAKANA_ITEMS) {
      for (const confusedId of item.confusionGroup) {
        expect(confusedId).not.toBe(item.id);
        expect(ids.has(confusedId)).toBe(true);
      }
    }
  });

  it("defines 4 chapters and 17 ordered units covering every Katakana item", () => {
    expect(KATAKANA_CHAPTERS.length).toBe(4);
    expect(KATAKANA_UNITS.length).toBe(17);

    const unitIds = new Set(KATAKANA_UNITS.map((u) => u.id));
    expect(unitIds.size).toBe(17);

    const mappedUnitIds = KATAKANA_CHAPTERS.flatMap((c) => c.unitIds);
    expect(mappedUnitIds.length).toBe(17);
    for (const unitId of mappedUnitIds) {
      expect(unitIds.has(unitId)).toBe(true);
    }

    const orderById = new Map(KATAKANA_UNITS.map((u) => [u.id, u.order]));
    const itemIds = new Set(KATAKANA_ITEMS.map((i) => i.id));
    const coveredItems = new Set<string>();

    for (const unit of KATAKANA_UNITS) {
      for (const prereqId of unit.prerequisiteUnitIds) {
        const prereqOrder = orderById.get(prereqId);
        expect(prereqOrder).toBeDefined();
        expect(prereqOrder!).toBeLessThan(unit.order);
      }
      for (const itemId of unit.targetItemIds) {
        expect(itemIds.has(itemId)).toBe(true);
        coveredItems.add(itemId);
      }
    }

    expect(coveredItems.size).toBe(106);
  });

  it("matches exact stroke counts in kana-strokes.json for all 106 Katakana items", () => {
    for (const item of KATAKANA_ITEMS) {
      const strokeData = getKanaStrokeData(item.char);
      expect(strokeData, `Stroke data hilang untuk ${item.char} (${item.id})`).not.toBeNull();
      expect(
        strokeData!.strokeCount,
        `Stroke count mismatch untuk ${item.char} (${item.id})`,
      ).toBe(item.strokeCount);
    }
  });
});

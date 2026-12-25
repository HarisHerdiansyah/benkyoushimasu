import { describe, expect, it } from "vitest";
import { HIRAGANA_CHAPTERS, HIRAGANA_UNITS } from "@/content/hiragana/curriculum";
import { HIRAGANA_ITEMS } from "@/content/hiragana/items";
import { getCurriculumSummary } from "@/content/registry";

describe("Katalog Hiragana", () => {
  it("memiliki jumlah karakter yang tepat untuk setiap kategori", () => {
    const summary = getCurriculumSummary();
    expect(summary.hiraganaItemCount).toBe(105);
    expect(summary.hiraganaCountsByCategory).toEqual({
      gojuon: 46,
      dakuten: 20,
      handakuten: 5,
      yoon: 33,
      sokuon: 1,
    });
    expect(summary.hiraganaChapterCount).toBe(4);
    expect(summary.hiraganaUnitCount).toBe(17);
  });

  it("memastikan seluruh ID item, chapter, dan unit bersifat unik", () => {
    const itemIds = new Set(HIRAGANA_ITEMS.map((item) => item.id));
    expect(itemIds.size).toBe(HIRAGANA_ITEMS.length);

    const chapterIds = new Set(HIRAGANA_CHAPTERS.map((chapter) => chapter.id));
    expect(chapterIds.size).toBe(HIRAGANA_CHAPTERS.length);

    const unitIds = new Set(HIRAGANA_UNITS.map((unit) => unit.id));
    expect(unitIds.size).toBe(HIRAGANA_UNITS.length);
  });

  it("memastikan seluruh referensi targetItemIds dan confusionGroup valid tanpa self-reference", () => {
    const itemIds = new Set(HIRAGANA_ITEMS.map((item) => item.id));

    for (const item of HIRAGANA_ITEMS) {
      for (const confusedId of item.confusionGroup) {
        expect(confusedId, `Self-reference pada ${item.id}`).not.toBe(item.id);
        expect(
          itemIds.has(confusedId),
          `Referensi confusionGroup '${confusedId}' pada '${item.id}' tidak ditemukan`,
        ).toBe(true);
      }
    }

    for (const unit of HIRAGANA_UNITS) {
      for (const targetId of unit.targetItemIds) {
        expect(
          itemIds.has(targetId),
          `targetItemId '${targetId}' pada '${unit.id}' tidak ditemukan`,
        ).toBe(true);
      }
    }
  });

  it("memastikan prerequisiteUnitIds valid dan membentuk DAG asiklik berurutan", () => {
    const unitOrderById = new Map(
      HIRAGANA_UNITS.map((unit) => [unit.id, unit.order]),
    );

    for (const unit of HIRAGANA_UNITS) {
      for (const prereqId of unit.prerequisiteUnitIds) {
        const prereqOrder = unitOrderById.get(prereqId);
        expect(
          prereqOrder,
          `prerequisiteUnitId '${prereqId}' pada '${unit.id}' tidak ditemukan`,
        ).toBeDefined();
        expect(
          prereqOrder!,
          `prerequisiteUnitId '${prereqId}' harus berurutan lebih awal dari '${unit.id}'`,
        ).toBeLessThan(unit.order);
      }
    }

    const mappedUnitIds = HIRAGANA_CHAPTERS.flatMap((chapter) => chapter.unitIds);
    expect(mappedUnitIds.length).toBe(HIRAGANA_UNITS.length);
    for (const unitId of mappedUnitIds) {
      expect(unitOrderById.has(unitId)).toBe(true);
    }
  });
});

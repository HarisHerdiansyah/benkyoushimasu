import { describe, expect, it } from "vitest";
import { HIRAGANA_UNITS } from "@/content/hiragana/curriculum";
import { KATAKANA_UNITS } from "@/content/katakana/curriculum";
import { VOCAB_UNITS } from "@/content/vocabulary/curriculum";
import { getVocabById } from "@/content/registry";
import {
  composeLearnSession,
  getAcceptedVocabRomajiAnswers,
  normalizeRomajiInput,
} from "@/domain/session/learn-composer";

describe("Learn Session Composer", () => {
  it("menyusun Unit 1 tanpa Sesi Recall dan hanya memakai karakter Unit 1", () => {
    const unit1 = HIRAGANA_UNITS[0];
    const plan = composeLearnSession({
      unit: unit1,
      priorUnits: [],
      nextUnitId: HIRAGANA_UNITS[1].id,
      seed: 123,
    });

    expect(plan.recallExercises).toHaveLength(0);
    expect(plan.newLearningExercises).toHaveLength(12);
    expect(
      plan.newLearningExercises.filter((ex) => ex.kind === "handwriting_exposure"),
    ).toHaveLength(2);
    expect(plan.mixedPracticeExercises.length).toBeGreaterThan(0);

    const allowedIds = new Set(unit1.targetItemIds);
    for (const ex of [...plan.newLearningExercises, ...plan.mixedPracticeExercises]) {
      expect(allowedIds.has(ex.itemId)).toBe(true);
    }
  });

  it("menyusun Unit 2 dengan Recall dari Unit 1 dan memprioritaskan item yang lemah/terlambat", () => {
    const unit1 = HIRAGANA_UNITS[0];
    const unit2 = HIRAGANA_UNITS[1];
    const now = new Date("2026-12-25T12:00:00Z");

    const plan = composeLearnSession({
      unit: unit2,
      priorUnits: [unit1],
      competencySnapshot: [
        {
          itemId: "hira-o",
          competency: "visual_recognition",
          masteryStatus: "not_yet_mastered",
          accuracyScore: 0.25,
          nextReviewAt: "2026-12-24T12:00:00Z",
          lastPracticedAt: "2026-12-23T12:00:00Z",
        },
        {
          itemId: "hira-a",
          competency: "visual_recognition",
          masteryStatus: "mastered",
          accuracyScore: 0.98,
          nextReviewAt: "2027-01-10T12:00:00Z",
          lastPracticedAt: "2026-12-24T12:00:00Z",
        },
      ],
      seed: 99,
      now,
    });

    const unit1Ids = new Set(unit1.targetItemIds);
    expect(plan.recallExercises.length).toBeGreaterThan(0);
    for (const ex of plan.recallExercises) {
      expect(unit1Ids.has(ex.itemId)).toBe(true);
    }
    expect(plan.recallExercises[0].itemId).toBe("hira-o");

    // Mixed practice interleaves both current and prior items
    const mixedIds = plan.mixedPracticeExercises.map((ex) => ex.itemId);
    expect(mixedIds.some((id) => unit1Ids.has(id))).toBe(true);
    expect(mixedIds.some((id) => unit2.targetItemIds.includes(id))).toBe(true);
  });

  it("memastikan seluruh soal pilihan ganda pada semua 17 unit memiliki 4 opsi unik dan memuat jawaban benar", () => {
    for (const unit of HIRAGANA_UNITS) {
      const priorUnits = HIRAGANA_UNITS.filter((item) => item.order < unit.order);
      const plan = composeLearnSession({
        unit,
        priorUnits,
        seed: 77 + unit.order,
      });

      const allExercises = [
        ...plan.recallExercises,
        ...plan.newLearningExercises,
        ...plan.mixedPracticeExercises,
      ];

      for (const ex of allExercises) {
        if (ex.kind === "recall_typing") {
          expect(ex.expectedAnswer).not.toBe("(jeda)");
          continue;
        }
        if (ex.kind === "handwriting_exposure") {
          expect(ex.handwritingSlots?.length).toBeGreaterThan(0);
          continue;
        }

        expect(ex.options, `Opsi hilang pada ${ex.id}`).toBeDefined();
        expect(ex.options!.length, `Jumlah opsi bukan 4 pada ${ex.id}`).toBe(4);

        const ids = new Set(ex.options!.map((opt) => opt.id));
        const labels = new Set(ex.options!.map((opt) => opt.label.toLowerCase()));
        expect(ids.size, `ID opsi duplikat pada ${ex.id}`).toBe(4);
        expect(labels.size, `Label opsi duplikat pada ${ex.id}`).toBe(4);
        expect(
          ids.has(ex.expectedAnswer),
          `Jawaban benar '${ex.expectedAnswer}' tidak ada di opsi ${ex.id}`,
        ).toBe(true);
      }
    }
  });

  it("tidak membuat soal ketik '(jeda)' untuk Unit 17 (Sokuon っ)", () => {
    const unit17 = HIRAGANA_UNITS[16];
    const priorUnits = HIRAGANA_UNITS.slice(0, 16);
    const plan = composeLearnSession({ unit: unit17, priorUnits, seed: 55 });

    const all = [
      ...plan.recallExercises,
      ...plan.newLearningExercises,
      ...plan.mixedPracticeExercises,
    ];
    for (const ex of all) {
      if (ex.itemId === "hira-sokuon") {
        expect(ex.kind).not.toBe("recall_typing");
      }
    }
  });

  it("bersifat deterministik untuk seed yang sama dan menormalisasi input romaji", () => {
    const unit = HIRAGANA_UNITS[0];
    const planA = composeLearnSession({ unit, priorUnits: [], seed: 2026 });
    const planB = composeLearnSession({ unit, priorUnits: [], seed: 2026 });
    expect(planA).toEqual(planB);
    expect(normalizeRomajiInput("  Shi- ")).toBe("shi");
  });

  it("menyusun sesi Katakana Unit 1 dan Unit 17 (Sokuon ッ & Chōonpu ー)", () => {
    const kataU1 = KATAKANA_UNITS[0];
    const plan1 = composeLearnSession({ unit: kataU1, priorUnits: [], seed: 10 });
    expect(plan1.materialId).toBe("katakana");
    expect(plan1.introItems.length).toBe(5);
    expect(plan1.recallExercises.length).toBe(0);
    expect(plan1.newLearningExercises.length).toBe(12);
    expect(
      plan1.newLearningExercises.filter((ex) => ex.kind === "handwriting_exposure"),
    ).toHaveLength(2);

    const kataU17 = KATAKANA_UNITS[16];
    const plan17 = composeLearnSession({
      unit: kataU17,
      priorUnits: KATAKANA_UNITS.slice(0, 16),
      seed: 20,
    });
    const all17 = [
      ...plan17.recallExercises,
      ...plan17.newLearningExercises,
      ...plan17.mixedPracticeExercises,
    ];
    for (const ex of all17) {
      if (ex.itemId === "kata-sokuon" || ex.itemId === "kata-choonpu") {
        expect(ex.kind).not.toBe("recall_typing");
      }
    }
  });

  it("menyusun sesi Kosakata Unit 1 dan Unit 6 serta menerima variasi macron/polos", () => {
    const vocabU1 = VOCAB_UNITS[0];
    const plan1 = composeLearnSession({ unit: vocabU1, priorUnits: [], seed: 30 });
    expect(plan1.materialId).toBe("vocabulary");
    expect(plan1.introVocabItems?.length).toBe(5);
    expect(plan1.introItems.length).toBe(0);
    expect(
      plan1.newLearningExercises.some((ex) => ex.kind === "reading_meaning"),
    ).toBe(true);
    expect(
      plan1.newLearningExercises.some((ex) => ex.kind === "listening_vocab"),
    ).toBe(true);
    const vocabExposure = plan1.newLearningExercises.filter(
      (ex) => ex.kind === "handwriting_exposure",
    );
    expect(vocabExposure).toHaveLength(1);
    expect(vocabExposure[0].handwritingSlots?.length).toBeGreaterThanOrEqual(2);
    const readingDecoding = plan1.mixedPracticeExercises.filter(
      (ex) => ex.kind === "reading_decoding",
    );
    expect(readingDecoding.length).toBeGreaterThan(0);
    for (const ex of readingDecoding) {
      expect(ex.options).toBeDefined();
      expect(ex.options!.length).toBe(4);
      const ids = new Set(ex.options!.map((opt) => opt.id));
      expect(ids.size).toBe(4);
      expect(ids.has(ex.expectedAnswer)).toBe(true);
    }

    const vocabU6 = VOCAB_UNITS[5];
    const plan6 = composeLearnSession({
      unit: vocabU6,
      priorUnits: VOCAB_UNITS.slice(0, 5),
      seed: 40,
    });
    expect(plan6.recallExercises.length).toBeGreaterThan(0);

    const koohii = getVocabById("vocab-koohii")!;
    const accepted = getAcceptedVocabRomajiAnswers(koohii);
    expect(accepted).toContain("kohi");
    expect(accepted).toContain("koohii");
    expect(accepted).toContain("kouhii");

    const konnichiwa = getVocabById("vocab-konnichiwa")!;
    expect(getAcceptedVocabRomajiAnswers(konnichiwa)).toContain("konnichiha");
  });
});

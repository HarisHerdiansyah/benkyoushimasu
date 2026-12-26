import { describe, expect, it } from "vitest";
import {
  composePracticeBatch,
  determineRecallStage,
} from "@/domain/practice/practice-composer";

describe("Practice Session Composer", () => {
  it("memastikan kemampuan utama (handwriting) tetap dominan >= 75% dengan penguatan lintas kompetensi", () => {
    const batch = composePracticeBatch({
      config: {
        ability: "handwriting",
        material: "hiragana",
        category: "gojuon",
        handwritingMode: "copying",
        includeReinforcement: true,
      },
      competencySnapshots: [],
      batchSize: 6,
      seed: 42,
    });

    expect(batch).toHaveLength(6);
    const hwCount = batch.filter((ex) => ex.kind === "handwriting").length;
    const reinfCount = batch.filter((ex) => ex.isReinforcement).length;

    expect(hwCount).toBe(5);
    expect(reinfCount).toBe(1);
    for (const ex of batch) {
      if (ex.kind === "handwriting") {
        expect(ex.strokeData.medians.length).toBeGreaterThanOrEqual(1);
        expect(ex.mode).toBe("copying");
      }
    }
  });

  it("menentukan 4 tahap Recall dan menurunkan bantuan sementara saat terjadi kesalahan", () => {
    expect(determineRecallStage(undefined)).toBe(1);
    expect(
      determineRecallStage({
        itemId: "hira-sa",
        competency: "recall",
        masteryStatus: "developing",
        accuracyScore: 0.6,
        nextReviewAt: null,
        lastPracticedAt: null,
      }),
    ).toBe(2);
    expect(
      determineRecallStage({
        itemId: "hira-sa",
        competency: "recall",
        masteryStatus: "developing",
        accuracyScore: 0.85,
        nextReviewAt: null,
        lastPracticedAt: null,
      }),
    ).toBe(3);
    expect(
      determineRecallStage({
        itemId: "hira-sa",
        competency: "recall",
        masteryStatus: "mastered",
        accuracyScore: 0.95,
        nextReviewAt: null,
        lastPracticedAt: null,
      }),
    ).toBe(4);
    expect(
      determineRecallStage(
        {
          itemId: "hira-sa",
          competency: "recall",
          masteryStatus: "mastered",
          accuracyScore: 0.95,
          nextReviewAt: null,
          lastPracticedAt: null,
        },
        2,
      ),
    ).toBe(2);
  });

  it("menargetkan satu karakter spesifik ketika itemId dipilih (Hiragana → Handwriting → さ)", () => {
    const batch = composePracticeBatch({
      config: {
        ability: "handwriting",
        material: "hiragana",
        itemId: "hira-sa",
        handwritingMode: "free_recall",
        includeReinforcement: false,
      },
      competencySnapshots: [],
      batchSize: 4,
      seed: 10,
    });

    expect(batch).toHaveLength(4);
    for (const ex of batch) {
      expect(ex.itemId).toBe("hira-sa");
      expect(ex.kind).toBe("handwriting");
    }
  });

  it("menghasilkan batch deterministik untuk seed yang sama", () => {
    const params = {
      config: {
        ability: "recognition" as const,
        material: "hiragana" as const,
        category: "gojuon" as const,
        scope: "all" as const,
      },
      competencySnapshots: [],
      seed: 999,
    };
    expect(composePracticeBatch(params)).toEqual(composePracticeBatch(params));
  });

  it("membatasi soal strictly ke karakter yang sudah dipelajari ketika scope='learned'", () => {
    const unit1And2 = [
      "hira-a",
      "hira-i",
      "hira-u",
      "hira-e",
      "hira-o",
      "hira-ka",
      "hira-ki",
      "hira-ku",
      "hira-ke",
      "hira-ko",
    ];
    const allowedSet = new Set(unit1And2);

    const batch = composePracticeBatch({
      config: {
        ability: "recognition",
        material: "hiragana",
        category: "gojuon",
        scope: "learned",
      },
      competencySnapshots: [],
      learnedItemIds: unit1And2,
      batchSize: 6,
      seed: 123,
    });

    expect(batch).toHaveLength(6);
    for (const ex of batch) {
      expect(
        allowedSet.has(ex.itemId),
        `Karakter belum dipelajari '${ex.itemId}' ikut muncul di mode learned`,
      ).toBe(true);
    }
  });

  it("jatuh ke pratinjau Unit 1 (あいうえお) bila belum ada unit Belajar yang selesai", () => {
    const unit1Set = new Set([
      "hira-a",
      "hira-i",
      "hira-u",
      "hira-e",
      "hira-o",
    ]);

    const batch = composePracticeBatch({
      config: {
        ability: "handwriting",
        material: "hiragana",
        scope: "learned",
        handwritingMode: "tracing",
      },
      competencySnapshots: [],
      learnedItemIds: [],
      batchSize: 6,
      seed: 45,
    });

    for (const ex of batch) {
      expect(unit1Set.has(ex.itemId)).toBe(true);
    }
  });

  it("mengizinkan kategori penuh ketika scope='all'", () => {
    const batch = composePracticeBatch({
      config: {
        ability: "recognition",
        material: "hiragana",
        category: "dakuten",
        scope: "all",
      },
      competencySnapshots: [],
      learnedItemIds: ["hira-a", "hira-i", "hira-u", "hira-e", "hira-o"],
      batchSize: 6,
      seed: 77,
    });

    expect(batch.length).toBe(6);
    expect(batch.some((ex) => ex.itemId.startsWith("hira-"))).toBe(true);
    expect(batch.some((ex) => !["hira-a", "hira-i", "hira-u", "hira-e", "hira-o"].includes(ex.itemId))).toBe(true);
  });

  it("mendukung latihan menulis Katakana lengkap dengan strokeData", () => {
    const batch = composePracticeBatch({
      config: {
        ability: "handwriting",
        material: "katakana",
        category: "choonpu",
        scope: "all",
        handwritingMode: "copying",
        includeReinforcement: false,
      },
      competencySnapshots: [],
      batchSize: 4,
      seed: 19,
    });

    expect(batch).toHaveLength(4);
    for (const ex of batch) {
      expect(ex.kind).toBe("handwriting");
      expect(ex.itemId).toBe("kata-choonpu");
      if (ex.kind === "handwriting") {
        expect(ex.strokeData.strokeCount).toBe(1);
      }
    }
  });

  it("mendukung latihan Membaca & Mendengarkan pada Kosakata dengan dominasi >= 75%", () => {
    const readingBatch = composePracticeBatch({
      config: {
        ability: "reading",
        material: "vocabulary",
        scope: "all",
        includeReinforcement: true,
      },
      competencySnapshots: [],
      batchSize: 6,
      seed: 101,
    });

    expect(readingBatch).toHaveLength(6);
    expect(
      readingBatch.filter((ex) => ex.competency === "reading").length,
    ).toBe(5);
    expect(readingBatch.filter((ex) => ex.isReinforcement).length).toBe(1);

    const listeningBatch = composePracticeBatch({
      config: {
        ability: "listening",
        material: "vocabulary",
        scope: "all",
        includeReinforcement: true,
      },
      competencySnapshots: [],
      batchSize: 6,
      seed: 202,
    });

    expect(listeningBatch).toHaveLength(6);
    expect(
      listeningBatch.filter((ex) => ex.competency === "listening").length,
    ).toBe(5);
    expect(listeningBatch.filter((ex) => ex.isReinforcement).length).toBe(1);
  });

  it("menyusun batch Menulis Tangan Kosakata (word_handwriting) beserta target itemId & scope='learned'", () => {
    const batch = composePracticeBatch({
      config: {
        ability: "handwriting",
        material: "vocabulary",
        scope: "learned",
        handwritingMode: "copying",
        includeReinforcement: true,
      },
      competencySnapshots: [],
      learnedItemIds: ["vocab-ai", "vocab-ie", "vocab-neko"],
      batchSize: 6,
      seed: 303,
    });

    expect(batch).toHaveLength(6);
    const wordHw = batch.filter((ex) => ex.kind === "word_handwriting");
    expect(wordHw).toHaveLength(5);
    expect(batch.filter((ex) => ex.isReinforcement)).toHaveLength(1);

    const allowed = new Set(["vocab-ai", "vocab-ie", "vocab-neko"]);
    for (const ex of wordHw) {
      expect(allowed.has(ex.itemId)).toBe(true);
      if (ex.kind === "word_handwriting") {
        expect(ex.slots.length).toBeGreaterThanOrEqual(2);
        expect(ex.mode).toBe("copying");
      }
    }

    const targeted = composePracticeBatch({
      config: {
        ability: "handwriting",
        material: "vocabulary",
        itemId: "vocab-ai",
        handwritingMode: "free_recall",
        includeReinforcement: false,
      },
      competencySnapshots: [],
      batchSize: 3,
      seed: 404,
    });
    expect(targeted).toHaveLength(3);
    for (const ex of targeted) {
      expect(ex.itemId).toBe("vocab-ai");
      expect(ex.kind).toBe("word_handwriting");
    }
  });
});

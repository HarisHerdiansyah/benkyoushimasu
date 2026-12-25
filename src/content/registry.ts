import { HIRAGANA_CHAPTERS, HIRAGANA_UNITS } from "./hiragana/curriculum";
import { HIRAGANA_ITEMS } from "./hiragana/items";
import { KATAKANA_CHAPTERS, KATAKANA_UNITS } from "./katakana/curriculum";
import { KATAKANA_ITEMS } from "./katakana/items";
import { VOCAB_CHAPTERS, VOCAB_UNITS } from "./vocabulary/curriculum";
import { VOCAB_ITEMS } from "./vocabulary/items";
import type {
  ChapterDefinition,
  KanaCategory,
  KanaItem,
  LearningItemSummary,
  MaterialDefinition,
  MaterialId,
  UnitDefinition,
  VocabItem,
} from "./types";

export const ALL_KANA_ITEMS: readonly KanaItem[] = [
  ...HIRAGANA_ITEMS,
  ...KATAKANA_ITEMS,
];

export const ALL_VOCAB_ITEMS: readonly VocabItem[] = VOCAB_ITEMS;

export const ALL_UNITS: readonly UnitDefinition[] = [
  ...HIRAGANA_UNITS,
  ...KATAKANA_UNITS,
  ...VOCAB_UNITS,
];

export const MATERIALS: readonly MaterialDefinition[] = [
  {
    id: "hiragana",
    title: "Hiragana",
    japaneseLabel: "ひらがな",
    description:
      "Sistem tulisan utama untuk kosakata asli Jepang, partikel, dan akhiran tata bahasa. Mencakup Gojūon, Dakuten/Handakuten, Yōon, dan Sokuon.",
    status: "active",
    chapterCount: HIRAGANA_CHAPTERS.length,
    unitCount: HIRAGANA_UNITS.length,
    referenceNote: "JF e-Learning Minato — Hiragana A1 & Urutan Gojūon",
  },
  {
    id: "katakana",
    title: "Katakana",
    japaneseLabel: "カタカナ",
    description:
      "Digunakan untuk kata serapan asing (gairaigo), nama negara, dan penekanan. Struktur paralel dengan Hiragana termasuk tanda bunyi panjang (ー).",
    status: "active",
    chapterCount: KATAKANA_CHAPTERS.length,
    unitCount: KATAKANA_UNITS.length,
    referenceNote: "JF e-Learning Minato — Katakana A1",
  },
  {
    id: "vocabulary",
    title: "Kosakata Pemula",
    japaneseLabel: "ことば",
    description:
      "Kosakata kehidupan sehari-hari yang dikelompokkan ke dalam 9 topik tematik dengan prasyarat karakter bertahap dan dukungan Romaji Progresif.",
    status: "active",
    chapterCount: VOCAB_CHAPTERS.length,
    unitCount: VOCAB_UNITS.length,
    referenceNote: "Irodori Starter A1 (Edisi Bahasa Indonesia) & Marugoto A1",
  },
];

const KANA_BY_ID = new Map<string, KanaItem>(
  ALL_KANA_ITEMS.map((item) => [item.id, item]),
);

const VOCAB_BY_ID = new Map<string, VocabItem>(
  VOCAB_ITEMS.map((item) => [item.id, item]),
);

const UNIT_BY_ID = new Map<string, UnitDefinition>(
  ALL_UNITS.map((unit) => [unit.id, unit]),
);

export function getMaterial(id: MaterialId): MaterialDefinition | undefined {
  return MATERIALS.find((material) => material.id === id);
}

export function getChaptersByMaterial(
  materialId: MaterialId,
): readonly ChapterDefinition[] {
  if (materialId === "hiragana") return HIRAGANA_CHAPTERS;
  if (materialId === "katakana") return KATAKANA_CHAPTERS;
  return VOCAB_CHAPTERS;
}

export function getUnitsByMaterial(
  materialId: MaterialId,
): readonly UnitDefinition[] {
  if (materialId === "hiragana") return HIRAGANA_UNITS;
  if (materialId === "katakana") return KATAKANA_UNITS;
  return VOCAB_UNITS;
}

export function getUnitsByChapter(
  chapterId: string,
): readonly UnitDefinition[] {
  return ALL_UNITS.filter((unit) => unit.chapterId === chapterId);
}

export function getUnitById(unitId: string): UnitDefinition | undefined {
  return UNIT_BY_ID.get(unitId);
}

export function getKanaById(kanaId: string): KanaItem | undefined {
  return KANA_BY_ID.get(kanaId);
}

export function getVocabById(vocabId: string): VocabItem | undefined {
  return VOCAB_BY_ID.get(vocabId);
}

export function getVocabByTopic(topic: string): readonly VocabItem[] {
  return VOCAB_ITEMS.filter((item) => item.topic === topic);
}

export function getKanaScript(item: KanaItem): "hiragana" | "katakana" {
  return item.id.startsWith("kata-") ? "katakana" : "hiragana";
}

export function getKanaItemsByMaterial(
  materialId: "hiragana" | "katakana",
): readonly KanaItem[] {
  return materialId === "katakana" ? KATAKANA_ITEMS : HIRAGANA_ITEMS;
}

export function getHiraganaByCategory(
  category: KanaCategory,
): readonly KanaItem[] {
  return HIRAGANA_ITEMS.filter((item) => item.category === category);
}

export function getKatakanaByCategory(
  category: KanaCategory,
): readonly KanaItem[] {
  return KATAKANA_ITEMS.filter((item) => item.category === category);
}

export function getLearningItemById(
  itemId: string,
): LearningItemSummary | undefined {
  const kana = KANA_BY_ID.get(itemId);
  if (kana) {
    return {
      id: kana.id,
      itemType: "kana",
      materialId: getKanaScript(kana),
      displayText: kana.char,
      romaji: kana.romaji,
      category: kana.category,
      noteId: kana.noteId,
    };
  }

  const vocab = VOCAB_BY_ID.get(itemId);
  if (vocab) {
    return {
      id: vocab.id,
      itemType: "vocab",
      materialId: "vocabulary",
      displayText: vocab.kana,
      romaji: vocab.romaji,
      meaningId: vocab.meaningId,
      category: null,
      noteId: vocab.noteId,
    };
  }

  return undefined;
}

export function getCurriculumSummary() {
  return {
    hiraganaItemCount: HIRAGANA_ITEMS.length,
    hiraganaCountsByCategory: {
      gojuon: getHiraganaByCategory("gojuon").length,
      dakuten: getHiraganaByCategory("dakuten").length,
      handakuten: getHiraganaByCategory("handakuten").length,
      yoon: getHiraganaByCategory("yoon").length,
      sokuon: getHiraganaByCategory("sokuon").length,
    },
    hiraganaChapterCount: HIRAGANA_CHAPTERS.length,
    hiraganaUnitCount: HIRAGANA_UNITS.length,
    katakanaItemCount: KATAKANA_ITEMS.length,
    katakanaCountsByCategory: {
      gojuon: getKatakanaByCategory("gojuon").length,
      dakuten: getKatakanaByCategory("dakuten").length,
      handakuten: getKatakanaByCategory("handakuten").length,
      yoon: getKatakanaByCategory("yoon").length,
      sokuon: getKatakanaByCategory("sokuon").length,
      choonpu: getKatakanaByCategory("choonpu").length,
    },
    katakanaChapterCount: KATAKANA_CHAPTERS.length,
    katakanaUnitCount: KATAKANA_UNITS.length,
    vocabItemCount: VOCAB_ITEMS.length,
    vocabChapterCount: VOCAB_CHAPTERS.length,
    vocabUnitCount: VOCAB_UNITS.length,
    totalUnitCount: ALL_UNITS.length,
    totalPlannedMaterials: MATERIALS.length,
  };
}

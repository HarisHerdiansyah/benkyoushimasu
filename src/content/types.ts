export type MaterialId = "hiragana" | "katakana" | "vocabulary";

export type KanaCategory =
  | "gojuon"
  | "dakuten"
  | "handakuten"
  | "yoon"
  | "sokuon"
  | "choonpu";

export type CompetencyType =
  | "visual_recognition"
  | "sound_recognition"
  | "recall"
  | "handwriting"
  | "reading"
  | "listening";

export type ActivityType =
  | "visual_recognition"
  | "sound_recognition"
  | "recall"
  | "handwriting_tracing"
  | "handwriting_copying"
  | "handwriting_free_recall"
  | "reading"
  | "listening";

export interface KanaItem {
  id: string;
  char: string;
  romaji: string;
  category: KanaCategory;
  row: string;
  strokeCount: number;
  audioPath: string;
  noteId: string;
  confusionGroup: string[];
}

export interface SampleWord {
  kana: string;
  romaji: string;
  meaningId: string;
  notes?: string;
}

export interface UnitDefinition {
  id: string;
  materialId: MaterialId;
  chapterId: string;
  order: number;
  title: string;
  subtitle: string;
  canDoObjective: string;
  prerequisiteUnitIds: string[];
  targetItemIds: string[];
  dominantActivities: ActivityType[];
  explanation: string;
  sampleWords: SampleWord[];
}

export interface ChapterDefinition {
  id: string;
  materialId: MaterialId;
  order: number;
  title: string;
  description: string;
  unitIds: string[];
}

export interface MaterialDefinition {
  id: MaterialId;
  title: string;
  japaneseLabel: string;
  description: string;
  status: "active" | "planned";
  plannedMilestone?: string;
  chapterCount: number;
  unitCount: number;
  referenceNote: string;
}

export interface VocabSegment {
  char: string;
  romaji: string;
  kanaItemId: string;
}

export interface VocabItem {
  id: string;
  kana: string;
  romaji: string;
  meaningId: string;
  topic: string;
  scriptType: "hiragana" | "katakana" | "mixed";
  segments: readonly VocabSegment[];
  requiredKanaIds: readonly string[];
  audioText: string;
  audioPath: string;
  noteId: string;
  confusionIds: readonly string[];
}

export interface LearningItemSummary {
  id: string;
  itemType: "kana" | "vocab";
  materialId: MaterialId;
  displayText: string;
  romaji: string;
  meaningId?: string;
  category?: KanaCategory | null;
  noteId: string;
}

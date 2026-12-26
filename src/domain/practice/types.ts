import type { KanaStrokeData } from "@/content/strokes";
import type { KanaCategory } from "@/content/types";
import type { HandwritingMode } from "@/domain/handwriting/types";
import type { LearnExercise } from "@/domain/session/types";

export type PracticeAbility =
  | "recognition"
  | "recall"
  | "handwriting"
  | "reading"
  | "listening";

export type PracticeMaterialFilter =
  | "hiragana"
  | "katakana"
  | "vocabulary"
  | "all";

export type RecallStage = 1 | 2 | 3 | 4;

export interface ChoiceOrTypingPracticeExercise
  extends Omit<LearnExercise, "segment"> {
  isReinforcement: boolean;
  recallStage?: RecallStage;
  defaultSupportLevel: "none" | "hint" | "romaji";
}

export interface HandwritingPracticeExercise {
  id: string;
  kind: "handwriting";
  competency: "handwriting";
  activityType:
    | "handwriting_tracing"
    | "handwriting_copying"
    | "handwriting_free_recall";
  mode: HandwritingMode;
  itemId: string;
  char: string;
  romaji: string;
  noteId: string;
  strokeData: KanaStrokeData;
  isReinforcement: boolean;
}

export interface WordHandwritingPracticeExercise {
  id: string;
  kind: "word_handwriting";
  competency: "handwriting";
  activityType:
    | "handwriting_tracing"
    | "handwriting_copying"
    | "handwriting_free_recall";
  mode: HandwritingMode;
  itemId: string;
  word: string;
  romaji: string;
  meaningId: string;
  audioText: string;
  audioPath: string;
  slots: readonly {
    char: string;
    romaji: string;
    noteId: string;
    strokeData: KanaStrokeData;
  }[];
  isReinforcement: boolean;
}

export type PracticeExercise =
  | ChoiceOrTypingPracticeExercise
  | HandwritingPracticeExercise
  | WordHandwritingPracticeExercise;

export interface PracticeSessionConfig {
  ability: PracticeAbility;
  material: PracticeMaterialFilter;
  scope?: "learned" | "all";
  category?: KanaCategory | "all";
  topic?: string;
  itemId?: string;
  handwritingMode?: HandwritingMode;
  includeReinforcement?: boolean;
}

export interface PracticeOverallSummary {
  completedUnitsCount: number;
  totalUnitsCount: number;
  learnedItemsCount: number;
  totalPracticeCount: number;
  todayPracticeCount: number;
  overallAccuracyPercent: number | null;
  activeCompetenciesCount: number;
}

export interface PracticeRecommendation {
  title: string;
  description: string;
  href: string;
  badge: string;
}

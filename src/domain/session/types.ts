import type { KanaStrokeData } from "@/content/strokes";
import type {
  KanaItem,
  MaterialId,
  SampleWord,
  VocabItem,
  VocabSegment,
} from "@/content/types";
import type { RomajiStage } from "@/domain/mastery/checkpoint-evaluator";

export type LearnSegment = "recall" | "new_learning" | "mixed_practice";

export interface LearnHandwritingSlot {
  char: string;
  romaji: string;
  noteId: string;
  strokeData: KanaStrokeData;
}

export type ExerciseKind =
  | "visual_recognition"
  | "sound_recognition"
  | "recall_choice"
  | "recall_typing"
  | "reading_meaning"
  | "reading_decoding"
  | "listening_vocab"
  | "handwriting_exposure";

export type LearnCompetency =
  | "visual_recognition"
  | "sound_recognition"
  | "recall"
  | "reading"
  | "listening"
  | "handwriting";

export interface ExerciseOption {
  id: string;
  label: string;
  sublabel?: string;
  itemId?: string;
}

export interface LearnExercise {
  id: string;
  segment: LearnSegment;
  kind: ExerciseKind;
  competency: LearnCompetency;
  activityType:
    | "visual_recognition"
    | "sound_recognition"
    | "recall"
    | "reading"
    | "listening"
    | "handwriting_tracing";
  itemId: string;
  itemType?: "kana" | "vocab";
  promptText: string;
  promptChar?: string;
  promptRomaji?: string;
  promptMeaning?: string;
  promptSegments?: readonly VocabSegment[];
  handwritingSlots?: readonly LearnHandwritingSlot[];
  audioText: string;
  audioPath: string;
  options?: ExerciseOption[];
  expectedAnswer: string;
  acceptedAnswers?: string[];
  hintText: string;
  explanationOnWrong: string;
}

export interface PriorCompetencySnapshot {
  itemId: string;
  competency: string;
  masteryStatus: "not_yet_mastered" | "developing" | "mastered";
  romajiStage?: RomajiStage;
  accuracyScore: number;
  nextReviewAt: string | null;
  lastPracticedAt: string | null;
}

export interface LearnSessionPlan {
  sessionInstanceId?: string;
  materialId: MaterialId;
  unitId: string;
  unitOrder: number;
  unitTitle: string;
  unitSubtitle: string;
  canDoObjective: string;
  explanation: string;
  sampleWords: SampleWord[];
  introItems: KanaItem[];
  introVocabItems?: VocabItem[];
  romajiStageByKanaId?: Record<string, RomajiStage>;
  recallExercises: LearnExercise[];
  newLearningExercises: LearnExercise[];
  mixedPracticeExercises: LearnExercise[];
  nextUnitId: string | null;
}

export interface StagedEvidence {
  exerciseId: string;
  segment: LearnSegment;
  itemId: string;
  competency: LearnCompetency;
  activityType: string;
  isCorrect: boolean;
  supportLevel: "none" | "hint" | "romaji" | "tracing";
  expectedAnswer: string;
  givenAnswer: string;
  confusedWithItemId?: string | null;
  responseTimeMs: number;
}

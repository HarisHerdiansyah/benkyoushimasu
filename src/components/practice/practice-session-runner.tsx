"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  HelpCircle,
  Lightbulb,
  Sparkles,
  Volume2,
  XCircle,
} from "lucide-react";
import { HandwritingCanvas } from "@/components/activities/handwriting-canvas";
import {
  WordHandwritingCanvas,
  type WordHandwritingSummary,
} from "@/components/activities/word-handwriting-canvas";
import { ProgressiveRomajiWord } from "@/components/romaji/progressive-romaji-word";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { buildAdaptiveFeedback } from "@/domain/errors/detector";
import type { RomajiStage } from "@/domain/mastery/checkpoint-evaluator";
import { composePracticeBatch } from "@/domain/practice/practice-composer";
import type {
  ChoiceOrTypingPracticeExercise,
  PracticeExercise,
  PracticeSessionConfig,
  RecallStage,
} from "@/domain/practice/types";
import type {
  HandwritingEvaluation,
  HandwritingMode,
} from "@/domain/handwriting/types";
import { normalizeRomajiInput } from "@/domain/session/learn-composer";
import type { PriorCompetencySnapshot } from "@/domain/session/types";
import { playJapaneseAudio } from "@/lib/audio";
import { cn } from "@/lib/utils";

interface PracticeSessionRunnerProps {
  initialConfig: PracticeSessionConfig;
  initialExercises: PracticeExercise[];
  initialSeed: number;
  competencySnapshots: PriorCompetencySnapshot[];
  romajiStageByKanaId?: Record<string, RomajiStage>;
  learnedItemIds: string[];
  errorCountByKey?: Record<string, number>;
  dbConnected: boolean;
  focusTitle: string;
}

interface ChoiceFeedback {
  isCorrect: boolean;
  title: string;
  explanation: string;
  contrastTip?: string;
}

const RECALL_STAGE_LABELS: Record<RecallStage, string> = {
  1: "Tahap 1 · Pengenalan Berbantuan",
  2: "Tahap 2 · Pengenalan Didukung",
  3: "Tahap 3 · Ingatan Berbantuan",
  4: "Tahap 4 · Ingatan Mandiri",
};

const MODE_LABELS: Record<HandwritingMode, string> = {
  tracing: "Menjiplak",
  copying: "Menyalin",
  free_recall: "Tulis Mandiri",
};

function createPracticeSessionId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `prac-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function PracticeSessionRunner({
  initialConfig,
  initialExercises,
  initialSeed,
  competencySnapshots,
  romajiStageByKanaId = {},
  learnedItemIds,
  errorCountByKey = {},
  dbConnected,
  focusTitle,
}: PracticeSessionRunnerProps) {
  const router = useRouter();
  const [sessionId] = useState<string>(() => createPracticeSessionId());
  const [activeMode, setActiveMode] = useState<HandwritingMode>(
    initialConfig.handwritingMode ?? "copying",
  );
  const [exercises, setExercises] = useState<PracticeExercise[]>(initialExercises);
  const [batchIndex, setBatchIndex] = useState(0);
  const [currentIndex, setCurrentIndex] = useState(0);

  const [completedCount, setCompletedCount] = useState(0);

  // Per-card state for recognition/recall
  const [showHint, setShowHint] = useState(
    () =>
      initialExercises[0]?.kind !== "handwriting" &&
      initialExercises[0]?.kind !== "word_handwriting" &&
      initialExercises[0]?.recallStage === 1,
  );
  const [showAudioFallback, setShowAudioFallback] = useState(false);
  const [usedRomajiPeek, setUsedRomajiPeek] = useState(false);
  const [audioUnavailable, setAudioUnavailable] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [typedAnswer, setTypedAnswer] = useState("");
  const [feedback, setFeedback] = useState<ChoiceFeedback | null>(null);
  const [persistWarning, setPersistWarning] = useState<string | null>(null);
  const [recentErrorsByItem, setRecentErrorsByItem] = useState<
    Record<string, number>
  >({});

  const cardShownAtRef = useRef<number>(0);
  const currentExercise = exercises[currentIndex] ?? null;

  useEffect(() => {
    if (!currentExercise) return;
    cardShownAtRef.current = performance.now();
  }, [currentExercise]);

  const handlePlayAudio = useCallback(
    async (text: string, audioPath?: string) => {
      setIsPlayingAudio(true);
      const ok = await playJapaneseAudio(text, audioPath);
      setIsPlayingAudio(false);
      if (!ok) setAudioUnavailable(true);
    },
    [],
  );

  useEffect(() => {
    if (
      !currentExercise ||
      (currentExercise.kind !== "sound_recognition" &&
        currentExercise.kind !== "listening_vocab")
    ) {
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      if (cancelled) return;
      const ok = await playJapaneseAudio(
        currentExercise.audioText,
        currentExercise.audioPath,
      );
      if (!ok && !cancelled) setAudioUnavailable(true);
    }, 200);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [currentExercise]);

  const persistEvidence = useCallback(
    async (payload: {
      itemId: string;
      competency: string;
      activityType: string;
      isCorrect: boolean;
      supportLevel: "none" | "hint" | "romaji" | "tracing" | "copying";
      expectedAnswer: string;
      givenAnswer: string;
      confusedWithItemId?: string | null;
      errorType?: string;
      responseTimeMs: number;
    }) => {
      try {
        const timeoutSignal =
          typeof AbortSignal !== "undefined" && "timeout" in AbortSignal
            ? AbortSignal.timeout(15_000)
            : undefined;
        const response = await fetch("/api/practice/evidence", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sessionId,
            ...payload,
          }),
          signal: timeoutSignal,
        });
        if (!response.ok) {
          setPersistWarning(
            "Sebagian bukti latihan belum tersimpan ke server. Periksa koneksi internet Anda.",
          );
        } else {
          setPersistWarning(null);
        }
      } catch {
        setPersistWarning(
          "Sebagian bukti latihan belum tersimpan ke server. Periksa koneksi internet Anda.",
        );
      }
    },
    [sessionId],
  );

  const handleSwitchHandwritingMode = (nextMode: HandwritingMode) => {
    if (nextMode === activeMode || initialConfig.ability !== "handwriting") {
      return;
    }
    setActiveMode(nextMode);
    const refreshed = composePracticeBatch({
      config: { ...initialConfig, handwritingMode: nextMode },
      competencySnapshots,
      learnedItemIds,
      batchSize: 6,
      batchIndex: 0,
      seed: initialSeed + (nextMode === "tracing" ? 11 : nextMode === "copying" ? 23 : 37),
      recentErrorsByItem,
    });
    setExercises(refreshed);
    setBatchIndex(0);
    setCurrentIndex(0);
    setShowHint(false);
    setShowAudioFallback(false);
    setUsedRomajiPeek(false);
    setSelectedOptionId(null);
    setTypedAnswer("");
    setFeedback(null);
  };

  const handleHandwritingEvaluated = useCallback(
    ({
      evaluation,
      usedPeek,
      responseTimeMs,
    }: {
      evaluation: HandwritingEvaluation;
      usedPeek: boolean;
      responseTimeMs: number;
    }) => {
      if (!currentExercise || currentExercise.kind !== "handwriting") return;

      const supportLevel: "none" | "hint" | "tracing" | "copying" =
        currentExercise.mode === "tracing"
          ? "tracing"
          : currentExercise.mode === "copying"
            ? "copying"
            : usedPeek
              ? "hint"
              : "none";

      setCompletedCount((prev) => prev + 1);

      void persistEvidence({
        itemId: currentExercise.itemId,
        competency: "handwriting",
        activityType: currentExercise.activityType,
        isCorrect: evaluation.passed,
        supportLevel,
        expectedAnswer: currentExercise.char,
        givenAnswer: `${evaluation.overallScore}% (${evaluation.errorType})`,
        errorType: evaluation.passed ? undefined : evaluation.errorType,
        responseTimeMs,
      });
    },
    [currentExercise, persistEvidence],
  );

  const handleChoiceOption = useCallback(
    (optionId: string, optionItemId?: string) => {
      if (
        !currentExercise ||
        currentExercise.kind === "handwriting" ||
        currentExercise.kind === "word_handwriting" ||
        feedback
      ) {
        return;
      }

      const ex = currentExercise as ChoiceOrTypingPracticeExercise;
      const isCorrect = optionId === ex.expectedAnswer;
      const responseTimeMs = Math.max(
        0,
        Math.round(
          performance.now() - (cardShownAtRef.current || performance.now()),
        ),
      );
      const expectedOption = ex.options?.find(
        (opt) => opt.id === ex.expectedAnswer,
      );
      const supportLevel =
        showAudioFallback || usedRomajiPeek
          ? "romaji"
          : ex.defaultSupportLevel === "romaji"
            ? "romaji"
            : showHint
              ? "hint"
              : "none";

      setSelectedOptionId(optionId);
      setCompletedCount((prev) => prev + 1);
      if (isCorrect) {
        setRecentErrorsByItem((prev) => ({ ...prev, [ex.itemId]: 0 }));
      } else {
        setRecentErrorsByItem((prev) => ({
          ...prev,
          [ex.itemId]: (prev[ex.itemId] ?? 0) + 1,
        }));
      }

      const confusedId =
        !isCorrect && optionItemId && optionItemId !== ex.itemId
          ? optionItemId
          : null;

      const adaptive = buildAdaptiveFeedback({
        itemId: ex.itemId,
        competency: ex.competency,
        isCorrect,
        expectedLabel: expectedOption?.label ?? ex.expectedAnswer,
        baseExplanation: ex.explanationOnWrong,
        confusedWithItemId: confusedId,
        priorErrorCount:
          errorCountByKey[`${ex.itemId}:${ex.competency}`] ?? 0,
        supportUsed: supportLevel !== "none",
      });

      setFeedback({
        isCorrect,
        title: adaptive.title,
        explanation: adaptive.message,
        contrastTip: adaptive.contrastTip,
      });

      void persistEvidence({
        itemId: ex.itemId,
        competency: ex.competency,
        activityType: ex.activityType,
        isCorrect,
        supportLevel,
        expectedAnswer: ex.expectedAnswer,
        givenAnswer: optionId,
        confusedWithItemId: confusedId,
        responseTimeMs,
      });
    },
    [
      currentExercise,
      errorCountByKey,
      feedback,
      persistEvidence,
      showAudioFallback,
      showHint,
      usedRomajiPeek,
    ],
  );

  const handleTypingSubmit = useCallback(
    (event: React.FormEvent) => {
      event.preventDefault();
      if (
        !currentExercise ||
        currentExercise.kind !== "recall_typing" ||
        feedback
      ) {
        return;
      }

      const normalized = normalizeRomajiInput(typedAnswer);
      if (!normalized) return;

      const accepted = currentExercise.acceptedAnswers ?? [
        normalizeRomajiInput(currentExercise.expectedAnswer),
      ];
      const isCorrect = accepted.includes(normalized);
      const responseTimeMs = Math.max(
        0,
        Math.round(
          performance.now() - (cardShownAtRef.current || performance.now()),
        ),
      );
      const supportLevel = usedRomajiPeek
        ? "romaji"
        : currentExercise.defaultSupportLevel === "hint" || showHint
          ? "hint"
          : "none";

      setCompletedCount((prev) => prev + 1);
      if (isCorrect) {
        setRecentErrorsByItem((prev) => ({
          ...prev,
          [currentExercise.itemId]: 0,
        }));
      } else {
        setRecentErrorsByItem((prev) => ({
          ...prev,
          [currentExercise.itemId]: (prev[currentExercise.itemId] ?? 0) + 1,
        }));
      }

      const adaptive = buildAdaptiveFeedback({
        itemId: currentExercise.itemId,
        competency: currentExercise.competency,
        isCorrect,
        expectedLabel: currentExercise.expectedAnswer,
        baseExplanation: currentExercise.explanationOnWrong,
        priorErrorCount:
          errorCountByKey[`${currentExercise.itemId}:${currentExercise.competency}`] ?? 0,
        supportUsed: supportLevel !== "none",
      });

      setFeedback({
        isCorrect,
        title: adaptive.title,
        explanation: adaptive.message,
        contrastTip: adaptive.contrastTip,
      });

      void persistEvidence({
        itemId: currentExercise.itemId,
        competency: currentExercise.competency,
        activityType: currentExercise.activityType,
        isCorrect,
        supportLevel,
        expectedAnswer: currentExercise.expectedAnswer,
        givenAnswer: normalized,
        responseTimeMs,
      });
    },
    [
      currentExercise,
      errorCountByKey,
      feedback,
      persistEvidence,
      showHint,
      typedAnswer,
      usedRomajiPeek,
    ],
  );

  const handleAdvance = useCallback(() => {
    setShowAudioFallback(false);
    setUsedRomajiPeek(false);
    setSelectedOptionId(null);
    setTypedAnswer("");
    setFeedback(null);

    if (currentIndex < exercises.length - 1) {
      const nextEx = exercises[currentIndex + 1];
      setShowHint(
        nextEx.kind !== "handwriting" &&
          nextEx.kind !== "word_handwriting" &&
          nextEx.recallStage === 1,
      );
      setCurrentIndex((prev) => prev + 1);
      return;
    }

    // Generate next batch seamlessly so user decides when to stop (PRD §12.4)
    const nextBatchIndex = batchIndex + 1;
    const nextBatch = composePracticeBatch({
      config: { ...initialConfig, handwritingMode: activeMode },
      competencySnapshots,
      learnedItemIds,
      batchSize: 6,
      batchIndex: nextBatchIndex,
      seed: initialSeed,
      recentErrorsByItem,
    });
    setExercises(nextBatch);
    setBatchIndex(nextBatchIndex);
    setShowHint(
      nextBatch[0]?.kind !== "handwriting" &&
        nextBatch[0]?.kind !== "word_handwriting" &&
        nextBatch[0]?.recallStage === 1,
    );
    setCurrentIndex(0);
  }, [
    activeMode,
    batchIndex,
    competencySnapshots,
    currentIndex,
    exercises,
    initialConfig,
    initialSeed,
    learnedItemIds,
    recentErrorsByItem,
  ]);

  const handleWordHandwritingCompleteAndNext = useCallback(
    (summary: WordHandwritingSummary) => {
      if (!currentExercise || currentExercise.kind !== "word_handwriting") {
        return;
      }

      const supportLevel: "none" | "hint" | "tracing" | "copying" =
        currentExercise.mode === "tracing"
          ? "tracing"
          : currentExercise.mode === "copying"
            ? "copying"
            : summary.usedPeek
              ? "hint"
              : "none";

      setCompletedCount((prev) => prev + 1);

      void persistEvidence({
        itemId: currentExercise.itemId,
        competency: "handwriting",
        activityType: currentExercise.activityType,
        isCorrect: summary.passed,
        supportLevel,
        expectedAnswer: currentExercise.word,
        givenAnswer: `${summary.overallScore}% (${summary.errorType})`,
        errorType: summary.passed ? undefined : summary.errorType,
        responseTimeMs: summary.responseTimeMs,
      });

      handleAdvance();
    },
    [currentExercise, handleAdvance, persistEvidence],
  );

  useEffect(() => {
    if (!feedback) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Enter") {
        event.preventDefault();
        handleAdvance();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [feedback, handleAdvance]);

  const handleReturnToHub = useCallback(() => {
    router.push("/latihan");
    router.refresh();
  }, [router]);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      {/* Focused Header */}
      <header className="sticky top-0 z-20 border-b border-border bg-background/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between gap-3 px-4">
          <Button variant="ghost" size="sm" onClick={handleReturnToHub}>
            <ChevronLeft className="size-4" />
            {completedCount > 0 ? "Selesai" : "Kembali"}
          </Button>

          <Badge variant="secondary" className="truncate">
            {focusTitle}
          </Badge>

          <span className="font-mono text-xs text-muted-foreground">
            {completedCount} selesai
          </span>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-5 px-4 py-8 sm:py-10">
        {!dbConnected ? (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-border bg-secondary/70 px-3.5 py-2.5 text-xs text-secondary-foreground"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-primary" />
            <p>
              Mode pratinjau: database belum terhubung saat ini. Latihan tetap
              berjalan lancar, namun bukti latihan belum disimpan.
            </p>
          </div>
        ) : persistWarning ? (
          <div
            role="alert"
            className="flex items-start justify-between gap-2.5 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <p>{persistWarning}</p>
            </div>
            <button
              type="button"
              onClick={() => setPersistWarning(null)}
              className="shrink-0 font-medium underline underline-offset-2"
            >
              Tutup
            </button>
          </div>
        ) : null}

        {/* Gentle PRD §12.4 stop prompt after >= 6 exercises */}
        {completedCount >= 6 && completedCount % 6 === 0 ? (
          <div className="flex flex-col items-start justify-between gap-2 rounded-xl border border-primary/25 bg-secondary/50 px-4 py-3 text-xs sm:flex-row sm:items-center">
            <div className="flex items-center gap-2 text-secondary-foreground">
              <Sparkles className="size-4 shrink-0 text-primary" />
              <span>
                Sudah cukup? Anda bebas berhenti kapan saja atau lanjut.
              </span>
            </div>
            <Button variant="outline" size="xs" onClick={handleReturnToHub}>
              Selesai Latihan
            </Button>
          </div>
        ) : null}

        {/* Compact Handwriting Mode Switcher */}
        {initialConfig.ability === "handwriting" ? (
          <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-border bg-muted/50 p-1">
            {(["tracing", "copying", "free_recall"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => handleSwitchHandwritingMode(m)}
                className={cn(
                  "rounded-lg py-1.5 text-xs font-medium transition-colors",
                  activeMode === m
                    ? "bg-background text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {MODE_LABELS[m]}
              </button>
            ))}
          </div>
        ) : null}

        {currentExercise ? (
          <Card className="shadow-sm">
            {currentExercise.kind === "handwriting" ? (
              <CardContent className="p-5 sm:p-6">
                <HandwritingCanvas
                  key={`${currentExercise.id}-${activeMode}`}
                  char={currentExercise.char}
                  romaji={currentExercise.romaji}
                  noteId={currentExercise.noteId}
                  strokeData={currentExercise.strokeData}
                  mode={currentExercise.mode}
                  onEvaluated={handleHandwritingEvaluated}
                  onNext={handleAdvance}
                />
              </CardContent>
            ) : currentExercise.kind === "word_handwriting" ? (
              <CardContent className="p-5 sm:p-6">
                <WordHandwritingCanvas
                  key={`${currentExercise.id}-${activeMode}`}
                  word={currentExercise.word}
                  romaji={currentExercise.romaji}
                  meaningId={currentExercise.meaningId}
                  audioText={currentExercise.audioText}
                  audioPath={currentExercise.audioPath}
                  slots={currentExercise.slots}
                  mode={currentExercise.mode}
                  onCompleteAndNext={handleWordHandwritingCompleteAndNext}
                />
              </CardContent>
            ) : (
              <>
                <CardHeader className="gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="outline">
                        {currentExercise.isReinforcement
                          ? "Penguatan Lintas Kompetensi"
                          : currentExercise.recallStage
                            ? RECALL_STAGE_LABELS[currentExercise.recallStage]
                            : currentExercise.kind === "sound_recognition"
                              ? currentExercise.competency === "listening"
                                ? "Mendengarkan Dasar"
                                : "Pengenalan Suara"
                              : currentExercise.kind === "listening_vocab"
                                ? "Mendengarkan Kosakata"
                                : currentExercise.kind === "reading_meaning" ||
                                    currentExercise.kind === "reading_decoding"
                                  ? "Membaca Dasar"
                                  : "Pengenalan Visual"}
                      </Badge>
                    </div>
                    <span className="font-mono text-xs text-muted-foreground">
                      #{completedCount + (feedback ? 0 : 1)}
                    </span>
                  </div>
                  <CardTitle className="text-base font-medium leading-snug sm:text-lg">
                    {currentExercise.promptText}
                  </CardTitle>
                </CardHeader>

                <CardContent className="space-y-6">
                  {/* Stimulus */}
                  <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-border bg-muted/40 px-6 py-8">
                    {currentExercise.kind === "sound_recognition" ||
                    currentExercise.kind === "listening_vocab" ? (
                      <>
                        <Button
                          type="button"
                          size="lg"
                          onClick={() =>
                            void handlePlayAudio(
                              currentExercise.audioText,
                              currentExercise.audioPath,
                            )
                          }
                          disabled={isPlayingAudio}
                          className="h-16 gap-2.5 rounded-full px-8 text-base shadow-sm"
                        >
                          <Volume2 className="size-6" />
                          {isPlayingAudio ? "Memutar..." : "Putar Audio"}
                        </Button>
                        {showAudioFallback ? (
                          <p className="font-mono text-xl font-bold text-primary">
                            {currentExercise.promptRomaji}
                          </p>
                        ) : (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setShowAudioFallback(true)}
                            className="h-auto py-1 text-xs text-muted-foreground"
                          >
                            {audioUnavailable
                              ? "Audio tidak tersedia — tampilkan bunyi"
                              : "Tidak terdengar? Tampilkan bunyi"}
                          </Button>
                        )}
                      </>
                    ) : currentExercise.kind === "reading_decoding" &&
                      currentExercise.promptSegments ? (
                      <div className="flex flex-col items-center gap-3">
                        {feedback ? (
                          <>
                            <ProgressiveRomajiWord
                              key={`${currentExercise.id}-revealed`}
                              segments={currentExercise.promptSegments}
                              romajiStageByKanaId={romajiStageByKanaId}
                              context="reading"
                              forceShowAll
                              size="lg"
                            />
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                void handlePlayAudio(
                                  currentExercise.audioText,
                                  currentExercise.audioPath,
                                )
                              }
                              className="gap-1.5 text-xs text-muted-foreground"
                            >
                              <Volume2 className="size-3.5" />
                              Dengar bunyi
                            </Button>
                          </>
                        ) : (
                          <span
                            className={cn(
                              "font-jp font-bold leading-none text-foreground",
                              (currentExercise.promptChar?.length ?? 0) > 3
                                ? "text-4xl sm:text-5xl"
                                : (currentExercise.promptChar?.length ?? 0) > 1
                                  ? "text-5xl sm:text-6xl"
                                  : "text-7xl sm:text-8xl",
                            )}
                          >
                            {currentExercise.promptChar}
                          </span>
                        )}
                      </div>
                    ) : (currentExercise.kind === "reading_meaning" ||
                        (currentExercise.kind === "visual_recognition" &&
                          currentExercise.itemType === "vocab")) &&
                      currentExercise.promptSegments ? (
                      <div className="flex flex-col items-center gap-3">
                        <ProgressiveRomajiWord
                          key={currentExercise.id}
                          segments={currentExercise.promptSegments}
                          romajiStageByKanaId={romajiStageByKanaId}
                          context="reading"
                          forceShowAll={Boolean(feedback)}
                          size="lg"
                          onPeekSegment={() => setUsedRomajiPeek(true)}
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            void handlePlayAudio(
                              currentExercise.audioText,
                              currentExercise.audioPath,
                            )
                          }
                          className="gap-1.5 text-xs text-muted-foreground"
                        >
                          <Volume2 className="size-3.5" />
                          Dengar bunyi
                        </Button>
                      </div>
                    ) : currentExercise.kind === "recall_choice" ? (
                      <p
                        className={cn(
                          "text-center font-bold tracking-tight",
                          currentExercise.itemType === "vocab"
                            ? "text-2xl sm:text-3xl"
                            : "font-mono text-4xl sm:text-5xl",
                        )}
                      >
                        {currentExercise.promptMeaning ??
                          currentExercise.promptRomaji}
                      </p>
                    ) : (
                      <div className="flex flex-col items-center gap-2">
                        <span
                          className={cn(
                            "font-jp font-bold leading-none",
                            (currentExercise.promptChar?.length ?? 0) > 3
                              ? "text-4xl sm:text-5xl"
                              : (currentExercise.promptChar?.length ?? 0) > 1
                                ? "text-5xl sm:text-6xl"
                                : "text-7xl sm:text-8xl",
                          )}
                        >
                          {currentExercise.promptChar}
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            void handlePlayAudio(
                              currentExercise.audioText,
                              currentExercise.audioPath,
                            )
                          }
                          className="gap-1.5 text-xs text-muted-foreground"
                        >
                          <Volume2 className="size-3.5" />
                          Dengar bunyi
                        </Button>
                      </div>
                    )}
                  </div>

                  {/* Hint */}
                  {!feedback ? (
                    <div>
                      {!showHint ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setShowHint(true)}
                          className="gap-1.5 text-xs text-muted-foreground"
                        >
                          <Lightbulb className="size-3.5" />
                          Lihat Petunjuk
                        </Button>
                      ) : (
                        <div className="flex items-start gap-2 rounded-lg border border-border bg-secondary/50 px-3 py-2 text-xs text-secondary-foreground">
                          <HelpCircle className="mt-0.5 size-3.5 shrink-0 text-primary" />
                          <p>{currentExercise.hintText}</p>
                        </div>
                      )}
                    </div>
                  ) : null}

                  {/* Answer Input */}
                  {currentExercise.kind === "recall_typing" ? (
                    <form onSubmit={handleTypingSubmit} className="flex gap-2">
                      <Input
                        type="text"
                        value={typedAnswer}
                        onChange={(e) => setTypedAnswer(e.target.value)}
                        placeholder="Ketik romaji (contoh: sa)"
                        autoFocus
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        disabled={Boolean(feedback)}
                        className="h-12 text-center font-mono text-lg"
                      />
                      {!feedback ? (
                        <Button
                          type="submit"
                          size="lg"
                          className="h-12 px-6"
                          disabled={!typedAnswer.trim()}
                        >
                          Periksa
                        </Button>
                      ) : null}
                    </form>
                  ) : (
                    <div className="grid grid-cols-2 gap-3">
                      {(currentExercise.options ?? []).map((option) => {
                        const isSelected = selectedOptionId === option.id;
                        const isCorrectOption =
                          option.id === currentExercise.expectedAnswer;
                        const isJpOption =
                          currentExercise.kind === "sound_recognition" ||
                          currentExercise.kind === "listening_vocab" ||
                          currentExercise.kind === "recall_choice";
                        const isMeaningOption =
                          currentExercise.kind === "reading_meaning" ||
                          (currentExercise.kind === "visual_recognition" &&
                            currentExercise.itemType === "vocab");

                        let cls =
                          "border-border bg-background hover:border-primary/50 hover:bg-secondary/50";
                        if (feedback) {
                          if (isCorrectOption) {
                            cls =
                              "border-emerald-500/70 bg-emerald-500/10 text-emerald-950 dark:text-emerald-100";
                          } else if (isSelected && !feedback.isCorrect) {
                            cls =
                              "border-destructive/70 bg-destructive/10 text-destructive";
                          } else {
                            cls = "border-border/50 bg-muted/30 opacity-60";
                          }
                        }

                        return (
                          <button
                            key={option.id}
                            type="button"
                            disabled={Boolean(feedback)}
                            onClick={() =>
                              handleChoiceOption(option.id, option.itemId)
                            }
                            className={cn(
                              "flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-xl border-2 px-3 py-3 text-center transition-all",
                              cls,
                            )}
                          >
                            <span
                              className={cn(
                                isJpOption
                                  ? option.label.length > 3
                                    ? "font-jp text-lg font-bold sm:text-xl"
                                    : option.label.length > 1
                                      ? "font-jp text-xl font-bold sm:text-2xl"
                                      : "font-jp text-3xl font-bold"
                                  : isMeaningOption
                                    ? "text-sm font-semibold sm:text-base"
                                    : "font-mono text-base font-semibold sm:text-lg",
                              )}
                            >
                              {option.label}
                            </span>
                            {option.sublabel ? (
                              <span className="text-[11px] font-normal text-muted-foreground">
                                {option.sublabel}
                              </span>
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Feedback */}
                  {feedback ? (
                    <div
                      role="status"
                      className={cn(
                        "flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between",
                        feedback.isCorrect
                          ? "border-emerald-500/40 bg-emerald-500/10"
                          : "border-destructive/40 bg-destructive/10",
                      )}
                    >
                      <div className="flex items-start gap-2.5">
                        {feedback.isCorrect ? (
                          <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <XCircle className="mt-0.5 size-5 shrink-0 text-destructive" />
                        )}
                        <div className="space-y-1 text-sm">
                          <p className="font-semibold">{feedback.title}</p>
                          <p className="text-xs leading-relaxed text-foreground/80">
                            {feedback.explanation}
                          </p>
                          {feedback.contrastTip ? (
                            <p className="mt-1.5 rounded-lg border border-border/60 bg-background/70 px-2.5 py-1.5 text-xs leading-relaxed text-foreground/90">
                              {feedback.contrastTip}
                            </p>
                          ) : null}
                        </div>
                      </div>
                      <Button
                        type="button"
                        onClick={handleAdvance}
                        className="w-full shrink-0 sm:w-auto"
                      >
                        Lanjut
                        <ArrowRight className="size-4" />
                      </Button>
                    </div>
                  ) : null}
                </CardContent>
              </>
            )}
          </Card>
        ) : null}
      </main>
    </div>
  );
}

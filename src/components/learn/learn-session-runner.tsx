"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  HelpCircle,
  Lightbulb,
  Loader2,
  RefreshCw,
  Sparkles,
  Volume2,
  XCircle,
} from "lucide-react";
import {
  WordHandwritingCanvas,
  type WordHandwritingSummary,
} from "@/components/activities/word-handwriting-canvas";
import { ExitSessionDialog } from "@/components/learn/exit-session-dialog";
import { ProgressiveRomajiWord } from "@/components/romaji/progressive-romaji-word";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { buildAdaptiveFeedback } from "@/domain/errors/detector";
import { normalizeRomajiInput } from "@/domain/session/learn-composer";
import type {
  LearnExercise,
  LearnSessionPlan,
  StagedEvidence,
} from "@/domain/session/types";
import { getKanaAudioText, playJapaneseAudio } from "@/lib/audio";
import { cn } from "@/lib/utils";

type RunnerPhase =
  | "recall_intro"
  | "recall_run"
  | "new_intro"
  | "new_run"
  | "mixed_intro"
  | "mixed_run"
  | "committing"
  | "completed"
  | "commit_error";

interface ExerciseFeedback {
  isCorrect: boolean;
  title: string;
  explanation: string;
  contrastTip?: string;
  isRepeatedPattern: boolean;
  expectedLabel: string;
  givenAnswer: string;
}

interface CommitResult {
  unitId: string;
  completionCount: number;
  totalAnswered: number;
  correctCount: number;
  accuracyPercent: number;
  transitionsCount: number;
}

interface LearnSessionRunnerProps {
  plan: LearnSessionPlan;
  dbConnected: boolean;
  errorCountByKey?: Record<string, number>;
}

function createSessionId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `session-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function LearnSessionRunner({
  plan,
  dbConnected,
  errorCountByKey = {},
}: LearnSessionRunnerProps) {
  const router = useRouter();
  const [sessionId] = useState<string>(() => createSessionId());
  const [phase, setPhase] = useState<RunnerPhase>("recall_intro");
  const [exerciseIndex, setExerciseIndex] = useState(0);
  const [stagedEvidences, setStagedEvidences] = useState<StagedEvidence[]>([]);
  const [skippedRecall, setSkippedRecall] = useState(false);

  const [showHint, setShowHint] = useState(false);
  const [showAudioFallback, setShowAudioFallback] = useState(false);
  const [usedRomajiPeek, setUsedRomajiPeek] = useState(false);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [typedAnswer, setTypedAnswer] = useState("");
  const [secondChanceUsed, setSecondChanceUsed] = useState(false);
  const [secondChanceMessage, setSecondChanceMessage] = useState<string | null>(
    null,
  );
  const [feedback, setFeedback] = useState<ExerciseFeedback | null>(null);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [audioUnavailable, setAudioUnavailable] = useState(false);

  const [exitDialogOpen, setExitDialogOpen] = useState(false);
  const [commitResult, setCommitResult] = useState<CommitResult | null>(null);
  const [commitError, setCommitError] = useState<string | null>(null);

  const cardShownAtRef = useRef<number>(0);
  const isSubmittingCheckpointRef = useRef(false);

  const activeExercises: readonly LearnExercise[] = useMemo(() => {
    if (phase === "recall_run") return plan.recallExercises;
    if (phase === "new_run") return plan.newLearningExercises;
    if (phase === "mixed_run") return plan.mixedPracticeExercises;
    return [];
  }, [phase, plan]);

  const currentExercise = activeExercises[exerciseIndex] ?? null;

  const isSessionCommitted = phase === "completed";

  // Warn user if they try to close/reload tab before atomic checkpoint is saved
  useEffect(() => {
    if (isSessionCommitted) return;
    function handleBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isSessionCommitted]);

  // Reset per-card UI state & timestamp whenever exercise changes
  useEffect(() => {
    if (!currentExercise) return;
    cardShownAtRef.current = performance.now();
  }, [currentExercise]);

  const handlePlayAudio = useCallback(
    async (text: string, audioPath?: string) => {
      setIsPlayingAudio(true);
      const ok = await playJapaneseAudio(text, audioPath);
      setIsPlayingAudio(false);
      if (!ok) {
        setAudioUnavailable(true);
      }
    },
    [],
  );

  // Auto-play audio gently for listening / sound_recognition cards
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
      if (!ok && !cancelled) {
        setAudioUnavailable(true);
      }
    }, 200);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [currentExercise]);

  // Compute progress across all 3 segments
  const totalExercises =
    (skippedRecall ? 0 : plan.recallExercises.length) +
    plan.newLearningExercises.length +
    plan.mixedPracticeExercises.length;
  const progressPercent = useMemo(() => {
    if (phase === "completed" || phase === "committing") return 100;
    if (totalExercises === 0) return 0;
    const done = Math.min(stagedEvidences.length, totalExercises);
    return Math.round((done / totalExercises) * 100);
  }, [phase, stagedEvidences.length, totalExercises]);

  const resetCardState = useCallback(() => {
    setShowHint(false);
    setShowAudioFallback(false);
    setUsedRomajiPeek(false);
    setSelectedOptionId(null);
    setTypedAnswer("");
    setSecondChanceUsed(false);
    setSecondChanceMessage(null);
    setFeedback(null);
  }, []);

  const resetEntireSession = useCallback(() => {
    isSubmittingCheckpointRef.current = false;
    setPhase("recall_intro");
    setExerciseIndex(0);
    setStagedEvidences([]);
    setSkippedRecall(false);
    setCommitResult(null);
    setCommitError(null);
    resetCardState();
  }, [resetCardState]);

  // Ensure mobile bfcache never restores an abandoned mid-session state
  useEffect(() => {
    function handlePageShow(event: PageTransitionEvent) {
      if (event.persisted && !isSessionCommitted) {
        resetEntireSession();
      }
    }
    window.addEventListener("pageshow", handlePageShow);
    return () => window.removeEventListener("pageshow", handlePageShow);
  }, [isSessionCommitted, resetEntireSession]);

  const currentSupportLevel = useMemo((): "none" | "hint" | "romaji" => {
    if (showAudioFallback || usedRomajiPeek) return "romaji";
    if (showHint) return "hint";
    return "none";
  }, [showAudioFallback, showHint, usedRomajiPeek]);

  const submitCheckpoint = useCallback(
    async (evidencesToCommit: StagedEvidence[], recallWasSkipped: boolean) => {
      if (isSubmittingCheckpointRef.current) return;
      isSubmittingCheckpointRef.current = true;
      setPhase("committing");
      setCommitError(null);

      try {
        const timeoutSignal =
          typeof AbortSignal !== "undefined" && "timeout" in AbortSignal
            ? AbortSignal.timeout(30_000)
            : undefined;
        const response = await fetch("/api/learn/checkpoint", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sessionId,
            unitId: plan.unitId,
            skippedRecall: recallWasSkipped,
            evidences: evidencesToCommit,
          }),
          signal: timeoutSignal,
        });

        const payload = (await response.json().catch(() => ({}))) as {
          ok?: boolean;
          result?: CommitResult;
          error?: string;
        };

        if (!response.ok || !payload.ok || !payload.result) {
          setCommitError(
            payload.error ??
              "Gagal menyimpan checkpoint unit. Pastikan koneksi database aktif lalu coba simpan ulang.",
          );
          setPhase("commit_error");
          return;
        }

        setCommitResult(payload.result);
        setPhase("completed");
      } catch {
        setCommitError(
          "Tidak dapat terhubung ke server untuk menyimpan checkpoint. Periksa koneksi lalu coba simpan ulang.",
        );
        setPhase("commit_error");
      } finally {
        isSubmittingCheckpointRef.current = false;
      }
    },
    [plan.unitId, sessionId],
  );

  const handleSelectOption = useCallback(
    (optionId: string, optionItemId?: string) => {
      if (!currentExercise || feedback) return;

      const isCorrect = optionId === currentExercise.expectedAnswer;
      const responseTimeMs = Math.max(
        0,
        Math.round(performance.now() - (cardShownAtRef.current || performance.now())),
      );

      const expectedOption = currentExercise.options?.find(
        (opt) => opt.id === currentExercise.expectedAnswer,
      );
      const expectedLabel =
        expectedOption?.label ?? currentExercise.expectedAnswer;

      const confusedId =
        !isCorrect && optionItemId && optionItemId !== currentExercise.itemId
          ? optionItemId
          : null;

      const evidence: StagedEvidence = {
        exerciseId: currentExercise.id,
        segment: currentExercise.segment,
        itemId: currentExercise.itemId,
        competency: currentExercise.competency,
        activityType: currentExercise.activityType,
        isCorrect,
        supportLevel: currentSupportLevel,
        expectedAnswer: currentExercise.expectedAnswer,
        givenAnswer: optionId,
        confusedWithItemId: confusedId,
        responseTimeMs,
      };

      const adaptive = buildAdaptiveFeedback({
        itemId: currentExercise.itemId,
        competency: currentExercise.competency,
        isCorrect,
        expectedLabel,
        baseExplanation: currentExercise.explanationOnWrong,
        confusedWithItemId: confusedId,
        priorErrorCount:
          errorCountByKey[`${currentExercise.itemId}:${currentExercise.competency}`] ?? 0,
        supportUsed: currentSupportLevel !== "none",
      });

      setSelectedOptionId(optionId);
      setStagedEvidences((prev) => [...prev, evidence]);
      setFeedback({
        isCorrect,
        title: adaptive.title,
        explanation: adaptive.message,
        contrastTip: adaptive.contrastTip,
        isRepeatedPattern: adaptive.isRepeatedPattern,
        expectedLabel,
        givenAnswer: optionId,
      });
    },
    [currentExercise, currentSupportLevel, errorCountByKey, feedback],
  );

  const handleSubmitTyping = useCallback(
    (event: React.FormEvent) => {
      event.preventDefault();
      if (!currentExercise || feedback) return;
      const normalized = normalizeRomajiInput(typedAnswer);
      if (!normalized) return;

      const accepted = currentExercise.acceptedAnswers ?? [
        normalizeRomajiInput(currentExercise.expectedAnswer),
      ];
      const isCorrect = accepted.includes(normalized);

      // PRD §9.7: Delayed second-chance feedback on recall typing before revealing answer
      if (!isCorrect && !secondChanceUsed && !showHint) {
        setSecondChanceUsed(true);
        setShowHint(true);
        setSecondChanceMessage(
          "Belum tepat — coba ingat sekali lagi dengan petunjuk di atas.",
        );
        setTypedAnswer("");
        return;
      }

      setSecondChanceMessage(null);
      const responseTimeMs = Math.max(
        0,
        Math.round(performance.now() - (cardShownAtRef.current || performance.now())),
      );

      const supportLevel: "none" | "hint" | "romaji" = secondChanceUsed
        ? "hint"
        : currentSupportLevel;

      const evidence: StagedEvidence = {
        exerciseId: currentExercise.id,
        segment: currentExercise.segment,
        itemId: currentExercise.itemId,
        competency: currentExercise.competency,
        activityType: currentExercise.activityType,
        isCorrect,
        supportLevel,
        expectedAnswer: currentExercise.expectedAnswer,
        givenAnswer: normalized,
        confusedWithItemId: null,
        responseTimeMs,
      };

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

      setStagedEvidences((prev) => [...prev, evidence]);
      setFeedback({
        isCorrect,
        title: adaptive.title,
        explanation: adaptive.message,
        contrastTip: adaptive.contrastTip,
        isRepeatedPattern: adaptive.isRepeatedPattern,
        expectedLabel: currentExercise.expectedAnswer,
        givenAnswer: normalized,
      });
    },
    [
      currentExercise,
      currentSupportLevel,
      errorCountByKey,
      feedback,
      secondChanceUsed,
      showHint,
      typedAnswer,
    ],
  );

  const advanceWithoutFeedbackCheck = useCallback(
    (nextEvidences: StagedEvidence[]) => {
      const isLastInSegment = exerciseIndex >= activeExercises.length - 1;
      resetCardState();

      if (!isLastInSegment) {
        setExerciseIndex((idx) => idx + 1);
        return;
      }

      setExerciseIndex(0);
      if (phase === "recall_run") {
        setPhase("new_intro");
      } else if (phase === "new_run") {
        setPhase("mixed_intro");
      } else if (phase === "mixed_run") {
        void submitCheckpoint(nextEvidences, skippedRecall);
      }
    },
    [
      activeExercises.length,
      exerciseIndex,
      phase,
      resetCardState,
      skippedRecall,
      submitCheckpoint,
    ],
  );

  const handleNext = useCallback(() => {
    if (!currentExercise || !feedback) return;
    advanceWithoutFeedbackCheck(stagedEvidences);
  }, [advanceWithoutFeedbackCheck, currentExercise, feedback, stagedEvidences]);

  const handleHandwritingExposureComplete = useCallback(
    (summary: WordHandwritingSummary) => {
      if (!currentExercise || currentExercise.kind !== "handwriting_exposure") {
        return;
      }
      const evidence: StagedEvidence = {
        exerciseId: currentExercise.id,
        segment: currentExercise.segment,
        itemId: currentExercise.itemId,
        competency: "handwriting",
        activityType: "handwriting_tracing",
        isCorrect: summary.passed,
        supportLevel: "tracing",
        expectedAnswer: currentExercise.expectedAnswer,
        givenAnswer: `${summary.overallScore}% (${summary.errorType})`,
        confusedWithItemId: null,
        responseTimeMs: summary.responseTimeMs,
      };
      const nextEvidences = [...stagedEvidences, evidence];
      setStagedEvidences(nextEvidences);
      advanceWithoutFeedbackCheck(nextEvidences);
    },
    [advanceWithoutFeedbackCheck, currentExercise, stagedEvidences],
  );

  const handleHandwritingExposureSkip = useCallback(() => {
    if (!currentExercise || currentExercise.kind !== "handwriting_exposure") {
      return;
    }
    advanceWithoutFeedbackCheck(stagedEvidences);
  }, [advanceWithoutFeedbackCheck, currentExercise, stagedEvidences]);

  // Allow Enter key to advance after feedback is shown
  useEffect(() => {
    if (!feedback || currentExercise?.kind === "handwriting_exposure") return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Enter") {
        event.preventDefault();
        handleNext();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [currentExercise?.kind, feedback, handleNext]);

  const segmentStatus = (target: "recall" | "new" | "mixed") => {
    if (target === "recall") {
      if (phase === "recall_intro" || phase === "recall_run") return "active";
      return "done";
    }
    if (target === "new") {
      if (phase === "new_intro" || phase === "new_run") return "active";
      if (phase === "recall_intro" || phase === "recall_run") return "pending";
      return "done";
    }
    if (phase === "mixed_intro" || phase === "mixed_run") return "active";
    if (phase === "committing" || phase === "completed" || phase === "commit_error") {
      return "done";
    }
    return "pending";
  };

  const sessionStats = useMemo(() => {
    const total = stagedEvidences.length;
    const correct = stagedEvidences.filter((ev) => ev.isCorrect).length;
    const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0;
    return { total, correct, accuracy };
  }, [stagedEvidences]);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      {/* Distraction-free Header */}
      <header className="sticky top-0 z-20 border-b border-border bg-background/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between gap-3 px-4">
          {isSessionCommitted ? (
            <Link
              href="/belajar"
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              <ChevronLeft className="size-4" />
              Kembali
            </Link>
          ) : (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setExitDialogOpen(true)}
            >
              <ChevronLeft className="size-4" />
              Keluar
            </Button>
          )}

          {/* 3-Segment Stepper */}
          <div className="flex items-center gap-1.5 text-[11px] font-medium sm:gap-2 sm:text-xs">
            {(
              [
                { key: "recall", label: "1. Recall" },
                { key: "new", label: "2. Materi Baru" },
                { key: "mixed", label: "3. Campuran" },
              ] as const
            ).map((step, idx) => {
              const status = segmentStatus(step.key);
              return (
                <div key={step.key} className="flex items-center gap-1.5">
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 transition-colors sm:px-2.5",
                      status === "active"
                        ? "bg-primary text-primary-foreground"
                        : status === "done"
                          ? "bg-secondary text-secondary-foreground"
                          : "text-muted-foreground",
                    )}
                  >
                    {step.label}
                  </span>
                  {idx < 2 ? (
                    <span className="hidden text-muted-foreground/60 sm:inline">
                      →
                    </span>
                  ) : null}
                </div>
              );
            })}
          </div>

          <span className="hidden font-mono text-xs text-muted-foreground sm:inline">
            Unit {plan.unitOrder}
          </span>
        </div>
        <Progress value={progressPercent} className="h-1 rounded-none" />
      </header>

      {/* Main Centered Runner Canvas */}
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 py-8 sm:py-12">
        {!dbConnected && phase !== "completed" && phase !== "commit_error" ? (
          <div
            role="status"
            className="mb-6 flex items-start gap-2.5 rounded-xl border border-border bg-secondary/70 px-3.5 py-2.5 text-xs text-secondary-foreground"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-primary" />
            <p>
              Mode pratinjau: database belum terhubung saat ini. Anda tetap
              dapat mencoba alur belajar, namun penyimpanan checkpoint
              membutuhkan koneksi database aktif.
            </p>
          </div>
        ) : null}

        {/* SEGMENT 1 INTRO: RECALL */}
        {phase === "recall_intro" ? (
          <Card className="shadow-sm">
            <CardHeader className="gap-2">
              <Badge variant="secondary" className="w-fit gap-1.5">
                <Sparkles className="size-3 text-primary" />
                Segmen 1 dari 3 · Sesi Recall
              </Badge>
              <CardTitle className="text-xl sm:text-2xl">
                {plan.unitTitle}
              </CardTitle>
              <CardDescription>{plan.canDoObjective}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {plan.recallExercises.length === 0 ? (
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Unit pertama — Sesi Recall akan aktif mulai Unit 2.
                </p>
              ) : (
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Ulang singkat{" "}
                  <strong className="font-medium text-foreground">
                    {plan.recallExercises.length} soal
                  </strong>{" "}
                  dari materi sebelumnya sebelum masuk huruf baru.
                </p>
              )}
            </CardContent>
            <CardFooter className="flex flex-col gap-2 sm:flex-row sm:justify-end">
              {plan.recallExercises.length > 0 ? (
                <>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setSkippedRecall(true);
                      setPhase("new_intro");
                    }}
                    className="w-full sm:w-auto"
                  >
                    Lewati Sesi Recall
                  </Button>
                  <Button
                    onClick={() => {
                      setExerciseIndex(0);
                      setPhase("recall_run");
                    }}
                    className="w-full sm:w-auto"
                  >
                    Mulai Sesi Recall
                    <ArrowRight className="size-4" />
                  </Button>
                </>
              ) : (
                <Button
                  onClick={() => setPhase("new_intro")}
                  className="w-full sm:w-auto"
                >
                  Lanjut ke Materi Baru
                  <ArrowRight className="size-4" />
                </Button>
              )}
            </CardFooter>
          </Card>
        ) : null}

        {/* SEGMENT 2 INTRO: NEW LEARNING */}
        {phase === "new_intro" ? (
          <Card className="shadow-sm">
            <CardHeader className="gap-2">
              <Badge variant="secondary" className="w-fit gap-1.5">
                <Sparkles className="size-3 text-primary" />
                Segmen 2 dari 3 · Materi Baru
              </Badge>
              <CardTitle className="text-xl sm:text-2xl">
                {plan.unitTitle}
              </CardTitle>
              <CardDescription>{plan.explanation}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Kartu Materi Baru (Kana atau Kosakata) */}
              <div className="space-y-2.5">
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  {plan.materialId === "vocabulary"
                    ? "Ketuk kosakata untuk mendengarkan pelafalan"
                    : "Ketuk karakter untuk mendengarkan pelafalan"}
                </p>
                {plan.materialId === "vocabulary" && plan.introVocabItems ? (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {plan.introVocabItems.map((vocab) => (
                      <div
                        key={vocab.id}
                        className="flex flex-col gap-2 rounded-xl border border-border bg-background p-3.5 text-left"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <ProgressiveRomajiWord
                            segments={vocab.segments}
                            romajiStageByKanaId={plan.romajiStageByKanaId}
                            context="intro"
                            size="sm"
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Putar audio ${vocab.kana}`}
                            onClick={() =>
                              void handlePlayAudio(
                                vocab.audioText,
                                vocab.audioPath,
                              )
                            }
                            className="shrink-0"
                          >
                            <Volume2 className="size-4" />
                          </Button>
                        </div>
                        <p className="text-sm font-semibold text-primary">
                          {vocab.meaningId}
                        </p>
                        <p className="text-xs leading-relaxed text-muted-foreground">
                          {vocab.noteId}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {plan.introItems.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() =>
                          void handlePlayAudio(
                            getKanaAudioText(item.char),
                            item.audioPath,
                          )
                        }
                        className="flex items-start gap-3.5 rounded-xl border border-border bg-background p-3.5 text-left transition-colors hover:border-primary/40 hover:bg-secondary/40 focus-visible:outline-2 focus-visible:outline-ring"
                      >
                        <div className="flex size-14 shrink-0 items-center justify-center rounded-lg border border-border bg-secondary/40">
                          <span className="font-jp text-3xl font-bold leading-none">
                            {item.char}
                          </span>
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-sm font-semibold text-primary">
                              {item.romaji}
                            </span>
                            <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                              <Volume2 className="size-3.5" />
                              {item.strokeCount} goresan
                            </span>
                          </div>
                          <p className="text-xs leading-relaxed text-muted-foreground">
                            {item.noteId}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
                {audioUnavailable ? (
                  <p className="text-xs text-muted-foreground">
                    Browser ini tidak menyediakan suara Jepang (TTS `ja-JP`).
                    Anda tetap dapat belajar menggunakan panduan romaji dan
                    catatan pelafalan.
                  </p>
                ) : null}
              </div>

              {/* Contoh Kata */}
              <div className="space-y-2.5">
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Contoh Kata (dari karakter yang sudah dipelajari)
                </p>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {plan.sampleWords.map((word) => (
                    <button
                      key={word.kana}
                      type="button"
                      onClick={() => void handlePlayAudio(word.kana)}
                      className="flex items-center justify-between rounded-lg border border-border bg-muted/40 px-3.5 py-2.5 text-left transition-colors hover:border-primary/40 hover:bg-secondary/40"
                    >
                      <div>
                        <p className="font-jp text-lg font-semibold">
                          {word.kana}
                        </p>
                        <p className="font-mono text-xs text-muted-foreground">
                          {word.romaji} ·{" "}
                          <span className="font-sans text-foreground/85">
                            {word.meaningId}
                          </span>
                        </p>
                      </div>
                      <Volume2 className="size-4 shrink-0 text-muted-foreground" />
                    </button>
                  ))}
                </div>
              </div>
            </CardContent>
            <CardFooter className="flex justify-end">
              <Button
                onClick={() => {
                  setExerciseIndex(0);
                  resetCardState();
                  setPhase("new_run");
                }}
                className="w-full sm:w-auto"
              >
                Mulai Latihan Pengenalan ({plan.newLearningExercises.length} soal)
                <ArrowRight className="size-4" />
              </Button>
            </CardFooter>
          </Card>
        ) : null}

        {/* SEGMENT 3 INTRO: MIXED PRACTICE */}
        {phase === "mixed_intro" ? (
          <Card className="shadow-sm">
            <CardHeader className="gap-2">
              <Badge variant="secondary" className="w-fit gap-1.5">
                <Sparkles className="size-3 text-primary" />
                Segmen 3 dari 3 · Latihan Campuran
              </Badge>
              <CardTitle className="text-xl">
                Siap Menguji Kombinasi Materi?
              </CardTitle>
              <CardDescription className="leading-relaxed">
                Selesaikan {plan.mixedPracticeExercises.length} soal campuran
                untuk menuntaskan unit ini.
              </CardDescription>
            </CardHeader>
            <CardFooter className="flex justify-end">
              <Button
                onClick={() => {
                  setExerciseIndex(0);
                  resetCardState();
                  setPhase("mixed_run");
                }}
                className="w-full sm:w-auto"
              >
                Mulai Latihan Campuran
                <ArrowRight className="size-4" />
              </Button>
            </CardFooter>
          </Card>
        ) : null}

        {/* ACTIVE EXERCISE CARD */}
        {currentExercise &&
        (phase === "recall_run" ||
          phase === "new_run" ||
          phase === "mixed_run") ? (
          <Card className="shadow-sm">
            {currentExercise.kind === "handwriting_exposure" &&
            currentExercise.handwritingSlots ? (
              <CardContent className="space-y-4 p-5 sm:p-6">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="outline">
                    {phase === "recall_run"
                      ? "Sesi Recall"
                      : phase === "new_run"
                        ? "Materi Baru"
                        : "Latihan Campuran"}
                  </Badge>
                  <span className="font-mono text-xs text-muted-foreground">
                    {exerciseIndex + 1} / {activeExercises.length}
                  </span>
                </div>
                <WordHandwritingCanvas
                  key={currentExercise.id}
                  word={currentExercise.promptChar ?? currentExercise.expectedAnswer}
                  romaji={currentExercise.promptRomaji ?? ""}
                  meaningId={currentExercise.promptMeaning}
                  audioText={currentExercise.audioText}
                  audioPath={currentExercise.audioPath}
                  slots={currentExercise.handwritingSlots}
                  mode="tracing"
                  isExposureOnly
                  onCompleteAndNext={handleHandwritingExposureComplete}
                  onSkip={handleHandwritingExposureSkip}
                />
              </CardContent>
            ) : (
              <>
            <CardHeader className="gap-3">
              <div className="flex items-center justify-between gap-2">
                <Badge variant="outline">
                  {phase === "recall_run"
                    ? "Sesi Recall"
                    : phase === "new_run"
                      ? "Materi Baru"
                      : "Latihan Campuran"}
                </Badge>
                <span className="font-mono text-xs text-muted-foreground">
                  {exerciseIndex + 1} / {activeExercises.length}
                </span>
              </div>
              <CardTitle className="text-base font-medium leading-snug sm:text-lg">
                {currentExercise.promptText}
              </CardTitle>
            </CardHeader>

            <CardContent className="space-y-6">
              {/* Stimulus Area */}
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
                    {showAudioFallback || audioUnavailable ? (
                      <div className="text-center">
                        {showAudioFallback ? (
                          <p className="font-mono text-xl font-bold text-primary">
                            {currentExercise.promptRomaji}
                          </p>
                        ) : (
                          <Button
                            type="button"
                            variant="link"
                            size="sm"
                            onClick={() => setShowAudioFallback(true)}
                            className="h-auto p-0 text-xs text-muted-foreground"
                          >
                            Tidak terdengar? Tampilkan bunyi (romaji)
                          </Button>
                        )}
                      </div>
                    ) : (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setShowAudioFallback(true)}
                        className="h-auto py-1 text-xs text-muted-foreground"
                      >
                        Tidak terdengar? Tampilkan bunyi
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
                          romajiStageByKanaId={plan.romajiStageByKanaId}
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
                ) : currentExercise.kind === "reading_meaning" &&
                  currentExercise.promptSegments ? (
                  <div className="flex flex-col items-center gap-3">
                    <ProgressiveRomajiWord
                      key={currentExercise.id}
                      segments={currentExercise.promptSegments}
                      romajiStageByKanaId={plan.romajiStageByKanaId}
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
                      "text-center font-bold tracking-tight text-foreground",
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

              {/* Optional Hint */}
              {!feedback ? (
                <div className="flex flex-col items-start gap-2">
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
                    <div className="flex w-full items-start gap-2 rounded-lg border border-border bg-secondary/50 px-3 py-2 text-xs leading-relaxed text-secondary-foreground">
                      <HelpCircle className="mt-0.5 size-3.5 shrink-0 text-primary" />
                      <p>{currentExercise.hintText}</p>
                    </div>
                  )}
                </div>
              ) : null}

              {/* Answer Controls */}
              {currentExercise.kind === "recall_typing" ? (
                <form onSubmit={handleSubmitTyping} className="space-y-3">
                  <div className="flex gap-2">
                    <Input
                      type="text"
                      value={typedAnswer}
                      onChange={(event) => setTypedAnswer(event.target.value)}
                      placeholder="Ketik romaji (contoh: ka)"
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
                  </div>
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

                    let variantClass =
                      "border-border bg-background hover:border-primary/50 hover:bg-secondary/50";
                    if (feedback) {
                      if (isCorrectOption) {
                        variantClass =
                          "border-emerald-500/70 bg-emerald-500/10 text-emerald-950 dark:text-emerald-100";
                      } else if (isSelected && !feedback.isCorrect) {
                        variantClass =
                          "border-destructive/70 bg-destructive/10 text-destructive";
                      } else {
                        variantClass = "border-border/50 bg-muted/30 opacity-60";
                      }
                    }

                    return (
                      <button
                        key={option.id}
                        type="button"
                        disabled={Boolean(feedback)}
                        onClick={() =>
                          handleSelectOption(option.id, option.itemId)
                        }
                        className={cn(
                          "flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-xl border-2 px-3 py-3 text-center transition-all focus-visible:outline-2 focus-visible:outline-ring",
                          variantClass,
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

              {secondChanceMessage && !feedback ? (
                <p
                  role="status"
                  className="rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-xs text-foreground"
                >
                  {secondChanceMessage}
                </p>
              ) : null}

              {/* Contextual Feedback */}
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
                    onClick={handleNext}
                    className="w-full shrink-0 sm:w-auto"
                  >
                    {phase === "mixed_run" &&
                    exerciseIndex >= activeExercises.length - 1
                      ? "Selesaikan Unit"
                      : "Lanjut"}
                    <ArrowRight className="size-4" />
                  </Button>
                </div>
              ) : null}
            </CardContent>
              </>
            )}
          </Card>
        ) : null}

        {/* COMMITTING STATE */}
        {phase === "committing" ? (
          <Card className="p-10 text-center shadow-sm">
            <div className="flex flex-col items-center gap-3">
              <Loader2 className="size-8 animate-spin text-primary" />
              <p className="text-base font-medium">
                Menyimpan checkpoint unit secara atomik...
              </p>
              <p className="text-xs text-muted-foreground">
                Mohon tunggu sebentar sebelum menutup halaman.
              </p>
            </div>
          </Card>
        ) : null}

        {/* RETRYABLE COMMIT ERROR STATE */}
        {phase === "commit_error" ? (
          <Card className="border-destructive/40 shadow-sm">
            <CardHeader className="gap-2">
              <div className="flex size-10 items-center justify-center rounded-full bg-destructive/10 text-destructive">
                <AlertCircle className="size-5" />
              </div>
              <CardTitle className="text-xl">
                Checkpoint Belum Tersimpan
              </CardTitle>
              <CardDescription className="leading-relaxed">
                {commitError}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-border bg-muted/40 p-3 text-center">
                  <p className="text-xs text-muted-foreground">Akurasi Sesi</p>
                  <p className="text-2xl font-bold tabular-nums">
                    {sessionStats.accuracy}%
                  </p>
                </div>
                <div className="rounded-lg border border-border bg-muted/40 p-3 text-center">
                  <p className="text-xs text-muted-foreground">Bukti Siap Simpan</p>
                  <p className="text-2xl font-bold tabular-nums">
                    {sessionStats.correct}/{sessionStats.total}
                  </p>
                </div>
              </div>
            </CardContent>
            <CardFooter className="flex flex-col gap-2 sm:flex-row sm:justify-end">
              <Link
                href="/belajar"
                className={cn(
                  buttonVariants({ variant: "outline" }),
                  "w-full sm:w-auto",
                )}
              >
                Kembali Tanpa Menyimpan
              </Link>
              <Button
                onClick={() =>
                  void submitCheckpoint(stagedEvidences, skippedRecall)
                }
                className="w-full sm:w-auto"
              >
                <RefreshCw className="size-4" />
                Coba Simpan Ulang
              </Button>
            </CardFooter>
          </Card>
        ) : null}

        {/* COMPLETED SUMMARY SCREEN */}
        {phase === "completed" && commitResult ? (
          <Card className="border-primary/30 shadow-sm">
            <CardHeader className="items-center gap-2 text-center">
              <div className="flex size-12 items-center justify-center rounded-full bg-primary/15 text-primary">
                <CheckCircle2 className="size-6" />
              </div>
              <Badge variant="secondary">Checkpoint Tersimpan</Badge>
              <CardTitle className="text-2xl">
                {plan.unitTitle} Selesai!
              </CardTitle>
              <CardDescription>Progres unit tersimpan.</CardDescription>
            </CardHeader>

            <CardContent>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-border bg-muted/40 p-3 text-center">
                  <p className="text-xs text-muted-foreground">Akurasi</p>
                  <p className="text-xl font-bold tabular-nums sm:text-2xl">
                    {commitResult.accuracyPercent}%
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-muted/40 p-3 text-center">
                  <p className="text-xs text-muted-foreground">Bukti Benar</p>
                  <p className="text-xl font-bold tabular-nums sm:text-2xl">
                    {commitResult.correctCount}/{commitResult.totalAnswered}
                  </p>
                </div>
              </div>
            </CardContent>

            <CardFooter className="flex flex-col gap-2 sm:flex-row sm:justify-end">
              <Link
                href="/belajar"
                className={cn(
                  buttonVariants({ variant: "outline" }),
                  "w-full sm:w-auto",
                )}
              >
                Kembali ke Jalur Belajar
              </Link>
              {plan.nextUnitId ? (
                <Link
                  href={`/belajar/${plan.nextUnitId}`}
                  className={cn(buttonVariants(), "w-full sm:w-auto")}
                >
                  Lanjut ke Unit Berikutnya
                  <ArrowRight className="size-4" />
                </Link>
              ) : null}
            </CardFooter>
          </Card>
        ) : null}
      </main>

      <ExitSessionDialog
        open={exitDialogOpen}
        onCancel={() => setExitDialogOpen(false)}
        onConfirmExit={() => {
          setExitDialogOpen(false);
          resetEntireSession();
          router.replace("/belajar");
          router.refresh();
        }}
      />
    </div>
  );
}

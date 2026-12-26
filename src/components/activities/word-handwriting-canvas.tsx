"use client";

import { useCallback, useRef, useState } from "react";
import { Check, Volume2 } from "lucide-react";
import type { KanaStrokeData } from "@/content/strokes";
import { HandwritingCanvas } from "@/components/activities/handwriting-canvas";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type {
  HandwritingErrorType,
  HandwritingEvaluation,
  HandwritingMode,
} from "@/domain/handwriting/types";
import { playJapaneseAudio } from "@/lib/audio";
import { cn } from "@/lib/utils";

export interface WordHandwritingSlot {
  char: string;
  romaji: string;
  noteId: string;
  strokeData: KanaStrokeData;
}

export interface WordHandwritingSummary {
  passed: boolean;
  overallScore: number;
  errorType: HandwritingErrorType;
  usedPeek: boolean;
  responseTimeMs: number;
}

interface SlotResult {
  evaluation: HandwritingEvaluation;
  usedPeek: boolean;
  responseTimeMs: number;
}

interface WordHandwritingCanvasProps {
  word: string;
  romaji: string;
  meaningId?: string;
  audioText: string;
  audioPath?: string;
  slots: readonly WordHandwritingSlot[];
  mode: HandwritingMode;
  isExposureOnly?: boolean;
  onCompleteAndNext: (summary: WordHandwritingSummary) => void;
  onSkip?: () => void;
}

export function WordHandwritingCanvas({
  word,
  romaji,
  meaningId,
  audioText,
  audioPath,
  slots,
  mode,
  isExposureOnly = false,
  onCompleteAndNext,
  onSkip,
}: WordHandwritingCanvasProps) {
  const [activeSlot, setActiveSlot] = useState(0);
  const [completedSlots, setCompletedSlots] = useState<number[]>([]);
  const slotResultsRef = useRef<Map<number, SlotResult>>(new Map());
  const submittedRef = useRef(false);

  const currentSlot = slots[activeSlot];
  const isMultiSlot = slots.length > 1;
  const isLastSlot = activeSlot >= slots.length - 1;

  const handleEvaluated = useCallback(
    (result: SlotResult) => {
      slotResultsRef.current.set(activeSlot, result);
      setCompletedSlots((prev) =>
        prev.includes(activeSlot) ? prev : [...prev, activeSlot],
      );
    },
    [activeSlot],
  );

  const handleNext = useCallback(() => {
    if (!isLastSlot) {
      setActiveSlot((prev) => prev + 1);
      return;
    }

    if (submittedRef.current) return;
    submittedRef.current = true;

    const results = slots
      .map((_, index) => slotResultsRef.current.get(index))
      .filter((entry): entry is SlotResult => Boolean(entry));

    const totalScore = results.reduce(
      (sum, entry) => sum + entry.evaluation.overallScore,
      0,
    );
    const overallScore =
      results.length > 0 ? Math.round(totalScore / results.length) : 0;
    const passed = results.length > 0 && results.every((r) => r.evaluation.passed);
    const firstFailure = results.find((r) => !r.evaluation.passed);
    const usedPeek = results.some((r) => r.usedPeek);
    const responseTimeMs = results.reduce(
      (sum, entry) => sum + entry.responseTimeMs,
      0,
    );

    onCompleteAndNext({
      passed,
      overallScore,
      errorType: firstFailure?.evaluation.errorType ?? "none",
      usedPeek,
      responseTimeMs,
    });
  }, [isLastSlot, onCompleteAndNext, slots]);

  if (!currentSlot) {
    return null;
  }

  return (
    <div className="space-y-4">
      {isMultiSlot || isExposureOnly ? (
        <div className="space-y-3 rounded-xl border border-border bg-muted/40 p-3.5 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={isExposureOnly ? "secondary" : "outline"}>
                {isExposureOnly
                  ? "Selingan Menulis · Eksposur"
                  : mode === "tracing"
                    ? "Menjiplak Kosakata"
                    : mode === "copying"
                      ? "Menyalin Kosakata"
                      : "Tulis Mandiri Kosakata"}
              </Badge>
              {isMultiSlot ? (
                <span className="font-mono text-xs text-muted-foreground">
                  Huruf {activeSlot + 1} / {slots.length}
                </span>
              ) : null}
            </div>

            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => void playJapaneseAudio(audioText, audioPath)}
            >
              <Volume2 className="size-3.5" />
              Audio Kata
            </Button>
          </div>

          {meaningId ? (
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
              <p className="text-sm font-semibold text-foreground">
                Arti: <span className="text-primary">{meaningId}</span>
              </p>
              {mode !== "free_recall" ? (
                <span className="font-mono text-xs text-muted-foreground">
                  ({romaji})
                </span>
              ) : null}
            </div>
          ) : isExposureOnly && mode !== "free_recall" ? (
            <p className="text-xs text-muted-foreground">
              Latihan ringan menjiplak{" "}
              <span className="font-jp font-semibold text-foreground">
                {word}
              </span>{" "}
              — tidak memengaruhi skor mastery.
            </p>
          ) : null}

          {isMultiSlot ? (
            <div
              className="flex flex-wrap items-center gap-2"
              aria-label="Urutan huruf kosakata"
            >
              {slots.map((slot, index) => {
                const isDone = completedSlots.includes(index);
                const isActive = index === activeSlot;
                const revealChar =
                  mode !== "free_recall" || isDone;

                return (
                  <div
                    key={`${slot.char}-${index}`}
                    className={cn(
                      "relative flex size-11 items-center justify-center rounded-lg border text-lg font-bold transition-all sm:size-12 sm:text-xl",
                      isDone
                        ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                        : isActive
                          ? "border-primary bg-background text-primary ring-2 ring-primary/30"
                          : "border-border bg-background/60 text-muted-foreground",
                    )}
                  >
                    <span className="font-jp">
                      {revealChar ? slot.char : "?"}
                    </span>
                    {isDone ? (
                      <span className="absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full bg-emerald-500 text-white">
                        <Check className="size-2.5" />
                      </span>
                    ) : null}
                  </div>
                );
              })}
            </div>
          ) : null}
        </div>
      ) : null}

      <HandwritingCanvas
        key={`${word}-${activeSlot}-${mode}`}
        char={currentSlot.char}
        romaji={currentSlot.romaji}
        noteId={currentSlot.noteId}
        strokeData={currentSlot.strokeData}
        mode={mode}
        hideRomaji={isMultiSlot && mode === "free_recall"}
        nextButtonLabel={
          !isLastSlot
            ? "Huruf Berikutnya"
            : isExposureOnly
              ? "Lanjut Belajar"
              : "Lanjut"
        }
        onSkip={isExposureOnly ? onSkip : undefined}
        onEvaluated={handleEvaluated}
        onNext={handleNext}
      />
    </div>
  );
}

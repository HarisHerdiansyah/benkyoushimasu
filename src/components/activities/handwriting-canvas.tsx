"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Eraser,
  Eye,
  Play,
  RotateCcw,
  Undo2,
  Volume2,
  XCircle,
} from "lucide-react";
import type { KanaStrokeData } from "@/content/strokes";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { evaluateHandwriting } from "@/domain/handwriting/evaluator";
import type {
  HandwritingEvaluation,
  HandwritingMode,
  Point,
  Stroke,
} from "@/domain/handwriting/types";
import { getKanaAudioText, playJapaneseAudio } from "@/lib/audio";
import { cn } from "@/lib/utils";

interface HandwritingCanvasProps {
  char: string;
  romaji: string;
  noteId: string;
  strokeData: KanaStrokeData;
  mode: HandwritingMode;
  nextButtonLabel?: string;
  hideRomaji?: boolean;
  onSkip?: () => void;
  skipLabel?: string;
  onEvaluated: (result: {
    evaluation: HandwritingEvaluation;
    usedPeek: boolean;
    responseTimeMs: number;
  }) => void;
  onNext: () => void;
}

function StrokeReferenceSvg({
  strokeData,
  highlightStrokeIndex,
  showStartDot,
  opacity = 0.18,
  className,
}: {
  strokeData: KanaStrokeData;
  highlightStrokeIndex: number | null;
  showStartDot: boolean;
  opacity?: number;
  className?: string;
}) {
  const activeMedian =
    highlightStrokeIndex !== null
      ? strokeData.medians[highlightStrokeIndex]
      : null;

  return (
    <svg
      viewBox="0 0 1024 1024"
      className={cn("pointer-events-none select-none", className)}
      aria-hidden="true"
    >
      {strokeData.svgLayers.map((layer, layerIdx) => (
        <g key={layerIdx} transform={layer.transform}>
          {layer.strokeGroups.map((paths, localIdx) => {
            const globalIdx = layer.strokeOffset + localIdx;
            const isHighlighted = highlightStrokeIndex === globalIdx;
            const isCompleted =
              highlightStrokeIndex !== null && globalIdx < highlightStrokeIndex;

            const fillColor = isHighlighted
              ? "var(--primary)"
              : "currentColor";
            const fillOpacity = isHighlighted
              ? 0.55
              : isCompleted
                ? Math.min(opacity * 1.4, 0.34)
                : opacity;

            return paths.map((d, pathIdx) => (
              <path
                key={`${globalIdx}-${pathIdx}`}
                d={d}
                fill={fillColor}
                fillOpacity={fillOpacity}
                className="transition-all duration-200"
              />
            ));
          })}
        </g>
      ))}

      {showStartDot && activeMedian && activeMedian.length > 0 ? (
        <g>
          <circle
            cx={activeMedian[0][0] * 1024}
            cy={activeMedian[0][1] * 1024}
            r={34}
            fill="var(--primary)"
            fillOpacity={0.22}
            className="animate-pulse"
          />
          <circle
            cx={activeMedian[0][0] * 1024}
            cy={activeMedian[0][1] * 1024}
            r={20}
            fill="var(--primary)"
          />
          <text
            x={activeMedian[0][0] * 1024}
            y={activeMedian[0][1] * 1024 + 8}
            textAnchor="middle"
            fontSize={24}
            fontWeight={700}
            fill="var(--primary-foreground)"
          >
            {(highlightStrokeIndex ?? 0) + 1}
          </text>
        </g>
      ) : null}
    </svg>
  );
}

export function HandwritingCanvas({
  char,
  romaji,
  noteId,
  strokeData,
  mode,
  nextButtonLabel = "Lanjut",
  hideRomaji = false,
  onSkip,
  skipLabel = "Lewati",
  onEvaluated,
  onNext,
}: HandwritingCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strokesRef = useRef<Stroke[]>([]);
  const activeStrokeRef = useRef<Stroke | null>(null);
  const startedAtRef = useRef<number>(0);

  const [strokeCount, setStrokeCount] = useState(0);
  const [evaluation, setEvaluation] = useState<HandwritingEvaluation | null>(
    null,
  );
  const [usedPeek, setUsedPeek] = useState(false);
  const [animStrokeIdx, setAnimStrokeIdx] = useState<number | null>(null);
  const [isAnimating, setIsAnimating] = useState(false);

  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    ctx.clearRect(0, 0, width, height);

    const isDark =
      typeof document !== "undefined" &&
      document.documentElement.classList.contains("dark");
    ctx.strokeStyle = isDark ? "#f5f5f4" : "#1c1917";
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = Math.max(8, Math.round(width * 0.032));

    const drawStroke = (stroke: readonly Point[]) => {
      if (stroke.length === 0) return;
      ctx.beginPath();
      const firstX = stroke[0].x * width;
      const firstY = stroke[0].y * height;
      if (stroke.length === 1) {
        ctx.arc(firstX, firstY, ctx.lineWidth / 2, 0, Math.PI * 2);
        ctx.fillStyle = ctx.strokeStyle;
        ctx.fill();
        return;
      }
      ctx.moveTo(firstX, firstY);
      for (let i = 1; i < stroke.length - 1; i++) {
        const currX = stroke[i].x * width;
        const currY = stroke[i].y * height;
        const nextX = stroke[i + 1].x * width;
        const nextY = stroke[i + 1].y * height;
        ctx.quadraticCurveTo(currX, currY, (currX + nextX) / 2, (currY + nextY) / 2);
      }
      const last = stroke[stroke.length - 1];
      ctx.lineTo(last.x * width, last.y * height);
      ctx.stroke();
    };

    for (const stroke of strokesRef.current) {
      drawStroke(stroke);
    }
    if (activeStrokeRef.current) {
      drawStroke(activeStrokeRef.current);
    }
  }, []);

  // Size canvas cleanly for HiDPI displays
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const side = Math.max(240, Math.round(rect.width * dpr));
      if (canvas.width !== side || canvas.height !== side) {
        canvas.width = side;
        canvas.height = side;
        renderCanvas();
      }
    };
    resize();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, [renderCanvas]);

  // Mark start time when card mounts
  useEffect(() => {
    startedAtRef.current = performance.now();
  }, []);

  // Re-render canvas strokes when dark mode toggles
  useEffect(() => {
    const observer = new MutationObserver(() => {
      renderCanvas();
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    return () => observer.disconnect();
  }, [renderCanvas]);

  const getNormalizedPoint = (
    event: React.PointerEvent<HTMLCanvasElement>,
  ): Point => {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height)),
    };
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (evaluation) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = getNormalizedPoint(event);
    activeStrokeRef.current = [point];
    renderCanvas();
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!activeStrokeRef.current || evaluation) return;
    event.preventDefault();
    const point = getNormalizedPoint(event);
    const last = activeStrokeRef.current[activeStrokeRef.current.length - 1];
    if (Math.hypot(point.x - last.x, point.y - last.y) < 0.004) return;
    activeStrokeRef.current.push(point);
    renderCanvas();
  };

  const finishStroke = () => {
    if (!activeStrokeRef.current) return;
    strokesRef.current.push(activeStrokeRef.current);
    activeStrokeRef.current = null;
    setStrokeCount(strokesRef.current.length);
    renderCanvas();
  };

  const handleUndo = () => {
    if (evaluation || strokesRef.current.length === 0) return;
    strokesRef.current.pop();
    setStrokeCount(strokesRef.current.length);
    renderCanvas();
  };

  const handleClear = () => {
    strokesRef.current = [];
    activeStrokeRef.current = null;
    setStrokeCount(0);
    setEvaluation(null);
    renderCanvas();
  };

  const handlePlayAnimation = () => {
    if (isAnimating) return;
    setIsAnimating(true);
    let idx = 0;
    setAnimStrokeIdx(0);
    const interval = window.setInterval(() => {
      idx += 1;
      if (idx >= strokeData.strokeCount) {
        window.clearInterval(interval);
        window.setTimeout(() => {
          setAnimStrokeIdx(null);
          setIsAnimating(false);
        }, 650);
        return;
      }
      setAnimStrokeIdx(idx);
    }, 650);
  };

  const handleEvaluate = () => {
    const result = evaluateHandwriting({
      userStrokes: strokesRef.current,
      referenceMedians: strokeData.medians,
      mode,
    });
    const responseTimeMs = Math.max(
      0,
      Math.round(performance.now() - (startedAtRef.current || performance.now())),
    );
    setEvaluation(result);
    onEvaluated({ evaluation: result, usedPeek, responseTimeMs });
  };

  const handleRetry = () => {
    strokesRef.current = [];
    activeStrokeRef.current = null;
    setStrokeCount(0);
    setEvaluation(null);
    startedAtRef.current = performance.now();
    renderCanvas();
  };

  const nextStrokeHighlight =
    mode === "tracing"
      ? animStrokeIdx !== null
        ? animStrokeIdx
        : strokeCount < strokeData.strokeCount
          ? strokeCount
          : null
      : animStrokeIdx;

  const showOverlay =
    mode === "tracing" ||
    Boolean(evaluation) ||
    (mode === "free_recall" && usedPeek);

  return (
    <div className="space-y-5">
      {/* Header Prompt */}
      <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          {mode !== "free_recall" || usedPeek || evaluation ? (
            <div className="flex size-16 items-center justify-center rounded-xl border border-border bg-muted/40">
              <StrokeReferenceSvg
                strokeData={strokeData}
                highlightStrokeIndex={mode === "copying" ? animStrokeIdx : null}
                showStartDot={mode === "copying" && animStrokeIdx !== null}
                opacity={0.9}
                className="size-13 text-foreground"
              />
            </div>
          ) : (
            <div className="flex size-16 items-center justify-center rounded-xl border border-dashed border-primary/50 bg-secondary/40 text-xs font-medium text-muted-foreground">
              ?
            </div>
          )}

          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              {!hideRomaji || usedPeek || evaluation ? (
                <span className="font-mono text-2xl font-bold text-primary">
                  {romaji}
                </span>
              ) : (
                <span className="font-mono text-xl font-semibold text-muted-foreground">
                  Tulis dari ingatan
                </span>
              )}
              <Badge variant="outline">
                {mode === "tracing"
                  ? "Menjiplak"
                  : mode === "copying"
                    ? "Menyalin"
                    : "Tulis Mandiri"}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              {mode === "tracing"
                ? "Ikuti garis panduan dan titik awal bernomor. Tracing adalah pengenalan (bukan bukti mastery)."
                : mode === "copying"
                  ? `Salin bentuk ${char} tanpa garis panduan. Total ${strokeData.strokeCount} goresan.`
                  : "Dengarkan bunyi lalu tulis karakter dari ingatan tanpa melihat contoh."}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void playJapaneseAudio(getKanaAudioText(char))}
          >
            <Volume2 className="size-3.5" />
            Audio
          </Button>
          {mode === "free_recall" && !usedPeek && !evaluation ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setUsedPeek(true)}
            >
              <Eye className="size-3.5" />
              Intip Bentuk
            </Button>
          ) : (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isAnimating}
              onClick={handlePlayAnimation}
            >
              <Play className="size-3.5" />
              Urutan
            </Button>
          )}
        </div>
      </div>

      {/* Drawing Canvas Box */}
      <div className="flex flex-col items-center gap-3">
        <div className="relative aspect-square w-full max-w-[320px] overflow-hidden rounded-2xl border-2 border-border bg-background shadow-2xs">
          {/* Genkouyoushi 2x2 Dashed Guide Grid */}
          <svg
            viewBox="0 0 100 100"
            className="pointer-events-none absolute inset-0 size-full text-border"
            aria-hidden="true"
          >
            <line
              x1="50"
              y1="0"
              x2="50"
              y2="100"
              stroke="currentColor"
              strokeWidth="0.6"
              strokeDasharray="3 3"
            />
            <line
              x1="0"
              y1="50"
              x2="100"
              y2="50"
              stroke="currentColor"
              strokeWidth="0.6"
              strokeDasharray="3 3"
            />
          </svg>

          {/* Reference SVG Overlay */}
          {showOverlay ? (
            <StrokeReferenceSvg
              strokeData={strokeData}
              highlightStrokeIndex={mode === "tracing" ? nextStrokeHighlight : animStrokeIdx}
              showStartDot={mode === "tracing" && !evaluation}
              opacity={evaluation ? 0.16 : usedPeek && mode === "free_recall" ? 0.12 : 0.18}
              className="absolute inset-0 size-full text-foreground"
            />
          ) : null}

          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishStroke}
            onPointerCancel={finishStroke}
            className="relative z-10 size-full cursor-crosshair touch-none select-none"
          />
        </div>

        <div className="flex w-full max-w-[320px] flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span className="font-mono">
            Goresan: {strokeCount} / {strokeData.strokeCount}
          </span>
          <div className="flex gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="xs"
              disabled={strokeCount === 0 || Boolean(evaluation)}
              onClick={handleUndo}
            >
              <Undo2 className="size-3" />
              Urungkan
            </Button>
            <Button
              type="button"
              variant="outline"
              size="xs"
              disabled={strokeCount === 0 && !evaluation}
              onClick={handleClear}
            >
              <Eraser className="size-3" />
              Bersihkan
            </Button>
          </div>
        </div>
      </div>

      {/* Action / Evaluation Feedback */}
      {!evaluation ? (
        <div className="flex items-center gap-3 pt-1">
          <div
            className={cn(
              "items-center gap-2 sm:flex sm:min-w-0 sm:flex-1",
              onSkip ? "flex" : "hidden",
            )}
          >
            {onSkip ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onSkip}
                className="shrink-0 text-muted-foreground"
              >
                {skipLabel}
              </Button>
            ) : null}
            <p className="hidden text-xs text-muted-foreground sm:block">
              {noteId}
            </p>
          </div>
          <Button
            type="button"
            onClick={handleEvaluate}
            disabled={strokeCount === 0}
            className="min-w-0 flex-1 shrink sm:flex-none sm:shrink-0"
          >
            Periksa Tulisan
          </Button>
        </div>
      ) : (
        <div
          role="status"
          className={cn(
            "space-y-4 rounded-xl border p-4",
            evaluation.passed
              ? "border-emerald-500/40 bg-emerald-500/10"
              : "border-destructive/40 bg-destructive/10",
          )}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              {evaluation.passed ? (
                <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <XCircle className="mt-0.5 size-5 shrink-0 text-destructive" />
              )}
              <div className="space-y-1">
                <p className="text-sm font-semibold">
                  {evaluation.feedbackTitle}
                </p>
                <ul className="space-y-0.5 text-xs text-foreground/85">
                  {evaluation.feedbackDetails.map((detail, idx) => (
                    <li key={idx}>{detail}</li>
                  ))}
                </ul>
              </div>
            </div>
            <span className="shrink-0 font-mono text-lg font-bold tabular-nums">
              {evaluation.overallScore}
            </span>
          </div>

          {evaluation.errorType !== "stroke_count" &&
          evaluation.errorType !== "empty" ? (
            <div className="grid grid-cols-4 gap-2 text-center text-[11px]">
              {[
                { label: "Urutan", value: evaluation.scores.strokeOrder },
                { label: "Arah", value: evaluation.scores.direction },
                { label: "Bentuk", value: evaluation.scores.shape },
                { label: "Proporsi", value: evaluation.scores.proportion },
              ].map((metric) => (
                <div
                  key={metric.label}
                  className="rounded-lg border border-border/60 bg-background/70 py-1.5"
                >
                  <p className="text-muted-foreground">{metric.label}</p>
                  <p className="font-mono text-xs font-semibold tabular-nums">
                    {metric.value}
                  </p>
                </div>
              ))}
            </div>
          ) : null}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleRetry}
              className="w-full sm:w-auto"
            >
              <RotateCcw className="size-3.5" />
              Coba Tulis Lagi
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={onNext}
              className="w-full sm:w-auto"
            >
              {nextButtonLabel}
              <ArrowRight className="size-3.5" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import { useState } from "react";
import type { VocabSegment } from "@/content/types";
import type { RomajiStage } from "@/domain/mastery/checkpoint-evaluator";
import {
  getRomajiStageLabelId,
  resolveWordRomajiSegments,
  type RomajiDisplayContext,
} from "@/domain/scaffolding/progressive-romaji";
import { cn } from "@/lib/utils";

interface ProgressiveRomajiWordProps {
  segments: readonly VocabSegment[];
  romajiStageByKanaId?: Readonly<Record<string, RomajiStage>>;
  context: RomajiDisplayContext;
  forceShowAll?: boolean;
  size?: "sm" | "md" | "lg";
  onPeekSegment?: (kanaItemId: string) => void;
  className?: string;
}

const CHAR_SIZE_CLASSES = {
  sm: "text-xl sm:text-2xl",
  md: "text-3xl sm:text-4xl",
  lg: "text-4xl sm:text-5xl",
} as const;

const ROMAJI_SIZE_CLASSES = {
  sm: "text-[10px] min-h-3.5",
  md: "text-xs min-h-4",
  lg: "text-sm min-h-5",
} as const;

export function ProgressiveRomajiWord({
  segments,
  romajiStageByKanaId,
  context,
  forceShowAll = false,
  size = "md",
  onPeekSegment,
  className,
}: ProgressiveRomajiWordProps) {
  const [peekedIndices, setPeekedIndices] = useState<ReadonlySet<number>>(
    () => new Set(),
  );

  const resolved = resolveWordRomajiSegments(
    segments,
    romajiStageByKanaId,
    context,
  );

  const handlePeek = (index: number, kanaItemId: string) => {
    setPeekedIndices((prev) => {
      if (prev.has(index)) return prev;
      const next = new Set(prev);
      next.add(index);
      return next;
    });
    onPeekSegment?.(kanaItemId);
  };

  return (
    <span
      className={cn(
        "inline-flex flex-wrap items-end justify-center gap-x-1 gap-y-1.5 leading-none",
        className,
      )}
    >
      {resolved.map((segment, index) => {
        const isPeeked = peekedIndices.has(index);
        const showRomaji =
          forceShowAll || segment.visibility === "visible" || isPeeked;
        const isPeekable = !showRomaji && segment.visibility === "peekable";

        return (
          <span
            key={`${segment.kanaItemId}-${index}`}
            className="inline-flex flex-col items-center gap-0.5"
          >
            <span
              className={cn(
                "flex items-center justify-center font-mono leading-none",
                ROMAJI_SIZE_CLASSES[size],
              )}
            >
              {showRomaji ? (
                <span
                  className={cn(
                    "font-medium",
                    isPeeked ? "text-primary" : "text-muted-foreground",
                  )}
                  title={getRomajiStageLabelId(segment.stage)}
                >
                  {segment.romaji}
                </span>
              ) : isPeekable ? (
                <button
                  type="button"
                  onClick={() => handlePeek(index, segment.kanaItemId)}
                  title="Intip bunyi karakter ini"
                  aria-label={`Intip bunyi ${segment.char}`}
                  className="rounded border border-dashed border-primary/50 bg-secondary/60 px-1 text-[10px] leading-tight text-muted-foreground transition-colors hover:border-primary hover:text-primary"
                >
                  ···
                </button>
              ) : (
                <span className="select-none opacity-0" aria-hidden="true">
                  {segment.romaji}
                </span>
              )}
            </span>
            <span
              className={cn(
                "font-jp font-bold tracking-tight text-foreground",
                CHAR_SIZE_CLASSES[size],
              )}
            >
              {segment.char}
            </span>
          </span>
        );
      })}
    </span>
  );
}

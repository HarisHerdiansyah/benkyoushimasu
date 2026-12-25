"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import type { MaterialProgressSummary } from "@/domain/analytics/progress-history";
import { cn } from "@/lib/utils";

interface MaterialProgressCarouselProps {
  materials: MaterialProgressSummary[];
}

export function MaterialProgressCarousel({
  materials,
}: MaterialProgressCarouselProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const handleScroll = () => {
    const el = scrollerRef.current;
    if (!el || materials.length <= 1) return;
    const cardWidth = el.scrollWidth / materials.length;
    if (cardWidth <= 0) return;
    const idx = Math.round(el.scrollLeft / cardWidth);
    setActiveIndex(Math.min(materials.length - 1, Math.max(0, idx)));
  };

  const scrollToIndex = (index: number) => {
    const el = scrollerRef.current;
    if (!el) return;
    const target = el.children[index] as HTMLElement | undefined;
    if (target) {
      el.scrollTo({
        left: target.offsetLeft - el.offsetLeft,
        behavior: "smooth",
      });
    }
    setActiveIndex(index);
  };

  return (
    <div className="space-y-2.5">
      <div
        ref={scrollerRef}
        onScroll={handleScroll}
        className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1 [scrollbar-width:none] md:grid md:grid-cols-3 md:gap-4 md:overflow-visible md:pb-0 [&::-webkit-scrollbar]:hidden"
      >
        {materials.map((material) => {
          const statusLabel =
            material.status === "completed"
              ? "Selesai"
              : material.status === "in_progress"
                ? "Sedang Berjalan"
                : "Belum Dimulai";

          return (
            <Card
              key={material.materialId}
              className="flex w-[86%] shrink-0 snap-center flex-col gap-3 sm:w-[70%] md:w-auto"
            >
              <CardHeader className="gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-jp text-base font-semibold text-primary">
                    {material.japaneseLabel}
                  </span>
                  <Badge
                    variant={
                      material.status === "completed"
                        ? "outline"
                        : material.status === "in_progress"
                          ? "secondary"
                          : "outline"
                    }
                    className={cn(
                      material.status === "completed" &&
                        "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
                    )}
                  >
                    {statusLabel}
                  </Badge>
                </div>
                <CardTitle className="text-base">{material.title}</CardTitle>
                <CardDescription className="text-xs">
                  {material.chapterMilestones.length} chapter ·{" "}
                  {material.totalUnitsCount} unit
                </CardDescription>
              </CardHeader>

              <CardContent className="flex flex-1 flex-col gap-3.5">
                <div className="space-y-1.5">
                  <Progress value={material.percent} className="h-2" />
                  <p className="text-xs tabular-nums text-muted-foreground">
                    {material.completedUnitsCount} dari{" "}
                    {material.totalUnitsCount} unit selesai ({material.percent}
                    %)
                  </p>
                </div>

                {/* Chapter Milestones */}
                <div className="flex flex-wrap gap-1.5">
                  {material.chapterMilestones.map((ch) => (
                    <span
                      key={ch.id}
                      title={`Chapter ${ch.order}: ${ch.title} (${ch.completedCount}/${ch.totalCount})`}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] tabular-nums",
                        ch.status === "completed"
                          ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                          : ch.status === "in_progress"
                            ? "border-primary/35 bg-primary/10 text-primary"
                            : "border-border bg-muted/50 text-muted-foreground",
                      )}
                    >
                      {ch.status === "completed" ? (
                        <CheckCircle2 className="size-3" />
                      ) : null}
                      Ch {ch.order} ({ch.completedCount}/{ch.totalCount})
                    </span>
                  ))}
                </div>

                <div className="mt-auto flex items-center justify-between gap-2 border-t border-border/70 pt-3">
                  {material.nextUnit ? (
                    <>
                      <div className="min-w-0">
                        <p className="text-[11px] text-muted-foreground">
                          {material.nextUnit.isUnlocked
                            ? "Berikutnya"
                            : "Menunggu Prasyarat"}
                        </p>
                        <p className="truncate text-xs font-medium text-foreground">
                          Unit {material.nextUnit.order}
                        </p>
                      </div>
                      <Link
                        href={`/belajar/${material.nextUnit.id}`}
                        prefetch={false}
                        className={cn(
                          buttonVariants({ size: "xs" }),
                          "shrink-0",
                        )}
                      >
                        {material.completedUnitsCount > 0 ? "Lanjut" : "Mulai"}
                        <ArrowRight className="size-3" />
                      </Link>
                    </>
                  ) : (
                    <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                      Seluruh unit tuntas!
                    </span>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Mobile-only Carousel Controls */}
      {materials.length > 1 ? (
        <div className="flex items-center justify-between gap-2 md:hidden">
          <span className="text-[11px] text-muted-foreground">
            Geser untuk melihat materi lain
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label="Materi sebelumnya"
              disabled={activeIndex <= 0}
              onClick={() => scrollToIndex(Math.max(0, activeIndex - 1))}
            >
              <ChevronLeft className="size-3.5" />
            </Button>
            <div className="flex items-center gap-1.5">
              {materials.map((m, idx) => (
                <button
                  key={m.materialId}
                  type="button"
                  aria-label={`Lihat ${m.title}`}
                  onClick={() => scrollToIndex(idx)}
                  className={cn(
                    "h-1.5 rounded-full transition-all",
                    idx === activeIndex
                      ? "w-5 bg-primary"
                      : "w-1.5 bg-muted-foreground/35",
                  )}
                />
              ))}
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label="Materi berikutnya"
              disabled={activeIndex >= materials.length - 1}
              onClick={() =>
                scrollToIndex(Math.min(materials.length - 1, activeIndex + 1))
              }
            >
              <ChevronRight className="size-3.5" />
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

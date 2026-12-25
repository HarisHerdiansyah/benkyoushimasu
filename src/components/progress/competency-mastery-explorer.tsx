"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, RotateCcw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PaginationControls } from "@/components/ui/pagination-controls";
import type { CompetencyType } from "@/content/types";
import type { CompetencyDetailItem } from "@/db/repositories/overview";
import type { MasteryStatus } from "@/domain/mastery/checkpoint-evaluator";
import { cn } from "@/lib/utils";

interface CompetencyMasteryExplorerProps {
  counts: {
    notYetMastered: number;
    developing: number;
    mastered: number;
  };
  items: CompetencyDetailItem[];
}

type StatusFilter = "all" | MasteryStatus;
type CompetencyFilter = "all" | CompetencyType;

const PAGE_SIZE = 4;

const STATUS_PILLS: readonly { value: StatusFilter; label: string }[] = [
  { value: "all", label: "Semua" },
  { value: "not_yet_mastered", label: "Belum Dikuasai" },
  { value: "developing", label: "Berkembang" },
  { value: "mastered", label: "Dikuasai" },
];

const COMPETENCY_PILLS: readonly { value: CompetencyFilter; label: string }[] = [
  { value: "all", label: "Semua" },
  { value: "visual_recognition", label: "Visual" },
  { value: "sound_recognition", label: "Suara" },
  { value: "recall", label: "Ingatan" },
  { value: "handwriting", label: "Menulis" },
  { value: "reading", label: "Membaca" },
  { value: "listening", label: "Mendengar" },
];

export function CompetencyMasteryExplorer({
  counts,
  items,
}: CompetencyMasteryExplorerProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [competencyFilter, setCompetencyFilter] =
    useState<CompetencyFilter>("all");
  const [page, setPage] = useState(1);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (statusFilter !== "all" && item.masteryStatus !== statusFilter) {
        return false;
      }
      if (
        competencyFilter !== "all" &&
        item.competency !== competencyFilter
      ) {
        return false;
      }
      return true;
    });
  }, [items, statusFilter, competencyFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedItems = filteredItems.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  );

  const updateStatusFilter = (next: StatusFilter) => {
    setStatusFilter(next);
    setPage(1);
  };

  const updateCompetencyFilter = (next: CompetencyFilter) => {
    setCompetencyFilter(next);
    setPage(1);
  };

  const toggleStatusCard = (status: MasteryStatus) => {
    setStatusFilter((current) => (current === status ? "all" : status));
    setPage(1);
  };

  const statusCountMap: Record<StatusFilter, number> = {
    all: counts.notYetMastered + counts.developing + counts.mastered,
    not_yet_mastered: counts.notYetMastered,
    developing: counts.developing,
    mastered: counts.mastered,
  };

  return (
    <div className="space-y-3.5">
      {/* 3 Compact Clickable Summary Cards — 1 row even on mobile */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <button
          type="button"
          onClick={() => toggleStatusCard("not_yet_mastered")}
          aria-pressed={statusFilter === "not_yet_mastered"}
          className="rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Card
            className={cn(
              "py-2.5 transition-all hover:border-primary/50 sm:py-3.5",
              statusFilter === "not_yet_mastered" &&
                "border-primary ring-2 ring-primary/25",
            )}
          >
            <CardContent className="space-y-0.5 px-2.5 sm:px-4">
              <p className="truncate text-[10px] font-medium text-muted-foreground sm:text-xs">
                Belum Dikuasai
              </p>
              <p className="text-lg font-bold tabular-nums sm:text-2xl">
                {counts.notYetMastered}
              </p>
            </CardContent>
          </Card>
        </button>

        <button
          type="button"
          onClick={() => toggleStatusCard("developing")}
          aria-pressed={statusFilter === "developing"}
          className="rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Card
            className={cn(
              "py-2.5 transition-all hover:border-primary/50 sm:py-3.5",
              statusFilter === "developing" &&
                "border-primary ring-2 ring-primary/25",
            )}
          >
            <CardContent className="space-y-0.5 px-2.5 sm:px-4">
              <p className="truncate text-[10px] font-medium text-muted-foreground sm:text-xs">
                Berkembang
              </p>
              <p className="text-lg font-bold tabular-nums text-primary sm:text-2xl">
                {counts.developing}
              </p>
            </CardContent>
          </Card>
        </button>

        <button
          type="button"
          onClick={() => toggleStatusCard("mastered")}
          aria-pressed={statusFilter === "mastered"}
          className="rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Card
            className={cn(
              "py-2.5 transition-all hover:border-primary/50 sm:py-3.5",
              statusFilter === "mastered" &&
                "border-primary ring-2 ring-primary/25",
            )}
          >
            <CardContent className="space-y-0.5 px-2.5 sm:px-4">
              <p className="truncate text-[10px] font-medium text-muted-foreground sm:text-xs">
                Dikuasai
              </p>
              <p className="text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400 sm:text-2xl">
                {counts.mastered}
              </p>
            </CardContent>
          </Card>
        </button>
      </div>

      {/* Compact Horizontal Filters */}
      <Card className="py-3">
        <CardContent className="space-y-2.5 px-3 sm:px-4">
          <div className="flex gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] sm:flex-wrap sm:overflow-visible sm:pb-0 [&::-webkit-scrollbar]:hidden">
            {STATUS_PILLS.map((pill) => {
              const isActive = statusFilter === pill.value;
              return (
                <button
                  key={pill.value}
                  type="button"
                  onClick={() => updateStatusFilter(pill.value)}
                  aria-pressed={isActive}
                  className={cn(
                    "shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors sm:text-xs",
                    isActive
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-foreground hover:bg-muted",
                  )}
                >
                  {pill.label}{" "}
                  <span
                    className={cn(
                      "ml-0.5 tabular-nums",
                      isActive
                        ? "text-primary-foreground/85"
                        : "text-muted-foreground",
                    )}
                  >
                    ({statusCountMap[pill.value]})
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] sm:flex-wrap sm:overflow-visible sm:pb-0 [&::-webkit-scrollbar]:hidden">
            {COMPETENCY_PILLS.map((pill) => {
              const isActive = competencyFilter === pill.value;
              return (
                <button
                  key={pill.value}
                  type="button"
                  onClick={() => updateCompetencyFilter(pill.value)}
                  aria-pressed={isActive}
                  className={cn(
                    "shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors sm:text-xs",
                    isActive
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-foreground hover:bg-muted",
                  )}
                >
                  {pill.label}
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Compact Paginated Item Grid */}
      {items.length === 0 ? (
        <Card className="py-6">
          <CardContent className="flex flex-col items-center gap-2.5 px-4 text-center">
            <p className="text-sm font-medium">
              Belum ada rincian kemampuan yang tercatat
            </p>
            <p className="max-w-md text-xs text-muted-foreground">
              Selesaikan satu unit di Belajar atau kerjakan beberapa soal di
              Latihan agar status penguasaan setiap huruf muncul di sini.
            </p>
            <Link href="/belajar" className={buttonVariants({ size: "sm" })}>
              Mulai Belajar
              <ArrowRight className="size-3.5" />
            </Link>
          </CardContent>
        </Card>
      ) : filteredItems.length === 0 ? (
        <Card className="py-6">
          <CardContent className="flex flex-col items-center gap-2.5 px-4 text-center">
            <p className="text-sm font-medium">
              Tidak ada materi pada filter yang dipilih
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setStatusFilter("all");
                setCompetencyFilter("all");
                setPage(1);
              }}
            >
              <RotateCcw className="size-3.5" />
              Reset Filter
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2.5">
          <div className="grid gap-2.5 md:grid-cols-2">
            {paginatedItems.map((item) => {
              const badgeClass =
                item.masteryStatus === "mastered"
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                  : item.masteryStatus === "developing"
                    ? "border-primary/40 bg-primary/10 text-primary"
                    : "border-destructive/40 bg-destructive/10 text-destructive";

              return (
                <Card key={item.id} className="py-3">
                  <CardContent className="space-y-2 px-3 sm:px-4">
                    <div className="flex items-center justify-between gap-2.5">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <div
                          className={cn(
                            "font-jp flex h-10 min-w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-background px-1.5 font-semibold",
                            item.char.length > 2
                              ? "text-sm"
                              : item.char.length === 2
                                ? "text-base"
                                : "text-xl",
                          )}
                        >
                          {item.char}
                        </div>
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                            {item.romaji ? (
                              <span className="font-mono text-xs font-semibold sm:text-sm">
                                {item.romaji}
                              </span>
                            ) : null}
                            <span className="truncate text-[11px] text-muted-foreground">
                              {item.competencyLabel}
                            </span>
                          </div>
                          <Badge
                            variant="outline"
                            className={cn("h-5 text-[10px]", badgeClass)}
                          >
                            {item.statusLabel}
                          </Badge>
                        </div>
                      </div>

                      <Link
                        href={item.practiceHref}
                        className={cn(
                          buttonVariants({ size: "xs" }),
                          "shrink-0",
                        )}
                      >
                        Latih
                        <ArrowRight className="size-3" />
                      </Link>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 border-t border-border/60 pt-2 text-[11px] text-muted-foreground">
                      <span>
                        Akurasi{" "}
                        <strong className="font-medium text-foreground tabular-nums">
                          {item.accuracyPercent}%
                        </strong>
                      </span>
                      <span>·</span>
                      <span className="tabular-nums">
                        {item.totalAttempts}× percobaan
                      </span>
                      <span>·</span>
                      <span>{item.nextReviewLabel}</span>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <PaginationControls
            page={safePage}
            totalPages={totalPages}
            totalItems={filteredItems.length}
            pageSize={PAGE_SIZE}
            onPageChange={setPage}
          />
        </div>
      )}
    </div>
  );
}

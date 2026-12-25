"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  RotateCcw,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PaginationControls } from "@/components/ui/pagination-controls";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { HistorySummary } from "@/domain/analytics/progress-history";
import type { ErrorPatternStatus } from "@/domain/mastery/checkpoint-evaluator";
import { cn } from "@/lib/utils";

interface HistoryExplorerProps {
  summary: HistorySummary;
}

type ErrorFilter = "all" | ErrorPatternStatus;
type TransitionFilter = "all" | "up" | "down";

const PAGE_SIZE = 4;

export function HistoryExplorer({ summary }: HistoryExplorerProps) {
  const [errorFilter, setErrorFilter] = useState<ErrorFilter>("all");
  const [errorPage, setErrorPage] = useState(1);
  const [transitionFilter, setTransitionFilter] =
    useState<TransitionFilter>("all");
  const [transitionPage, setTransitionPage] = useState(1);

  const filteredErrors = useMemo(() => {
    if (errorFilter === "all") return summary.errors;
    return summary.errors.filter((item) => item.status === errorFilter);
  }, [errorFilter, summary.errors]);

  const filteredTransitions = useMemo(() => {
    if (transitionFilter === "all") return summary.transitions;
    return summary.transitions.filter(
      (item) => item.direction === transitionFilter,
    );
  }, [transitionFilter, summary.transitions]);

  const errorTotalPages = Math.max(
    1,
    Math.ceil(filteredErrors.length / PAGE_SIZE),
  );
  const safeErrorPage = Math.min(errorPage, errorTotalPages);
  const paginatedErrors = filteredErrors.slice(
    (safeErrorPage - 1) * PAGE_SIZE,
    safeErrorPage * PAGE_SIZE,
  );

  const transitionTotalPages = Math.max(
    1,
    Math.ceil(filteredTransitions.length / PAGE_SIZE),
  );
  const safeTransitionPage = Math.min(transitionPage, transitionTotalPages);
  const paginatedTransitions = filteredTransitions.slice(
    (safeTransitionPage - 1) * PAGE_SIZE,
    safeTransitionPage * PAGE_SIZE,
  );

  const errorPills: readonly {
    value: ErrorFilter;
    label: string;
    count: number;
  }[] = [
    { value: "all", label: "Semua", count: summary.errors.length },
    {
      value: "recurring",
      label: "Berulang",
      count: summary.counts.recurringCount,
    },
    {
      value: "improving",
      label: "Membaik",
      count: summary.counts.improvingCount,
    },
    {
      value: "resolved",
      label: "Teratasi",
      count: summary.counts.resolvedCount,
    },
    {
      value: "incidental",
      label: "Sesekali",
      count: summary.counts.incidentalCount,
    },
  ];

  const transitionPills: readonly {
    value: TransitionFilter;
    label: string;
    count: number;
  }[] = [
    { value: "all", label: "Semua", count: summary.transitions.length },
    { value: "up", label: "Naik", count: summary.counts.promotionsCount },
    { value: "down", label: "Turun", count: summary.counts.regressionsCount },
  ];

  return (
    <Tabs defaultValue="kesalahan" className="space-y-4">
      <TabsList className="grid w-full max-w-md grid-cols-2">
        <TabsTrigger value="kesalahan">
          Pola Kesalahan ({summary.errors.length})
        </TabsTrigger>
        <TabsTrigger value="mastery">
          <span className="sm:hidden">Mastery ({summary.transitions.length})</span>
          <span className="hidden sm:inline">
            Perkembangan Mastery ({summary.transitions.length})
          </span>
        </TabsTrigger>
      </TabsList>

      {/* Tab 1: Pola Kesalahan */}
      <TabsContent value="kesalahan" className="space-y-3.5">
        <div className="flex gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] sm:flex-wrap sm:overflow-visible sm:pb-0 [&::-webkit-scrollbar]:hidden">
          {errorPills.map((pill) => {
            const isActive = errorFilter === pill.value;
            return (
              <button
                key={pill.value}
                type="button"
                aria-pressed={isActive}
                onClick={() => {
                  setErrorFilter(pill.value);
                  setErrorPage(1);
                }}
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
                  ({pill.count})
                </span>
              </button>
            );
          })}
        </div>

        {summary.errors.length === 0 ? (
          <Card className="py-8">
            <CardContent className="flex flex-col items-center gap-3 px-4 text-center">
              <p className="text-sm font-medium">
                Belum ada pola kesalahan terdeteksi
              </p>
              <p className="max-w-sm text-xs text-muted-foreground">
                Kesalahan berulang seperti{" "}
                <span className="font-jp font-medium text-foreground">あ</span>{" "}
                vs{" "}
                <span className="font-jp font-medium text-foreground">お</span>{" "}
                akan dirangkum di sini.
              </p>
              <Link href="/latihan" className={buttonVariants({ size: "sm" })}>
                Mulai Latihan
                <ArrowRight className="size-3.5" />
              </Link>
            </CardContent>
          </Card>
        ) : filteredErrors.length === 0 ? (
          <Card className="py-6">
            <CardContent className="flex flex-col items-center gap-2.5 px-4 text-center">
              <p className="text-sm font-medium">
                Tidak ada pola pada filter ini
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setErrorFilter("all");
                  setErrorPage(1);
                }}
              >
                <RotateCcw className="size-3.5" />
                Tampilkan Semua
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-2.5">
            <div className="grid gap-2.5 md:grid-cols-2">
              {paginatedErrors.map((item) => {
                const badgeClass =
                  item.status === "recurring"
                    ? "border-destructive/40 bg-destructive/10 text-destructive"
                    : item.status === "improving"
                      ? "border-primary/40 bg-primary/10 text-primary"
                      : item.status === "resolved"
                        ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                        : "text-muted-foreground";

                return (
                  <Card key={item.id} className="py-3">
                    <CardContent className="space-y-2 px-3 sm:px-4">
                      <div className="flex items-center justify-between gap-2.5">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div
                            className={cn(
                              "font-jp flex h-10 min-w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-background px-1.5 font-semibold",
                              item.displayText.length > 2
                                ? "text-sm"
                                : item.displayText.length === 2
                                  ? "text-base"
                                  : "text-xl",
                            )}
                          >
                            {item.displayText}
                          </div>
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-1.5">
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

                      <p className="text-xs text-muted-foreground">
                        <span className="font-medium text-foreground">
                          {item.errorTypeLabel}
                        </span>
                        {item.confusedWithLabel ? (
                          <>
                            {" "}
                            ·{" "}
                            <span className="font-jp text-primary">
                              {item.confusedWithLabel}
                            </span>
                          </>
                        ) : null}
                      </p>

                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 border-t border-border/60 pt-2 text-[11px] text-muted-foreground">
                        <span>
                          Total{" "}
                          <strong className="font-medium text-foreground tabular-nums">
                            {item.totalOccurrences}×
                          </strong>
                        </span>
                        <span>·</span>
                        <span>{item.lastSeenLabel}</span>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            <PaginationControls
              page={safeErrorPage}
              totalPages={errorTotalPages}
              totalItems={filteredErrors.length}
              pageSize={PAGE_SIZE}
              onPageChange={setErrorPage}
            />
          </div>
        )}
      </TabsContent>

      {/* Tab 2: Perkembangan Mastery */}
      <TabsContent value="mastery" className="space-y-3.5">
        <div className="flex gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] sm:flex-wrap sm:overflow-visible sm:pb-0 [&::-webkit-scrollbar]:hidden">
          {transitionPills.map((pill) => {
            const isActive = transitionFilter === pill.value;
            return (
              <button
                key={pill.value}
                type="button"
                aria-pressed={isActive}
                onClick={() => {
                  setTransitionFilter(pill.value);
                  setTransitionPage(1);
                }}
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
                  ({pill.count})
                </span>
              </button>
            );
          })}
        </div>

        {summary.transitions.length === 0 ? (
          <Card className="py-8">
            <CardContent className="flex flex-col items-center gap-3 px-4 text-center">
              <p className="text-sm font-medium">
                Belum ada perubahan status mastery
              </p>
              <p className="max-w-sm text-xs text-muted-foreground">
                Kenaikan dan penurunan status mastery akan tercatat di sini.
              </p>
              <Link href="/belajar" className={buttonVariants({ size: "sm" })}>
                Mulai Belajar
                <ArrowRight className="size-3.5" />
              </Link>
            </CardContent>
          </Card>
        ) : filteredTransitions.length === 0 ? (
          <Card className="py-6">
            <CardContent className="flex flex-col items-center gap-2.5 px-4 text-center">
              <p className="text-sm font-medium">
                Tidak ada perubahan status pada filter ini
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setTransitionFilter("all");
                  setTransitionPage(1);
                }}
              >
                <RotateCcw className="size-3.5" />
                Tampilkan Semua
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-2.5">
            <div className="space-y-2.5">
              {paginatedTransitions.map((item) => {
                const isUp = item.direction === "up";
                return (
                  <Card key={item.id} className="py-3">
                    <CardContent className="flex flex-col gap-2.5 px-3 sm:flex-row sm:items-start sm:justify-between sm:px-4">
                      <div className="flex min-w-0 items-start gap-2.5">
                        <div
                          className={cn(
                            "font-jp flex h-10 min-w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-background px-1.5 font-semibold",
                            item.displayText.length > 2
                              ? "text-sm"
                              : item.displayText.length === 2
                                ? "text-base"
                                : "text-xl",
                          )}
                        >
                          {item.displayText}
                        </div>

                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                            {item.romaji ? (
                              <span className="font-mono text-xs font-semibold sm:text-sm">
                                {item.romaji}
                              </span>
                            ) : null}
                            <span className="text-[11px] text-muted-foreground">
                              {item.competencyLabel} · {item.createdAtLabel}
                            </span>
                          </div>

                          <Badge
                            variant="outline"
                            className={cn(
                              "gap-1 text-[10px] sm:text-[11px]",
                              isUp
                                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                                : "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300",
                            )}
                          >
                            {isUp ? (
                              <ArrowUpRight className="size-3" />
                            ) : (
                              <ArrowDownRight className="size-3" />
                            )}
                            {item.fromLabel} → {item.toLabel}
                          </Badge>

                          <p className="text-xs leading-relaxed text-muted-foreground">
                            {item.reason}
                          </p>
                        </div>
                      </div>

                      <Link
                        href={item.practiceHref}
                        className={cn(
                          buttonVariants({ size: "xs" }),
                          "w-fit shrink-0",
                        )}
                      >
                        Latih
                        <ArrowRight className="size-3" />
                      </Link>
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            <PaginationControls
              page={safeTransitionPage}
              totalPages={transitionTotalPages}
              totalItems={filteredTransitions.length}
              pageSize={PAGE_SIZE}
              onPageChange={setTransitionPage}
            />
          </div>
        )}
      </TabsContent>
    </Tabs>
  );
}

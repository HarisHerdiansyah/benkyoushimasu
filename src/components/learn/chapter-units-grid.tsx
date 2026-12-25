"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, CheckCircle2, Lock, RotateCcw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PaginationControls } from "@/components/ui/pagination-controls";
import { cn } from "@/lib/utils";

export interface ChapterUnitCardData {
  id: string;
  order: number;
  title: string;
  subtitle: string;
  isCompleted: boolean;
  isUnlocked: boolean;
  isCurrent: boolean;
  previewText: string;
  extraCount: number;
  activityLabels: string[];
  missingPrereqText: string | null;
}

interface ChapterUnitsGridProps {
  units: ChapterUnitCardData[];
  pageSize?: number;
}

export function ChapterUnitsGrid({
  units,
  pageSize = 4,
}: ChapterUnitsGridProps) {
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(units.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const visibleUnits = units.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize,
  );

  return (
    <div className="space-y-2">
      <div className="grid gap-3 sm:grid-cols-2">
        {visibleUnits.map((unit) => (
          <Card
            key={unit.id}
            className={cn(
              "gap-3 py-4 transition-colors",
              unit.isUnlocked ? "hover:border-primary/35" : "opacity-80",
            )}
          >
            <CardHeader className="gap-1.5 px-4 pb-0">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs text-muted-foreground">
                  Unit {unit.order}
                </span>
                {unit.isCompleted ? (
                  <Badge variant="secondary" className="gap-1">
                    <CheckCircle2 className="size-3 text-primary" />
                    Selesai
                  </Badge>
                ) : unit.isUnlocked ? (
                  <Badge>
                    {unit.isCurrent ? "Berikutnya" : "Siap Dipelajari"}
                  </Badge>
                ) : (
                  <Badge variant="outline" className="gap-1">
                    <Lock className="size-3" />
                    Terkunci
                  </Badge>
                )}
              </div>
              <CardTitle className="text-base font-semibold">
                {unit.title}
              </CardTitle>
              <CardDescription className="text-xs">
                {unit.subtitle}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 px-4 pt-0">
              <p className="font-jp text-lg tracking-wide text-foreground">
                {unit.previewText}
                {unit.extraCount > 0 ? (
                  <span className="ml-1.5 font-sans text-xs text-muted-foreground">
                    +{unit.extraCount} lainnya
                  </span>
                ) : null}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {unit.activityLabels.map((label) => (
                  <span
                    key={label}
                    className="rounded bg-muted px-2 py-0.5 text-[11px] text-muted-foreground"
                  >
                    {label}
                  </span>
                ))}
              </div>
              <div className="pt-1">
                {unit.isCompleted ? (
                  <Link
                    href={`/belajar/${unit.id}`}
                    prefetch={false}
                    className={buttonVariants({
                      variant: "outline",
                      size: "sm",
                    })}
                  >
                    <RotateCcw className="size-3.5" />
                    Ulangi Unit
                  </Link>
                ) : unit.isUnlocked ? (
                  <Link
                    href={`/belajar/${unit.id}`}
                    prefetch={false}
                    className={buttonVariants({ size: "sm" })}
                  >
                    Mulai
                    <ArrowRight className="size-3.5" />
                  </Link>
                ) : (
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {unit.missingPrereqText}
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <PaginationControls
        page={safePage}
        totalPages={totalPages}
        totalItems={units.length}
        pageSize={pageSize}
        onPageChange={setPage}
      />
    </div>
  );
}

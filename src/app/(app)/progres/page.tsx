import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import {
  AlertCircle,
  CalendarDays,
  Layers,
  Target,
  TrendingUp,
} from "lucide-react";
import { CompetencyMasteryExplorer } from "@/components/progress/competency-mastery-explorer";
import { CompetencyTrendChart } from "@/components/progress/competency-trend-chart";
import { ConsistencyCalendar } from "@/components/progress/consistency-calendar";
import { MaterialProgressCarousel } from "@/components/progress/material-progress-carousel";
import { Card } from "@/components/ui/card";
import { getProgressDashboardData } from "@/db/repositories/progress-history";
import { requireAuthenticatedPage } from "@/lib/auth-server";

export const metadata: Metadata = {
  title: "Progres",
};

async function ProgressContent() {
  await connection();
  await requireAuthenticatedPage("/progres");
  const data = await getProgressDashboardData();
  const {
    overview,
    curriculumProgress,
    competencyBreakdown,
    trendSeries,
    consistencyCalendar,
  } = data;

  return (
    <div className="space-y-8">
      {overview.dbStatusMessage ? (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-border bg-secondary/70 px-4 py-3 text-sm text-secondary-foreground"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-primary" />
          <p>{overview.dbStatusMessage}</p>
        </div>
      ) : null}

      {/* A. Perkembangan Materi — Carousel on mobile, 3-col grid on desktop */}
      <section className="space-y-3.5">
        <div className="flex items-center gap-2">
          <Layers className="size-4 text-primary" />
          <h2 className="text-lg font-semibold tracking-tight">
            Perkembangan Materi
          </h2>
        </div>

        <MaterialProgressCarousel materials={curriculumProgress} />
      </section>

      {/* B. Perkembangan Kompetensi & Mastery */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Target className="size-4 text-primary" />
          <h2 className="text-lg font-semibold tracking-tight">
            Perkembangan Kompetensi & Mastery
          </h2>
        </div>

        <CompetencyMasteryExplorer
          counts={overview.competencyCounts}
          items={overview.competencyDetails}
        />

        <CompetencyTrendChart
          breakdown={competencyBreakdown}
          trendSeries={trendSeries}
        />
      </section>

      {/* C. Konsistensi Belajar */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <CalendarDays className="size-4 text-primary" />
          <h2 className="text-lg font-semibold tracking-tight">
            Konsistensi Belajar
          </h2>
        </div>

        <ConsistencyCalendar data={consistencyCalendar} />
      </section>
    </div>
  );
}

export default function ProgresPage() {
  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-primary">
          <TrendingUp className="size-4" />
          <span>Pemantauan Perkembangan</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Progres
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          Pantau perkembangan materi, penguasaan, dan konsistensi belajar.
        </p>
      </header>

      <Suspense
        fallback={
          <Card className="p-6">
            <p className="text-sm text-muted-foreground">
              Memuat ringkasan progres...
            </p>
          </Card>
        }
      >
        <ProgressContent />
      </Suspense>
    </div>
  );
}

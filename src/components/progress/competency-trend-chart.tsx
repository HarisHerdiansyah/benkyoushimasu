import { ArrowDownRight, ArrowUpRight, BarChart3 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type {
  CompetencyBreakdownItem,
  MasteryTrendSeries,
} from "@/domain/analytics/progress-history";

interface CompetencyTrendChartProps {
  breakdown: CompetencyBreakdownItem[];
  trendSeries: MasteryTrendSeries;
}

export function CompetencyTrendChart({
  breakdown,
  trendSeries,
}: CompetencyTrendChartProps) {
  const maxActivity = Math.max(
    1,
    ...trendSeries.points.map((point) => point.activityCount),
  );
  const hasAnyCompetency = breakdown.some((item) => item.total > 0);
  const hasAnyTrend = trendSeries.totalActivities > 0;

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {/* Ringkasan per Kompetensi */}
      <Card className="gap-4">
        <CardHeader className="gap-1">
          <CardTitle className="text-sm font-semibold">
            Ringkasan per Kompetensi
          </CardTitle>
          <CardDescription className="text-xs">
            Distribusi status di 6 kemampuan.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3.5">
          {breakdown.map((item) => {
            const masteredPct =
              item.total > 0 ? (item.mastered / item.total) * 100 : 0;
            const developingPct =
              item.total > 0 ? (item.developing / item.total) * 100 : 0;
            const notYetPct =
              item.total > 0 ? (item.notYetMastered / item.total) * 100 : 0;

            return (
              <div key={item.competency} className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="font-medium text-foreground">
                    {item.labelId}
                  </span>
                  <span className="tabular-nums text-muted-foreground">
                    {item.total > 0
                      ? `${item.averageAccuracyPercent}% · ${item.total} item`
                      : "Belum dilatih"}
                  </span>
                </div>
                <div
                  className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted"
                  role="img"
                  aria-label={`${item.labelId}: ${item.mastered} dikuasai, ${item.developing} berkembang, ${item.notYetMastered} belum dikuasai`}
                >
                  {masteredPct > 0 ? (
                    <div
                      className="h-full bg-emerald-500 transition-all"
                      style={{ width: `${masteredPct}%` }}
                    />
                  ) : null}
                  {developingPct > 0 ? (
                    <div
                      className="h-full bg-primary transition-all"
                      style={{ width: `${developingPct}%` }}
                    />
                  ) : null}
                  {notYetPct > 0 ? (
                    <div
                      className="h-full bg-destructive/60 transition-all"
                      style={{ width: `${notYetPct}%` }}
                    />
                  ) : null}
                </div>
              </div>
            );
          })}

          {hasAnyCompetency ? (
            <div className="flex flex-wrap items-center gap-3 border-t border-border/70 pt-3 text-[11px] text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-emerald-500" />
                Dikuasai
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-primary" />
                Berkembang
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-destructive/60" />
                Belum Dikuasai
              </span>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* Tren Aktivitas & Akurasi 14 Hari */}
      <Card className="gap-4">
        <CardHeader className="gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <BarChart3 className="size-4 text-primary" />
              <CardTitle className="text-sm font-semibold">
                Tren 14 Hari Terakhir
              </CardTitle>
            </div>
            <div className="flex items-center gap-1.5">
              <Badge
                variant="outline"
                className="gap-1 border-emerald-500/40 bg-emerald-500/10 text-[11px] text-emerald-700 dark:text-emerald-300"
              >
                <ArrowUpRight className="size-3" />
                {trendSeries.totalPromotions} naik
              </Badge>
              <Badge
                variant="outline"
                className="gap-1 border-amber-500/40 bg-amber-500/10 text-[11px] text-amber-700 dark:text-amber-300"
              >
                <ArrowDownRight className="size-3" />
                {trendSeries.totalRegressions} turun
              </Badge>
            </div>
          </div>
          <CardDescription className="text-xs">
            Aktivitas harian dan akurasi rata-rata.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-3">
          {!hasAnyTrend ? (
            <div className="flex h-44 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/30 px-4 text-center">
              <p className="text-xs font-medium text-foreground">
                Belum ada tren dalam 14 hari terakhir
              </p>
              <p className="mt-1 max-w-xs text-[11px] text-muted-foreground">
                Grafik akan terisi otomatis begitu Anda menyelesaikan sesi
                Belajar atau soal Latihan.
              </p>
            </div>
          ) : (
            <div className="w-full overflow-x-auto">
              <svg
                viewBox="0 0 420 175"
                className="h-44 w-full min-w-[320px]"
                role="img"
                aria-label="Grafik tren aktivitas dan akurasi 14 hari terakhir"
              >
                {/* Horizontal guide lines */}
                {[25, 65, 105, 140].map((y) => (
                  <line
                    key={y}
                    x1="12"
                    y1={y}
                    x2="408"
                    y2={y}
                    stroke="var(--border)"
                    strokeWidth="1"
                    strokeDasharray={y === 140 ? undefined : "3 3"}
                  />
                ))}

                {/* Bars & accuracy dots */}
                {trendSeries.points.map((point, index) => {
                  const slotWidth = 396 / trendSeries.points.length;
                  const xCenter = 12 + index * slotWidth + slotWidth / 2;
                  const barWidth = Math.max(10, slotWidth * 0.56);
                  const barHeight =
                    point.activityCount > 0
                      ? Math.max(
                          6,
                          (point.activityCount / maxActivity) * 105,
                        )
                      : 0;
                  const barY = 140 - barHeight;
                  const showLabel =
                    index === 0 ||
                    index === 4 ||
                    index === 9 ||
                    index === trendSeries.points.length - 1;

                  const dotY =
                    point.accuracyPercent !== null
                      ? 140 - (point.accuracyPercent / 100) * 112
                      : null;

                  return (
                    <g key={point.dateIso}>
                      <title>
                        {`${point.shortLabelId}: ${point.activityCount} aktivitas${
                          point.accuracyPercent !== null
                            ? `, akurasi ${point.accuracyPercent}%`
                            : ""
                        }`}
                      </title>
                      {barHeight > 0 ? (
                        <rect
                          x={xCenter - barWidth / 2}
                          y={barY}
                          width={barWidth}
                          height={barHeight}
                          rx={4}
                          fill="var(--primary)"
                          fillOpacity={0.78}
                        />
                      ) : (
                        <rect
                          x={xCenter - barWidth / 2}
                          y={137}
                          width={barWidth}
                          height={3}
                          rx={1.5}
                          fill="var(--muted-foreground)"
                          fillOpacity={0.2}
                        />
                      )}
                      {dotY !== null ? (
                        <circle
                          cx={xCenter}
                          cy={dotY}
                          r={3.5}
                          fill="#10b981"
                          stroke="var(--card)"
                          strokeWidth="1.5"
                        />
                      ) : null}
                      {showLabel ? (
                        <text
                          x={xCenter}
                          y={162}
                          textAnchor="middle"
                          fontSize="10"
                          fill="var(--muted-foreground)"
                        >
                          {point.shortLabelId}
                        </text>
                      ) : null}
                    </g>
                  );
                })}
              </svg>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3 text-[11px] text-muted-foreground">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-sm bg-primary/80" />
                Aktivitas harian
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-emerald-500" />
                Akurasi (%)
              </span>
            </div>
            <span className="tabular-nums">
              Total: {trendSeries.totalActivities} aktivitas
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { ConsistencyCalendarData } from "@/domain/analytics/progress-history";
import { cn } from "@/lib/utils";

interface ConsistencyCalendarProps {
  data: ConsistencyCalendarData;
}

const INTENSITY_CLASSES = [
  "bg-muted border-border/50",
  "bg-primary/25 border-primary/25",
  "bg-primary/50 border-primary/45",
  "bg-primary/75 border-primary/70",
  "bg-primary border-primary",
] as const;

export function ConsistencyCalendar({ data }: ConsistencyCalendarProps) {
  return (
    <Card className="gap-5">
      <CardHeader className="gap-1.5">
        <CardTitle className="text-base">
          {data.totalActiveDays > 0
            ? `${data.totalActiveDays} hari aktivitas tercatat`
            : "Belum ada aktivitas belajar tercatat"}
        </CardTitle>
        <CardDescription className="text-xs leading-relaxed">
          Aktivitas 12 minggu terakhir — tanpa target wajib atau penalti.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-border bg-muted/40 px-3.5 py-2.5">
            <p className="text-[11px] text-muted-foreground">Total Hari Aktif</p>
            <p className="text-lg font-bold tabular-nums">
              {data.totalActiveDays} hari
            </p>
          </div>
          <div className="rounded-xl border border-border bg-muted/40 px-3.5 py-2.5">
            <p className="text-[11px] text-muted-foreground">
              Aktif 30 Hari Terakhir
            </p>
            <p className="text-lg font-bold tabular-nums">
              {data.activeDaysLast30} hari
            </p>
          </div>
          <div className="rounded-xl border border-border bg-muted/40 px-3.5 py-2.5">
            <p className="text-[11px] text-muted-foreground">
              Aktivitas Terakhir
            </p>
            <p className="text-lg font-bold">{data.lastActiveLabelId}</p>
          </div>
        </div>

        <div className="space-y-2.5 overflow-x-auto pb-1">
          <div
            className="grid min-w-[290px] grid-cols-12 gap-1.5"
            role="grid"
            aria-label="Kalender konsistensi belajar 12 minggu terakhir"
          >
            {data.weeks.map((week, weekIndex) => (
              <div
                key={`week-${weekIndex}`}
                className="flex flex-col gap-1.5"
                role="row"
              >
                {week.map((day) => {
                  const tooltip = `${day.labelId} — ${day.learnUnitsCompleted} unit Belajar, ${day.practiceItemsCompleted} soal Latihan`;
                  return (
                    <div
                      key={day.dateIso}
                      role="gridcell"
                      title={tooltip}
                      aria-label={tooltip}
                      className={cn(
                        "aspect-square w-full rounded-sm border transition-transform hover:scale-110",
                        INTENSITY_CLASSES[day.intensity],
                      )}
                    />
                  );
                })}
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
            <span>
              {data.totalLearnUnits} unit selesai · {data.totalPracticeItems}{" "}
              soal latihan
            </span>
            <div className="flex items-center gap-1.5">
              <span>Tidak ada</span>
              {INTENSITY_CLASSES.map((cls, idx) => (
                <span
                  key={idx}
                  aria-hidden="true"
                  className={cn("size-3 rounded-sm border", cls)}
                />
              ))}
              <span>Aktif</span>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

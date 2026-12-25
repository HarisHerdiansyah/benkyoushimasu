import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { AlertCircle, History } from "lucide-react";
import { HistoryExplorer } from "@/components/history/history-explorer";
import { Card } from "@/components/ui/card";
import { getHistoryDashboardData } from "@/db/repositories/progress-history";
import { requireAuthenticatedPage } from "@/lib/auth-server";

export const metadata: Metadata = {
  title: "Riwayat",
};

async function HistoryContent() {
  await connection();
  await requireAuthenticatedPage("/riwayat");
  const data = await getHistoryDashboardData();

  return (
    <div className="space-y-6">
      {data.dbStatusMessage ? (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-border bg-secondary/70 px-4 py-3 text-sm text-secondary-foreground"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-primary" />
          <p>{data.dbStatusMessage}</p>
        </div>
      ) : null}

      <HistoryExplorer summary={data.summary} />
    </div>
  );
}

export default function RiwayatPage() {
  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-primary">
          <History className="size-4" />
          <span>Analisis Historis</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Riwayat
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          Pantau pola kesalahan berulang dan perubahan status mastery.
        </p>
      </header>

      <Suspense
        fallback={
          <Card className="p-6">
            <p className="text-sm text-muted-foreground">
              Memuat riwayat pembelajaran...
            </p>
          </Card>
        }
      >
        <HistoryContent />
      </Suspense>
    </div>
  );
}

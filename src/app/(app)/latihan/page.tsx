import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { Dumbbell } from "lucide-react";
import { PracticeHub } from "@/components/practice/practice-hub";
import { Card } from "@/components/ui/card";
import { getPracticeHubState } from "@/db/repositories/practice";
import { requireAuthenticatedPage } from "@/lib/auth-server";

export const metadata: Metadata = {
  title: "Latihan",
};

async function PracticeHubLoader() {
  await connection();
  await requireAuthenticatedPage("/latihan");
  const state = await getPracticeHubState();
  return <PracticeHub state={state} />;
}

export default function LatihanPage() {
  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-primary">
          <Dumbbell className="size-4" />
          <span>Latihan Mandiri</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Latihan
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          Pilih kemampuan atau materi yang ingin diperkuat.
        </p>
      </header>

      <Suspense
        fallback={
          <Card className="p-6">
            <p className="text-sm text-muted-foreground">
              Memuat ringkasan dan materi latihan...
            </p>
          </Card>
        }
      >
        <PracticeHubLoader />
      </Suspense>
    </div>
  );
}

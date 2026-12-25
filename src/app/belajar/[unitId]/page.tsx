import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { AlertCircle, ArrowRight, ChevronLeft, Lock } from "lucide-react";
import { LearnSessionRunner } from "@/components/learn/learn-session-runner";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getUnitById, getUnitsByMaterial } from "@/content/registry";
import { buildUnitSessionPlan, getLearnPathState } from "@/db/repositories/learn";
import { requireAuthenticatedPage } from "@/lib/auth-server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Sesi Belajar",
};

interface UnitSessionPageProps {
  params: Promise<{ unitId: string }>;
}

async function UnitSessionLoader({ params }: UnitSessionPageProps) {
  await connection();
  const { unitId } = await params;
  await requireAuthenticatedPage(`/belajar/${unitId}`);
  const unit = getUnitById(unitId);

  if (!unit) {
    notFound();
  }

  const state = await getLearnPathState();
  const completedSet = new Set(state.completedUnitIds);

  const missingPrereqs = unit.prerequisiteUnitIds
    .filter((id) => !completedSet.has(id))
    .map((id) => getUnitById(id))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  if (missingPrereqs.length > 0) {
    const firstMissing = missingPrereqs[0];
    const sameMaterialUnits = getUnitsByMaterial(firstMissing.materialId);
    const recommendedUnit =
      sameMaterialUnits.find(
        (candidate) =>
          !completedSet.has(candidate.id) &&
          candidate.prerequisiteUnitIds.every((id) => completedSet.has(id)),
      ) ?? firstMissing;

    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
        <Card className="w-full max-w-md shadow-sm">
          <CardHeader className="gap-2">
            <div className="flex size-10 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
              <Lock className="size-5 text-primary" />
            </div>
            <Badge variant="outline" className="w-fit">
              Prasyarat Unit
            </Badge>
            <CardTitle className="text-xl">Unit Belum Terbuka</CardTitle>
            <CardDescription className="leading-relaxed">
              Sebelum mempelajari{" "}
              <strong className="font-medium text-foreground">
                {unit.title}
              </strong>
              , selesaikan terlebih dahulu unit prasyarat berikut:
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <ul className="space-y-1.5 rounded-lg border border-border bg-muted/40 p-3 text-sm">
              {missingPrereqs.map((prereq) => (
                <li key={prereq.id} className="font-medium">
                  Unit {prereq.order} — {prereq.title}
                </li>
              ))}
            </ul>
            {!state.dbConnected && state.dbStatusMessage ? (
              <div className="flex items-start gap-2 rounded-lg border border-border bg-secondary/60 px-3 py-2 text-xs text-secondary-foreground">
                <AlertCircle className="mt-0.5 size-4 shrink-0 text-primary" />
                <p>{state.dbStatusMessage}</p>
              </div>
            ) : null}
          </CardContent>
          <CardFooter className="flex flex-col gap-2 sm:flex-row sm:justify-end">
            <Link
              href="/belajar"
              className={cn(
                buttonVariants({ variant: "outline" }),
                "w-full sm:w-auto",
              )}
            >
              <ChevronLeft className="size-4" />
              Kembali ke Belajar
            </Link>
            {recommendedUnit ? (
              <Link
                href={`/belajar/${recommendedUnit.id}`}
                className={cn(buttonVariants(), "w-full sm:w-auto")}
              >
                Buka Unit {recommendedUnit.order}
                <ArrowRight className="size-4" />
              </Link>
            ) : null}
          </CardFooter>
        </Card>
      </div>
    );
  }

  const plan = buildUnitSessionPlan(unitId, state);
  if (!plan) {
    notFound();
  }

  return (
    <LearnSessionRunner
      key={plan.sessionInstanceId ?? plan.unitId}
      plan={plan}
      dbConnected={state.dbConnected}
      errorCountByKey={state.errorCountByKey}
    />
  );
}

export default function UnitSessionPage({ params }: UnitSessionPageProps) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background px-4">
          <p className="text-sm text-muted-foreground">
            Menyiapkan sesi belajar...
          </p>
        </div>
      }
    >
      <UnitSessionLoader params={params} />
    </Suspense>
  );
}

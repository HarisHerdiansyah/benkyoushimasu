import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Lock,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import {
  ChapterUnitsGrid,
  type ChapterUnitCardData,
} from "@/components/learn/chapter-units-grid";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { HIRAGANA_ITEMS } from "@/content/hiragana/items";
import { KATAKANA_ITEMS } from "@/content/katakana/items";
import {
  getChaptersByMaterial,
  getKanaById,
  getUnitById,
  getUnitsByChapter,
  getUnitsByMaterial,
  getVocabById,
} from "@/content/registry";
import { VOCAB_ITEMS } from "@/content/vocabulary/items";
import type { MaterialId } from "@/content/types";
import {
  evaluateCurrentUnitReadiness,
  getLearnPathState,
  type LearnPathState,
} from "@/db/repositories/learn";
import { requireAuthenticatedPage } from "@/lib/auth-server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Belajar",
};

const ACTIVITY_LABELS: Record<string, string> = {
  visual_recognition: "Pengenalan Visual",
  sound_recognition: "Pengenalan Suara",
  recall: "Ingatan (Recall)",
  handwriting_tracing: "Menjiplak",
  handwriting_copying: "Menyalin",
  handwriting_free_recall: "Tulis Mandiri",
  reading: "Membaca",
  listening: "Mendengarkan",
};

const MATERIAL_TAB_CONFIG: readonly {
  id: MaterialId;
  label: string;
  heading: string;
  summaryText: string;
}[] = [
  {
    id: "hiragana",
    label: "Hiragana",
    heading: "Jalur Pembelajaran Hiragana",
    summaryText: `${getChaptersByMaterial("hiragana").length} chapter · ${getUnitsByMaterial("hiragana").length} unit · ${HIRAGANA_ITEMS.length} karakter`,
  },
  {
    id: "katakana",
    label: "Katakana",
    heading: "Jalur Pembelajaran Katakana",
    summaryText: `${getChaptersByMaterial("katakana").length} chapter · ${getUnitsByMaterial("katakana").length} unit · ${KATAKANA_ITEMS.length} karakter`,
  },
  {
    id: "vocabulary",
    label: "Kosakata",
    heading: "Jalur Pembelajaran Kosakata Pemula",
    summaryText: `${getChaptersByMaterial("vocabulary").length} chapter · ${getUnitsByMaterial("vocabulary").length} unit · ${VOCAB_ITEMS.length} kosakata`,
  },
];

function renderMaterialSection(
  materialId: MaterialId,
  heading: string,
  summaryText: string,
  state: LearnPathState,
) {
  const completedSet = new Set(state.completedUnitIds);
  const chapters = getChaptersByMaterial(materialId);
  const allUnits = getUnitsByMaterial(materialId);
  const completedCount = allUnits.filter((unit) =>
    completedSet.has(unit.id),
  ).length;
  const percent =
    allUnits.length > 0
      ? Math.round((completedCount / allUnits.length) * 100)
      : 0;
  const allCompleted = completedCount === allUnits.length;

  const currentUnit =
    allUnits.find(
      (unit) =>
        !completedSet.has(unit.id) &&
        unit.prerequisiteUnitIds.every((id) => completedSet.has(id)),
    ) ?? allUnits[0];
  const currentReadiness =
    currentUnit &&
    currentUnit.prerequisiteUnitIds.every((id) => completedSet.has(id))
      ? evaluateCurrentUnitReadiness(currentUnit.id, state)
      : null;
  const isCurrentUnitLocked = currentUnit
    ? !currentUnit.prerequisiteUnitIds.every((id) => completedSet.has(id))
    : false;
  const currentMissingPrereqs = currentUnit
    ? currentUnit.prerequisiteUnitIds
        .filter((id) => !completedSet.has(id))
        .map((id) => getUnitById(id))
        .filter((item): item is NonNullable<typeof item> => Boolean(item))
    : [];

  return (
    <div className="space-y-8">
      {/* Highlight Unit Saat Ini */}
      {currentUnit ? (
        <Card className="border-primary/25 shadow-sm">
          <CardHeader className="gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge variant="secondary" className="gap-1.5">
                <Sparkles className="size-3 text-primary" />
                Unit {currentUnit.order} dari {allUnits.length}
              </Badge>
              {allCompleted ? (
                <Badge variant="secondary" className="gap-1">
                  <CheckCircle2 className="size-3 text-primary" />
                  Seluruh Unit Selesai
                </Badge>
              ) : isCurrentUnitLocked ? (
                <Badge variant="outline" className="gap-1">
                  <Lock className="size-3" />
                  Menunggu Prasyarat
                </Badge>
              ) : (
                <Badge variant="outline">Siap Dipelajari</Badge>
              )}
            </div>
            <div className="space-y-1">
              <CardTitle className="text-xl sm:text-2xl">
                {currentUnit.title}
              </CardTitle>
              <CardDescription>{currentUnit.subtitle}</CardDescription>
            </div>
          </CardHeader>

          <CardContent className="space-y-5">
            {isCurrentUnitLocked && currentMissingPrereqs.length > 0 ? (
              <div className="rounded-lg border border-border bg-secondary/50 px-3.5 py-2.5 text-xs leading-relaxed text-secondary-foreground">
                Selesaikan prasyarat berikut terlebih dahulu:{" "}
                <strong className="font-medium text-foreground">
                  {currentMissingPrereqs.map((u) => u.title).join(", ")}
                </strong>
                .
              </div>
            ) : currentReadiness &&
              (currentReadiness.level === "ready_with_scaffolding" ||
                currentReadiness.level === "review_recommended") ? (
              <div className="rounded-lg border border-border bg-secondary/50 px-3.5 py-2.5 text-xs leading-relaxed text-secondary-foreground">
                {currentReadiness.summaryId}
              </div>
            ) : null}

            {/* Preview Item Unit */}
            <div className="flex flex-wrap gap-2.5">
              {currentUnit.targetItemIds.map((itemId) => {
                if (materialId === "vocabulary") {
                  const vocab = getVocabById(itemId);
                  if (!vocab) return null;
                  return (
                    <div
                      key={vocab.id}
                      className="flex min-w-28 flex-col items-center rounded-xl border border-border bg-background px-3.5 py-2.5 shadow-2xs"
                    >
                      <span className="font-jp text-lg font-bold text-foreground">
                        {vocab.kana}
                      </span>
                      <span className="mt-0.5 font-mono text-[11px] text-primary">
                        {vocab.romaji}
                      </span>
                      <span className="mt-0.5 text-[11px] text-muted-foreground">
                        {vocab.meaningId}
                      </span>
                    </div>
                  );
                }

                const kana = getKanaById(itemId);
                if (!kana) return null;
                return (
                  <div
                    key={kana.id}
                    className="flex min-w-16 flex-col items-center rounded-xl border border-border bg-background px-3 py-2.5 shadow-2xs"
                  >
                    <span className="font-jp text-2xl font-bold text-foreground">
                      {kana.char}
                    </span>
                    <span className="mt-0.5 font-mono text-xs text-muted-foreground">
                      {kana.romaji}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Contoh Kata */}
            <div className="space-y-2">
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Contoh Kata dalam Unit Ini
              </p>
              <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
                {currentUnit.sampleWords.map((word) => (
                  <div
                    key={word.kana}
                    className="rounded-lg border border-border/80 bg-muted/50 px-3 py-2"
                  >
                    <p className="font-jp text-base font-semibold">
                      {word.kana}
                    </p>
                    <p className="font-mono text-xs text-muted-foreground">
                      {word.romaji}
                    </p>
                    <p className="mt-0.5 text-xs text-foreground/85">
                      {word.meaningId}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <Separator />

            {/* Alur Sesi Checkpoint & CTA */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span className="rounded-md bg-secondary px-2 py-1 font-medium text-secondary-foreground">
                  Recall
                </span>
                <span>→</span>
                <span className="rounded-md bg-secondary px-2 py-1 font-medium text-secondary-foreground">
                  Materi Baru
                </span>
                <span>→</span>
                <span className="rounded-md bg-secondary px-2 py-1 font-medium text-secondary-foreground">
                  Campuran
                </span>
              </div>
              {isCurrentUnitLocked && currentMissingPrereqs[0] ? (
                <Link
                  href={`/belajar/${currentMissingPrereqs[0].id}`}
                  prefetch={false}
                  className={cn(
                    buttonVariants({ size: "lg" }),
                    "h-10 w-full px-5 sm:w-auto",
                  )}
                >
                  Buka Prasyarat
                  <ArrowRight className="size-4" />
                </Link>
              ) : (
                <Link
                  href={`/belajar/${currentUnit.id}`}
                  prefetch={false}
                  className={cn(
                    buttonVariants({ size: "lg" }),
                    "h-10 w-full px-5 sm:w-auto",
                  )}
                >
                  {allCompleted ? (
                    <>
                      <RotateCcw className="size-4" />
                      Ulangi Unit
                    </>
                  ) : (
                    <>
                      Mulai Belajar
                      <ArrowRight className="size-4" />
                    </>
                  )}
                </Link>
              )}
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Ringkasan Kemajuan Jalur */}
      <section className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">{heading}</h2>
            <p className="text-sm text-muted-foreground">{summaryText}</p>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span className="font-medium">
              {completedCount}/{allUnits.length} unit selesai
            </span>
            <span className="font-mono text-xs text-muted-foreground">
              {percent}%
            </span>
          </div>
        </div>
        <Progress value={percent} className="h-2" />

        <div className="space-y-6 pt-2">
          {chapters.map((chapter) => {
            const units = getUnitsByChapter(chapter.id);
            const unitCards: ChapterUnitCardData[] = units.map((unit) => {
              const isCompleted = completedSet.has(unit.id);
              const missingPrereqs = unit.prerequisiteUnitIds
                .filter((id) => !completedSet.has(id))
                .map((id) => getUnitById(id))
                .filter((item): item is NonNullable<typeof item> =>
                  Boolean(item),
                );
              const isUnlocked = missingPrereqs.length === 0;

              const previewText =
                materialId === "vocabulary"
                  ? unit.targetItemIds
                      .slice(0, 3)
                      .map((id) => getVocabById(id)?.kana)
                      .filter(Boolean)
                      .join(" · ")
                  : unit.targetItemIds
                      .slice(0, 6)
                      .map((id) => getKanaById(id)?.char)
                      .filter(Boolean)
                      .join(" ");
              const visibleMax = materialId === "vocabulary" ? 3 : 6;
              const extraCount =
                unit.targetItemIds.length > visibleMax
                  ? unit.targetItemIds.length - visibleMax
                  : 0;

              return {
                id: unit.id,
                order: unit.order,
                title: unit.title,
                subtitle: unit.subtitle,
                isCompleted,
                isUnlocked,
                isCurrent: unit.id === currentUnit?.id,
                previewText,
                extraCount,
                activityLabels: unit.dominantActivities
                  .slice(0, 3)
                  .map((act) => ACTIVITY_LABELS[act] ?? act),
                missingPrereqText:
                  missingPrereqs.length > 0
                    ? `Selesaikan dulu: ${missingPrereqs
                        .map(
                          (req) =>
                            `${
                              req.materialId === "hiragana"
                                ? "Hiragana"
                                : req.materialId === "katakana"
                                  ? "Katakana"
                                  : "Kosakata"
                            } Unit ${req.order}`,
                        )
                        .join(", ")}`
                    : null,
              };
            });

            return (
              <div key={chapter.id} className="space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="text-base font-semibold">
                    Chapter {chapter.order} — {chapter.title}
                  </h3>
                  <Badge variant="outline">{units.length} unit</Badge>
                </div>

                <ChapterUnitsGrid units={unitCards} pageSize={4} />
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

async function LearnContent() {
  await connection();
  await requireAuthenticatedPage("/belajar");
  const state = await getLearnPathState();

  return (
    <div className="space-y-8">
      {state.dbStatusMessage ? (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-border bg-secondary/70 px-4 py-3 text-sm text-secondary-foreground"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-primary" />
          <p>{state.dbStatusMessage}</p>
        </div>
      ) : null}

      {/* Pengingat Pengulangan Adaptif */}
      {state.backlogReport.level !== "low" ? (
        <div
          role="status"
          className="flex flex-col items-start justify-between gap-3 rounded-xl border border-primary/25 bg-secondary/50 px-4 py-3 text-sm sm:flex-row sm:items-center"
        >
          <div className="space-y-0.5">
            <p className="font-medium text-foreground">
              {state.backlogReport.dueCount} materi waktunya diulang
            </p>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {state.backlogReport.guidanceId}
            </p>
          </div>
          <Link
            href="/latihan/sesi?ability=recall&scope=learned"
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "shrink-0",
            )}
          >
            Ulang Sekarang
          </Link>
        </div>
      ) : null}

      <Tabs defaultValue="hiragana" className="space-y-6">
        <TabsList className="grid w-full max-w-md grid-cols-3">
          {MATERIAL_TAB_CONFIG.map((tab) => (
            <TabsTrigger key={tab.id} value={tab.id}>
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>

        {MATERIAL_TAB_CONFIG.map((tab) => (
          <TabsContent key={tab.id} value={tab.id}>
            {renderMaterialSection(tab.id, tab.heading, tab.summaryText, state)}
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}

export default function BelajarPage() {
  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-primary">
          <BookOpen className="size-4" />
          <span>Pembelajaran Terarah</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Belajar
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          Pilih materi dan pelajari unit secara bertahap.
        </p>
      </header>

      <Suspense
        fallback={
          <Card className="p-6">
            <p className="text-sm text-muted-foreground">
              Memuat jalur pembelajaran...
            </p>
          </Card>
        }
      >
        <LearnContent />
      </Suspense>
    </div>
  );
}

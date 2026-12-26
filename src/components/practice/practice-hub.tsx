"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Brain,
  Ear,
  Eye,
  Lock,
  PenTool,
  Sparkles,
} from "lucide-react";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  getChaptersByMaterial,
  getHiraganaByCategory,
  getKatakanaByCategory,
  getVocabByTopic,
} from "@/content/registry";
import type { KanaCategory, MaterialId } from "@/content/types";
import type { PracticeHubState } from "@/db/repositories/practice";
import { cn } from "@/lib/utils";

interface PracticeHubProps {
  state: PracticeHubState;
}

const HIRAGANA_CATEGORIES: readonly { key: KanaCategory; title: string }[] = [
  { key: "gojuon", title: "Gojūon (Dasar)" },
  { key: "dakuten", title: "Dakuten (゛)" },
  { key: "handakuten", title: "Handakuten (゜)" },
  { key: "yoon", title: "Yōon (Gabungan)" },
  { key: "sokuon", title: "Sokuon (っ)" },
];

const KATAKANA_CATEGORIES: readonly { key: KanaCategory; title: string }[] = [
  { key: "gojuon", title: "Gojūon (Dasar)" },
  { key: "dakuten", title: "Dakuten (゛)" },
  { key: "handakuten", title: "Handakuten (゜)" },
  { key: "yoon", title: "Yōon (Gabungan)" },
  { key: "sokuon", title: "Sokuon (ッ)" },
  { key: "choonpu", title: "Chōonpu (ー)" },
];

const MATERIAL_PAGE_SIZE = 4;

export function PracticeHub({ state }: PracticeHubProps) {
  const [includeUnlearned, setIncludeUnlearned] = useState(false);
  const [hwScript, setHwScript] = useState<
    "hiragana" | "katakana" | "vocabulary"
  >("hiragana");
  const [selectedMaterial, setSelectedMaterial] =
    useState<MaterialId>("hiragana");
  const [materialPage, setMaterialPage] = useState(1);

  const learnedSet = useMemo(
    () => new Set(state.learnedItemIds),
    [state.learnedItemIds],
  );
  const scopeParam = includeUnlearned ? "all" : "learned";

  const hiraganaData = useMemo(
    () =>
      HIRAGANA_CATEGORIES.map((category) => {
        const allItems = getHiraganaByCategory(category.key);
        const learnedItems = allItems.filter((item) => learnedSet.has(item.id));
        return { ...category, allItems, learnedItems };
      }),
    [learnedSet],
  );

  const katakanaData = useMemo(
    () =>
      KATAKANA_CATEGORIES.map((category) => {
        const allItems = getKatakanaByCategory(category.key);
        const learnedItems = allItems.filter((item) => learnedSet.has(item.id));
        return { ...category, allItems, learnedItems };
      }),
    [learnedSet],
  );

  const vocabTopicsData = useMemo(() => {
    return getChaptersByMaterial("vocabulary").map((chapter) => {
      const allItems = getVocabByTopic(chapter.title);
      const learnedItems = allItems.filter((item) => learnedSet.has(item.id));
      return { chapter, allItems, learnedItems };
    });
  }, [learnedSet]);

  const { overallSummary, learnedCountsByMaterial } = state;

  const activeMaterialTotalCount =
    selectedMaterial === "hiragana"
      ? hiraganaData.length
      : selectedMaterial === "katakana"
        ? katakanaData.length
        : vocabTopicsData.length;
  const materialTotalPages = Math.max(
    1,
    Math.ceil(activeMaterialTotalCount / MATERIAL_PAGE_SIZE),
  );
  const safeMaterialPage = Math.min(materialPage, materialTotalPages);
  const sliceStart = (safeMaterialPage - 1) * MATERIAL_PAGE_SIZE;
  const sliceEnd = sliceStart + MATERIAL_PAGE_SIZE;

  const handleSelectMaterial = (next: MaterialId) => {
    setSelectedMaterial(next);
    setMaterialPage(1);
  };

  return (
    <div className="space-y-8">
      {state.dbStatusMessage ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-border bg-secondary/70 px-4 py-3 text-sm text-secondary-foreground"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-primary" />
          <p>{state.dbStatusMessage}</p>
        </div>
      ) : null}

      {/* Ringkasan Latihan Keseluruhan */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold tracking-tight">
            Ringkasan Latihan Anda
          </h2>
        </div>

        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          <Card className="py-3 sm:py-4">
            <CardContent className="space-y-0.5 px-2.5 sm:px-4">
              <p className="truncate text-[10px] font-medium text-muted-foreground sm:text-xs">
                Terpelajari
              </p>
              <p className="text-lg font-bold tabular-nums sm:text-2xl">
                {overallSummary.learnedItemsCount}
                <span className="ml-0.5 hidden text-xs font-normal text-muted-foreground sm:inline">
                  item
                </span>
              </p>
              <p className="hidden text-[11px] text-muted-foreground sm:block">
                {overallSummary.completedUnitsCount}/
                {overallSummary.totalUnitsCount} unit selesai
              </p>
            </CardContent>
          </Card>

          <Card className="py-3 sm:py-4">
            <CardContent className="space-y-0.5 px-2.5 sm:px-4">
              <p className="truncate text-[10px] font-medium text-muted-foreground sm:text-xs">
                Total Latihan
              </p>
              <p className="text-lg font-bold tabular-nums sm:text-2xl">
                {overallSummary.totalPracticeCount}
                <span className="ml-0.5 hidden text-xs font-normal text-muted-foreground sm:inline">
                  soal
                </span>
              </p>
              <p className="hidden text-[11px] text-muted-foreground sm:block">
                Hari ini: {overallSummary.todayPracticeCount} soal
              </p>
            </CardContent>
          </Card>

          <Card className="py-3 sm:py-4">
            <CardContent className="space-y-0.5 px-2.5 sm:px-4">
              <p className="truncate text-[10px] font-medium text-muted-foreground sm:text-xs">
                Akurasi
              </p>
              <p className="text-lg font-bold tabular-nums sm:text-2xl">
                {overallSummary.overallAccuracyPercent !== null
                  ? `${overallSummary.overallAccuracyPercent}%`
                  : "—"}
              </p>
              <p className="hidden text-[11px] text-muted-foreground sm:block">
                Di luar Menjiplak
              </p>
            </CardContent>
          </Card>
        </div>

        {overallSummary.completedUnitsCount === 0 ? (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-muted/50 px-4 py-2.5 text-xs text-muted-foreground">
            <p>Belum ada unit selesai — pratinjau memakai unit awal.</p>
            <Link
              href="/belajar"
              className={cn(
                buttonVariants({ variant: "outline", size: "xs" }),
                "shrink-0",
              )}
            >
              Ke Belajar
            </Link>
          </div>
        ) : null}
      </section>

      {/* Rekomendasi Latihan — horizontal carousel on mobile, grid on desktop */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="size-4 text-primary" />
            <h2 className="text-base font-semibold tracking-tight">
              Rekomendasi Latihan
            </h2>
          </div>
          {state.backlogReport.dueCount > 0 &&
          state.backlogReport.level !== "low" ? (
            <Badge variant="outline">
              {state.backlogReport.dueCount} materi waktunya diulang
            </Badge>
          ) : state.recommendations.length > 1 ? (
            <span className="text-[11px] text-muted-foreground sm:hidden">
              Geser ke samping →
            </span>
          ) : null}
        </div>
        <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1 [scrollbar-width:none] sm:grid sm:grid-cols-2 sm:overflow-visible sm:pb-0 [&::-webkit-scrollbar]:hidden">
          {state.recommendations.map((rec) => (
            <Card
              key={rec.href}
              className="w-[86%] shrink-0 snap-center gap-3 border-primary/20 bg-secondary/35 py-4 sm:w-auto"
            >
              <CardHeader className="gap-1.5 px-4 pb-0">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-sm font-semibold">
                    {rec.title}
                  </CardTitle>
                  <Badge variant="secondary" className="shrink-0">
                    {rec.badge}
                  </Badge>
                </div>
                <CardDescription className="text-xs leading-relaxed">
                  {rec.description}
                </CardDescription>
              </CardHeader>
              <CardContent className="px-4 pt-0">
                <Link
                  href={rec.href}
                  className={buttonVariants({ size: "sm" })}
                >
                  Mulai Latihan
                  <ArrowRight className="size-3.5" />
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Toggle Cakupan Materi */}
      <div className="flex flex-col gap-2 rounded-xl border border-border bg-card px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <label
          htmlFor="toggle-unlearned"
          className="flex cursor-pointer items-center gap-2.5 text-sm font-medium"
        >
          <input
            id="toggle-unlearned"
            type="checkbox"
            checked={includeUnlearned}
            onChange={(event) => setIncludeUnlearned(event.target.checked)}
            className="size-4 rounded border-border accent-primary"
          />
          <span>Sertakan materi belum dipelajari</span>
        </label>
        <p className="text-xs text-muted-foreground">
          {includeUnlearned ? "Semua materi terbuka" : "Sesuai progres Belajar"}
        </p>
      </div>

      {/* Navigasi Ganda */}
      <Tabs defaultValue="kemampuan" className="space-y-5">
        <TabsList className="grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="kemampuan">Kemampuan</TabsTrigger>
          <TabsTrigger value="materi">Materi</TabsTrigger>
        </TabsList>

        {/* Tab 1: Berdasarkan Kemampuan */}
        <TabsContent value="kemampuan" className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            {/* Recognition */}
            <Card className="gap-3">
              <CardHeader className="gap-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex size-9 items-center justify-center rounded-lg bg-secondary text-foreground">
                    <Eye className="size-4" />
                  </div>
                  <Badge variant="outline">Aktif</Badge>
                </div>
                <CardTitle className="text-base">
                  Pengenalan (Recognition)
                </CardTitle>
                <CardDescription>
                  Latih pengenalan visual dan suara lintas materi.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                <Link
                  href={`/latihan/sesi?ability=recognition&material=hiragana&scope=${scopeParam}`}
                  className={buttonVariants({ size: "sm" })}
                >
                  Hiragana
                  {!includeUnlearned && learnedCountsByMaterial.hiragana > 0
                    ? ` (${learnedCountsByMaterial.hiragana})`
                    : ""}
                </Link>
                <Link
                  href={`/latihan/sesi?ability=recognition&material=katakana&scope=${scopeParam}`}
                  className={buttonVariants({ size: "sm" })}
                >
                  Katakana
                  {!includeUnlearned && learnedCountsByMaterial.katakana > 0
                    ? ` (${learnedCountsByMaterial.katakana})`
                    : ""}
                </Link>
                <Link
                  href={`/latihan/sesi?ability=recognition&material=vocabulary&scope=${scopeParam}`}
                  className={buttonVariants({ size: "sm" })}
                >
                  Kosakata
                  {!includeUnlearned && learnedCountsByMaterial.vocabulary > 0
                    ? ` (${learnedCountsByMaterial.vocabulary})`
                    : ""}
                </Link>
              </CardContent>
            </Card>

            {/* Recall */}
            <Card className="gap-3">
              <CardHeader className="gap-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex size-9 items-center justify-center rounded-lg bg-secondary text-foreground">
                    <Brain className="size-4" />
                  </div>
                  <Badge variant="outline">Aktif</Badge>
                </div>
                <CardTitle className="text-base">Ingatan (Recall)</CardTitle>
                <CardDescription>
                  4 tahap progresif dari berbantuan hingga mandiri.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                <Link
                  href={`/latihan/sesi?ability=recall&material=hiragana&scope=${scopeParam}`}
                  className={buttonVariants({ size: "sm" })}
                >
                  Hiragana
                  {!includeUnlearned && learnedCountsByMaterial.hiragana > 0
                    ? ` (${learnedCountsByMaterial.hiragana})`
                    : ""}
                </Link>
                <Link
                  href={`/latihan/sesi?ability=recall&material=katakana&scope=${scopeParam}`}
                  className={buttonVariants({ size: "sm" })}
                >
                  Katakana
                  {!includeUnlearned && learnedCountsByMaterial.katakana > 0
                    ? ` (${learnedCountsByMaterial.katakana})`
                    : ""}
                </Link>
                <Link
                  href={`/latihan/sesi?ability=recall&material=vocabulary&scope=${scopeParam}`}
                  className={buttonVariants({ size: "sm" })}
                >
                  Kosakata
                  {!includeUnlearned && learnedCountsByMaterial.vocabulary > 0
                    ? ` (${learnedCountsByMaterial.vocabulary})`
                    : ""}
                </Link>
              </CardContent>
            </Card>

            {/* Handwriting */}
            <Card className="gap-3 sm:col-span-2">
              <CardHeader className="gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex size-9 items-center justify-center rounded-lg bg-secondary text-foreground">
                    <PenTool className="size-4" />
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="inline-flex rounded-lg border border-border bg-muted/50 p-0.5 text-xs">
                      {(["hiragana", "katakana", "vocabulary"] as const).map(
                        (script) => (
                          <button
                            key={script}
                            type="button"
                            onClick={() => setHwScript(script)}
                            className={cn(
                              "rounded-md px-2.5 py-1 font-medium transition-colors",
                              hwScript === script
                                ? "bg-background text-foreground shadow-2xs"
                                : "text-muted-foreground hover:text-foreground",
                            )}
                          >
                            {script === "hiragana"
                              ? "Hiragana"
                              : script === "katakana"
                                ? "Katakana"
                                : "Kosakata"}
                          </button>
                        ),
                      )}
                    </div>
                    <Badge variant="outline">Aktif · Rule-based</Badge>
                  </div>
                </div>
                <CardTitle className="text-base">
                  Menulis Tangan (Handwriting)
                </CardTitle>
                <CardDescription>
                  Evaluasi urutan, arah, dan bentuk goresan (AnimCJK).
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                <Link
                  href={`/latihan/sesi?ability=handwriting&material=${hwScript}&scope=${scopeParam}&mode=tracing`}
                  className={buttonVariants({ size: "sm" })}
                >
                  Menjiplak (Tracing)
                </Link>
                <Link
                  href={`/latihan/sesi?ability=handwriting&material=${hwScript}&scope=${scopeParam}&mode=copying`}
                  className={buttonVariants({ size: "sm" })}
                >
                  Menyalin (Copying)
                </Link>
                <Link
                  href={`/latihan/sesi?ability=handwriting&material=${hwScript}&scope=${scopeParam}&mode=free_recall`}
                  className={buttonVariants({ size: "sm" })}
                >
                  Tulis Mandiri (Free Recall)
                </Link>
              </CardContent>
            </Card>

            {/* Reading */}
            <Card className="gap-3">
              <CardHeader className="gap-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex size-9 items-center justify-center rounded-lg bg-secondary text-foreground">
                    <BookOpen className="size-4" />
                  </div>
                  <Badge variant="outline">Aktif</Badge>
                </div>
                <CardTitle className="text-base">
                  Membaca Dasar (Reading)
                </CardTitle>
                <CardDescription>
                  Baca huruf dan kosakata dengan Romaji Progresif.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                <Link
                  href={`/latihan/sesi?ability=reading&material=vocabulary&scope=${scopeParam}`}
                  className={buttonVariants({ size: "sm" })}
                >
                  Kosakata
                </Link>
                <Link
                  href={`/latihan/sesi?ability=reading&material=hiragana&scope=${scopeParam}`}
                  className={buttonVariants({ size: "sm" })}
                >
                  Hiragana
                </Link>
                <Link
                  href={`/latihan/sesi?ability=reading&material=katakana&scope=${scopeParam}`}
                  className={buttonVariants({ size: "sm" })}
                >
                  Katakana
                </Link>
              </CardContent>
            </Card>

            {/* Listening */}
            <Card className="gap-3">
              <CardHeader className="gap-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex size-9 items-center justify-center rounded-lg bg-secondary text-foreground">
                    <Ear className="size-4" />
                  </div>
                  <Badge variant="outline">Aktif</Badge>
                </div>
                <CardTitle className="text-base">
                  Mendengarkan Dasar (Listening)
                </CardTitle>
                <CardDescription>
                  Kenali bunyi huruf dan kosakata lewat audio.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                <Link
                  href={`/latihan/sesi?ability=listening&material=vocabulary&scope=${scopeParam}`}
                  className={buttonVariants({ size: "sm" })}
                >
                  Kosakata
                </Link>
                <Link
                  href={`/latihan/sesi?ability=listening&material=hiragana&scope=${scopeParam}`}
                  className={buttonVariants({ size: "sm" })}
                >
                  Hiragana
                </Link>
                <Link
                  href={`/latihan/sesi?ability=listening&material=katakana&scope=${scopeParam}`}
                  className={buttonVariants({ size: "sm" })}
                >
                  Katakana
                </Link>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Tab 2: Berdasarkan Materi — segmented switcher + pagination */}
        <TabsContent value="materi" className="space-y-4">
          <div className="grid max-w-md grid-cols-3 gap-1 rounded-lg bg-muted p-1">
            {(
              [
                {
                  id: "hiragana",
                  label: "Hiragana",
                  count: learnedCountsByMaterial.hiragana,
                },
                {
                  id: "katakana",
                  label: "Katakana",
                  count: learnedCountsByMaterial.katakana,
                },
                {
                  id: "vocabulary",
                  label: "Kosakata",
                  count: learnedCountsByMaterial.vocabulary,
                },
              ] as const
            ).map((opt) => {
              const active = selectedMaterial === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectMaterial(opt.id)}
                  className={cn(
                    "rounded-md px-2 py-1.5 text-xs font-medium transition-colors sm:text-sm",
                    active
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {opt.label}
                  {opt.count > 0 ? (
                    <span className="ml-1 hidden text-[11px] text-muted-foreground sm:inline">
                      ({opt.count})
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          {selectedMaterial === "hiragana" ? (
            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                {hiraganaData.slice(sliceStart, sliceEnd).map((category) => {
                  const isLocked =
                    !includeUnlearned && category.learnedItems.length === 0;
                  const displayItems = includeUnlearned
                    ? category.allItems.slice(0, 10)
                    : category.learnedItems.slice(0, 12);
                  const hiddenCount = includeUnlearned
                    ? Math.max(0, category.allItems.length - displayItems.length)
                    : Math.max(
                        0,
                        category.learnedItems.length - displayItems.length,
                      );

                  return (
                    <Card
                      key={`hira-${category.key}`}
                      className={cn(
                        "gap-3 py-4",
                        isLocked && "bg-muted/30 opacity-85",
                      )}
                    >
                      <CardHeader className="gap-1 px-4 pb-0">
                        <div className="flex items-center justify-between gap-2">
                          <CardTitle className="text-sm font-semibold">
                            {category.title}
                          </CardTitle>
                          <Badge variant="outline" className="gap-1">
                            {isLocked ? <Lock className="size-3" /> : null}
                            {category.learnedItems.length}/
                            {category.allItems.length}
                          </Badge>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-3 px-4 pt-0">
                        {isLocked ? (
                          <p className="text-xs text-muted-foreground">
                            Belum dipelajari di Belajar.
                          </p>
                        ) : (
                          <>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {displayItems.map((item) => (
                                <Link
                                  key={item.id}
                                  href={`/latihan/sesi?ability=handwriting&material=hiragana&item=${item.id}&mode=copying`}
                                  title={`Latih menulis ${item.char} (${item.romaji})`}
                                  className="font-jp flex size-8 items-center justify-center rounded-md border border-border bg-background text-sm transition-colors hover:border-primary hover:bg-primary/10 hover:text-primary sm:size-9 sm:text-base"
                                >
                                  {item.char}
                                </Link>
                              ))}
                              {hiddenCount > 0 ? (
                                <span className="px-1 text-xs text-muted-foreground">
                                  +{hiddenCount}
                                </span>
                              ) : null}
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              <Link
                                href={`/latihan/sesi?ability=recognition&material=hiragana&category=${category.key}&scope=${scopeParam}`}
                                className={buttonVariants({ size: "xs" })}
                              >
                                Pengenalan
                              </Link>
                              <Link
                                href={`/latihan/sesi?ability=recall&material=hiragana&category=${category.key}&scope=${scopeParam}`}
                                className={buttonVariants({ size: "xs" })}
                              >
                                Ingatan
                              </Link>
                              <Link
                                href={`/latihan/sesi?ability=handwriting&material=hiragana&category=${category.key}&scope=${scopeParam}&mode=copying`}
                                className={buttonVariants({ size: "xs" })}
                              >
                                Menulis
                              </Link>
                            </div>
                          </>
                        )}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
              <PaginationControls
                page={safeMaterialPage}
                totalPages={materialTotalPages}
                totalItems={hiraganaData.length}
                pageSize={MATERIAL_PAGE_SIZE}
                onPageChange={setMaterialPage}
              />
            </div>
          ) : selectedMaterial === "katakana" ? (
            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                {katakanaData.slice(sliceStart, sliceEnd).map((category) => {
                  const isLocked =
                    !includeUnlearned && category.learnedItems.length === 0;
                  const displayItems = includeUnlearned
                    ? category.allItems.slice(0, 10)
                    : category.learnedItems.slice(0, 12);
                  const hiddenCount = includeUnlearned
                    ? Math.max(0, category.allItems.length - displayItems.length)
                    : Math.max(
                        0,
                        category.learnedItems.length - displayItems.length,
                      );

                  return (
                    <Card
                      key={`kata-${category.key}`}
                      className={cn(
                        "gap-3 py-4",
                        isLocked && "bg-muted/30 opacity-85",
                      )}
                    >
                      <CardHeader className="gap-1 px-4 pb-0">
                        <div className="flex items-center justify-between gap-2">
                          <CardTitle className="text-sm font-semibold">
                            {category.title}
                          </CardTitle>
                          <Badge variant="outline" className="gap-1">
                            {isLocked ? <Lock className="size-3" /> : null}
                            {category.learnedItems.length}/
                            {category.allItems.length}
                          </Badge>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-3 px-4 pt-0">
                        {isLocked ? (
                          <p className="text-xs text-muted-foreground">
                            Belum dipelajari di Belajar.
                          </p>
                        ) : (
                          <>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {displayItems.map((item) => (
                                <Link
                                  key={item.id}
                                  href={`/latihan/sesi?ability=handwriting&material=katakana&item=${item.id}&mode=copying`}
                                  title={`Latih menulis ${item.char} (${item.romaji})`}
                                  className="font-jp flex size-8 items-center justify-center rounded-md border border-border bg-background text-sm transition-colors hover:border-primary hover:bg-primary/10 hover:text-primary sm:size-9 sm:text-base"
                                >
                                  {item.char}
                                </Link>
                              ))}
                              {hiddenCount > 0 ? (
                                <span className="px-1 text-xs text-muted-foreground">
                                  +{hiddenCount}
                                </span>
                              ) : null}
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              <Link
                                href={`/latihan/sesi?ability=recognition&material=katakana&category=${category.key}&scope=${scopeParam}`}
                                className={buttonVariants({ size: "xs" })}
                              >
                                Pengenalan
                              </Link>
                              <Link
                                href={`/latihan/sesi?ability=recall&material=katakana&category=${category.key}&scope=${scopeParam}`}
                                className={buttonVariants({ size: "xs" })}
                              >
                                Ingatan
                              </Link>
                              <Link
                                href={`/latihan/sesi?ability=handwriting&material=katakana&category=${category.key}&scope=${scopeParam}&mode=copying`}
                                className={buttonVariants({ size: "xs" })}
                              >
                                Menulis
                              </Link>
                            </div>
                          </>
                        )}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
              <PaginationControls
                page={safeMaterialPage}
                totalPages={materialTotalPages}
                totalItems={katakanaData.length}
                pageSize={MATERIAL_PAGE_SIZE}
                onPageChange={setMaterialPage}
              />
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                {vocabTopicsData
                  .slice(sliceStart, sliceEnd)
                  .map(({ chapter, allItems, learnedItems }) => {
                    const isLocked =
                      !includeUnlearned && learnedItems.length === 0;
                    const displayItems = includeUnlearned
                      ? allItems.slice(0, 4)
                      : learnedItems.slice(0, 4);
                    const topicParam = encodeURIComponent(chapter.title);

                    return (
                      <Card
                        key={chapter.id}
                        className={cn(
                          "gap-3 py-4",
                          isLocked && "bg-muted/30 opacity-85",
                        )}
                      >
                        <CardHeader className="gap-1 px-4 pb-0">
                          <div className="flex items-center justify-between gap-2">
                            <CardTitle className="text-sm font-semibold">
                              {chapter.title}
                            </CardTitle>
                            <Badge variant="outline" className="shrink-0 gap-1">
                              {isLocked ? <Lock className="size-3" /> : null}
                              {learnedItems.length}/{allItems.length}
                            </Badge>
                          </div>
                        </CardHeader>
                        <CardContent className="space-y-3 px-4 pt-0">
                          {isLocked ? (
                            <p className="text-xs text-muted-foreground">
                              Belum dipelajari di Belajar.
                            </p>
                          ) : (
                            <>
                              <div className="flex flex-wrap gap-1.5">
                                {displayItems.map((vocab) => (
                                  <Link
                                    key={vocab.id}
                                    href={`/latihan/sesi?ability=handwriting&material=vocabulary&item=${vocab.id}&mode=copying`}
                                    title={`Latih menulis ${vocab.kana} (${vocab.meaningId})`}
                                    className="font-jp rounded-md border border-border bg-background px-2 py-1 text-xs transition-colors hover:border-primary/50 hover:text-primary"
                                  >
                                    {vocab.kana}
                                  </Link>
                                ))}
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                <Link
                                  href={`/latihan/sesi?ability=reading&material=vocabulary&topic=${topicParam}&scope=${scopeParam}`}
                                  className={buttonVariants({ size: "xs" })}
                                >
                                  Membaca
                                </Link>
                                <Link
                                  href={`/latihan/sesi?ability=listening&material=vocabulary&topic=${topicParam}&scope=${scopeParam}`}
                                  className={buttonVariants({ size: "xs" })}
                                >
                                  Mendengarkan
                                </Link>
                                <Link
                                  href={`/latihan/sesi?ability=recall&material=vocabulary&topic=${topicParam}&scope=${scopeParam}`}
                                  className={buttonVariants({ size: "xs" })}
                                >
                                  Ingatan
                                </Link>
                                <Link
                                  href={`/latihan/sesi?ability=handwriting&material=vocabulary&topic=${topicParam}&scope=${scopeParam}&mode=copying`}
                                  className={buttonVariants({ size: "xs" })}
                                >
                                  Menulis
                                </Link>
                              </div>
                            </>
                          )}
                        </CardContent>
                      </Card>
                    );
                  })}
              </div>
              <PaginationControls
                page={safeMaterialPage}
                totalPages={materialTotalPages}
                totalItems={vocabTopicsData.length}
                pageSize={MATERIAL_PAGE_SIZE}
                onPageChange={setMaterialPage}
              />
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

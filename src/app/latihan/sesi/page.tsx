import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { PracticeSessionRunner } from "@/components/practice/practice-session-runner";
import { getLearningItemById } from "@/content/registry";
import type { KanaCategory } from "@/content/types";
import {
  buildPracticeInitialBatch,
  getPracticeHubState,
} from "@/db/repositories/practice";
import type { HandwritingMode } from "@/domain/handwriting/types";
import type {
  PracticeAbility,
  PracticeMaterialFilter,
  PracticeSessionConfig,
} from "@/domain/practice/types";
import { requireAuthenticatedPage } from "@/lib/auth-server";

export const metadata: Metadata = {
  title: "Sesi Latihan",
};

const VALID_ABILITIES = new Set<PracticeAbility>([
  "recognition",
  "recall",
  "handwriting",
  "reading",
  "listening",
]);

const VALID_MATERIALS = new Set<PracticeMaterialFilter>([
  "hiragana",
  "katakana",
  "vocabulary",
  "all",
]);

const VALID_CATEGORIES = new Set<KanaCategory | "all">([
  "gojuon",
  "dakuten",
  "handakuten",
  "yoon",
  "sokuon",
  "choonpu",
  "all",
]);

const VALID_MODES = new Set<HandwritingMode>([
  "tracing",
  "copying",
  "free_recall",
]);

const ABILITY_TITLES: Record<PracticeAbility, string> = {
  recognition: "Pengenalan",
  recall: "Ingatan (Recall)",
  handwriting: "Menulis Tangan",
  reading: "Membaca Dasar",
  listening: "Mendengarkan Dasar",
};

const MATERIAL_TITLES: Record<PracticeMaterialFilter, string> = {
  hiragana: "Hiragana",
  katakana: "Katakana",
  vocabulary: "Kosakata",
  all: "Semua Materi",
};

const CATEGORY_TITLES: Record<string, string> = {
  gojuon: "Gojūon",
  dakuten: "Dakuten",
  handakuten: "Handakuten",
  yoon: "Yōon",
  sokuon: "Sokuon",
  choonpu: "Chōonpu",
  all: "Semua",
};

interface PracticeSessionPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

async function PracticeSessionLoader({
  searchParams,
}: PracticeSessionPageProps) {
  await connection();
  await requireAuthenticatedPage("/latihan/sesi");
  const params = await searchParams;

  const rawAbility = firstParam(params.ability);
  const rawMaterial = firstParam(params.material);
  const rawCategory = firstParam(params.category);
  const rawTopic = firstParam(params.topic);
  const rawItem = firstParam(params.item);
  const rawMode = firstParam(params.mode);
  const rawScope = firstParam(params.scope);

  const exactItem = rawItem ? getLearningItemById(rawItem) : undefined;

  const ability: PracticeAbility =
    rawAbility && VALID_ABILITIES.has(rawAbility as PracticeAbility)
      ? (rawAbility as PracticeAbility)
      : exactItem?.itemType === "vocab"
        ? "reading"
        : "handwriting";

  const material: PracticeMaterialFilter = exactItem
    ? exactItem.materialId
    : rawMaterial && VALID_MATERIALS.has(rawMaterial as PracticeMaterialFilter)
      ? (rawMaterial as PracticeMaterialFilter)
      : ability === "reading"
        ? "vocabulary"
        : "hiragana";

  const scope: "learned" | "all" = rawScope === "all" ? "all" : "learned";

  const category: KanaCategory | "all" | undefined =
    material === "vocabulary" || exactItem
      ? undefined
      : rawCategory && VALID_CATEGORIES.has(rawCategory as KanaCategory | "all")
        ? (rawCategory as KanaCategory | "all")
        : scope === "all"
          ? "gojuon"
          : undefined;

  const handwritingMode: HandwritingMode =
    rawMode && VALID_MODES.has(rawMode as HandwritingMode)
      ? (rawMode as HandwritingMode)
      : "copying";

  const topic = rawTopic?.trim() || undefined;

  const config: PracticeSessionConfig = {
    ability,
    material,
    scope,
    category,
    topic,
    itemId: exactItem?.id,
    handwritingMode,
    includeReinforcement: true,
  };

  const state = await getPracticeHubState();
  const { exercises, seed } = buildPracticeInitialBatch(config, state);

  const focusTitle = exactItem
    ? `${ABILITY_TITLES[ability]} · ${exactItem.displayText} (${exactItem.romaji})`
    : topic
      ? `${ABILITY_TITLES[ability]} · ${topic}`
      : category
        ? `${ABILITY_TITLES[ability]} · ${MATERIAL_TITLES[material]} (${CATEGORY_TITLES[category] ?? category})`
        : `${ABILITY_TITLES[ability]} · ${MATERIAL_TITLES[material]}`;

  return (
    <PracticeSessionRunner
      key={`${ability}:${material}:${scope}:${category ?? ""}:${topic ?? ""}:${exactItem?.id ?? ""}:${handwritingMode}:${seed}`}
      initialConfig={config}
      initialExercises={exercises}
      initialSeed={seed}
      competencySnapshots={state.competencySnapshots}
      romajiStageByKanaId={state.romajiStageByKanaId}
      learnedItemIds={state.learnedItemIds}
      errorCountByKey={state.errorCountByKey}
      dbConnected={state.dbConnected}
      focusTitle={focusTitle}
    />
  );
}

export default function PracticeSessionPage({
  searchParams,
}: PracticeSessionPageProps) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background px-4">
          <p className="text-sm text-muted-foreground">
            Menyiapkan sesi latihan...
          </p>
        </div>
      }
    >
      <PracticeSessionLoader searchParams={searchParams} />
    </Suspense>
  );
}

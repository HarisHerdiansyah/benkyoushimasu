import { getLearningItemById } from "@/content/registry";
import { classifyErrorPatterns } from "@/domain/errors/detector";
import type { CompetencyType } from "@/domain/mastery/checkpoint-evaluator";
import type { PracticeRecommendation } from "@/domain/practice/types";
import type {
  ActiveErrorSummary,
  ReviewBacklogReport,
} from "@/domain/review/scheduler";
import type { PriorCompetencySnapshot } from "@/domain/session/types";

function competencyToAbilityParam(
  competency: CompetencyType | string,
): "recognition" | "recall" | "handwriting" | "reading" | "listening" {
  if (competency === "handwriting") return "handwriting";
  if (competency === "recall") return "recall";
  if (competency === "reading") return "reading";
  if (competency === "listening") return "listening";
  return "recognition";
}

function competencyLabel(competency: CompetencyType | string): string {
  switch (competency) {
    case "visual_recognition":
      return "Pengenalan Visual";
    case "sound_recognition":
      return "Pengenalan Suara";
    case "recall":
      return "Ingatan (Recall)";
    case "handwriting":
      return "Menulis Tangan";
    case "reading":
      return "Membaca Dasar";
    case "listening":
      return "Mendengarkan Dasar";
    default:
      return competency;
  }
}

export function buildStarterPracticeRecommendations(
  learnedCount: number,
): PracticeRecommendation[] {
  if (learnedCount > 0) {
    return [
      {
        title: "Menulis Materi yang Sudah Dipelajari",
        description: `Latih kembali ${learnedCount} karakter yang telah Anda selesaikan di Belajar.`,
        href: "/latihan/sesi?ability=handwriting&scope=learned&mode=copying",
        badge: "Sesuai Progres",
      },
      {
        title: "Pengenalan Visual & Suara",
        description:
          "Perkuat kecepatan mengenali bunyi karakter dari unit yang sudah selesai.",
        href: "/latihan/sesi?ability=recognition&scope=learned",
        badge: "Sesuai Progres",
      },
    ];
  }

  return [
    {
      title: "Pratinjau Menjiplak Unit 1 (あいうえお)",
      description:
        "Kenali bentuk dan urutan goresan 5 huruf vokal dasar sebelum melanjutkan Belajar.",
      href: "/latihan/sesi?ability=handwriting&scope=learned&mode=tracing",
      badge: "Pratinjau Unit 1",
    },
    {
      title: "Pratinjau Pengenalan Unit 1",
      description:
        "Latih membedakan bunyi あ, い, う, え, dan お secara visual dan audio.",
      href: "/latihan/sesi?ability=recognition&scope=learned",
      badge: "Pratinjau Unit 1",
    },
  ];
}

export interface BuildPracticeRecommendationsParams {
  learnedItemIds: readonly string[];
  competencySnapshots: readonly PriorCompetencySnapshot[];
  activeErrors: readonly ActiveErrorSummary[];
  backlogReport: ReviewBacklogReport;
  maxRecommendations?: number;
}

export function buildPracticeRecommendations({
  learnedItemIds,
  competencySnapshots,
  activeErrors,
  backlogReport,
  maxRecommendations = 4,
}: BuildPracticeRecommendationsParams): PracticeRecommendation[] {
  const recs: PracticeRecommendation[] = [];
  const usedKeys = new Set<string>();
  const learnedSet = new Set(learnedItemIds);

  const pushUnique = (key: string, rec: PracticeRecommendation) => {
    if (recs.length >= maxRecommendations) return;
    if (usedKeys.has(key)) return;
    usedKeys.add(key);
    recs.push(rec);
  };

  // 1. Recurring error patterns come first
  const classifiedErrors = classifyErrorPatterns(activeErrors);
  for (const err of classifiedErrors.recurring) {
    const ability = competencyToAbilityParam(err.competency);
    pushUnique(`${err.itemId}:${ability}`, {
      title: err.headlineId,
      description: `${err.detailId}. Latihan terarah akan membantu memutus pola kesalahan ini.`,
      href: err.practiceHref,
      badge: "Pola Kesalahan",
    });
  }

  // 2. High/growing due review recommendation
  if (backlogReport.dueCount >= 4 && backlogReport.topDueItems.length > 0) {
    const topDue = backlogReport.topDueItems[0];
    const item = getLearningItemById(topDue.itemId);
    if (item) {
      const ability = competencyToAbilityParam(topDue.competency);
      pushUnique(`${topDue.itemId}:${ability}`, {
        title: `Ulang ${item.displayText} (${item.romaji})`,
        description: `${topDue.reasonId} (${backlogReport.dueCount} materi siap diulang).`,
        href: `/latihan/sesi?ability=${ability}&item=${item.id}${
          ability === "handwriting" ? "&mode=copying" : ""
        }`,
        badge: "Perlu Diulang",
      });
    }
  }

  // 3. Lagging competencies on learned items
  const sortedSnapshots = [...competencySnapshots]
    .filter((row) => row.masteryStatus !== "mastered")
    .filter((row) => learnedSet.size === 0 || learnedSet.has(row.itemId))
    .sort((a, b) => a.accuracyScore - b.accuracyScore);

  for (const row of sortedSnapshots) {
    const item = getLearningItemById(row.itemId);
    if (!item) continue;
    const ability = competencyToAbilityParam(row.competency);
    pushUnique(`${row.itemId}:${ability}`, {
      title: `Perkuat ${item.displayText} (${item.romaji})`,
      description: `${competencyLabel(row.competency)} masih berkembang (akurasi ${Math.round(row.accuracyScore * 100)}%).`,
      href: `/latihan/sesi?ability=${ability}&item=${item.id}${
        ability === "handwriting" ? "&mode=copying" : ""
      }`,
      badge:
        row.masteryStatus === "not_yet_mastered"
          ? "Perlu Diperkuat"
          : "Berkembang",
    });
  }

  // 4. Improving error patterns
  for (const err of classifiedErrors.improving) {
    const ability = competencyToAbilityParam(err.competency);
    pushUnique(`${err.itemId}:${ability}`, {
      title: err.headlineId,
      description:
        "Performa sudah membaik — sedikit penguatan lagi agar pola ini benar-benar tuntas.",
      href: err.practiceHref,
      badge: "Hampir Teratasi",
    });
  }

  if (recs.length === 0) {
    return buildStarterPracticeRecommendations(learnedItemIds.length);
  }

  return recs;
}

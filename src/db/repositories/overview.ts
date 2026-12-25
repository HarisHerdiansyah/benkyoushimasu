import { getLearningItemById, getUnitById } from "@/content/registry";
import type {
  CompetencyType,
  KanaCategory,
  MaterialId,
} from "@/content/types";
import type { MasteryStatus } from "@/domain/mastery/checkpoint-evaluator";
import { getPrisma, logSafeServerError } from "@/lib/prisma";

export interface CompetencyDetailItem {
  id: string;
  itemId: string;
  char: string;
  romaji: string;
  category: KanaCategory | null;
  competency: CompetencyType;
  competencyLabel: string;
  masteryStatus: MasteryStatus;
  statusLabel: string;
  accuracyPercent: number;
  totalAttempts: number;
  nextReviewLabel: string;
  guidanceId: string;
  practiceHref: string;
}

export interface FoundationOverview {
  dbConnected: boolean;
  dbStatusMessage: string | null;
  completedUnitIds: string[];
  completedCountsByMaterial: Record<MaterialId, number>;
  competencyCounts: {
    mastered: number;
    developing: number;
    notYetMastered: number;
  };
  competencyDetails: CompetencyDetailItem[];
  activeErrorCount: number;
  activeDaysCount: number;
}

const COMPETENCY_LABELS: Record<CompetencyType, string> = {
  visual_recognition: "Pengenalan Visual",
  sound_recognition: "Pengenalan Suara",
  recall: "Ingatan",
  handwriting: "Menulis Tangan",
  reading: "Membaca Dasar",
  listening: "Mendengarkan Dasar",
};

const STATUS_LABELS: Record<MasteryStatus, string> = {
  not_yet_mastered: "Belum Dikuasai",
  developing: "Berkembang",
  mastered: "Dikuasai",
};

const STATUS_ORDER: Record<MasteryStatus, number> = {
  not_yet_mastered: 0,
  developing: 1,
  mastered: 2,
};

function formatNextReviewLabel(nextReviewAt: Date | null, now: Date): string {
  if (!nextReviewAt) return "Belum dijadwalkan";

  const todayUtc = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
  );
  const dueUtc = Date.UTC(
    nextReviewAt.getUTCFullYear(),
    nextReviewAt.getUTCMonth(),
    nextReviewAt.getUTCDate(),
  );
  const diffDays = Math.round((dueUtc - todayUtc) / 86_400_000);

  if (diffDays < 0) {
    return `Terlambat ${Math.abs(diffDays)} hari`;
  }
  if (diffDays === 0) {
    return "Waktunya diulang hari ini";
  }
  if (diffDays === 1) {
    return "Ulang besok";
  }
  return `Ulang dalam ${diffDays} hari`;
}

function buildGuidanceText(
  competency: CompetencyType,
  status: MasteryStatus,
): string {
  if (status === "mastered") {
    return "Sudah dikuasai dengan baik. Cukup ulangi ringan saat jadwal pengulangan tiba.";
  }

  if (status === "developing") {
    if (competency === "handwriting") {
      return "Bentuk goresan mulai konsisten. Coba mode Tulis Mandiri tanpa contoh untuk memantapkannya.";
    }
    if (competency === "recall") {
      return "Ingatan mulai terbentuk. Lanjutkan latihan tanpa petunjuk agar respon makin cepat.";
    }
    return "Mulai konsisten. Ulangi di jeda hari berbeda dan jenis soal campuran agar benar-benar mantap.";
  }

  if (competency === "handwriting") {
    return "Perlu penguatan bentuk dan urutan goresan. Mulai dari mode Menyalin agar lebih akurat.";
  }
  if (competency === "recall") {
    return "Ingatan mandiri belum stabil. Latih bertahap dari pilihan berbantuan hingga mengetik sendiri.";
  }
  if (
    competency === "visual_recognition" ||
    competency === "sound_recognition"
  ) {
    return "Belum stabil dikenali dengan cepat. Latih ulang dengan membandingkan huruf yang bentuk atau bunyinya mirip.";
  }
  return "Masih tahap pengenalan awal. Teruskan latihan secara bertahap.";
}

function buildPracticeHref(
  itemId: string,
  competency: CompetencyType,
  status: MasteryStatus,
): string {
  if (competency === "handwriting") {
    const mode = status === "not_yet_mastered" ? "copying" : "free_recall";
    return `/latihan/sesi?ability=handwriting&item=${itemId}&mode=${mode}`;
  }
  if (competency === "recall") {
    return `/latihan/sesi?ability=recall&item=${itemId}`;
  }
  if (
    competency === "visual_recognition" ||
    competency === "sound_recognition"
  ) {
    return `/latihan/sesi?ability=recognition&item=${itemId}`;
  }
  if (competency === "reading") {
    return `/latihan/sesi?ability=reading&item=${itemId}`;
  }
  if (competency === "listening") {
    return `/latihan/sesi?ability=listening&item=${itemId}`;
  }
  return "/latihan";
}

export interface FoundationOverviewRowsInput {
  completedUnits: readonly { unitId: string }[];
  competencyRows: readonly {
    id: string;
    itemId: string;
    competency: string;
    masteryStatus: string;
    accuracyScore: number;
    totalAttempts: number;
    nextReviewAt: Date | null;
  }[];
  activeErrorCount: number;
  activeDaysCount: number;
  now: Date;
}

export function buildFoundationOverviewFromRows(
  input: FoundationOverviewRowsInput,
): FoundationOverview {
  const { completedUnits, competencyRows, activeErrorCount, activeDaysCount, now } =
    input;
  const competencyCounts = {
    mastered: 0,
    developing: 0,
    notYetMastered: 0,
  };

  const competencyDetails: CompetencyDetailItem[] = competencyRows
    .map((row) => {
      if (row.masteryStatus === "mastered") {
        competencyCounts.mastered += 1;
      } else if (row.masteryStatus === "developing") {
        competencyCounts.developing += 1;
      } else {
        competencyCounts.notYetMastered += 1;
      }

      const learningItem = getLearningItemById(row.itemId);
      const competency = row.competency as CompetencyType;
      const masteryStatus = row.masteryStatus as MasteryStatus;

      return {
        id: row.id,
        itemId: row.itemId,
        char: learningItem?.displayText ?? row.itemId,
        romaji: learningItem?.romaji ?? "",
        category: learningItem?.category ?? null,
        competency,
        competencyLabel: COMPETENCY_LABELS[competency] ?? competency,
        masteryStatus,
        statusLabel: STATUS_LABELS[masteryStatus] ?? masteryStatus,
        accuracyPercent: Math.round(
          Math.min(1, Math.max(0, row.accuracyScore)) * 100,
        ),
        totalAttempts: row.totalAttempts,
        nextReviewLabel: formatNextReviewLabel(row.nextReviewAt, now),
        guidanceId: buildGuidanceText(competency, masteryStatus),
        practiceHref: buildPracticeHref(row.itemId, competency, masteryStatus),
      };
    })
    .sort((a, b) => {
      const statusDiff =
        STATUS_ORDER[a.masteryStatus] - STATUS_ORDER[b.masteryStatus];
      if (statusDiff !== 0) return statusDiff;
      if (a.accuracyPercent !== b.accuracyPercent) {
        return a.accuracyPercent - b.accuracyPercent;
      }
      return a.char.localeCompare(b.char, "ja");
    });

  const completedCountsByMaterial: Record<MaterialId, number> = {
    hiragana: 0,
    katakana: 0,
    vocabulary: 0,
  };
  for (const unit of completedUnits) {
    const def = getUnitById(unit.unitId);
    if (def) {
      completedCountsByMaterial[def.materialId] += 1;
    }
  }

  return {
    dbConnected: true,
    dbStatusMessage: null,
    completedUnitIds: completedUnits.map((unit) => unit.unitId),
    completedCountsByMaterial,
    competencyCounts,
    competencyDetails,
    activeErrorCount,
    activeDaysCount,
  };
}

export async function getFoundationOverview(): Promise<FoundationOverview> {
  const emptyOverview: FoundationOverview = {
    dbConnected: false,
    dbStatusMessage: null,
    completedUnitIds: [],
    completedCountsByMaterial: {
      hiragana: 0,
      katakana: 0,
      vocabulary: 0,
    },
    competencyCounts: {
      mastered: 0,
      developing: 0,
      notYetMastered: 0,
    },
    competencyDetails: [],
    activeErrorCount: 0,
    activeDaysCount: 0,
  };

  if (!process.env.DATABASE_URL?.trim()) {
    return {
      ...emptyOverview,
      dbStatusMessage:
        "Database belum terhubung saat ini. Mode pratinjau aktif dan progres belum dapat disimpan.",
    };
  }

  try {
    const prisma = getPrisma();
    const now = new Date();

    const [
      completedUnits,
      competencyRows,
      activeErrorCount,
      activeDaysCount,
    ] = await Promise.all([
      prisma.unitProgress.findMany({
        where: { status: "completed" },
        select: { unitId: true },
      }),
      prisma.competencyState.findMany({
        orderBy: [{ masteryStatus: "asc" }, { accuracyScore: "asc" }],
        select: {
          id: true,
          itemId: true,
          competency: true,
          masteryStatus: true,
          accuracyScore: true,
          totalAttempts: true,
          nextReviewAt: true,
        },
      }),
      prisma.errorPattern.count({
        where: { status: { in: ["recurring", "improving"] } },
      }),
      prisma.dailyActivity.count(),
    ]);

    return buildFoundationOverviewFromRows({
      completedUnits,
      competencyRows,
      activeErrorCount,
      activeDaysCount,
      now,
    });
  } catch (error) {
    logSafeServerError("db/overview/getFoundationOverview", error);
    return {
      ...emptyOverview,
      dbStatusMessage:
        "Database belum terhubung saat ini. Mode pratinjau aktif dan progres belum dapat disimpan.",
    };
  }
}

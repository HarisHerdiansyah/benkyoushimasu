import {
  MATERIALS,
  getChaptersByMaterial,
  getLearningItemById,
  getUnitById,
  getUnitsByChapter,
  getUnitsByMaterial,
} from "@/content/registry";
import type { CompetencyType, MaterialId } from "@/content/types";
import type {
  ErrorPatternStatus,
  MasteryStatus,
} from "@/domain/mastery/checkpoint-evaluator";

export interface ChapterMilestoneItem {
  id: string;
  order: number;
  title: string;
  completedCount: number;
  totalCount: number;
  status: "completed" | "in_progress" | "upcoming";
}

export interface MaterialProgressSummary {
  materialId: MaterialId;
  title: string;
  japaneseLabel: string;
  completedUnitsCount: number;
  totalUnitsCount: number;
  percent: number;
  status: "not_started" | "in_progress" | "completed";
  nextUnit: {
    id: string;
    order: number;
    title: string;
    isUnlocked: boolean;
    missingPrereqLabels: string[];
  } | null;
  chapterMilestones: ChapterMilestoneItem[];
}

export interface CompetencyStateSummaryInput {
  competency: CompetencyType;
  masteryStatus: MasteryStatus;
  accuracyScore: number;
}

export interface CompetencyBreakdownItem {
  competency: CompetencyType;
  labelId: string;
  mastered: number;
  developing: number;
  notYetMastered: number;
  total: number;
  averageAccuracyPercent: number;
}

export interface DailyActivityInput {
  dateIso: string; // YYYY-MM-DD (UTC)
  learnUnitsCompleted: number;
  practiceItemsCompleted: number;
}

export interface EvidenceDailyStatInput {
  dateIso: string; // YYYY-MM-DD (UTC)
  total: number;
  correct: number;
}

export interface MasteryTransitionInput {
  id: string;
  itemId: string;
  competency: CompetencyType;
  fromStatus: MasteryStatus;
  toStatus: MasteryStatus;
  reason: string;
  createdAt: Date;
}

export interface MasteryTrendPoint {
  dateIso: string;
  shortLabelId: string;
  activityCount: number;
  accuracyPercent: number | null;
  promotions: number;
  regressions: number;
}

export interface MasteryTrendSeries {
  points: MasteryTrendPoint[];
  totalPromotions: number;
  totalRegressions: number;
  totalActivities: number;
}

export interface ConsistencyDayCell {
  dateIso: string;
  labelId: string;
  learnUnitsCompleted: number;
  practiceItemsCompleted: number;
  totalPoints: number;
  intensity: 0 | 1 | 2 | 3 | 4;
}

export interface ConsistencyCalendarData {
  weeks: ConsistencyDayCell[][];
  totalActiveDays: number;
  activeDaysLast30: number;
  totalLearnUnits: number;
  totalPracticeItems: number;
  lastActiveLabelId: string;
}

export interface ErrorPatternInput {
  id: string;
  itemId: string;
  competency: CompetencyType;
  errorType: string;
  confusedWithItemId: string | null;
  totalOccurrences: number;
  recentOccurrences: number;
  resolvedStreak: number;
  status: ErrorPatternStatus;
  lastSeenAt: Date;
}

export interface HistoryErrorItem {
  id: string;
  itemId: string;
  displayText: string;
  romaji: string;
  competency: CompetencyType;
  competencyLabel: string;
  status: ErrorPatternStatus;
  statusLabel: string;
  errorTypeLabel: string;
  confusedWithLabel: string | null;
  totalOccurrences: number;
  recentOccurrences: number;
  resolvedStreak: number;
  trendSummaryId: string;
  lastSeenLabel: string;
  practiceHref: string;
}

export interface HistoryTransitionItem {
  id: string;
  itemId: string;
  displayText: string;
  romaji: string;
  competency: CompetencyType;
  competencyLabel: string;
  fromStatus: MasteryStatus;
  toStatus: MasteryStatus;
  fromLabel: string;
  toLabel: string;
  direction: "up" | "down";
  reason: string;
  createdAtLabel: string;
  practiceHref: string;
}

export interface HistorySummary {
  errors: HistoryErrorItem[];
  transitions: HistoryTransitionItem[];
  counts: {
    recurringCount: number;
    improvingCount: number;
    resolvedCount: number;
    incidentalCount: number;
    promotionsCount: number;
    regressionsCount: number;
  };
}

const COMPETENCY_ORDER: readonly CompetencyType[] = [
  "visual_recognition",
  "sound_recognition",
  "recall",
  "handwriting",
  "reading",
  "listening",
];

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

const STATUS_RANK: Record<MasteryStatus, number> = {
  not_yet_mastered: 0,
  developing: 1,
  mastered: 2,
};

const ERROR_STATUS_LABELS: Record<ErrorPatternStatus, string> = {
  recurring: "Berulang",
  improving: "Membaik",
  resolved: "Teratasi",
  incidental: "Sesekali",
};

const ERROR_TYPE_LABELS: Record<string, string> = {
  confusion_pair: "Tertukar dengan karakter/kata lain",
  stroke_order: "Urutan goresan belum tepat",
  stroke_direction: "Arah goresan berlawanan",
  stroke_count: "Jumlah goresan belum sesuai",
  shape_proportion: "Bentuk dan proporsi perlu dirapikan",
  wrong_answer: "Jawaban masih keliru",
};

const MONTH_SHORT_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
] as const;

export function toUtcDateIso(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatShortDateId(date: Date): string {
  return `${date.getUTCDate()} ${MONTH_SHORT_ID[date.getUTCMonth()]}`;
}

function formatRelativeDateId(target: Date, now: Date): string {
  const todayUtc = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
  );
  const targetUtc = Date.UTC(
    target.getUTCFullYear(),
    target.getUTCMonth(),
    target.getUTCDate(),
  );
  const diffDays = Math.round((todayUtc - targetUtc) / 86_400_000);

  if (diffDays <= 0) return "Hari ini";
  if (diffDays === 1) return "Kemarin";
  if (diffDays < 30) return `${diffDays} hari lalu`;
  return formatShortDateId(target);
}

function buildPracticeHref(
  itemId: string,
  competency: CompetencyType,
  modeHint: "copying" | "free_recall" = "copying",
): string {
  if (competency === "handwriting") {
    return `/latihan/sesi?ability=handwriting&item=${itemId}&mode=${modeHint}`;
  }
  if (competency === "recall") {
    return `/latihan/sesi?ability=recall&item=${itemId}`;
  }
  if (competency === "reading") {
    return `/latihan/sesi?ability=reading&item=${itemId}`;
  }
  if (competency === "listening") {
    return `/latihan/sesi?ability=listening&item=${itemId}`;
  }
  return `/latihan/sesi?ability=recognition&item=${itemId}`;
}

function materialShortLabel(materialId: MaterialId): string {
  if (materialId === "hiragana") return "Hiragana";
  if (materialId === "katakana") return "Katakana";
  return "Kosakata";
}

export function buildCurriculumProgressSummary(
  completedUnitIds: readonly string[],
): MaterialProgressSummary[] {
  const completedSet = new Set(completedUnitIds);

  return MATERIALS.map((material) => {
    const units = getUnitsByMaterial(material.id);
    const chapters = getChaptersByMaterial(material.id);
    const completedUnitsCount = units.filter((u) =>
      completedSet.has(u.id),
    ).length;
    const totalUnitsCount = units.length;
    const percent =
      totalUnitsCount > 0
        ? Math.round((completedUnitsCount / totalUnitsCount) * 100)
        : 0;
    const status: MaterialProgressSummary["status"] =
      completedUnitsCount === 0
        ? "not_started"
        : completedUnitsCount >= totalUnitsCount
          ? "completed"
          : "in_progress";

    const nextUnlocked = units.find(
      (u) =>
        !completedSet.has(u.id) &&
        u.prerequisiteUnitIds.every((id) => completedSet.has(id)),
    );
    const firstIncomplete =
      nextUnlocked ?? units.find((u) => !completedSet.has(u.id)) ?? null;

    const nextUnit = firstIncomplete
      ? {
          id: firstIncomplete.id,
          order: firstIncomplete.order,
          title: firstIncomplete.title,
          isUnlocked: firstIncomplete.prerequisiteUnitIds.every((id) =>
            completedSet.has(id),
          ),
          missingPrereqLabels: firstIncomplete.prerequisiteUnitIds
            .filter((id) => !completedSet.has(id))
            .map((id) => {
              const req = getUnitById(id);
              return req
                ? `${materialShortLabel(req.materialId)} Unit ${req.order}`
                : id;
            }),
        }
      : null;

    const chapterMilestones: ChapterMilestoneItem[] = chapters.map(
      (chapter) => {
        const chapterUnits = getUnitsByChapter(chapter.id);
        const done = chapterUnits.filter((u) => completedSet.has(u.id)).length;
        const total = chapterUnits.length;
        return {
          id: chapter.id,
          order: chapter.order,
          title: chapter.title,
          completedCount: done,
          totalCount: total,
          status:
            done === 0
              ? "upcoming"
              : done >= total
                ? "completed"
                : "in_progress",
        };
      },
    );

    return {
      materialId: material.id,
      title: material.title,
      japaneseLabel: material.japaneseLabel,
      completedUnitsCount,
      totalUnitsCount,
      percent,
      status,
      nextUnit,
      chapterMilestones,
    };
  });
}

export function buildCompetencyBreakdown(
  states: readonly CompetencyStateSummaryInput[],
): CompetencyBreakdownItem[] {
  const buckets = new Map<
    CompetencyType,
    {
      mastered: number;
      developing: number;
      notYetMastered: number;
      accuracySum: number;
    }
  >();

  for (const competency of COMPETENCY_ORDER) {
    buckets.set(competency, {
      mastered: 0,
      developing: 0,
      notYetMastered: 0,
      accuracySum: 0,
    });
  }

  for (const state of states) {
    const bucket = buckets.get(state.competency);
    if (!bucket) continue;
    if (state.masteryStatus === "mastered") bucket.mastered += 1;
    else if (state.masteryStatus === "developing") bucket.developing += 1;
    else bucket.notYetMastered += 1;
    bucket.accuracySum += Math.min(1, Math.max(0, state.accuracyScore));
  }

  return COMPETENCY_ORDER.map((competency) => {
    const bucket = buckets.get(competency)!;
    const total = bucket.mastered + bucket.developing + bucket.notYetMastered;
    return {
      competency,
      labelId: COMPETENCY_LABELS[competency],
      mastered: bucket.mastered,
      developing: bucket.developing,
      notYetMastered: bucket.notYetMastered,
      total,
      averageAccuracyPercent:
        total > 0 ? Math.round((bucket.accuracySum / total) * 100) : 0,
    };
  });
}

export function buildMasteryTrendSeries(params: {
  dailyActivities: readonly DailyActivityInput[];
  evidenceDailyStats: readonly EvidenceDailyStatInput[];
  transitions: readonly Pick<
    MasteryTransitionInput,
    "fromStatus" | "toStatus" | "createdAt"
  >[];
  now?: Date;
  days?: number;
}): MasteryTrendSeries {
  const now = params.now ?? new Date();
  const days = Math.max(7, params.days ?? 14);
  const todayUtc = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
  );

  const activityByDate = new Map<string, number>();
  for (const row of params.dailyActivities) {
    activityByDate.set(
      row.dateIso,
      row.learnUnitsCompleted + row.practiceItemsCompleted,
    );
  }

  const evidenceByDate = new Map<string, { total: number; correct: number }>();
  for (const row of params.evidenceDailyStats) {
    evidenceByDate.set(row.dateIso, { total: row.total, correct: row.correct });
  }

  const promotionsByDate = new Map<string, number>();
  const regressionsByDate = new Map<string, number>();
  for (const tr of params.transitions) {
    const dateIso = toUtcDateIso(tr.createdAt);
    if (STATUS_RANK[tr.toStatus] > STATUS_RANK[tr.fromStatus]) {
      promotionsByDate.set(dateIso, (promotionsByDate.get(dateIso) ?? 0) + 1);
    } else if (STATUS_RANK[tr.toStatus] < STATUS_RANK[tr.fromStatus]) {
      regressionsByDate.set(dateIso, (regressionsByDate.get(dateIso) ?? 0) + 1);
    }
  }

  const points: MasteryTrendPoint[] = [];
  let totalPromotions = 0;
  let totalRegressions = 0;
  let totalActivities = 0;

  for (let i = days - 1; i >= 0; i--) {
    const date = new Date(todayUtc - i * 86_400_000);
    const dateIso = toUtcDateIso(date);
    const activityCount = activityByDate.get(dateIso) ?? 0;
    const ev = evidenceByDate.get(dateIso);
    const accuracyPercent =
      ev && ev.total > 0 ? Math.round((ev.correct / ev.total) * 100) : null;
    const promotions = promotionsByDate.get(dateIso) ?? 0;
    const regressions = regressionsByDate.get(dateIso) ?? 0;

    totalPromotions += promotions;
    totalRegressions += regressions;
    totalActivities += activityCount;

    points.push({
      dateIso,
      shortLabelId: formatShortDateId(date),
      activityCount,
      accuracyPercent,
      promotions,
      regressions,
    });
  }

  return {
    points,
    totalPromotions,
    totalRegressions,
    totalActivities,
  };
}

function computeIntensity(points: number): 0 | 1 | 2 | 3 | 4 {
  if (points <= 0) return 0;
  if (points <= 3) return 1;
  if (points <= 8) return 2;
  if (points <= 15) return 3;
  return 4;
}

export function buildConsistencyCalendar(
  dailyActivities: readonly DailyActivityInput[],
  now: Date = new Date(),
  weeks = 12,
): ConsistencyCalendarData {
  const totalDays = weeks * 7;
  const todayUtc = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
  );

  const byDate = new Map<string, DailyActivityInput>();
  for (const row of dailyActivities) {
    byDate.set(row.dateIso, row);
  }

  const flatCells: ConsistencyDayCell[] = [];
  let totalActiveDays = 0;
  let activeDaysLast30 = 0;
  let totalLearnUnits = 0;
  let totalPracticeItems = 0;
  let latestActiveDate: Date | null = null;

  for (const row of dailyActivities) {
    const isActive =
      row.learnUnitsCompleted > 0 || row.practiceItemsCompleted > 0;
    if (isActive) {
      totalActiveDays += 1;
      totalLearnUnits += row.learnUnitsCompleted;
      totalPracticeItems += row.practiceItemsCompleted;
      const parsed = new Date(`${row.dateIso}T00:00:00Z`);
      if (!latestActiveDate || parsed > latestActiveDate) {
        latestActiveDate = parsed;
      }
      const diffDays = Math.round(
        (todayUtc - parsed.getTime()) / 86_400_000,
      );
      if (diffDays >= 0 && diffDays < 30) {
        activeDaysLast30 += 1;
      }
    }
  }

  for (let i = totalDays - 1; i >= 0; i--) {
    const date = new Date(todayUtc - i * 86_400_000);
    const dateIso = toUtcDateIso(date);
    const row = byDate.get(dateIso);
    const learnUnits = row?.learnUnitsCompleted ?? 0;
    const practiceItems = row?.practiceItemsCompleted ?? 0;
    const totalPoints = learnUnits * 5 + practiceItems;

    flatCells.push({
      dateIso,
      labelId: formatShortDateId(date),
      learnUnitsCompleted: learnUnits,
      practiceItemsCompleted: practiceItems,
      totalPoints,
      intensity: computeIntensity(totalPoints),
    });
  }

  const weekColumns: ConsistencyDayCell[][] = [];
  for (let w = 0; w < weeks; w++) {
    weekColumns.push(flatCells.slice(w * 7, w * 7 + 7));
  }

  return {
    weeks: weekColumns,
    totalActiveDays,
    activeDaysLast30,
    totalLearnUnits,
    totalPracticeItems,
    lastActiveLabelId: latestActiveDate
      ? formatRelativeDateId(latestActiveDate, now)
      : "Belum ada aktivitas",
  };
}

function formatErrorTrendSummary(pattern: ErrorPatternInput): string {
  if (pattern.status === "resolved") {
    return `Sudah berhasil benar ${pattern.resolvedStreak} kali berturut-turut setelah kekeliruan sebelumnya.`;
  }
  if (pattern.status === "improving") {
    return `Tren membaik (${pattern.resolvedStreak} kali benar berturut-turut). Teruskan sedikit lagi agar tuntas.`;
  }
  if (pattern.status === "recurring") {
    return `Tercatat ${pattern.totalOccurrences} kali. Disarankan latihan terarah singkat untuk memutus kebiasaan keliru.`;
  }
  return "Baru terjadi sekali. Pantau saja bila muncul kembali.";
}

export function buildHistorySummary(params: {
  errorPatterns: readonly ErrorPatternInput[];
  transitions: readonly MasteryTransitionInput[];
  now?: Date;
}): HistorySummary {
  const now = params.now ?? new Date();
  let recurringCount = 0;
  let improvingCount = 0;
  let resolvedCount = 0;
  let incidentalCount = 0;

  const statusOrder: Record<ErrorPatternStatus, number> = {
    recurring: 0,
    improving: 1,
    incidental: 2,
    resolved: 3,
  };

  const errors: HistoryErrorItem[] = params.errorPatterns
    .map((pattern) => {
      if (pattern.status === "recurring") recurringCount += 1;
      else if (pattern.status === "improving") improvingCount += 1;
      else if (pattern.status === "resolved") resolvedCount += 1;
      else incidentalCount += 1;

      const item = getLearningItemById(pattern.itemId);
      const confused = pattern.confusedWithItemId
        ? getLearningItemById(pattern.confusedWithItemId)
        : undefined;

      return {
        id: pattern.id,
        itemId: pattern.itemId,
        displayText: item?.displayText ?? pattern.itemId,
        romaji: item?.romaji ?? "",
        competency: pattern.competency,
        competencyLabel: COMPETENCY_LABELS[pattern.competency],
        status: pattern.status,
        statusLabel: ERROR_STATUS_LABELS[pattern.status],
        errorTypeLabel:
          ERROR_TYPE_LABELS[pattern.errorType] ?? "Kekeliruan latihan",
        confusedWithLabel: confused
          ? `${confused.displayText} (${confused.romaji})`
          : null,
        totalOccurrences: pattern.totalOccurrences,
        recentOccurrences: pattern.recentOccurrences,
        resolvedStreak: pattern.resolvedStreak,
        trendSummaryId: formatErrorTrendSummary(pattern),
        lastSeenLabel: formatRelativeDateId(pattern.lastSeenAt, now),
        practiceHref: buildPracticeHref(
          pattern.itemId,
          pattern.competency,
          "copying",
        ),
      };
    })
    .sort((a, b) => {
      const statusDiff = statusOrder[a.status] - statusOrder[b.status];
      if (statusDiff !== 0) return statusDiff;
      return b.recentOccurrences - a.recentOccurrences;
    });

  let promotionsCount = 0;
  let regressionsCount = 0;

  const transitions: HistoryTransitionItem[] = params.transitions.map((tr) => {
    const item = getLearningItemById(tr.itemId);
    const direction: "up" | "down" =
      STATUS_RANK[tr.toStatus] >= STATUS_RANK[tr.fromStatus] ? "up" : "down";
    if (direction === "up") promotionsCount += 1;
    else regressionsCount += 1;

    return {
      id: tr.id,
      itemId: tr.itemId,
      displayText: item?.displayText ?? tr.itemId,
      romaji: item?.romaji ?? "",
      competency: tr.competency,
      competencyLabel: COMPETENCY_LABELS[tr.competency],
      fromStatus: tr.fromStatus,
      toStatus: tr.toStatus,
      fromLabel: STATUS_LABELS[tr.fromStatus],
      toLabel: STATUS_LABELS[tr.toStatus],
      direction,
      reason: tr.reason,
      createdAtLabel: formatRelativeDateId(tr.createdAt, now),
      practiceHref: buildPracticeHref(
        tr.itemId,
        tr.competency,
        tr.toStatus === "not_yet_mastered" ? "copying" : "free_recall",
      ),
    };
  });

  return {
    errors,
    transitions,
    counts: {
      recurringCount,
      improvingCount,
      resolvedCount,
      incidentalCount,
      promotionsCount,
      regressionsCount,
    },
  };
}

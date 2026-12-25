export type CompetencyType =
  | "visual_recognition"
  | "sound_recognition"
  | "recall"
  | "handwriting"
  | "reading"
  | "listening";

export type SupportLevel = "none" | "hint" | "romaji" | "tracing" | "copying";

export type MasteryEvidenceInput = {
  isCorrect: boolean;
  supportLevel: SupportLevel;
  confusedWithItemId?: string | null;
  itemId: string;
  competency: CompetencyType;
};

export interface MasteryEvaluationContext {
  distinctActivityTypesCount?: number;
  hasRecurringError?: boolean;
}

export interface CompetencyMasteryCriteria {
  minAttempts: number;
  minAccuracy: number;
  minIndependence: number;
  minStreak: number;
  minTransfer: number;
}

export const MASTERY_CRITERIA_BY_COMPETENCY: Record<
  CompetencyType,
  CompetencyMasteryCriteria
> = {
  visual_recognition: {
    minAttempts: 5,
    minAccuracy: 0.85,
    minIndependence: 0.8,
    minStreak: 3,
    minTransfer: 0.25,
  },
  sound_recognition: {
    minAttempts: 5,
    minAccuracy: 0.85,
    minIndependence: 0.8,
    minStreak: 3,
    minTransfer: 0.25,
  },
  recall: {
    minAttempts: 5,
    minAccuracy: 0.85,
    minIndependence: 0.8,
    minStreak: 3,
    minTransfer: 0.25,
  },
  handwriting: {
    minAttempts: 5,
    minAccuracy: 0.82,
    minIndependence: 0.85,
    minStreak: 3,
    minTransfer: 0,
  },
  reading: {
    minAttempts: 5,
    minAccuracy: 0.85,
    minIndependence: 0.8,
    minStreak: 3,
    minTransfer: 0.25,
  },
  listening: {
    minAttempts: 5,
    minAccuracy: 0.85,
    minIndependence: 0.8,
    minStreak: 3,
    minTransfer: 0.25,
  },
};

export type MasteryStatus = "not_yet_mastered" | "developing" | "mastered";

export type RomajiStage =
  | "newly_introduced"
  | "familiarization"
  | "provisional"
  | "independent"
  | "maintenance";

export type ErrorPatternStatus =
  | "incidental"
  | "recurring"
  | "improving"
  | "resolved";

export interface ExistingCompetencyState {
  itemId: string;
  itemType: "kana" | "vocab";
  competency: CompetencyType;
  masteryStatus: MasteryStatus;
  romajiStage: RomajiStage;
  accuracyScore: number;
  consistencyScore: number;
  independenceScore: number;
  retentionScore: number;
  transferScore: number;
  stabilityDays: number;
  totalAttempts: number;
  consecutiveCorrect: number;
  nextReviewAt: Date | null;
  lastPracticedAt: Date | null;
}

export interface EvaluatedCompetencyResult {
  nextState: Omit<
    ExistingCompetencyState,
    "itemId" | "itemType" | "competency"
  >;
  transition: {
    fromStatus: MasteryStatus;
    toStatus: MasteryStatus;
    reason: string;
  } | null;
}

export interface ErrorPatternDelta {
  id: string;
  itemId: string;
  competency: CompetencyType;
  errorType:
    | "confusion_pair"
    | "wrong_answer"
    | "stroke_order"
    | "stroke_direction"
    | "stroke_count"
    | "shape_proportion";
  confusedWithItemId: string | null;
  occurrencesToAdd: number;
}

export interface CorrectPatternSignal {
  itemId: string;
  competency: CompetencyType;
  correctCount: number;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function clamp01(value: number): number {
  if (value < 0) return 0;
  if (value > 1) return 1;
  return Number(value.toFixed(4));
}

export function evaluateCompetencyUpdate(
  current: ExistingCompetencyState | null,
  evidences: readonly MasteryEvidenceInput[],
  now: Date,
  context?: MasteryEvaluationContext,
): EvaluatedCompetencyResult {
  const fromStatus: MasteryStatus =
    current?.masteryStatus ?? "not_yet_mastered";

  // PRD §7.3A: Tracing is exposure only — never mastery evidence.
  const countedEvidences = evidences.filter(
    (ev) => ev.supportLevel !== "tracing",
  );

  if (countedEvidences.length === 0) {
    return {
      nextState: {
        masteryStatus: fromStatus,
        romajiStage: current?.romajiStage ?? "newly_introduced",
        accuracyScore: current?.accuracyScore ?? 0,
        consistencyScore: current?.consistencyScore ?? 0,
        independenceScore: current?.independenceScore ?? 0,
        retentionScore: current?.retentionScore ?? 0,
        transferScore: current?.transferScore ?? 0,
        stabilityDays: current?.stabilityDays ?? 1,
        totalAttempts: current?.totalAttempts ?? 0,
        consecutiveCorrect: current?.consecutiveCorrect ?? 0,
        nextReviewAt: current?.nextReviewAt ?? now,
        lastPracticedAt: current?.lastPracticedAt ?? now,
      },
      transition: null,
    };
  }

  const targetCompetency: CompetencyType =
    current?.competency ?? countedEvidences[0].competency;
  const criteria = MASTERY_CRITERIA_BY_COMPETENCY[targetCompetency];

  const prevAttempts = current?.totalAttempts ?? 0;
  const prevAccuracy = current?.accuracyScore ?? 0;
  const prevIndependence = current?.independenceScore ?? 0;
  const prevRetention = current?.retentionScore ?? 0;
  const prevTransfer = current?.transferScore ?? 0;
  const prevStability = current?.stabilityDays ?? 1;

  const sessionAttempts = countedEvidences.length;
  const sessionCorrect = countedEvidences.filter((ev) => ev.isCorrect).length;
  const sessionIndependentCorrect = countedEvidences.filter(
    (ev) => ev.isCorrect && ev.supportLevel === "none",
  ).length;

  let consecutiveCorrect = current?.consecutiveCorrect ?? 0;
  for (const ev of countedEvidences) {
    if (ev.isCorrect) {
      consecutiveCorrect += 1;
    } else {
      consecutiveCorrect = 0;
    }
  }

  const sessionAccuracy = sessionCorrect / sessionAttempts;
  const sessionIndependence = sessionIndependentCorrect / sessionAttempts;

  const prevWeight = Math.min(prevAttempts, 6);
  const accuracyScore = clamp01(
    (prevAccuracy * prevWeight + sessionAccuracy * sessionAttempts) /
      (prevWeight + sessionAttempts),
  );
  const independenceScore = clamp01(
    (prevIndependence * prevWeight + sessionIndependence * sessionAttempts) /
      (prevWeight + sessionAttempts),
  );

  const rawConsistency =
    Math.min(1, consecutiveCorrect / 4) * 0.5 + accuracyScore * 0.5;
  const consistencyScore = clamp01(
    sessionCorrect < sessionAttempts ? rawConsistency * 0.9 : rawConsistency,
  );

  const gapMs = current?.lastPracticedAt
    ? now.getTime() - current.lastPracticedAt.getTime()
    : 0;
  const hasRetentionGap = gapMs >= MS_PER_DAY;
  const hasLongRetentionGap = gapMs >= MS_PER_DAY * 3;

  let retentionScore = prevRetention;
  if (hasRetentionGap) {
    if (sessionCorrect > 0) {
      const gainFactor = hasLongRetentionGap ? 0.45 : 0.35;
      retentionScore = clamp01(prevRetention + gainFactor * sessionAccuracy);
    } else {
      retentionScore = clamp01(prevRetention - 0.25);
    }
  }

  let transferScore = prevTransfer;
  if (typeof context?.distinctActivityTypesCount === "number") {
    const activityBreadth = Math.max(0, context.distinctActivityTypesCount - 1) * 0.4;
    const sessionBonus = prevAttempts > 0 && sessionAccuracy >= 0.7 ? 0.25 : 0;
    transferScore = clamp01(Math.max(prevTransfer, activityBreadth + sessionBonus));
  } else if (prevAttempts > 0 && sessionAccuracy >= 0.7) {
    transferScore = clamp01(prevTransfer + 0.25);
  }

  const totalAttempts = prevAttempts + sessionAttempts;
  const hasRecurringError = Boolean(context?.hasRecurringError);

  // Determine next mastery status (PRD §6.4 & §9.1–§9.4)
  let masteryStatus: MasteryStatus = fromStatus;
  let reason = "";

  const qualifiesForMastered =
    !hasRecurringError &&
    totalAttempts >= criteria.minAttempts &&
    accuracyScore >= criteria.minAccuracy &&
    independenceScore >= criteria.minIndependence &&
    consecutiveCorrect >= criteria.minStreak &&
    (hasRetentionGap || retentionScore >= 0.5) &&
    transferScore >= criteria.minTransfer;

  if (fromStatus === "mastered") {
    if (
      hasRecurringError ||
      accuracyScore < 0.7 ||
      (sessionCorrect === 0 && sessionAttempts > 0)
    ) {
      masteryStatus = "developing";
      reason = hasRecurringError
        ? "Muncul kesalahan berulang sehingga status diturunkan sementara untuk penguatan ulang."
        : "Performa retensi menurun sehingga status diturunkan sementara untuk penguatan ulang.";
    }
  } else if (qualifiesForMastered) {
    masteryStatus = "mastered";
    reason =
      "Menunjukkan akurasi, konsistensi, kemandirian, dan retensi lintas jeda waktu yang kuat.";
  } else if (fromStatus === "developing") {
    if (accuracyScore < 0.45 && consecutiveCorrect === 0) {
      masteryStatus = "not_yet_mastered";
      reason =
        "Masih banyak kekeliruan sehingga kembali membutuhkan penguatan dasar.";
    }
  } else if (totalAttempts >= 2 && accuracyScore >= 0.65 && sessionCorrect > 0) {
    masteryStatus = "developing";
    reason =
      "Mulai menunjukkan pengenalan yang baik; diperlukan retensi lintas hari untuk mencapai Dikuasai.";
  }

  // Progressive romaji disclosure stage (PRD §8.1)
  let romajiStage: RomajiStage = "newly_introduced";
  if (masteryStatus === "mastered") {
    romajiStage = "independent";
  } else if (
    (fromStatus === "mastered" && masteryStatus === "developing") ||
    hasRecurringError
  ) {
    romajiStage = "maintenance";
  } else if (
    masteryStatus === "developing" &&
    accuracyScore >= 0.8 &&
    independenceScore >= 0.7
  ) {
    romajiStage = "provisional";
  } else if (totalAttempts >= 2) {
    romajiStage = "familiarization";
  }

  // Adaptive review interval (PRD §11.2)
  let stabilityDays: number;
  if (hasRecurringError) {
    stabilityDays = 1;
  } else if (sessionCorrect < sessionAttempts) {
    stabilityDays = Math.max(1, Number((prevStability * 0.55).toFixed(2)));
  } else if (
    masteryStatus === "mastered" ||
    (accuracyScore >= 0.85 &&
      consecutiveCorrect >= 3 &&
      sessionIndependence >= 0.8)
  ) {
    stabilityDays =
      masteryStatus === "mastered"
        ? Math.min(30, Number((prevStability * 2).toFixed(2)))
        : Math.min(10, Math.max(2, Number((prevStability * 1.6).toFixed(2))));
  } else if (masteryStatus === "developing") {
    stabilityDays = Math.min(
      5,
      Math.max(1, Number((prevStability * 1.05).toFixed(2))),
    );
  } else {
    stabilityDays = 1;
  }

  const nextReviewAt = new Date(now.getTime() + stabilityDays * MS_PER_DAY);

  return {
    nextState: {
      masteryStatus,
      romajiStage,
      accuracyScore,
      consistencyScore,
      independenceScore,
      retentionScore,
      transferScore,
      stabilityDays,
      totalAttempts,
      consecutiveCorrect,
      nextReviewAt,
      lastPracticedAt: now,
    },
    transition:
      masteryStatus !== fromStatus
        ? {
            fromStatus,
            toStatus: masteryStatus,
            reason,
          }
        : null,
  };
}

export function computeNextErrorPatternStatus(
  totalOccurrences: number,
  resolvedStreak: number,
): ErrorPatternStatus {
  if (resolvedStreak >= 4) return "resolved";
  if (resolvedStreak >= 2) return "improving";
  if (totalOccurrences >= 2) return "recurring";
  return "incidental";
}

export function aggregateErrorPatterns(
  evidences: readonly (MasteryEvidenceInput & {
    errorType?: ErrorPatternDelta["errorType"];
  })[],
): {
  errorDeltas: ErrorPatternDelta[];
  correctSignals: CorrectPatternSignal[];
} {
  const errorMap = new Map<string, ErrorPatternDelta>();
  const correctMap = new Map<string, CorrectPatternSignal>();

  for (const ev of evidences) {
    if (ev.supportLevel === "tracing") continue;
    if (!ev.isCorrect) {
      const confused = ev.confusedWithItemId ?? null;
      const errorType: ErrorPatternDelta["errorType"] =
        ev.errorType ?? (confused ? "confusion_pair" : "wrong_answer");
      const id =
        errorType === "confusion_pair"
          ? `${ev.itemId}:${ev.competency}:${confused ?? "general"}`
          : `${ev.itemId}:${ev.competency}:${errorType === "wrong_answer" ? "general" : errorType}`;
      const existing = errorMap.get(id);
      if (existing) {
        existing.occurrencesToAdd += 1;
      } else {
        errorMap.set(id, {
          id,
          itemId: ev.itemId,
          competency: ev.competency,
          errorType,
          confusedWithItemId: confused,
          occurrencesToAdd: 1,
        });
      }
    } else {
      const key = `${ev.itemId}:${ev.competency}`;
      const existing = correctMap.get(key);
      if (existing) {
        existing.correctCount += 1;
      } else {
        correctMap.set(key, {
          itemId: ev.itemId,
          competency: ev.competency,
          correctCount: 1,
        });
      }
    }
  }

  return {
    errorDeltas: Array.from(errorMap.values()),
    correctSignals: Array.from(correctMap.values()),
  };
}

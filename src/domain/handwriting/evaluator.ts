import type {
  HandwritingErrorType,
  HandwritingEvaluation,
  HandwritingMode,
  Point,
  Stroke,
  StrokeDiagnostic,
} from "./types";

const RESAMPLE_COUNT = 32;

function clamp(value: number, min: number, max: number): number {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function strokeLength(stroke: readonly Point[]): number {
  let len = 0;
  for (let i = 1; i < stroke.length; i++) {
    len += distance(stroke[i - 1], stroke[i]);
  }
  return len;
}

export function filterNoiseStrokes(
  strokes: readonly Stroke[],
  minLength = 0.012,
): Stroke[] {
  return strokes
    .filter((stroke) => stroke.length > 0)
    .filter((stroke) => strokeLength(stroke) >= minLength)
    .map((stroke) => stroke.map((pt) => ({ x: pt.x, y: pt.y })));
}

export function resampleStroke(
  stroke: readonly Point[],
  count = RESAMPLE_COUNT,
): Point[] {
  if (stroke.length === 0) return [];
  if (stroke.length === 1) {
    return Array.from({ length: count }, () => ({
      x: stroke[0].x,
      y: stroke[0].y,
    }));
  }

  const totalLength = strokeLength(stroke);
  if (totalLength === 0) {
    return Array.from({ length: count }, () => ({
      x: stroke[0].x,
      y: stroke[0].y,
    }));
  }

  const interval = totalLength / (count - 1);
  const working: Point[] = stroke.map((pt) => ({ x: pt.x, y: pt.y }));
  const resampled: Point[] = [{ ...working[0] }];
  let accumulated = 0;

  for (let i = 1; i < working.length; i++) {
    const prev = working[i - 1];
    const curr = working[i];
    const d = distance(prev, curr);

    if (d > 0 && accumulated + d >= interval) {
      const t = (interval - accumulated) / d;
      const inserted: Point = {
        x: prev.x + t * (curr.x - prev.x),
        y: prev.y + t * (curr.y - prev.y),
      };
      resampled.push(inserted);
      working.splice(i, 0, inserted);
      accumulated = 0;
    } else {
      accumulated += d;
    }
  }

  while (resampled.length < count) {
    resampled.push({ ...stroke[stroke.length - 1] });
  }

  return resampled.slice(0, count);
}

export function normalizeCharacterStrokes(
  strokes: readonly Stroke[],
): Stroke[] {
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const stroke of strokes) {
    for (const pt of stroke) {
      if (pt.x < minX) minX = pt.x;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.y > maxY) maxY = pt.y;
    }
  }

  if (!Number.isFinite(minX)) {
    return strokes.map((s) => [...s]);
  }

  const width = maxX - minX;
  const height = maxY - minY;
  const scale = Math.max(width, height, 0.28);
  const targetSpan = 0.8; // fits cleanly into [0.1..0.9]
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;

  return strokes.map((stroke) =>
    stroke.map((pt) => ({
      x: 0.5 + ((pt.x - centerX) / scale) * targetSpan,
      y: 0.5 + ((pt.y - centerY) / scale) * targetSpan,
    })),
  );
}

function strokeCentroid(stroke: readonly Point[]): Point {
  if (stroke.length === 0) return { x: 0.5, y: 0.5 };
  let sumX = 0;
  let sumY = 0;
  for (const pt of stroke) {
    sumX += pt.x;
    sumY += pt.y;
  }
  return { x: sumX / stroke.length, y: sumY / stroke.length };
}

function cosineSimilarity(
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number | null {
  const magA = Math.hypot(ax, ay);
  const magB = Math.hypot(bx, by);
  if (magA < 0.015 || magB < 0.015) return null;
  return clamp((ax * bx + ay * by) / (magA * magB), -1, 1);
}

export function computeTangentCosine(
  user: readonly Point[],
  ref: readonly Point[],
): number {
  const indices: [number, number][] = [
    [0, 8],
    [8, 16],
    [16, 24],
    [24, user.length - 1],
  ];

  const sims: number[] = [];
  for (const [startIdx, endIdx] of indices) {
    const uStart = user[startIdx];
    const uEnd = user[endIdx];
    const rStart = ref[startIdx];
    const rEnd = ref[endIdx];
    if (!uStart || !uEnd || !rStart || !rEnd) continue;
    const sim = cosineSimilarity(
      uEnd.x - uStart.x,
      uEnd.y - uStart.y,
      rEnd.x - rStart.x,
      rEnd.y - rStart.y,
    );
    if (sim !== null) sims.push(sim);
  }

  // Include overall chord direction when stroke isn't a closed loop
  const chordU = distance(user[0], user[user.length - 1]);
  const chordR = distance(ref[0], ref[ref.length - 1]);
  if (chordR > 0.08 && chordU > 0.05) {
    const sim = cosineSimilarity(
      user[user.length - 1].x - user[0].x,
      user[user.length - 1].y - user[0].y,
      ref[ref.length - 1].x - ref[0].x,
      ref[ref.length - 1].y - ref[0].y,
    );
    if (sim !== null) sims.push(sim);
  }

  if (sims.length === 0) return 1;
  return sims.reduce((acc, value) => acc + value, 0) / sims.length;
}

export function meanPointDistance(
  a: readonly Point[],
  b: readonly Point[],
): number {
  const count = Math.min(a.length, b.length);
  if (count === 0) return 1;
  let sum = 0;
  for (let i = 0; i < count; i++) {
    sum += distance(a[i], b[i]);
  }
  return sum / count;
}

export function reversedPointDistance(
  a: readonly Point[],
  b: readonly Point[],
): number {
  const count = Math.min(a.length, b.length);
  if (count === 0) return 1;
  let sum = 0;
  for (let i = 0; i < count; i++) {
    sum += distance(a[i], b[count - 1 - i]);
  }
  return sum / count;
}

function getModeThresholds(mode: HandwritingMode) {
  if (mode === "tracing") {
    return { maxAvgDist: 0.19, minScore: 65 };
  }
  if (mode === "copying") {
    return { maxAvgDist: 0.25, minScore: 60 };
  }
  return { maxAvgDist: 0.27, minScore: 58 };
}

export interface EvaluateHandwritingParams {
  userStrokes: readonly Stroke[];
  referenceMedians: readonly (readonly [number, number][])[];
  mode: HandwritingMode;
}

export function evaluateHandwriting({
  userStrokes,
  referenceMedians,
  mode,
}: EvaluateHandwritingParams): HandwritingEvaluation {
  const filteredUser = filterNoiseStrokes(userStrokes);
  const expectedCount = referenceMedians.length;
  const actualCount = filteredUser.length;

  if (actualCount === 0) {
    return {
      passed: false,
      overallScore: 0,
      scores: {
        strokeCount: 0,
        strokeOrder: 0,
        direction: 0,
        shape: 0,
        proportion: 0,
      },
      expectedStrokeCount: expectedCount,
      actualStrokeCount: 0,
      errorType: "empty",
      feedbackTitle: "Belum ada goresan yang terdeteksi",
      feedbackDetails: [
        "Silakan gambar karakter di area kanvas terlebih dahulu.",
      ],
      strokeDiagnostics: [],
    };
  }

  if (actualCount !== expectedCount) {
    return {
      passed: false,
      overallScore: Math.max(
        10,
        Math.round(
          (Math.min(actualCount, expectedCount) /
            Math.max(actualCount, expectedCount)) *
            45,
        ),
      ),
      scores: {
        strokeCount: 0,
        strokeOrder: 0,
        direction: 0,
        shape: 0,
        proportion: 0,
      },
      expectedStrokeCount: expectedCount,
      actualStrokeCount: actualCount,
      errorType: "stroke_count",
      feedbackTitle: "Jumlah goresan belum sesuai",
      feedbackDetails: [
        `Anda menulis ${actualCount} goresan, seharusnya ${expectedCount} goresan.`,
        actualCount < expectedCount
          ? "Periksa kembali apakah ada garis atau titik pendek (seperti tenten/maru) yang terlewat."
          : "Coba tulis setiap goresan secara menyambung tanpa memutus garis.",
      ],
      strokeDiagnostics: [],
    };
  }

  const refRaw: Stroke[] = referenceMedians.map((stroke) =>
    stroke.map(([x, y]) => ({ x, y })),
  );

  let userResampled = filteredUser.map((stroke) =>
    resampleStroke(stroke, RESAMPLE_COUNT),
  );
  let refResampled = refRaw.map((stroke) =>
    resampleStroke(stroke, RESAMPLE_COUNT),
  );

  if (mode !== "tracing") {
    userResampled = normalizeCharacterStrokes(userResampled);
    refResampled = normalizeCharacterStrokes(refResampled);
  }

  // Pairwise cost matrix to detect swapped stroke order
  const costMatrix: number[][] = Array.from({ length: expectedCount }, (_, i) =>
    Array.from({ length: expectedCount }, (_, j) =>
      meanPointDistance(userResampled[i], refResampled[j]),
    ),
  );

  const swappedWith = new Map<number, number>();
  const swapPairs: [number, number][] = [];

  for (let i = 0; i < expectedCount; i++) {
    for (let j = i + 1; j < expectedCount; j++) {
      const diagCost = costMatrix[i][i] + costMatrix[j][j];
      const swapCost = costMatrix[i][j] + costMatrix[j][i];
      if (swapCost < diagCost * 0.68 && diagCost - swapCost > 0.14) {
        if (!swappedWith.has(i) && !swappedWith.has(j)) {
          swappedWith.set(i, j);
          swappedWith.set(j, i);
          swapPairs.push([i, j]);
        }
      }
    }
  }

  const diagnostics: StrokeDiagnostic[] = [];
  let sumShapeErr = 0;
  let sumDirSim = 0;
  let sumPropScore = 0;
  const reversedIndices: number[] = [];

  for (let i = 0; i < expectedCount; i++) {
    const u = userResampled[i];
    const r = refResampled[i];
    const dFwd = costMatrix[i][i];
    const dRev = reversedPointDistance(u, r);
    const dirSim = computeTangentCosine(u, r);
    const rLen = strokeLength(r);
    const uLen = strokeLength(u);

    const reversed = rLen >= 0.09 && dRev < dFwd * 0.72 && dirSim < 0.15;
    if (reversed) reversedIndices.push(i);

    const cUser = strokeCentroid(u);
    const cRef = strokeCentroid(r);
    const centroidDist = distance(cUser, cRef);
    const lenRatio =
      Math.min(uLen, rLen) / Math.max(uLen, rLen, 0.001);
    const strokePropScore = clamp(
      (1 - centroidDist / 0.45) * 0.65 + lenRatio * 0.35,
      0,
      1,
    );

    sumShapeErr += dFwd;
    sumDirSim += dirSim;
    sumPropScore += strokePropScore;

    const swapped = swappedWith.get(i);
    const strokePassed =
      swapped === undefined &&
      !reversed &&
      dFwd <= getModeThresholds(mode).maxAvgDist * 1.35;

    diagnostics.push({
      strokeIndex: i,
      passed: strokePassed,
      shapeError: Number(dFwd.toFixed(4)),
      directionSimilarity: Number(dirSim.toFixed(4)),
      reversed,
      swappedWith: swapped,
    });
  }

  const avgShapeErr = sumShapeErr / expectedCount;
  const avgDirSim = sumDirSim / expectedCount;
  const avgPropScore = sumPropScore / expectedCount;

  const strokeCountScore = 100;
  const strokeOrderScore = Math.round(
    clamp(1 - (swapPairs.length * 2) / expectedCount, 0, 1) * 100,
  );
  const directionScore = Math.round(
    clamp((avgDirSim + 1) / 2, 0, 1) *
      (reversedIndices.length > 0 ? 0.55 : 1) *
      100,
  );
  const shapeScore = Math.round(clamp(1 - avgShapeErr / 0.42, 0, 1) * 100);
  const proportionScore = Math.round(avgPropScore * 100);

  const overallScore = Math.round(
    strokeCountScore * 0.15 +
      strokeOrderScore * 0.25 +
      directionScore * 0.2 +
      shapeScore * 0.25 +
      proportionScore * 0.15,
  );

  const thresholds = getModeThresholds(mode);
  const hasOrderError = swapPairs.length > 0;
  const hasDirectionError = reversedIndices.length > 0;
  const shapeOk =
    avgShapeErr <= thresholds.maxAvgDist && overallScore >= thresholds.minScore;

  let errorType: HandwritingErrorType = "none";
  let feedbackTitle = "Bagus! Tulisan terbaca dengan baik";
  const feedbackDetails: string[] = [];

  if (hasOrderError) {
    errorType = "stroke_order";
    feedbackTitle = "Urutan goresan tampak tertukar";
    for (const [i, j] of swapPairs) {
      feedbackDetails.push(
        `Urutan goresan ke-${i + 1} dan ke-${j + 1} tampak tertukar.`,
      );
    }
    feedbackDetails.push("Ikuti urutan goresan standar agar bentuk lebih konsisten.");
  } else if (hasDirectionError) {
    errorType = "stroke_direction";
    feedbackTitle = "Arah goresan perlu diperbaiki";
    feedbackDetails.push(
      `Arah goresan ke-${reversedIndices.map((idx) => idx + 1).join(", ")} berlawanan dari arah standar.`,
    );
    feedbackDetails.push(
      "Perhatikan titik awal goresan — biasanya dari kiri ke kanan atau atas ke bawah.",
    );
  } else if (!shapeOk) {
    errorType = "shape_proportion";
    feedbackTitle = "Bentuk atau proporsi masih perlu disesuaikan";
    const worstStroke = [...diagnostics].sort(
      (a, b) => b.shapeError - a.shapeError,
    )[0];
    if (worstStroke) {
      feedbackDetails.push(
        `Goresan ke-${worstStroke.strokeIndex + 1} cukup jauh dari bentuk referensi.`,
      );
    }
    feedbackDetails.push(
      "Tidak perlu sempurna seperti kaligrafi — cukup jaga proporsi dan keterbacaan tiap goresan.",
    );
  } else {
    feedbackDetails.push(
      "Urutan, arah, dan keterbacaan karakter sudah memenuhi standar latihan.",
    );
  }

  return {
    passed: !hasOrderError && !hasDirectionError && shapeOk,
    overallScore,
    scores: {
      strokeCount: strokeCountScore,
      strokeOrder: strokeOrderScore,
      direction: directionScore,
      shape: shapeScore,
      proportion: proportionScore,
    },
    expectedStrokeCount: expectedCount,
    actualStrokeCount: actualCount,
    errorType,
    feedbackTitle,
    feedbackDetails,
    strokeDiagnostics: diagnostics,
  };
}

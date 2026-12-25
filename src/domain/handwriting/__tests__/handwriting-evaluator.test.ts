import { describe, expect, it } from "vitest";
import { HIRAGANA_ITEMS } from "@/content/hiragana/items";
import { getKanaStrokeData } from "@/content/strokes";
import { evaluateHandwriting } from "@/domain/handwriting/evaluator";
import type { Stroke } from "@/domain/handwriting/types";

function toUserStrokes(
  medians: [number, number][][],
  transform: (x: number, y: number) => { x: number; y: number } = (x, y) => ({
    x,
    y,
  }),
): Stroke[] {
  return medians.map((stroke) => stroke.map(([x, y]) => transform(x, y)));
}

describe("Mesin Evaluasi Handwriting (Rule-based)", () => {
  it("menyediakan data stroke valid dan ternormalisasi untuk seluruh 105 karakter Hiragana", () => {
    for (const item of HIRAGANA_ITEMS) {
      const data = getKanaStrokeData(item.char);
      expect(data, `Data stroke hilang untuk ${item.char}`).not.toBeNull();
      expect(
        data!.medians.length,
        `Jumlah stroke ${item.char} tidak cocok`,
      ).toBe(item.strokeCount);
      for (const stroke of data!.medians) {
        expect(stroke.length).toBeGreaterThanOrEqual(2);
        for (const [x, y] of stroke) {
          expect(Number.isFinite(x)).toBe(true);
          expect(Number.isFinite(y)).toBe(true);
        }
      }
    }
  });

  it("memastikan orientasi vertikal AnimCJK sudah tegak (y=0 di atas)", () => {
    const aData = getKanaStrokeData("あ")!;
    // Stroke 1 horizontal near upper half
    expect(aData.medians[0][0][1]).toBeLessThan(0.45);
    // Stroke 2 vertical going downward
    const s2 = aData.medians[1];
    expect(s2[s2.length - 1][1]).toBeGreaterThan(s2[0][1]);
  });

  it("meluluskan tulisan yang wajar (dengan sedikit pergeseran & skala) pada ketiga mode", () => {
    const aData = getKanaStrokeData("あ")!;
    const exact = toUserStrokes(aData.medians, (x, y) => ({
      x: x + 0.02,
      y: y - 0.015,
    }));
    const scaled = toUserStrokes(aData.medians, (x, y) => ({
      x: 0.1 + x * 0.72,
      y: 0.12 + y * 0.72,
    }));

    expect(
      evaluateHandwriting({
        userStrokes: exact,
        referenceMedians: aData.medians,
        mode: "tracing",
      }).passed,
    ).toBe(true);

    expect(
      evaluateHandwriting({
        userStrokes: scaled,
        referenceMedians: aData.medians,
        mode: "copying",
      }).passed,
    ).toBe(true);

    expect(
      evaluateHandwriting({
        userStrokes: scaled,
        referenceMedians: aData.medians,
        mode: "free_recall",
      }).passed,
    ).toBe(true);
  });

  it("meluluskan karakter melingkar (の dan る) dengan 1 goresan kontinu", () => {
    for (const ch of ["の", "る"]) {
      const data = getKanaStrokeData(ch)!;
      expect(data.strokeCount).toBe(1);
      const user = toUserStrokes(data.medians);
      const result = evaluateHandwriting({
        userStrokes: user,
        referenceMedians: data.medians,
        mode: "copying",
      });
      expect(result.passed, `${ch} gagal: ${result.feedbackTitle}`).toBe(true);
    }
  });

  it("mendeteksi kesalahan jumlah goresan dan mengabaikan ketukan mikro", () => {
    const iData = getKanaStrokeData("い")!;
    const missing = toUserStrokes(iData.medians).slice(0, 1);
    const resMissing = evaluateHandwriting({
      userStrokes: missing,
      referenceMedians: iData.medians,
      mode: "copying",
    });
    expect(resMissing.passed).toBe(false);
    expect(resMissing.errorType).toBe("stroke_count");

    const withMicroTap = [
      ...toUserStrokes(iData.medians),
      [
        { x: 0.5, y: 0.5 },
        { x: 0.502, y: 0.503 },
      ],
    ];
    expect(
      evaluateHandwriting({
        userStrokes: withMicroTap,
        referenceMedians: iData.medians,
        mode: "copying",
      }).passed,
    ).toBe(true);
  });

  it("mendeteksi urutan goresan yang tertukar pada karakter い", () => {
    const iData = getKanaStrokeData("い")!;
    const swapped = toUserStrokes([iData.medians[1], iData.medians[0]]);
    const result = evaluateHandwriting({
      userStrokes: swapped,
      referenceMedians: iData.medians,
      mode: "copying",
    });

    expect(result.passed).toBe(false);
    expect(result.errorType).toBe("stroke_order");
    expect(result.feedbackDetails[0]).toContain("tertukar");
  });

  it("mendeteksi arah goresan yang terbalik pada karakter い", () => {
    const iData = getKanaStrokeData("い")!;
    const reversed = toUserStrokes([
      [...iData.medians[0]].reverse(),
      iData.medians[1],
    ]);
    const result = evaluateHandwriting({
      userStrokes: reversed,
      referenceMedians: iData.medians,
      mode: "copying",
    });

    expect(result.passed).toBe(false);
    expect(result.errorType).toBe("stroke_direction");
  });

  it("menolak bentuk yang sama sekali tidak sesuai referensi", () => {
    const aData = getKanaStrokeData("あ")!;
    const nonsense: Stroke[] = [
      [
        { x: 0.1, y: 0.9 },
        { x: 0.9, y: 0.9 },
      ],
      [
        { x: 0.1, y: 0.8 },
        { x: 0.9, y: 0.8 },
      ],
      [
        { x: 0.1, y: 0.7 },
        { x: 0.9, y: 0.7 },
      ],
    ];
    const result = evaluateHandwriting({
      userStrokes: nonsense,
      referenceMedians: aData.medians,
      mode: "copying",
    });
    expect(result.passed).toBe(false);
  });
});

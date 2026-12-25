import rawData from "./kana-strokes.json";

interface RawStrokeEntry {
  strokes: string[];
  strokeGroups?: string[][];
  medians: [number, number][][];
}

interface RawStrokeDataset {
  meta: {
    source: string;
    yFlipped: boolean;
    count: number;
  };
  chars: Record<string, RawStrokeEntry>;
}

const dataset = rawData as unknown as RawStrokeDataset;

export interface StrokeLayer {
  strokes: string[];
  strokeGroups: string[][];
  transform: string;
  strokeOffset: number;
}

export interface KanaStrokeData {
  char: string;
  strokeCount: number;
  medians: [number, number][][];
  svgLayers: StrokeLayer[];
  yFlipped: boolean;
}

const Y_FLIPPED = dataset.meta.yFlipped;

function baseTransform(): string {
  return Y_FLIPPED ? "translate(0, 900) scale(1, -1)" : "";
}

function buildScaledLayer(
  entry: RawStrokeEntry,
  scaleX: number,
  scaleY: number,
  offsetX: number,
  offsetY: number,
  strokeOffset: number,
): { layer: StrokeLayer; medians: [number, number][][] } {
  const tx = offsetX * 1024;
  const ty = offsetY * 1024;
  const transform = Y_FLIPPED
    ? `translate(${tx.toFixed(1)}, ${ty.toFixed(1)}) scale(${scaleX.toFixed(3)}, ${scaleY.toFixed(3)}) translate(0, 900) scale(1, -1)`
    : `translate(${tx.toFixed(1)}, ${ty.toFixed(1)}) scale(${scaleX.toFixed(3)}, ${scaleY.toFixed(3)})`;

  const strokeGroups =
    entry.strokeGroups ?? entry.strokes.map((path) => [path]);

  const medians = entry.medians.map((stroke) =>
    stroke.map(([x, y]): [number, number] => [
      Number((offsetX + x * scaleX).toFixed(3)),
      Number((offsetY + y * scaleY).toFixed(3)),
    ]),
  );

  return {
    layer: {
      strokes: entry.strokes,
      strokeGroups,
      transform,
      strokeOffset,
    },
    medians,
  };
}

export function getKanaStrokeData(char: string): KanaStrokeData | null {
  const direct = dataset.chars[char];
  if (direct) {
    const strokeGroups =
      direct.strokeGroups ?? direct.strokes.map((path) => [path]);
    return {
      char,
      strokeCount: direct.medians.length,
      medians: direct.medians,
      svgLayers: [
        {
          strokes: direct.strokes,
          strokeGroups,
          transform: baseTransform(),
          strokeOffset: 0,
        },
      ],
      yFlipped: Y_FLIPPED,
    };
  }

  // Composite 2-character Yōon combination (e.g. きゃ = き + ゃ)
  const parts = Array.from(char);
  if (parts.length === 2) {
    const leftEntry = dataset.chars[parts[0]];
    const rightEntry = dataset.chars[parts[1]];
    if (leftEntry && rightEntry) {
      const left = buildScaledLayer(leftEntry, 0.54, 0.78, 0.02, 0.1, 0);
      const right = buildScaledLayer(
        rightEntry,
        0.46,
        0.64,
        0.51,
        0.24,
        left.medians.length,
      );
      const medians = [...left.medians, ...right.medians];
      return {
        char,
        strokeCount: medians.length,
        medians,
        svgLayers: [left.layer, right.layer],
        yFlipped: Y_FLIPPED,
      };
    }
  }

  return null;
}

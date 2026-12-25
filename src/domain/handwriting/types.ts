export interface Point {
  x: number;
  y: number;
}

export type Stroke = Point[];

export type HandwritingMode = "tracing" | "copying" | "free_recall";

export type HandwritingErrorType =
  | "none"
  | "empty"
  | "stroke_count"
  | "stroke_order"
  | "stroke_direction"
  | "shape_proportion";

export interface StrokeDiagnostic {
  strokeIndex: number;
  passed: boolean;
  shapeError: number;
  directionSimilarity: number;
  reversed: boolean;
  swappedWith?: number;
}

export interface HandwritingEvaluation {
  passed: boolean;
  overallScore: number;
  scores: {
    strokeCount: number;
    strokeOrder: number;
    direction: number;
    shape: number;
    proportion: number;
  };
  expectedStrokeCount: number;
  actualStrokeCount: number;
  errorType: HandwritingErrorType;
  feedbackTitle: string;
  feedbackDetails: string[];
  strokeDiagnostics: StrokeDiagnostic[];
}

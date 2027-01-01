export type ScriptFilter = "mixed" | "hiragana" | "katakana";

export interface ExtensionSettings {
  serverUrl: string;
  enabled: boolean;
  intervalMinutes: number;
  questionCount: number;
  scriptFilter: ScriptFilter;
  excludedDomains: string[];
  snoozedUntil: number | null;
}

export interface StoredAuthState {
  connected: boolean;
  token: string | null;
  bypassed: boolean;
  connectedAt: number | null;
}

export interface PublicAuthState {
  connected: boolean;
  bypassed: boolean;
  connectedAt: number | null;
}

export interface DrillSegment {
  char: string;
  romaji: string;
  kanaItemId: string;
}

export interface DrillItem {
  id: string;
  source: "vocab" | "generated";
  script: "hiragana" | "katakana" | "mixed";
  kana: string;
  displayRomaji: string;
  acceptedAnswers: string[];
  moraCount: number;
  meaningId?: string;
  noteId?: string;
  vocabId?: string;
  kanaItemIds: string[];
  segments: DrillSegment[];
}

export interface DrillSummary {
  unlockedHiraganaCount: number;
  unlockedKatakanaCount: number;
  completedUnitsCount: number;
  fallbackStarterUsed: boolean;
}

export interface DrillBatch {
  items: DrillItem[];
  summary: DrillSummary;
}

export interface PendingDrillPayload {
  sessionId: string;
  batch: DrillBatch;
  createdAt: number;
}

export interface EvidenceSubmission {
  sessionId: string;
  source: "vocab" | "generated";
  vocabId?: string;
  kanaItemIds?: string[];
  isCorrect: boolean;
  supportLevel: "none" | "hint";
  expectedAnswer: string;
  givenAnswer: string;
  responseTimeMs: number;
}

export type RuntimeRequest =
  | { type: "EXT_GET_STATE" }
  | { type: "EXT_LOGIN"; serverUrl: string; passcode: string }
  | { type: "EXT_LOGOUT" }
  | { type: "EXT_UPDATE_SETTINGS"; settings: Partial<ExtensionSettings> }
  | { type: "EXT_SNOOZE"; minutes: number }
  | { type: "EXT_CLEAR_SNOOZE" }
  | { type: "EXT_FETCH_DRILL" }
  | { type: "EXT_SHOW_ON_ACTIVE_TAB" }
  | { type: "EXT_CONSUME_PENDING" }
  | { type: "EXT_SUBMIT_EVIDENCE"; payload: EvidenceSubmission }
  | { type: "SHOW_DRILL_WIDGET"; sessionId: string; batch: DrillBatch };

import { HIRAGANA_ITEMS } from "@/content/hiragana/items";
import { KATAKANA_ITEMS } from "@/content/katakana/items";
import { ALL_KANA_ITEMS, getKanaById } from "@/content/registry";
import { getKanaStrokeData } from "@/content/strokes";
import type { KanaItem, VocabItem } from "@/content/types";
import { VOCAB_ITEMS } from "@/content/vocabulary/items";
import type { HandwritingMode } from "@/domain/handwriting/types";
import {
  buildVocabListeningExercise,
  buildVocabReadingDecodingExercise,
  buildVocabReadingMeaningExercise,
  buildVocabRecallChoiceExercise,
  getAcceptedRomajiAnswers,
  getAcceptedVocabRomajiAnswers,
} from "@/domain/session/learn-composer";
import type {
  ExerciseOption,
  PriorCompetencySnapshot,
} from "@/domain/session/types";
import type {
  ChoiceOrTypingPracticeExercise,
  HandwritingPracticeExercise,
  PracticeExercise,
  PracticeSessionConfig,
  RecallStage,
  WordHandwritingPracticeExercise,
} from "./types";

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithRng<T>(items: readonly T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function isSpecialKana(item: KanaItem): boolean {
  return item.category === "sokuon" || item.category === "choonpu";
}

function getScriptLabel(item: KanaItem): "Hiragana" | "Katakana" {
  return item.id.startsWith("kata-") ? "Katakana" : "Hiragana";
}

function getAudioText(item: KanaItem): string {
  if (item.char === "っ") return "きって";
  if (item.char === "ッ") return "チケット";
  if (item.char === "ー") return "コーヒー";
  return item.char;
}

function pickUniqueDistractors(
  target: KanaItem,
  pool: readonly KanaItem[],
  allItems: readonly KanaItem[],
  rng: () => number,
  labelSelector: (item: KanaItem) => string,
  count = 3,
): KanaItem[] {
  const byId = new Map(allItems.map((item) => [item.id, item]));
  const selected: KanaItem[] = [];
  const usedIds = new Set<string>([target.id]);
  const usedLabels = new Set<string>([labelSelector(target).toLowerCase()]);

  const tryAdd = (candidate: KanaItem | undefined) => {
    if (!candidate || selected.length >= count) return;
    if (usedIds.has(candidate.id)) return;
    const labelKey = labelSelector(candidate).toLowerCase();
    if (usedLabels.has(labelKey)) return;
    selected.push(candidate);
    usedIds.add(candidate.id);
    usedLabels.add(labelKey);
  };

  for (const confusedId of shuffleWithRng(target.confusionGroup, rng)) {
    tryAdd(byId.get(confusedId));
  }
  for (const candidate of shuffleWithRng(pool, rng)) {
    tryAdd(candidate);
  }
  for (const candidate of shuffleWithRng(
    allItems.filter((item) => item.category === target.category),
    rng,
  )) {
    tryAdd(candidate);
  }
  for (const candidate of shuffleWithRng(allItems, rng)) {
    tryAdd(candidate);
  }

  return selected;
}

function pickUniqueVocabDistractors(
  target: VocabItem,
  pool: readonly VocabItem[],
  allVocabItems: readonly VocabItem[],
  rng: () => number,
  labelSelector: (item: VocabItem) => string,
  count = 3,
): VocabItem[] {
  const byId = new Map(allVocabItems.map((item) => [item.id, item]));
  const selected: VocabItem[] = [];
  const usedIds = new Set<string>([target.id]);
  const usedLabels = new Set<string>([labelSelector(target).toLowerCase()]);

  const tryAdd = (candidate: VocabItem | undefined) => {
    if (!candidate || selected.length >= count) return;
    if (usedIds.has(candidate.id)) return;
    const labelKey = labelSelector(candidate).toLowerCase();
    if (usedLabels.has(labelKey)) return;
    selected.push(candidate);
    usedIds.add(candidate.id);
    usedLabels.add(labelKey);
  };

  for (const confusedId of shuffleWithRng(target.confusionIds, rng)) {
    tryAdd(byId.get(confusedId));
  }
  for (const candidate of shuffleWithRng(pool, rng)) {
    tryAdd(candidate);
  }
  for (const candidate of shuffleWithRng(allVocabItems, rng)) {
    tryAdd(candidate);
  }

  return selected;
}

export function determineRecallStage(
  snapshot: PriorCompetencySnapshot | undefined,
  recentErrors = 0,
): RecallStage {
  let base: RecallStage;
  if (!snapshot || snapshot.masteryStatus === "not_yet_mastered") {
    base = 1;
  } else if (snapshot.masteryStatus === "mastered") {
    base = 4;
  } else if (snapshot.accuracyScore >= 0.75) {
    base = 3;
  } else {
    base = 2;
  }

  if (recentErrors >= 2) {
    return Math.max(1, base - 2) as RecallStage;
  }
  if (recentErrors === 1 && base > 1) {
    return (base - 1) as RecallStage;
  }
  return base;
}

const DEFAULT_HIRAGANA_PREVIEW_IDS = new Set([
  "hira-a",
  "hira-i",
  "hira-u",
  "hira-e",
  "hira-o",
]);

const DEFAULT_KATAKANA_PREVIEW_IDS = new Set([
  "kata-a",
  "kata-i",
  "kata-u",
  "kata-e",
  "kata-o",
]);

const DEFAULT_VOCAB_PREVIEW_IDS = new Set([
  "vocab-ai",
  "vocab-ie",
  "vocab-ue",
  "vocab-ao",
  "vocab-au",
]);

function resolveKanaCatalogForConfig(
  config: PracticeSessionConfig,
  overrideAllItems?: readonly KanaItem[],
): readonly KanaItem[] {
  if (overrideAllItems) return overrideAllItems;
  if (config.material === "katakana") return KATAKANA_ITEMS;
  if (config.material === "all") return ALL_KANA_ITEMS;
  return HIRAGANA_ITEMS;
}

function resolveTargetPool(
  config: PracticeSessionConfig,
  allItems: readonly KanaItem[],
  learnedItemIds?: readonly string[],
): KanaItem[] {
  if (config.itemId) {
    const exact = allItems.find((item) => item.id === config.itemId);
    if (exact) return [exact];
  }

  const categoryPool =
    config.category && config.category !== "all"
      ? allItems.filter((item) => item.category === config.category)
      : [...allItems];

  if (config.scope === "all") {
    return categoryPool.length > 0 ? categoryPool : [...allItems];
  }

  if (learnedItemIds && learnedItemIds.length > 0) {
    const learnedSet = new Set(learnedItemIds);
    const filtered = categoryPool.filter((item) => learnedSet.has(item.id));
    if (filtered.length > 0) return filtered;

    const allLearned = allItems.filter((item) => learnedSet.has(item.id));
    if (allLearned.length > 0) return allLearned;
  }

  const previewSet =
    config.material === "katakana"
      ? DEFAULT_KATAKANA_PREVIEW_IDS
      : DEFAULT_HIRAGANA_PREVIEW_IDS;
  const preview = allItems.filter((item) => previewSet.has(item.id));
  return preview.length > 0 ? preview : categoryPool;
}

function resolveVocabPool(
  config: PracticeSessionConfig,
  allVocabItems: readonly VocabItem[],
  learnedItemIds?: readonly string[],
): VocabItem[] {
  if (config.itemId) {
    const exact = allVocabItems.find((item) => item.id === config.itemId);
    if (exact) return [exact];
  }

  let basePool = [...allVocabItems];
  if (config.topic) {
    const byTopic = basePool.filter((item) => item.topic === config.topic);
    if (byTopic.length > 0) basePool = byTopic;
  } else if (config.material === "hiragana" || config.material === "katakana") {
    const byScript = basePool.filter(
      (item) => item.scriptType === config.material,
    );
    if (byScript.length > 0) basePool = byScript;
  }

  if (config.scope === "all") {
    return basePool;
  }

  if (learnedItemIds && learnedItemIds.length > 0) {
    const learnedSet = new Set(learnedItemIds);
    const learnedVocab = basePool.filter((item) => learnedSet.has(item.id));
    if (learnedVocab.length > 0) return learnedVocab;

    // For kana reading practice, include vocab whose required kana are already learned
    if (config.material === "hiragana" || config.material === "katakana") {
      const unlockableByKana = basePool.filter((item) =>
        item.requiredKanaIds.every((id) => learnedSet.has(id)),
      );
      if (unlockableByKana.length > 0) return unlockableByKana;
    }
  }

  if (config.material === "katakana") {
    return basePool.slice(0, 5);
  }
  const preview = allVocabItems.filter((item) =>
    DEFAULT_VOCAB_PREVIEW_IDS.has(item.id),
  );
  return preview.length > 0 ? preview : basePool.slice(0, 5);
}

function scoreItemPriority(
  itemId: string,
  snapshotsByItem: Map<string, PriorCompetencySnapshot[]>,
  nowMs: number,
): number {
  const rows = snapshotsByItem.get(itemId) ?? [];
  if (rows.length === 0) return 30;
  let score = 0;
  let minAcc = 1;
  for (const row of rows) {
    if (row.accuracyScore < minAcc) minAcc = row.accuracyScore;
    if (row.masteryStatus === "not_yet_mastered") score = Math.max(score, 50);
    else if (row.masteryStatus === "developing") score = Math.max(score, 35);
    else score = Math.max(score, 10);

    if (row.nextReviewAt) {
      const dueMs = Date.parse(row.nextReviewAt);
      if (!Number.isNaN(dueMs) && dueMs <= nowMs) score += 25;
    }
  }
  return score + Math.round((1 - minAcc) * 35);
}

function buildVisualRecognition(
  id: string,
  item: KanaItem,
  pool: readonly KanaItem[],
  allItems: readonly KanaItem[],
  rng: () => number,
  isReinforcement: boolean,
): ChoiceOrTypingPracticeExercise {
  const scriptLabel = getScriptLabel(item);
  const distractors = pickUniqueDistractors(
    item,
    pool,
    allItems,
    rng,
    (candidate) => candidate.romaji,
  );
  const options: ExerciseOption[] = shuffleWithRng(
    [item, ...distractors],
    rng,
  ).map((candidate) => ({
    id: candidate.romaji,
    label: candidate.romaji,
    itemId: candidate.id,
  }));

  return {
    id,
    kind: "visual_recognition",
    competency: "visual_recognition",
    activityType: "visual_recognition",
    itemId: item.id,
    itemType: "kana",
    promptText: isSpecialKana(item)
      ? `Apa fungsi tanda ${scriptLabel} ini?`
      : "Pilih bunyi romaji yang tepat untuk karakter ini.",
    promptChar: item.char,
    audioText: getAudioText(item),
    audioPath: item.audioPath,
    options,
    expectedAnswer: item.romaji,
    hintText: item.noteId,
    explanationOnWrong: isSpecialKana(item)
      ? `Tanda ${item.char} berfungsi sebagai ${item.romaji}. ${item.noteId}`
      : `Karakter ${item.char} dibaca "${item.romaji}". ${item.noteId}`,
    isReinforcement,
    defaultSupportLevel: "none",
  };
}

function buildSoundRecognition(
  id: string,
  item: KanaItem,
  pool: readonly KanaItem[],
  allItems: readonly KanaItem[],
  rng: () => number,
  isReinforcement: boolean,
  asListening = false,
): ChoiceOrTypingPracticeExercise {
  const scriptLabel = getScriptLabel(item);
  const distractors = pickUniqueDistractors(
    item,
    pool,
    allItems,
    rng,
    (candidate) => candidate.char,
  );
  const options: ExerciseOption[] = shuffleWithRng(
    [item, ...distractors],
    rng,
  ).map((candidate) => ({
    id: candidate.id,
    label: candidate.char,
    itemId: candidate.id,
  }));

  return {
    id,
    kind: "sound_recognition",
    competency: asListening ? "listening" : "sound_recognition",
    activityType: asListening ? "listening" : "sound_recognition",
    itemId: item.id,
    itemType: "kana",
    promptText:
      item.category === "sokuon"
        ? "Dengarkan contoh kata, lalu pilih tanda jeda konsonan ganda."
        : item.category === "choonpu"
          ? "Dengarkan contoh kata, lalu pilih tanda pemanjang vokal Katakana."
          : `Dengarkan audio, lalu pilih karakter ${scriptLabel} yang tepat.`,
    promptRomaji:
      item.category === "sokuon"
        ? "jeda (konsonan ganda)"
        : item.category === "choonpu"
          ? "vokal panjang"
          : item.romaji,
    audioText: getAudioText(item),
    audioPath: item.audioPath,
    options,
    expectedAnswer: item.id,
    hintText: `Baris '${item.row}'. ${item.noteId}`,
    explanationOnWrong: isSpecialKana(item)
      ? `Tanda yang tepat adalah ${item.char}. ${item.noteId}`
      : `Bunyi "${item.romaji}" ditulis sebagai ${item.char}. ${item.noteId}`,
    isReinforcement,
    defaultSupportLevel: "none",
  };
}

function buildRecallExercise(
  id: string,
  item: KanaItem,
  stage: RecallStage,
  pool: readonly KanaItem[],
  allItems: readonly KanaItem[],
  rng: () => number,
): ChoiceOrTypingPracticeExercise {
  const scriptLabel = getScriptLabel(item);
  if (stage === 1 || stage === 2 || isSpecialKana(item)) {
    const distractors = pickUniqueDistractors(
      item,
      pool,
      allItems,
      rng,
      (candidate) => candidate.char,
    );
    const options: ExerciseOption[] = shuffleWithRng(
      [item, ...distractors],
      rng,
    ).map((candidate) => ({
      id: candidate.id,
      label: candidate.char,
      itemId: candidate.id,
    }));

    return {
      id,
      kind: "recall_choice",
      competency: "recall",
      activityType: "recall",
      itemId: item.id,
      itemType: "kana",
      promptText:
        item.category === "sokuon"
          ? "Pilih tanda sokuon (penanda jeda konsonan ganda)."
          : item.category === "choonpu"
            ? "Pilih tanda chōonpu (pemanjang vokal Katakana)."
            : `Pilih karakter ${scriptLabel} untuk bunyi "${item.romaji}".`,
      promptRomaji:
        item.category === "sokuon"
          ? "jeda (konsonan ganda)"
          : item.category === "choonpu"
            ? "vokal panjang"
            : item.romaji,
      audioText: getAudioText(item),
      audioPath: item.audioPath,
      options,
      expectedAnswer: item.id,
      hintText: item.noteId,
      explanationOnWrong: isSpecialKana(item)
        ? `Tanda yang tepat adalah ${item.char}. ${item.noteId}`
        : `Bunyi "${item.romaji}" ditulis sebagai ${item.char}. ${item.noteId}`,
      isReinforcement: false,
      recallStage: isSpecialKana(item) ? (Math.min(stage, 2) as RecallStage) : stage,
      defaultSupportLevel: stage === 1 ? "romaji" : "none",
    };
  }

  return {
    id,
    kind: "recall_typing",
    competency: "recall",
    activityType: "recall",
    itemId: item.id,
    itemType: "kana",
    promptText:
      stage === 3
        ? "Ketik pelafalan romaji karakter ini (petunjuk huruf awal tersedia)."
        : "Ketik pelafalan romaji karakter ini secara mandiri.",
    promptChar: item.char,
    audioText: getAudioText(item),
    audioPath: item.audioPath,
    expectedAnswer: item.romaji.toLowerCase(),
    acceptedAnswers: getAcceptedRomajiAnswers(item),
    hintText:
      stage === 3
        ? `Dimulai dengan "${item.romaji[0]}" · baris '${item.row}'.`
        : `Baris '${item.row}'. ${item.noteId}`,
    explanationOnWrong: `Pelafalan yang benar untuk ${item.char} adalah "${item.romaji}". ${item.noteId}`,
    isReinforcement: false,
    recallStage: stage,
    defaultSupportLevel: stage === 3 ? "hint" : "none",
  };
}

function buildVocabRecognitionVisual(
  id: string,
  vocab: VocabItem,
  pool: readonly VocabItem[],
  allVocabItems: readonly VocabItem[],
  rng: () => number,
  isReinforcement: boolean,
): ChoiceOrTypingPracticeExercise {
  const distractors = pickUniqueVocabDistractors(
    vocab,
    pool,
    allVocabItems,
    rng,
    (candidate) => candidate.meaningId,
  );
  const options: ExerciseOption[] = shuffleWithRng(
    [vocab, ...distractors],
    rng,
  ).map((candidate) => ({
    id: candidate.id,
    label: candidate.meaningId,
    itemId: candidate.id,
  }));

  return {
    id,
    kind: "visual_recognition",
    competency: "visual_recognition",
    activityType: "visual_recognition",
    itemId: vocab.id,
    itemType: "vocab",
    promptText: "Pilih arti yang tepat untuk kosakata berikut.",
    promptChar: vocab.kana,
    promptSegments: vocab.segments,
    audioText: vocab.audioText,
    audioPath: vocab.audioPath,
    options,
    expectedAnswer: vocab.id,
    hintText: `Topik: ${vocab.topic}. ${vocab.noteId}`,
    explanationOnWrong: `${vocab.kana} (${vocab.romaji}) berarti "${vocab.meaningId}".`,
    isReinforcement,
    defaultSupportLevel: "none",
  };
}

function buildVocabRecallExercise(
  id: string,
  vocab: VocabItem,
  stage: RecallStage,
  pool: readonly VocabItem[],
  allVocabItems: readonly VocabItem[],
  rng: () => number,
  isReinforcement = false,
): ChoiceOrTypingPracticeExercise {
  if (stage === 1 || stage === 2) {
    const base = buildVocabRecallChoiceExercise(
      id,
      "mixed_practice",
      vocab,
      pool,
      allVocabItems,
      rng,
    );
    return {
      ...base,
      isReinforcement,
      recallStage: stage,
      defaultSupportLevel: stage === 1 ? "romaji" : "none",
    };
  }

  return {
    id,
    kind: "recall_typing",
    competency: "recall",
    activityType: "recall",
    itemId: vocab.id,
    itemType: "vocab",
    promptText:
      stage === 3
        ? "Ketik pelafalan romaji untuk kosakata berikut (petunjuk tersedia)."
        : "Ketik pelafalan romaji untuk kosakata berikut secara mandiri.",
    promptChar: vocab.kana,
    promptMeaning: vocab.meaningId,
    audioText: vocab.audioText,
    audioPath: vocab.audioPath,
    expectedAnswer: vocab.romaji,
    acceptedAnswers: getAcceptedVocabRomajiAnswers(vocab),
    hintText:
      stage === 3
        ? `Arti: "${vocab.meaningId}". Dimulai dengan "${vocab.segments[0]?.romaji[0] ?? ""}".`
        : `Arti: "${vocab.meaningId}".`,
    explanationOnWrong: `${vocab.kana} dibaca "${vocab.romaji}" (${vocab.meaningId}).`,
    isReinforcement,
    recallStage: stage,
    defaultSupportLevel: stage === 3 ? "hint" : "none",
  };
}

function buildHandwritingExercise(
  id: string,
  item: KanaItem,
  mode: HandwritingMode,
): HandwritingPracticeExercise | null {
  const strokeData = getKanaStrokeData(item.char);
  if (!strokeData) return null;

  const activityType =
    mode === "tracing"
      ? "handwriting_tracing"
      : mode === "copying"
        ? "handwriting_copying"
        : "handwriting_free_recall";

  return {
    id,
    kind: "handwriting",
    competency: "handwriting",
    activityType,
    mode,
    itemId: item.id,
    char: item.char,
    romaji: item.romaji,
    noteId: item.noteId,
    strokeData,
    isReinforcement: false,
  };
}

function buildVocabHandwritingExercise(
  id: string,
  vocab: VocabItem,
  mode: HandwritingMode,
): WordHandwritingPracticeExercise | null {
  const slots: {
    char: string;
    romaji: string;
    noteId: string;
    strokeData: ReturnType<typeof getKanaStrokeData> & object;
  }[] = [];

  for (const seg of vocab.segments) {
    const strokeData = getKanaStrokeData(seg.char);
    if (!strokeData) return null;
    const kanaRef = getKanaById(seg.kanaItemId);
    slots.push({
      char: seg.char,
      romaji: seg.romaji,
      noteId: kanaRef?.noteId ?? vocab.noteId,
      strokeData,
    });
  }

  if (slots.length === 0) return null;

  const activityType =
    mode === "tracing"
      ? "handwriting_tracing"
      : mode === "copying"
        ? "handwriting_copying"
        : "handwriting_free_recall";

  return {
    id,
    kind: "word_handwriting",
    competency: "handwriting",
    activityType,
    mode,
    itemId: vocab.id,
    word: vocab.kana,
    romaji: vocab.romaji,
    meaningId: vocab.meaningId,
    audioText: vocab.audioText,
    audioPath: vocab.audioPath,
    slots,
    isReinforcement: false,
  };
}

export interface ComposePracticeBatchParams {
  config: PracticeSessionConfig;
  competencySnapshots: readonly PriorCompetencySnapshot[];
  learnedItemIds?: readonly string[];
  allItems?: readonly KanaItem[];
  allVocabItems?: readonly VocabItem[];
  batchSize?: number;
  batchIndex?: number;
  seed?: number;
  recentErrorsByItem?: Record<string, number>;
  now?: Date;
}

export function composePracticeBatch({
  config,
  competencySnapshots,
  learnedItemIds,
  allItems,
  allVocabItems = VOCAB_ITEMS,
  batchSize = 6,
  batchIndex = 0,
  seed = 101,
  recentErrorsByItem = {},
  now = new Date(),
}: ComposePracticeBatchParams): PracticeExercise[] {
  const rng = mulberry32(seed + batchIndex * 997);
  const snapshotsByItem = new Map<string, PriorCompetencySnapshot[]>();
  const recallSnapshotByItem = new Map<string, PriorCompetencySnapshot>();

  for (const row of competencySnapshots) {
    const list = snapshotsByItem.get(row.itemId) ?? [];
    list.push(row);
    snapshotsByItem.set(row.itemId, list);
    if (row.competency === "recall") {
      recallSnapshotByItem.set(row.itemId, row);
    }
  }

  const nowMs = now.getTime();
  const allowReinforcement =
    config.includeReinforcement !== false &&
    batchSize >= 4 &&
    !(config.ability === "handwriting" && (config.handwritingMode ?? "copying") === "tracing");
  const reinforcementSlot = allowReinforcement ? 3 : -1;

  // =========================================================================
  // Vocabulary Practice Mode (or Reading Practice on Kana material)
  // =========================================================================
  const useVocabPool =
    config.material === "vocabulary" ||
    (config.ability === "reading" && !config.itemId?.startsWith("hira-") && !config.itemId?.startsWith("kata-"));

  if (useVocabPool) {
    const targetVocabPool = resolveVocabPool(
      config,
      allVocabItems,
      learnedItemIds,
    );
    const rankedVocab = [...targetVocabPool].sort((a, b) => {
      const diff =
        scoreItemPriority(b.id, snapshotsByItem, nowMs) -
        scoreItemPriority(a.id, snapshotsByItem, nowMs);
      if (diff !== 0) return diff;
      return rng() - 0.5;
    });

    const selectedVocab: VocabItem[] = [];
    for (let i = 0; i < batchSize; i++) {
      selectedVocab.push(
        rankedVocab[(batchIndex * batchSize + i) % rankedVocab.length],
      );
    }

    const vocabHwMode: HandwritingMode = config.handwritingMode ?? "copying";
    const exercises: PracticeExercise[] = [];
    selectedVocab.forEach((vocab, idx) => {
      const exId = `prac-b${batchIndex}-${idx + 1}-${vocab.id}`;

      if (idx === reinforcementSlot) {
        if (config.ability === "reading") {
          const reinf = buildVocabListeningExercise(
            `${exId}-reinf`,
            "mixed_practice",
            vocab,
            targetVocabPool,
            allVocabItems,
            rng,
          );
          exercises.push({
            ...reinf,
            isReinforcement: true,
            defaultSupportLevel: "none",
          });
        } else if (config.ability === "listening") {
          const reinf = buildVocabReadingMeaningExercise(
            `${exId}-reinf`,
            "mixed_practice",
            vocab,
            targetVocabPool,
            allVocabItems,
            rng,
          );
          exercises.push({
            ...reinf,
            isReinforcement: true,
            defaultSupportLevel: "none",
          });
        } else if (config.ability === "recognition") {
          const stage = determineRecallStage(
            recallSnapshotByItem.get(vocab.id),
            recentErrorsByItem[vocab.id] ?? 0,
          );
          exercises.push(
            buildVocabRecallExercise(
              `${exId}-reinf`,
              vocab,
              stage,
              targetVocabPool,
              allVocabItems,
              rng,
              true,
            ),
          );
        } else {
          const reinf = buildVocabListeningExercise(
            `${exId}-reinf`,
            "mixed_practice",
            vocab,
            targetVocabPool,
            allVocabItems,
            rng,
          );
          exercises.push({
            ...reinf,
            isReinforcement: true,
            defaultSupportLevel: "none",
          });
        }
        return;
      }

      if (config.ability === "handwriting") {
        const hw = buildVocabHandwritingExercise(exId, vocab, vocabHwMode);
        if (hw) {
          exercises.push(hw);
          return;
        }
      }

      if (config.ability === "reading") {
        if (idx % 2 === 0) {
          const ex = buildVocabReadingMeaningExercise(
            exId,
            "mixed_practice",
            vocab,
            targetVocabPool,
            allVocabItems,
            rng,
          );
          exercises.push({
            ...ex,
            isReinforcement: false,
            defaultSupportLevel: "none",
          });
        } else {
          const ex = buildVocabReadingDecodingExercise(
            exId,
            "mixed_practice",
            vocab,
            targetVocabPool,
            allVocabItems,
            rng,
          );
          exercises.push({
            ...ex,
            isReinforcement: false,
            defaultSupportLevel: "none",
          });
        }
        return;
      }

      if (config.ability === "listening") {
        const ex = buildVocabListeningExercise(
          exId,
          "mixed_practice",
          vocab,
          targetVocabPool,
          allVocabItems,
          rng,
        );
        exercises.push({
          ...ex,
          isReinforcement: false,
          defaultSupportLevel: "none",
        });
        return;
      }

      if (config.ability === "recall") {
        const stage = determineRecallStage(
          recallSnapshotByItem.get(vocab.id),
          recentErrorsByItem[vocab.id] ?? 0,
        );
        exercises.push(
          buildVocabRecallExercise(
            exId,
            vocab,
            stage,
            targetVocabPool,
            allVocabItems,
            rng,
          ),
        );
        return;
      }

      // recognition on vocabulary
      if (idx % 2 === 0) {
        exercises.push(
          buildVocabRecognitionVisual(
            exId,
            vocab,
            targetVocabPool,
            allVocabItems,
            rng,
            false,
          ),
        );
      } else {
        const ex = buildVocabListeningExercise(
          exId,
          "mixed_practice",
          vocab,
          targetVocabPool,
          allVocabItems,
          rng,
        );
        exercises.push({
          ...ex,
          competency: "sound_recognition",
          activityType: "sound_recognition",
          isReinforcement: false,
          defaultSupportLevel: "none",
        });
      }
    });

    return exercises;
  }

  // =========================================================================
  // Kana Practice Mode (Hiragana & Katakana)
  // =========================================================================
  const resolvedAllKana = resolveKanaCatalogForConfig(config, allItems);
  const targetPool = resolveTargetPool(config, resolvedAllKana, learnedItemIds);

  const rankedPool = [...targetPool].sort((a, b) => {
    const diff =
      scoreItemPriority(b.id, snapshotsByItem, nowMs) -
      scoreItemPriority(a.id, snapshotsByItem, nowMs);
    if (diff !== 0) return diff;
    return rng() - 0.5;
  });

  const selectedItems: KanaItem[] = [];
  for (let i = 0; i < batchSize; i++) {
    selectedItems.push(
      rankedPool[(batchIndex * batchSize + i) % rankedPool.length],
    );
  }

  const mode: HandwritingMode = config.handwritingMode ?? "copying";
  const exercises: PracticeExercise[] = [];

  selectedItems.forEach((item, idx) => {
    const exId = `prac-b${batchIndex}-${idx + 1}-${item.id}`;

    if (idx === reinforcementSlot) {
      if (config.ability === "recognition") {
        const stage = determineRecallStage(
          recallSnapshotByItem.get(item.id),
          recentErrorsByItem[item.id] ?? 0,
        );
        const reinforcement = buildRecallExercise(
          `${exId}-reinf`,
          item,
          stage,
          targetPool,
          resolvedAllKana,
          rng,
        );
        exercises.push({ ...reinforcement, isReinforcement: true });
      } else if (config.ability === "listening") {
        exercises.push(
          buildVisualRecognition(
            `${exId}-reinf`,
            item,
            targetPool,
            resolvedAllKana,
            rng,
            true,
          ),
        );
      } else {
        exercises.push(
          buildSoundRecognition(
            `${exId}-reinf`,
            item,
            targetPool,
            resolvedAllKana,
            rng,
            true,
          ),
        );
      }
      return;
    }

    if (config.ability === "handwriting") {
      const hw = buildHandwritingExercise(exId, item, mode);
      if (hw) {
        exercises.push(hw);
        return;
      }
    }

    if (config.ability === "listening") {
      exercises.push(
        buildSoundRecognition(
          exId,
          item,
          targetPool,
          resolvedAllKana,
          rng,
          false,
          true,
        ),
      );
      return;
    }

    if (config.ability === "recall") {
      const stage = determineRecallStage(
        recallSnapshotByItem.get(item.id),
        recentErrorsByItem[item.id] ?? 0,
      );
      exercises.push(
        buildRecallExercise(exId, item, stage, targetPool, resolvedAllKana, rng),
      );
      return;
    }

    if (config.ability === "reading") {
      // Fallback kana decoding when exact kana item is passed to reading
      exercises.push(
        buildVisualRecognition(
          exId,
          item,
          targetPool,
          resolvedAllKana,
          rng,
          false,
        ),
      );
      return;
    }

    if (idx % 2 === 0) {
      exercises.push(
        buildVisualRecognition(exId, item, targetPool, resolvedAllKana, rng, false),
      );
    } else {
      exercises.push(
        buildSoundRecognition(exId, item, targetPool, resolvedAllKana, rng, false),
      );
    }
  });

  return exercises;
}

import { getKanaById, getKanaItemsByMaterial } from "@/content/registry";
import { getKanaStrokeData } from "@/content/strokes";
import type { KanaItem, UnitDefinition, VocabItem } from "@/content/types";
import { VOCAB_ITEMS } from "@/content/vocabulary/items";
import type {
  CompetencyType,
  RomajiStage,
} from "@/domain/mastery/checkpoint-evaluator";
import {
  scoreReviewPriority,
  type ActiveErrorSummary,
} from "@/domain/review/scheduler";
import type {
  ExerciseOption,
  LearnExercise,
  LearnHandwritingSlot,
  LearnSegment,
  LearnSessionPlan,
  PriorCompetencySnapshot,
} from "./types";

const ACCEPTED_ROMAJI_VARIANTS: Record<string, string[]> = {
  "hira-wo": ["wo", "o"],
  "hira-n": ["n", "nn"],
  "hira-shi": ["shi", "si"],
  "hira-chi": ["chi", "ti"],
  "hira-tsu": ["tsu", "tu"],
  "hira-fu": ["fu", "hu"],
  "hira-ji-t": ["ji", "di", "zi"],
  "hira-zu-t": ["zu", "du"],
  "kata-wo": ["wo", "o"],
  "kata-n": ["n", "nn"],
  "kata-shi": ["shi", "si"],
  "kata-chi": ["chi", "ti"],
  "kata-tsu": ["tsu", "tu"],
  "kata-fu": ["fu", "hu"],
  "kata-ji-t": ["ji", "di", "zi"],
  "kata-zu-t": ["zu", "du"],
};

const MACRON_EXPANSIONS: Record<string, readonly string[]> = {
  ā: ["a", "aa"],
  ī: ["i", "ii"],
  ū: ["u", "uu"],
  ē: ["e", "ee", "ei"],
  ō: ["o", "ou", "oo"],
};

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

export function normalizeRomajiInput(value: string): string {
  return value.trim().toLowerCase().replace(/[\s-]+/g, "");
}

function expandMacrons(input: string, maxVariants = 24): string[] {
  let results = [normalizeRomajiInput(input)];

  for (const [macron, replacements] of Object.entries(MACRON_EXPANSIONS)) {
    if (!results.some((value) => value.includes(macron))) continue;
    const expanded: string[] = [];
    for (const current of results) {
      if (!current.includes(macron)) {
        expanded.push(current);
        continue;
      }
      for (const replacement of replacements) {
        expanded.push(current.split(macron).join(replacement));
        if (expanded.length >= maxVariants) break;
      }
      if (expanded.length >= maxVariants) break;
    }
    results = Array.from(new Set(expanded));
  }

  return results;
}

export function getAcceptedRomajiAnswers(item: KanaItem): string[] {
  const base = normalizeRomajiInput(item.romaji);
  const variants = ACCEPTED_ROMAJI_VARIANTS[item.id];
  if (!variants) return [base];
  return Array.from(new Set([base, ...variants.map(normalizeRomajiInput)]));
}

export function getAcceptedVocabRomajiAnswers(vocab: VocabItem): string[] {
  const seeds = new Set<string>();
  const joinedSegments = vocab.segments.map((s) => s.romaji).join("");
  const joinedPlainN = vocab.segments
    .map((s) => (s.char === "ん" || s.char === "ン" ? "nn" : s.romaji))
    .join("");

  for (const variant of expandMacrons(vocab.romaji)) seeds.add(variant);
  for (const variant of expandMacrons(joinedSegments)) seeds.add(variant);
  for (const variant of expandMacrons(joinedPlainN)) seeds.add(variant);

  const extras: string[] = [];
  for (const value of seeds) {
    if (value.includes("nb")) extras.push(value.split("nb").join("mb"));
    if (value.includes("np")) extras.push(value.split("np").join("mp"));
    if (value === "konnichiwa") extras.push("konnichiha");
    if (value.includes("shi")) extras.push(value.split("shi").join("si"));
    if (value.includes("chi")) extras.push(value.split("chi").join("ti"));
    if (value.includes("tsu")) extras.push(value.split("tsu").join("tu"));
    if (value.includes("fu")) extras.push(value.split("fu").join("hu"));
    if (value.includes("ji")) extras.push(value.split("ji").join("zi"));
  }

  for (const extra of extras) {
    seeds.add(normalizeRomajiInput(extra));
  }

  return Array.from(seeds).filter(Boolean);
}

function isSpecialKana(item: KanaItem): boolean {
  return item.category === "sokuon" || item.category === "choonpu";
}

function getScriptLabel(item: KanaItem): "Hiragana" | "Katakana" {
  return item.id.startsWith("kata-") ? "Katakana" : "Hiragana";
}

function getSoundPromptRomaji(item: KanaItem): string {
  if (item.category === "sokuon") return "jeda (konsonan ganda)";
  if (item.category === "choonpu") return "vokal panjang";
  return item.romaji;
}

function getAudioText(item: KanaItem): string {
  if (item.char === "っ") return "きって";
  if (item.char === "ッ") return "チケット";
  if (item.char === "ー") return "コーヒー";
  return item.char;
}

function pickDistractors(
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

  const poolIds = new Set(pool.map((item) => item.id));

  for (const confusedId of shuffleWithRng(target.confusionGroup, rng)) {
    if (poolIds.has(confusedId)) {
      tryAdd(byId.get(confusedId));
    }
  }
  for (const candidate of shuffleWithRng(pool, rng)) {
    tryAdd(candidate);
  }
  for (const confusedId of shuffleWithRng(target.confusionGroup, rng)) {
    tryAdd(byId.get(confusedId));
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

function pickVocabDistractors(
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
  for (const candidate of shuffleWithRng(
    allVocabItems.filter((item) => item.topic === target.topic),
    rng,
  )) {
    tryAdd(candidate);
  }
  for (const candidate of shuffleWithRng(allVocabItems, rng)) {
    tryAdd(candidate);
  }

  return selected;
}

function buildVisualRecognitionExercise(
  id: string,
  segment: LearnSegment,
  target: KanaItem,
  pool: readonly KanaItem[],
  allItems: readonly KanaItem[],
  rng: () => number,
): LearnExercise {
  const scriptLabel = getScriptLabel(target);
  const distractors = pickDistractors(
    target,
    pool,
    allItems,
    rng,
    (item) => item.romaji,
    3,
  );
  const options: ExerciseOption[] = shuffleWithRng(
    [target, ...distractors],
    rng,
  ).map((item) => ({
    id: item.romaji,
    label: item.romaji,
    itemId: item.id,
  }));

  return {
    id,
    segment,
    kind: "visual_recognition",
    competency: "visual_recognition",
    activityType: "visual_recognition",
    itemId: target.id,
    itemType: "kana",
    promptText: isSpecialKana(target)
      ? `Apa fungsi tanda ${scriptLabel} ini?`
      : "Pilih bunyi romaji yang tepat untuk karakter ini.",
    promptChar: target.char,
    audioText: getAudioText(target),
    audioPath: target.audioPath,
    options,
    expectedAnswer: target.romaji,
    hintText: target.noteId,
    explanationOnWrong: isSpecialKana(target)
      ? `Tanda ${target.char} berfungsi sebagai ${target.romaji}. ${target.noteId}`
      : `Karakter ${target.char} dibaca "${target.romaji}". ${target.noteId}`,
  };
}

function buildSoundRecognitionExercise(
  id: string,
  segment: LearnSegment,
  target: KanaItem,
  pool: readonly KanaItem[],
  allItems: readonly KanaItem[],
  rng: () => number,
): LearnExercise {
  const scriptLabel = getScriptLabel(target);
  const distractors = pickDistractors(
    target,
    pool,
    allItems,
    rng,
    (item) => item.char,
    3,
  );
  const options: ExerciseOption[] = shuffleWithRng(
    [target, ...distractors],
    rng,
  ).map((item) => ({
    id: item.id,
    label: item.char,
    itemId: item.id,
  }));

  return {
    id,
    segment,
    kind: "sound_recognition",
    competency: "sound_recognition",
    activityType: "sound_recognition",
    itemId: target.id,
    itemType: "kana",
    promptText:
      target.category === "sokuon"
        ? "Dengarkan contoh kata berikut, lalu pilih tanda yang memberi jeda konsonan ganda."
        : target.category === "choonpu"
          ? "Dengarkan contoh kata berikut, lalu pilih tanda yang memanjangkan vokal."
          : `Dengarkan bunyinya, lalu pilih karakter ${scriptLabel} yang sesuai.`,
    promptRomaji: getSoundPromptRomaji(target),
    audioText: getAudioText(target),
    audioPath: target.audioPath,
    options,
    expectedAnswer: target.id,
    hintText:
      target.category === "sokuon"
        ? `Perhatikan tanda berukuran kecil pada ${scriptLabel}.`
        : target.category === "choonpu"
          ? "Perhatikan tanda garis mendatar panjang pada Katakana."
          : `Bunyi ini berasal dari baris '${target.row}'. ${target.noteId}`,
    explanationOnWrong: isSpecialKana(target)
      ? `Tanda yang tepat adalah ${target.char}. ${target.noteId}`
      : `Bunyi "${target.romaji}" ditulis sebagai ${target.char}. ${target.noteId}`,
  };
}

function buildRecallChoiceExercise(
  id: string,
  segment: LearnSegment,
  target: KanaItem,
  pool: readonly KanaItem[],
  allItems: readonly KanaItem[],
  rng: () => number,
): LearnExercise {
  const scriptLabel = getScriptLabel(target);
  const distractors = pickDistractors(
    target,
    pool,
    allItems,
    rng,
    (item) => item.char,
    3,
  );
  const options: ExerciseOption[] = shuffleWithRng(
    [target, ...distractors],
    rng,
  ).map((item) => ({
    id: item.id,
    label: item.char,
    itemId: item.id,
  }));

  return {
    id,
    segment,
    kind: "recall_choice",
    competency: "recall",
    activityType: "recall",
    itemId: target.id,
    itemType: "kana",
    promptText:
      target.category === "sokuon"
        ? "Manakah karakter sokuon (penanda jeda konsonan ganda)?"
        : target.category === "choonpu"
          ? "Manakah tanda chōonpu (pemanjang vokal Katakana)?"
          : `Pilih karakter ${scriptLabel} untuk bunyi "${target.romaji}".`,
    promptRomaji: getSoundPromptRomaji(target),
    audioText: getAudioText(target),
    audioPath: target.audioPath,
    options,
    expectedAnswer: target.id,
    hintText: target.noteId,
    explanationOnWrong: isSpecialKana(target)
      ? `Tanda yang tepat adalah ${target.char}. ${target.noteId}`
      : `Bunyi "${target.romaji}" ditulis sebagai ${target.char}. ${target.noteId}`,
  };
}

function buildRecallTypingExercise(
  id: string,
  segment: LearnSegment,
  target: KanaItem,
): LearnExercise {
  const acceptedAnswers = getAcceptedRomajiAnswers(target);
  return {
    id,
    segment,
    kind: "recall_typing",
    competency: "recall",
    activityType: "recall",
    itemId: target.id,
    itemType: "kana",
    promptText: "Ketik pelafalan romaji untuk karakter ini tanpa melihat pilihan.",
    promptChar: target.char,
    audioText: getAudioText(target),
    audioPath: target.audioPath,
    expectedAnswer: target.romaji.toLowerCase(),
    acceptedAnswers,
    hintText: `Petunjuk baris '${target.row}': dimulai dengan huruf "${target.romaji[0]}".`,
    explanationOnWrong: `Pelafalan yang benar untuk ${target.char} adalah "${target.romaji}". ${target.noteId}`,
  };
}

export function buildVocabReadingMeaningExercise(
  id: string,
  segment: LearnSegment,
  target: VocabItem,
  pool: readonly VocabItem[],
  allVocabItems: readonly VocabItem[],
  rng: () => number,
): LearnExercise {
  const distractors = pickVocabDistractors(
    target,
    pool,
    allVocabItems,
    rng,
    (item) => item.meaningId,
    3,
  );
  const options: ExerciseOption[] = shuffleWithRng(
    [target, ...distractors],
    rng,
  ).map((item) => ({
    id: item.id,
    label: item.meaningId,
    itemId: item.id,
  }));

  return {
    id,
    segment,
    kind: "reading_meaning",
    competency: "reading",
    activityType: "reading",
    itemId: target.id,
    itemType: "vocab",
    promptText: "Baca kosakata berikut, lalu pilih artinya dalam Bahasa Indonesia.",
    promptChar: target.kana,
    promptSegments: target.segments,
    audioText: target.audioText,
    audioPath: target.audioPath,
    options,
    expectedAnswer: target.id,
    hintText: `Topik: ${target.topic}. ${target.noteId}`,
    explanationOnWrong: `${target.kana} (${target.romaji}) berarti "${target.meaningId}". ${target.noteId}`,
  };
}

export function buildVocabReadingDecodingExercise(
  id: string,
  segment: LearnSegment,
  target: VocabItem,
  pool: readonly VocabItem[],
  allVocabItems: readonly VocabItem[],
  rng: () => number,
): LearnExercise {
  const distractors = pickVocabDistractors(
    target,
    pool,
    allVocabItems,
    rng,
    (item) => item.romaji,
    3,
  );
  const options: ExerciseOption[] = shuffleWithRng(
    [target, ...distractors],
    rng,
  ).map((item) => ({
    id: item.romaji,
    label: item.romaji,
    itemId: item.id,
  }));

  return {
    id,
    segment,
    kind: "reading_decoding",
    competency: "reading",
    activityType: "reading",
    itemId: target.id,
    itemType: "vocab",
    promptText: "Pilih cara baca (romaji) yang tepat untuk kosakata berikut.",
    promptChar: target.kana,
    promptMeaning: target.meaningId,
    promptSegments: target.segments,
    audioText: target.audioText,
    audioPath: target.audioPath,
    options,
    expectedAnswer: target.romaji,
    hintText: `Arti: "${target.meaningId}". ${target.noteId}`,
    explanationOnWrong: `${target.kana} dibaca "${target.romaji}" (${target.meaningId}). ${target.noteId}`,
  };
}

export function buildVocabListeningExercise(
  id: string,
  segment: LearnSegment,
  target: VocabItem,
  pool: readonly VocabItem[],
  allVocabItems: readonly VocabItem[],
  rng: () => number,
): LearnExercise {
  const distractors = pickVocabDistractors(
    target,
    pool,
    allVocabItems,
    rng,
    (item) => item.kana,
    3,
  );
  const options: ExerciseOption[] = shuffleWithRng(
    [target, ...distractors],
    rng,
  ).map((item) => ({
    id: item.id,
    label: item.kana,
    sublabel: item.meaningId,
    itemId: item.id,
  }));

  return {
    id,
    segment,
    kind: "listening_vocab",
    competency: "listening",
    activityType: "listening",
    itemId: target.id,
    itemType: "vocab",
    promptText: "Dengarkan audio kosakata berikut, lalu pilih kata yang diucapkan.",
    promptRomaji: target.romaji,
    audioText: target.audioText,
    audioPath: target.audioPath,
    options,
    expectedAnswer: target.id,
    hintText: `Arti kata ini berkaitan dengan: ${target.topic}.`,
    explanationOnWrong: `Audio tersebut adalah ${target.kana} (${target.romaji}) yang berarti "${target.meaningId}".`,
  };
}

export function buildVocabRecallChoiceExercise(
  id: string,
  segment: LearnSegment,
  target: VocabItem,
  pool: readonly VocabItem[],
  allVocabItems: readonly VocabItem[],
  rng: () => number,
): LearnExercise {
  const distractors = pickVocabDistractors(
    target,
    pool,
    allVocabItems,
    rng,
    (item) => item.kana,
    3,
  );
  const options: ExerciseOption[] = shuffleWithRng(
    [target, ...distractors],
    rng,
  ).map((item) => ({
    id: item.id,
    label: item.kana,
    itemId: item.id,
  }));

  return {
    id,
    segment,
    kind: "recall_choice",
    competency: "recall",
    activityType: "recall",
    itemId: target.id,
    itemType: "vocab",
    promptText: `Pilih kata bahasa Jepang yang berarti "${target.meaningId}".`,
    promptMeaning: target.meaningId,
    promptRomaji: target.meaningId,
    audioText: target.audioText,
    audioPath: target.audioPath,
    options,
    expectedAnswer: target.id,
    hintText: `Topik: ${target.topic}. ${target.noteId}`,
    explanationOnWrong: `"${target.meaningId}" dalam bahasa Jepang adalah ${target.kana} (${target.romaji}).`,
  };
}

function buildKanaHandwritingExposureExercise(
  id: string,
  segment: LearnSegment,
  item: KanaItem,
): LearnExercise | null {
  const strokeData = getKanaStrokeData(item.char);
  if (!strokeData) return null;

  const slot: LearnHandwritingSlot = {
    char: item.char,
    romaji: item.romaji,
    noteId: item.noteId,
    strokeData,
  };

  return {
    id,
    segment,
    kind: "handwriting_exposure",
    competency: "handwriting",
    activityType: "handwriting_tracing",
    itemId: item.id,
    itemType: "kana",
    promptText: `Jiplak ringan karakter ${item.char} (${item.romaji}) untuk mengenal urutan goresan.`,
    promptChar: item.char,
    promptRomaji: item.romaji,
    handwritingSlots: [slot],
    audioText: getAudioText(item),
    audioPath: item.audioPath,
    expectedAnswer: item.char,
    hintText: item.noteId,
    explanationOnWrong: `Ikuti urutan goresan ${item.char} (${item.romaji}).`,
  };
}

function buildVocabHandwritingExposureExercise(
  id: string,
  segment: LearnSegment,
  vocab: VocabItem,
): LearnExercise | null {
  const slots: LearnHandwritingSlot[] = [];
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

  return {
    id,
    segment,
    kind: "handwriting_exposure",
    competency: "handwriting",
    activityType: "handwriting_tracing",
    itemId: vocab.id,
    itemType: "vocab",
    promptText: `Selingan menulis: jiplak kata ${vocab.kana} (${vocab.meaningId}).`,
    promptChar: vocab.kana,
    promptRomaji: vocab.romaji,
    promptMeaning: vocab.meaningId,
    handwritingSlots: slots,
    audioText: vocab.audioText,
    audioPath: vocab.audioPath,
    expectedAnswer: vocab.kana,
    hintText: vocab.noteId,
    explanationOnWrong: `${vocab.kana} (${vocab.romaji}) berarti "${vocab.meaningId}".`,
  };
}

function scoreRecallPriorityById(
  itemId: string,
  snapshotsByItem: Map<string, PriorCompetencySnapshot[]>,
  activeErrorPatterns: readonly ActiveErrorSummary[],
  immediatePriorIds: Set<string>,
  now: Date,
): number {
  const rows = snapshotsByItem.get(itemId) ?? [];
  const base = immediatePriorIds.has(itemId) ? 25 : 0;

  if (rows.length === 0) {
    return base + 50;
  }

  let bestHybrid = 0;
  for (const row of rows) {
    const scored = scoreReviewPriority(
      {
        itemId: row.itemId,
        competency: row.competency as CompetencyType,
        masteryStatus: row.masteryStatus,
        accuracyScore: row.accuracyScore,
        nextReviewAt: row.nextReviewAt,
        lastPracticedAt: row.lastPracticedAt,
      },
      activeErrorPatterns,
      now,
    );
    if (scored.priorityScore > bestHybrid) {
      bestHybrid = scored.priorityScore;
    }
  }

  return base + bestHybrid;
}

export interface ComposeLearnSessionInput {
  unit: UnitDefinition;
  priorUnits: readonly UnitDefinition[];
  allItems?: readonly KanaItem[];
  allVocabItems?: readonly VocabItem[];
  competencySnapshot?: readonly PriorCompetencySnapshot[];
  activeErrorPatterns?: readonly ActiveErrorSummary[];
  scaffoldingItemIds?: readonly string[];
  romajiStageByKanaId?: Record<string, RomajiStage>;
  recallTargetCount?: number;
  nextUnitId?: string | null;
  seed?: number;
  now?: Date;
}

export function composeLearnSession({
  unit,
  priorUnits,
  allItems,
  allVocabItems = VOCAB_ITEMS,
  competencySnapshot = [],
  activeErrorPatterns = [],
  romajiStageByKanaId,
  recallTargetCount,
  nextUnitId = null,
  seed = 42,
  now = new Date(),
}: ComposeLearnSessionInput): LearnSessionPlan {
  const rng = mulberry32(seed);
  const snapshotsByItem = new Map<string, PriorCompetencySnapshot[]>();
  for (const row of competencySnapshot) {
    const list = snapshotsByItem.get(row.itemId) ?? [];
    list.push(row);
    snapshotsByItem.set(row.itemId, list);
  }

  const immediatePriorUnit =
    priorUnits.length > 0
      ? [...priorUnits].sort((a, b) => b.order - a.order)[0]
      : undefined;
  const immediatePriorIds = new Set(immediatePriorUnit?.targetItemIds ?? []);

  // =========================================================================
  // Vocabulary Learn Session
  // =========================================================================
  if (unit.materialId === "vocabulary") {
    const vocabById = new Map(allVocabItems.map((item) => [item.id, item]));
    const introVocabItems = unit.targetItemIds
      .map((id) => vocabById.get(id))
      .filter((item): item is VocabItem => Boolean(item));

    const seenPrior = new Set<string>();
    const priorVocabItems: VocabItem[] = [];
    for (const priorUnit of priorUnits) {
      if (priorUnit.materialId !== "vocabulary") continue;
      for (const id of priorUnit.targetItemIds) {
        if (seenPrior.has(id)) continue;
        const found = vocabById.get(id);
        if (found) {
          seenPrior.add(id);
          priorVocabItems.push(found);
        }
      }
    }

    const recallExercises: LearnExercise[] = [];
    if (priorVocabItems.length > 0) {
      const ranked = [...priorVocabItems].sort((a, b) => {
        const diff =
          scoreRecallPriorityById(
            b.id,
            snapshotsByItem,
            activeErrorPatterns,
            immediatePriorIds,
            now,
          ) -
          scoreRecallPriorityById(
            a.id,
            snapshotsByItem,
            activeErrorPatterns,
            immediatePriorIds,
            now,
          );
        if (diff !== 0) return diff;
        return rng() - 0.5;
      });
      const count = Math.min(Math.max(1, recallTargetCount ?? 4), ranked.length);
      ranked.slice(0, count).forEach((vocab, idx) => {
        const exId = `${unit.id}-recall-${idx + 1}-${vocab.id}`;
        if (idx % 3 === 0) {
          recallExercises.push(
            buildVocabReadingMeaningExercise(
              exId,
              "recall",
              vocab,
              priorVocabItems,
              allVocabItems,
              rng,
            ),
          );
        } else if (idx % 3 === 1) {
          recallExercises.push(
            buildVocabListeningExercise(
              exId,
              "recall",
              vocab,
              priorVocabItems,
              allVocabItems,
              rng,
            ),
          );
        } else {
          recallExercises.push(
            buildVocabRecallChoiceExercise(
              exId,
              "recall",
              vocab,
              priorVocabItems,
              allVocabItems,
              rng,
            ),
          );
        }
      });
    }

    const vocabPool = [...introVocabItems, ...priorVocabItems];
    const newLearningExercises: LearnExercise[] = [];
    introVocabItems.forEach((vocab, idx) => {
      newLearningExercises.push(
        buildVocabReadingMeaningExercise(
          `${unit.id}-new-read-${idx + 1}-${vocab.id}`,
          "new_learning",
          vocab,
          vocabPool,
          allVocabItems,
          rng,
        ),
      );
    });
    shuffleWithRng(introVocabItems, rng).forEach((vocab, idx) => {
      newLearningExercises.push(
        buildVocabListeningExercise(
          `${unit.id}-new-lis-${idx + 1}-${vocab.id}`,
          "new_learning",
          vocab,
          vocabPool,
          allVocabItems,
          rng,
        ),
      );
    });

    // Selingan menulis eksposur: 1 kata pendek (2-3 huruf bila tersedia)
    const vocabExposureCandidate = [...introVocabItems].sort((a, b) => {
      const aPreferred = a.segments.length >= 2 && a.segments.length <= 3 ? 0 : 1;
      const bPreferred = b.segments.length >= 2 && b.segments.length <= 3 ? 0 : 1;
      if (aPreferred !== bPreferred) return aPreferred - bPreferred;
      return a.segments.length - b.segments.length;
    });
    for (const candidate of vocabExposureCandidate) {
      const exposure = buildVocabHandwritingExposureExercise(
        `${unit.id}-new-hw-${candidate.id}`,
        "new_learning",
        candidate,
      );
      if (exposure) {
        newLearningExercises.push(exposure);
        break;
      }
    }

    const mixedRaw: LearnExercise[] = [];
    shuffleWithRng(introVocabItems, rng).forEach((vocab, idx) => {
      const exId = `${unit.id}-mix-cur-${idx + 1}-${vocab.id}`;
      if (idx % 3 === 0) {
        mixedRaw.push(
          buildVocabReadingDecodingExercise(
            exId,
            "mixed_practice",
            vocab,
            vocabPool,
            allVocabItems,
            rng,
          ),
        );
      } else if (idx % 3 === 1) {
        mixedRaw.push(
          buildVocabRecallChoiceExercise(
            exId,
            "mixed_practice",
            vocab,
            vocabPool,
            allVocabItems,
            rng,
          ),
        );
      } else {
        mixedRaw.push(
          buildVocabListeningExercise(
            exId,
            "mixed_practice",
            vocab,
            vocabPool,
            allVocabItems,
            rng,
          ),
        );
      }
    });

    if (priorVocabItems.length > 0) {
      shuffleWithRng(priorVocabItems, rng)
        .slice(0, Math.min(2, priorVocabItems.length))
        .forEach((vocab, idx) => {
          mixedRaw.push(
            buildVocabReadingMeaningExercise(
              `${unit.id}-mix-pri-${idx + 1}-${vocab.id}`,
              "mixed_practice",
              vocab,
              vocabPool,
              allVocabItems,
              rng,
            ),
          );
        });
    }

    return {
      materialId: "vocabulary",
      unitId: unit.id,
      unitOrder: unit.order,
      unitTitle: unit.title,
      unitSubtitle: unit.subtitle,
      canDoObjective: unit.canDoObjective,
      explanation: unit.explanation,
      sampleWords: unit.sampleWords,
      introItems: [],
      introVocabItems,
      romajiStageByKanaId,
      recallExercises,
      newLearningExercises,
      mixedPracticeExercises: shuffleWithRng(mixedRaw, rng),
      nextUnitId,
    };
  }

  // =========================================================================
  // Kana Learn Session (Hiragana & Katakana)
  // =========================================================================
  const resolvedKanaItems =
    allItems ?? getKanaItemsByMaterial(unit.materialId);
  const itemsById = new Map(resolvedKanaItems.map((item) => [item.id, item]));

  const introItems = unit.targetItemIds
    .map((id) => itemsById.get(id))
    .filter((item): item is KanaItem => Boolean(item));

  const seenPriorIds = new Set<string>();
  const priorItems: KanaItem[] = [];
  for (const priorUnit of priorUnits) {
    if (priorUnit.materialId !== unit.materialId) continue;
    for (const id of priorUnit.targetItemIds) {
      if (seenPriorIds.has(id)) continue;
      const item = itemsById.get(id);
      if (item) {
        seenPriorIds.add(id);
        priorItems.push(item);
      }
    }
  }

  const recallExercises: LearnExercise[] = [];
  if (priorItems.length > 0) {
    const rankedPrior = [...priorItems].sort((a, b) => {
      const diff =
        scoreRecallPriorityById(
          b.id,
          snapshotsByItem,
          activeErrorPatterns,
          immediatePriorIds,
          now,
        ) -
        scoreRecallPriorityById(
          a.id,
          snapshotsByItem,
          activeErrorPatterns,
          immediatePriorIds,
          now,
        );
      if (diff !== 0) return diff;
      return rng() - 0.5;
    });

    const desiredCount = Math.max(1, recallTargetCount ?? 5);
    const effectiveRecallCount = Math.min(desiredCount, rankedPrior.length);
    const chosenPrior: KanaItem[] = [];
    const chosenIds = new Set<string>();

    const immediateCandidates = rankedPrior.filter((item) =>
      immediatePriorIds.has(item.id),
    );
    for (const item of immediateCandidates.slice(
      0,
      Math.min(2, effectiveRecallCount),
    )) {
      chosenPrior.push(item);
      chosenIds.add(item.id);
    }

    for (const item of rankedPrior) {
      if (chosenPrior.length >= effectiveRecallCount) break;
      if (chosenIds.has(item.id)) continue;
      chosenPrior.push(item);
      chosenIds.add(item.id);
    }

    const recallPool = [...priorItems];
    const patternKinds = [
      "visual_recognition",
      "sound_recognition",
      "recall_typing",
      "visual_recognition",
      "sound_recognition",
    ] as const;

    chosenPrior.forEach((item, index) => {
      const desired = patternKinds[index % patternKinds.length];
      const exId = `${unit.id}-recall-${index + 1}-${item.id}`;
      if (desired === "recall_typing" && !isSpecialKana(item)) {
        recallExercises.push(buildRecallTypingExercise(exId, "recall", item));
      } else if (desired === "sound_recognition") {
        recallExercises.push(
          buildSoundRecognitionExercise(
            exId,
            "recall",
            item,
            recallPool,
            resolvedKanaItems,
            rng,
          ),
        );
      } else {
        recallExercises.push(
          buildVisualRecognitionExercise(
            exId,
            "recall",
            item,
            recallPool,
            resolvedKanaItems,
            rng,
          ),
        );
      }
    });
  }

  const newLearningExercises: LearnExercise[] = [];
  const newPool = [...introItems, ...priorItems];

  if (introItems.length <= 5) {
    introItems.forEach((item, index) => {
      newLearningExercises.push(
        buildVisualRecognitionExercise(
          `${unit.id}-new-vis-${index + 1}-${item.id}`,
          "new_learning",
          item,
          newPool,
          resolvedKanaItems,
          rng,
        ),
      );
    });
    shuffleWithRng(introItems, rng).forEach((item, index) => {
      newLearningExercises.push(
        buildSoundRecognitionExercise(
          `${unit.id}-new-snd-${index + 1}-${item.id}`,
          "new_learning",
          item,
          newPool,
          resolvedKanaItems,
          rng,
        ),
      );
    });
  } else {
    introItems.forEach((item, index) => {
      if (index % 2 === 0) {
        newLearningExercises.push(
          buildVisualRecognitionExercise(
            `${unit.id}-new-vis-${index + 1}-${item.id}`,
            "new_learning",
            item,
            newPool,
            resolvedKanaItems,
            rng,
          ),
        );
      } else {
        newLearningExercises.push(
          buildSoundRecognitionExercise(
            `${unit.id}-new-snd-${index + 1}-${item.id}`,
            "new_learning",
            item,
            newPool,
            resolvedKanaItems,
            rng,
          ),
        );
      }
    });
  }

  // Selingan menulis eksposur: hingga 2 karakter baru dari unit ini
  let kanaExposureAdded = 0;
  for (const item of introItems) {
    if (kanaExposureAdded >= 2) break;
    const exposure = buildKanaHandwritingExposureExercise(
      `${unit.id}-new-hw-${kanaExposureAdded + 1}-${item.id}`,
      "new_learning",
      item,
    );
    if (exposure) {
      newLearningExercises.push(exposure);
      kanaExposureAdded += 1;
    }
  }

  const mixedRaw: LearnExercise[] = [];
  const currentMixedTargets = shuffleWithRng(introItems, rng).slice(0, 6);

  currentMixedTargets.forEach((item, index) => {
    const exId = `${unit.id}-mix-cur-${index + 1}-${item.id}`;
    if (isSpecialKana(item) || index % 2 === 0) {
      mixedRaw.push(
        buildRecallChoiceExercise(
          exId,
          "mixed_practice",
          item,
          newPool,
          resolvedKanaItems,
          rng,
        ),
      );
    } else {
      mixedRaw.push(buildRecallTypingExercise(exId, "mixed_practice", item));
    }
  });

  if (introItems.length === 1 && isSpecialKana(introItems[0])) {
    mixedRaw.push(
      buildVisualRecognitionExercise(
        `${unit.id}-mix-cur-extra-${introItems[0].id}`,
        "mixed_practice",
        introItems[0],
        newPool,
        resolvedKanaItems,
        rng,
      ),
    );
  }

  if (priorItems.length > 0) {
    const priorMixedTargets = shuffleWithRng(priorItems, rng).slice(
      0,
      Math.min(3, priorItems.length),
    );
    priorMixedTargets.forEach((item, index) => {
      const exId = `${unit.id}-mix-pri-${index + 1}-${item.id}`;
      if (index % 2 === 1 && !isSpecialKana(item)) {
        mixedRaw.push(buildRecallTypingExercise(exId, "mixed_practice", item));
      } else {
        mixedRaw.push(
          buildSoundRecognitionExercise(
            exId,
            "mixed_practice",
            item,
            newPool,
            resolvedKanaItems,
            rng,
          ),
        );
      }
    });
  }

  return {
    materialId: unit.materialId,
    unitId: unit.id,
    unitOrder: unit.order,
    unitTitle: unit.title,
    unitSubtitle: unit.subtitle,
    canDoObjective: unit.canDoObjective,
    explanation: unit.explanation,
    sampleWords: unit.sampleWords,
    introItems,
    romajiStageByKanaId,
    recallExercises,
    newLearningExercises,
    mixedPracticeExercises: shuffleWithRng(mixedRaw, rng),
    nextUnitId,
  };
}

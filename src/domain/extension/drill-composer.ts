import {
  ALL_VOCAB_ITEMS,
  getKanaById,
  getKanaScript,
} from "@/content/registry";
import type { KanaItem, VocabItem } from "@/content/types";
import {
  getAcceptedVocabRomajiAnswers,
  normalizeRomajiInput,
} from "@/domain/session/learn-composer";
import type { PriorCompetencySnapshot } from "@/domain/session/types";

export type ExtensionScriptFilter = "mixed" | "hiragana" | "katakana";

export interface ExtensionDrillSegment {
  char: string;
  romaji: string;
  kanaItemId: string;
}

export interface ExtensionDrillItem {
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
  segments: ExtensionDrillSegment[];
}

export interface ExtensionDrillSummary {
  unlockedHiraganaCount: number;
  unlockedKatakanaCount: number;
  completedUnitsCount: number;
  fallbackStarterUsed: boolean;
}

export interface ExtensionDrillBatch {
  items: ExtensionDrillItem[];
  summary: ExtensionDrillSummary;
}

export interface ComposeExtensionDrillInput {
  unlockedKanaIds: readonly string[];
  completedUnitsCount: number;
  competencySnapshots: readonly PriorCompetencySnapshot[];
  activeErrorItemIds?: readonly string[];
  count?: number;
  scriptFilter?: ExtensionScriptFilter;
  seed?: number;
  now?: Date;
}

const STARTER_HIRAGANA_IDS = [
  "hira-a",
  "hira-i",
  "hira-u",
  "hira-e",
  "hira-o",
] as const;

const SOKUON_ELIGIBLE_CONSONANTS = new Set(["k", "s", "t", "p", "c"]);

const VOWEL_TO_MACRON: Record<string, string> = {
  a: "ā",
  i: "ī",
  u: "ū",
  e: "ē",
  o: "ō",
};

const VOWEL_LONG_VARIANTS: Record<string, readonly string[]> = {
  a: ["aa", "a"],
  i: ["ii", "i"],
  u: ["uu", "u"],
  e: ["ee", "ei", "e"],
  o: ["oo", "ou", "o"],
};

const KANA_ALTERNATIVE_ROMAJI: Record<string, readonly string[]> = {
  shi: ["shi", "si"],
  chi: ["chi", "ti"],
  tsu: ["tsu", "tu"],
  fu: ["fu", "hu"],
  ji: ["ji", "zi"],
  zu: ["zu", "du"],
  sha: ["sha", "sya"],
  shu: ["shu", "syu"],
  sho: ["sho", "syo"],
  cha: ["cha", "tya"],
  chu: ["chu", "tyu"],
  cho: ["cho", "tyo"],
  ja: ["ja", "zya", "jya"],
  ju: ["ju", "zyu", "jyu"],
  jo: ["jo", "zyo", "jyo"],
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

function normalizeExtensionRomaji(value: string): string {
  return normalizeRomajiInput(value).replace(/['’]/g, "");
}

function pickWeightedIndex(
  weights: readonly number[],
  rng: () => number,
): number {
  const total = weights.reduce((sum, w) => sum + Math.max(0.01, w), 0);
  let target = rng() * total;
  for (let i = 0; i < weights.length; i++) {
    target -= Math.max(0.01, weights[i]);
    if (target <= 0) return i;
  }
  return weights.length - 1;
}

function buildWeightMap(
  snapshots: readonly PriorCompetencySnapshot[],
  activeErrorItemIds: readonly string[],
  now: Date,
): Map<string, number> {
  const errorSet = new Set(activeErrorItemIds);
  const weightMap = new Map<string, number>();

  for (const snap of snapshots) {
    let weight = 1.0;
    if (snap.masteryStatus === "not_yet_mastered" || snap.accuracyScore < 0.75) {
      weight = 2.2;
    } else if (snap.masteryStatus === "developing") {
      weight = 1.5;
    }
    if (
      snap.nextReviewAt &&
      new Date(snap.nextReviewAt).getTime() <= now.getTime()
    ) {
      weight = Math.max(weight, 2.0);
    }
    const existing = weightMap.get(snap.itemId) ?? 1.0;
    weightMap.set(snap.itemId, Math.max(existing, weight));
  }

  for (const itemId of errorSet) {
    weightMap.set(itemId, Math.max(weightMap.get(itemId) ?? 1.0, 3.2));
  }

  return weightMap;
}

function canFollowSokuon(item: KanaItem): boolean {
  if (
    item.category === "sokuon" ||
    item.category === "choonpu" ||
    item.id === "hira-n" ||
    item.id === "kata-n" ||
    item.id === "hira-wo" ||
    item.id === "kata-wo"
  ) {
    return false;
  }
  const firstChar = item.romaji.toLowerCase()[0];
  return Boolean(firstChar && SOKUON_ELIGIBLE_CONSONANTS.has(firstChar));
}

function extractTrailingVowel(romaji: string): string | null {
  const lower = romaji.toLowerCase();
  const last = lower[lower.length - 1];
  return last && last in VOWEL_TO_MACRON ? last : null;
}

function buildGeneratedRomajiAndAccepted(
  chosen: readonly KanaItem[],
): {
  displayRomaji: string;
  acceptedAnswers: string[];
  segments: ExtensionDrillSegment[];
} {
  let displayRomaji = "";
  let variantPaths: string[] = [""];
  const segments: ExtensionDrillSegment[] = [];

  const appendVariants = (options: readonly string[]) => {
    const next: string[] = [];
    const uniqueOptions = Array.from(new Set(options));
    for (const prefix of variantPaths) {
      for (const opt of uniqueOptions) {
        next.push(prefix + opt);
        if (next.length >= 48) break;
      }
      if (next.length >= 48) break;
    }
    variantPaths = next;
  };

  for (let i = 0; i < chosen.length; i++) {
    const current = chosen[i];

    if (current.category === "sokuon") {
      const nextItem = chosen[i + 1];
      if (!nextItem) continue;
      const nextLower = nextItem.romaji.toLowerCase();
      const firstConsonant = nextLower[0] ?? "";
      const doubled = firstConsonant;
      displayRomaji += doubled;
      segments.push({
        char: current.char,
        romaji: doubled,
        kanaItemId: current.id,
      });

      // Handle っち -> cchi / tchi
      if (nextLower.startsWith("ch")) {
        appendVariants(["c", "t"]);
      } else {
        appendVariants([doubled]);
      }
      continue;
    }

    if (current.category === "choonpu") {
      const prev = chosen[i - 1];
      const vowel = prev ? extractTrailingVowel(prev.romaji) : null;
      if (vowel) {
        // Replace trailing vowel in displayRomaji with macron form
        if (displayRomaji.endsWith(vowel)) {
          displayRomaji =
            displayRomaji.slice(0, -1) + (VOWEL_TO_MACRON[vowel] ?? vowel);
        } else {
          displayRomaji += vowel;
        }
        segments.push({
          char: current.char,
          romaji: vowel,
          kanaItemId: current.id,
        });

        // Replace trailing vowel in each variant path with long vowel alternatives
        const longOpts = VOWEL_LONG_VARIANTS[vowel] ?? [vowel];
        const next: string[] = [];
        for (const path of variantPaths) {
          const base = path.endsWith(vowel) ? path.slice(0, -1) : path;
          for (const opt of longOpts) {
            next.push(base + opt);
            if (next.length >= 48) break;
          }
          if (next.length >= 48) break;
        }
        variantPaths = next;
      }
      continue;
    }

    if (current.id === "hira-n" || current.id === "kata-n") {
      displayRomaji += "n";
      segments.push({
        char: current.char,
        romaji: "n",
        kanaItemId: current.id,
      });
      const nextItem = chosen[i + 1];
      const nextStart = nextItem?.romaji.toLowerCase()[0] ?? "";
      const nVariants =
        nextStart === "b" || nextStart === "p" || nextStart === "m"
          ? ["n", "nn", "m"]
          : ["n", "nn"];
      appendVariants(nVariants);
      continue;
    }

    const baseRomaji = current.romaji.toLowerCase();
    displayRomaji += baseRomaji;
    segments.push({
      char: current.char,
      romaji: baseRomaji,
      kanaItemId: current.id,
    });

    const alts = KANA_ALTERNATIVE_ROMAJI[baseRomaji] ?? [baseRomaji];
    appendVariants(alts);
  }

  const accepted = new Set<string>();
  accepted.add(normalizeExtensionRomaji(displayRomaji));
  for (const variant of variantPaths) {
    const normalized = normalizeExtensionRomaji(variant);
    if (normalized) accepted.add(normalized);
  }

  return {
    displayRomaji,
    acceptedAnswers: Array.from(accepted),
    segments,
  };
}

function generatePhonotacticWord(
  script: "hiragana" | "katakana",
  pool: readonly KanaItem[],
  weightMap: Map<string, number>,
  rng: () => number,
  usedKanaStrings: ReadonlySet<string>,
  serial: number,
): ExtensionDrillItem | null {
  const regular = pool.filter(
    (item) =>
      item.category !== "sokuon" &&
      item.category !== "choonpu" &&
      item.id !== "hira-n" &&
      item.id !== "kata-n" &&
      item.id !== "hira-wo" &&
      item.id !== "kata-wo",
  );
  if (regular.length === 0) return null;

  const moraicN = pool.find(
    (item) => item.id === "hira-n" || item.id === "kata-n",
  );
  const sokuon = pool.find((item) => item.category === "sokuon");
  const choonpu =
    script === "katakana"
      ? pool.find((item) => item.category === "choonpu")
      : undefined;
  const sokuonFollowers = regular.filter(canFollowSokuon);

  const minLen = 3;
  const maxLen = regular.length >= 15 ? 6 : 5;

  const regularWeights = regular.map((item) => weightMap.get(item.id) ?? 1.0);

  for (let attempt = 0; attempt < 20; attempt++) {
    const targetLen = minLen + Math.floor(rng() * (maxLen - minLen + 1));
    const chosen: KanaItem[] = [];
    let usedN = false;
    let usedSokuon = false;
    let usedChoonpu = false;

    const pickRegular = (avoidId?: string, avoidDoubleId?: string): KanaItem => {
      const candidates = regular.filter((item) => {
        if (regular.length >= 4 && avoidId && item.id === avoidId) return false;
        if (avoidDoubleId && item.id === avoidDoubleId) return false;
        return true;
      });
      const list = candidates.length > 0 ? candidates : regular;
      const weights =
        list === regular
          ? regularWeights
          : list.map((item) => weightMap.get(item.id) ?? 1.0);
      return list[pickWeightedIndex(weights, rng)];
    };

    for (let pos = 0; pos < targetLen; pos++) {
      const prev = chosen[pos - 1];
      const prevPrev = chosen[pos - 2];
      const avoidTripleId =
        prev && prevPrev && prev.id === prevPrev.id ? prev.id : undefined;

      if (pos === 0) {
        chosen.push(pickRegular());
        continue;
      }

      // If previous token was sokuon, MUST follow with a valid k/s/t/p kana
      if (prev?.category === "sokuon") {
        const followerWeights = sokuonFollowers.map(
          (item) => weightMap.get(item.id) ?? 1.0,
        );
        chosen.push(sokuonFollowers[pickWeightedIndex(followerWeights, rng)]);
        continue;
      }

      const isLast = pos === targetLen - 1;
      const roll = rng();

      // Optional sokuon in middle position
      if (
        !isLast &&
        !usedSokuon &&
        sokuon &&
        sokuonFollowers.length > 0 &&
        prev &&
        prev.category !== "choonpu" &&
        prev.id !== "hira-n" &&
        prev.id !== "kata-n" &&
        roll < 0.14
      ) {
        chosen.push(sokuon);
        usedSokuon = true;
        continue;
      }

      // Optional choonpu for Katakana after a regular kana with a vowel
      if (
        !usedChoonpu &&
        choonpu &&
        prev &&
        prev.category !== "choonpu" &&
        prev.id !== "kata-n" &&
        extractTrailingVowel(prev.romaji) !== null &&
        roll >= 0.14 &&
        roll < 0.3
      ) {
        chosen.push(choonpu);
        usedChoonpu = true;
        continue;
      }

      // Optional moraic N (ん/ン)
      if (
        !usedN &&
        moraicN &&
        prev &&
        prev.id !== "hira-n" &&
        prev.id !== "kata-n" &&
        roll >= 0.3 &&
        roll < 0.44
      ) {
        chosen.push(moraicN);
        usedN = true;
        continue;
      }

      chosen.push(pickRegular(prev?.id, avoidTripleId));
    }

    const kana = chosen.map((item) => item.char).join("");
    if (usedKanaStrings.has(kana)) continue;

    const { displayRomaji, acceptedAnswers, segments } =
      buildGeneratedRomajiAndAccepted(chosen);
    const kanaItemIds = Array.from(new Set(chosen.map((item) => item.id)));

    return {
      id: `ext-gen-${script}-${serial}-${kana}`,
      source: "generated",
      script,
      kana,
      displayRomaji,
      acceptedAnswers,
      moraCount: chosen.length,
      kanaItemIds,
      segments,
    };
  }

  return null;
}

function toVocabDrillItem(vocab: VocabItem, serial: number): ExtensionDrillItem {
  const acceptedAnswers = Array.from(
    new Set(
      getAcceptedVocabRomajiAnswers(vocab).map(normalizeExtensionRomaji),
    ),
  );
  return {
    id: `ext-vocab-${serial}-${vocab.id}`,
    source: "vocab",
    script: vocab.scriptType,
    kana: vocab.kana,
    displayRomaji: vocab.romaji,
    acceptedAnswers,
    moraCount: vocab.segments.length,
    meaningId: vocab.meaningId,
    noteId: vocab.noteId,
    vocabId: vocab.id,
    kanaItemIds: [...vocab.requiredKanaIds],
    segments: vocab.segments.map((seg) => ({
      char: seg.char,
      romaji: seg.romaji,
      kanaItemId: seg.kanaItemId,
    })),
  };
}

export function composeExtensionDrillBatch(
  input: ComposeExtensionDrillInput,
): ExtensionDrillBatch {
  const count = Math.min(10, Math.max(1, Math.round(input.count ?? 5)));
  const scriptFilter: ExtensionScriptFilter = input.scriptFilter ?? "mixed";
  const now = input.now ?? new Date();
  const rng = mulberry32(
    input.seed ?? (now.getTime() ^ (count * 2654435761)),
  );

  const uniqueUnlockedIds = Array.from(
    new Set(
      input.unlockedKanaIds.filter((id) => Boolean(getKanaById(id))),
    ),
  );

  const fallbackStarterUsed = uniqueUnlockedIds.length === 0;
  const effectiveIds = fallbackStarterUsed
    ? [...STARTER_HIRAGANA_IDS]
    : uniqueUnlockedIds;

  const unlockedKanaItems = effectiveIds
    .map((id) => getKanaById(id))
    .filter((item): item is KanaItem => Boolean(item));

  const unlockedHiragana = unlockedKanaItems.filter(
    (item) => getKanaScript(item) === "hiragana",
  );
  const unlockedKatakana = unlockedKanaItems.filter(
    (item) => getKanaScript(item) === "katakana",
  );

  const effectiveSet = new Set(effectiveIds);
  const weightMap = buildWeightMap(
    input.competencySnapshots,
    input.activeErrorItemIds ?? [],
    now,
  );

  // Eligible real vocabulary: >= 3 mora & every required kana unlocked
  const eligibleVocab = ALL_VOCAB_ITEMS.filter((vocab) => {
    if (vocab.segments.length < 3) return false;
    if (scriptFilter === "hiragana" && vocab.scriptType !== "hiragana") {
      return false;
    }
    if (scriptFilter === "katakana" && vocab.scriptType !== "katakana") {
      return false;
    }
    return vocab.requiredKanaIds.every((id) => effectiveSet.has(id));
  });

  // Determine available generation scripts
  const availableGenScripts: ("hiragana" | "katakana")[] = [];
  if (
    (scriptFilter === "mixed" || scriptFilter === "hiragana") &&
    unlockedHiragana.length > 0
  ) {
    availableGenScripts.push("hiragana");
  }
  if (
    (scriptFilter === "mixed" || scriptFilter === "katakana") &&
    unlockedKatakana.length > 0
  ) {
    availableGenScripts.push("katakana");
  }
  if (availableGenScripts.length === 0) {
    if (unlockedHiragana.length > 0) availableGenScripts.push("hiragana");
    else if (unlockedKatakana.length > 0) availableGenScripts.push("katakana");
  }

  // Aim for balanced mix: ~60% real vocab (>= 3 mora) + ~40% phonotactic drills
  const maxVocabTarget =
    availableGenScripts.length > 0
      ? Math.min(eligibleVocab.length, Math.max(1, Math.floor(count * 0.6)))
      : Math.min(eligibleVocab.length, count);

  const items: ExtensionDrillItem[] = [];
  const usedKanaStrings = new Set<string>();
  const remainingVocab = [...eligibleVocab];

  for (let i = 0; i < maxVocabTarget && remainingVocab.length > 0; i++) {
    const weights = remainingVocab.map((vocab) => {
      const vocabWeight = weightMap.get(vocab.id) ?? 1.2;
      const kanaWeightSum = vocab.requiredKanaIds.reduce(
        (sum, id) => sum + (weightMap.get(id) ?? 1.0),
        0,
      );
      const avgKanaWeight =
        vocab.requiredKanaIds.length > 0
          ? kanaWeightSum / vocab.requiredKanaIds.length
          : 1.0;
      return Math.max(vocabWeight, avgKanaWeight);
    });

    const pickedIdx = pickWeightedIndex(weights, rng);
    const [picked] = remainingVocab.splice(pickedIdx, 1);
    if (!picked || usedKanaStrings.has(picked.kana)) continue;

    usedKanaStrings.add(picked.kana);
    items.push(toVocabDrillItem(picked, items.length + 1));
  }

  // Fill remaining slots with phonotactic 3-6 mora practice words
  let genSerial = 1;
  let guard = 0;
  while (items.length < count && availableGenScripts.length > 0 && guard < 30) {
    guard += 1;
    const script =
      availableGenScripts.length === 1
        ? availableGenScripts[0]
        : availableGenScripts[Math.floor(rng() * availableGenScripts.length)];
    const pool = script === "katakana" ? unlockedKatakana : unlockedHiragana;

    const generated = generatePhonotacticWord(
      script,
      pool,
      weightMap,
      rng,
      usedKanaStrings,
      genSerial,
    );
    if (generated) {
      usedKanaStrings.add(generated.kana);
      items.push(generated);
      genSerial += 1;
    }
  }

  // Shuffle final order so vocab & generated drills interleave naturally
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }

  return {
    items,
    summary: {
      unlockedHiraganaCount: fallbackStarterUsed ? 0 : unlockedHiragana.length,
      unlockedKatakanaCount: fallbackStarterUsed ? 0 : unlockedKatakana.length,
      completedUnitsCount: input.completedUnitsCount,
      fallbackStarterUsed,
    },
  };
}

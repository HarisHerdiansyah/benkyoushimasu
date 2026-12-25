import fs from "node:fs";
import path from "node:path";

const INPUT_PATH = process.argv[2] ?? "/tmp/graphicsJaKana.txt";
const OUTPUT_PATH = path.resolve("src/content/strokes/kana-strokes.json");

const raw = fs.readFileSync(INPUT_PATH, "utf8");
const lines = raw
  .split(/\r?\n/)
  .map((line) => line.trim())
  .filter(Boolean);

const entries = {};

for (const line of lines) {
  const parsed = JSON.parse(line);
  const char = parsed.character;
  const strokes = parsed.strokes;
  const rawMedians = parsed.medians;
  if (!char || !Array.isArray(strokes) || !Array.isArray(rawMedians)) {
    continue;
  }

  // Detect orientation using 'あ' stroke 2 (vertical downward)
  entries[char] = { strokes, rawMedians };
}

const aEntry = entries["あ"];
if (!aEntry) {
  throw new Error("Karakter 'あ' tidak ditemukan di graphicsJaKana.txt");
}
const aStroke2 = aEntry.rawMedians[1];
const startY = aStroke2[0][1];
const endY = aStroke2[aStroke2.length - 1][1];
const yFlipped = startY > endY;

console.log(
  `AnimCJK orientation check for 'あ' stroke 2: startY=${startY}, endY=${endY}, yFlipped=${yFlipped}`,
);

const output = {
  meta: {
    source: "parsimonhi/animCJK (graphicsJaKana.txt)",
    yFlipped,
    count: 0,
  },
  chars: {},
};

for (const [char, data] of Object.entries(entries)) {
  const medians = data.rawMedians.map((stroke) =>
    stroke.map(([x, y]) => {
      const topDownY = yFlipped ? 900 - y : y;
      return [
        Number((x / 1024).toFixed(3)),
        Number((topDownY / 1024).toFixed(3)),
      ];
    }),
  );

  output.chars[char] = {
    strokes: data.strokes,
    medians,
  };
  output.meta.count += 1;
}

fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
fs.writeFileSync(OUTPUT_PATH, JSON.stringify(output), "utf8");
console.log(
  `Generated ${OUTPUT_PATH} with ${output.meta.count} characters (${Math.round(
    fs.statSync(OUTPUT_PATH).size / 1024,
  )} KB).`,
);

// Sanity check 'あ' and 'い'
console.log(
  "'あ' stroke 1 normalized:",
  output.chars["あ"].medians[0][0],
  "->",
  output.chars["あ"].medians[0][output.chars["あ"].medians[0].length - 1],
);
console.log(
  "'あ' stroke 2 normalized:",
  output.chars["あ"].medians[1][0],
  "->",
  output.chars["あ"].medians[1][output.chars["あ"].medians[1].length - 1],
);
console.log(
  "'い' stroke 1 normalized:",
  output.chars["い"].medians[0][0],
  "->",
  output.chars["い"].medians[0][output.chars["い"].medians[0].length - 1],
);

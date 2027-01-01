import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const extRoot = path.resolve(__dirname, "..");
const repoRoot = path.resolve(extRoot, "..");
const srcDir = path.join(extRoot, "src");
const distDir = path.join(extRoot, "dist");
const esbuildBin = path.join(
  repoRoot,
  "node_modules",
  ".bin",
  process.platform === "win32" ? "esbuild.cmd" : "esbuild",
);

const COMMON_MANIFEST = {
  manifest_version: 3,
  name: "Benkyoushimasu — Latihan Baca Cepat",
  short_name: "Benkyoushimasu",
  version: "0.1.0",
  description:
    "Latihan baca singkat 4–5 soal Hiragana & Katakana (3–6 mora) terjadwal sesuai progres belajar Benkyoushimasu.",
  permissions: ["alarms", "storage", "tabs"],
  host_permissions: [
    "https://benkyoushimasu.vercel.app/*",
    "http://localhost/*",
    "http://127.0.0.1/*",
  ],
  action: {
    default_title: "Benkyoushimasu — Latihan Baca Cepat",
    default_popup: "popup.html",
    default_icon: {
      "192": "icons/icon-192.png",
      "512": "icons/icon-512.png",
    },
  },
  icons: {
    "192": "icons/icon-192.png",
    "512": "icons/icon-512.png",
  },
  content_scripts: [
    {
      matches: ["http://*/*", "https://*/*"],
      js: ["content.js"],
      run_at: "document_idle",
    },
  ],
};

const TARGETS = [
  {
    name: "chromium",
    manifest: {
      ...COMMON_MANIFEST,
      background: {
        service_worker: "background.js",
      },
    },
  },
  {
    name: "firefox",
    manifest: {
      ...COMMON_MANIFEST,
      background: {
        scripts: ["background.js"],
      },
      browser_specific_settings: {
        gecko: {
          id: "benkyoushimasu-drill@harisherdiansyah.dev",
          strict_min_version: "109.0",
        },
      },
    },
  },
];

const ENTRYPOINTS = ["background.ts", "content.ts", "popup.ts"];

rmSync(distDir, { recursive: true, force: true });

for (const target of TARGETS) {
  const outDir = path.join(distDir, target.name);
  const iconsDir = path.join(outDir, "icons");
  mkdirSync(iconsDir, { recursive: true });

  for (const entry of ENTRYPOINTS) {
    const inputPath = path.join(srcDir, entry);
    const outFile = path.join(outDir, entry.replace(/\.ts$/, ".js"));
    execFileSync(
      esbuildBin,
      [
        inputPath,
        "--bundle",
        "--format=iife",
        "--platform=browser",
        "--target=es2020",
        `--outfile=${outFile}`,
      ],
      { stdio: "inherit" },
    );
  }

  cpSync(path.join(srcDir, "popup.html"), path.join(outDir, "popup.html"));
  cpSync(path.join(srcDir, "popup.css"), path.join(outDir, "popup.css"));
  cpSync(
    path.join(repoRoot, "public", "icons", "icon-192.png"),
    path.join(iconsDir, "icon-192.png"),
  );
  cpSync(
    path.join(repoRoot, "public", "icons", "icon-512.png"),
    path.join(iconsDir, "icon-512.png"),
  );

  writeFileSync(
    path.join(outDir, "manifest.json"),
    `${JSON.stringify(target.manifest, null, 2)}\n`,
    "utf8",
  );
}

console.log(
  `Built Benkyoushimasu extensions:\n- ${path.join(distDir, "chromium")}\n- ${path.join(distDir, "firefox")}`,
);

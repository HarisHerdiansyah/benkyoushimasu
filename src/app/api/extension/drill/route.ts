import { getExtensionDrillBatch } from "@/db/repositories/extension";
import type { ExtensionScriptFilter } from "@/domain/extension/drill-composer";
import {
  extensionJson,
  extensionOptionsResponse,
  requireExtensionAuth,
} from "@/lib/extension-auth";
import { logSafeServerError } from "@/lib/prisma";

const VALID_SCRIPTS = new Set<ExtensionScriptFilter>([
  "mixed",
  "hiragana",
  "katakana",
]);

export async function OPTIONS(request: Request) {
  return extensionOptionsResponse(request);
}

export async function GET(request: Request) {
  const auth = await requireExtensionAuth(request);
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const rawCount = Number(url.searchParams.get("count") ?? "5");
  const count =
    Number.isFinite(rawCount) && rawCount >= 1 && rawCount <= 10
      ? Math.round(rawCount)
      : 5;

  const rawScript = (url.searchParams.get("script") ?? "mixed").trim();
  const scriptFilter: ExtensionScriptFilter = VALID_SCRIPTS.has(
    rawScript as ExtensionScriptFilter,
  )
    ? (rawScript as ExtensionScriptFilter)
    : "mixed";

  try {
    const { dbConnected, batch } = await getExtensionDrillBatch({
      count,
      scriptFilter,
    });
    return extensionJson(request, {
      ok: true,
      dbConnected,
      batch,
    });
  } catch (error) {
    logSafeServerError("api/extension/drill", error);
    return extensionJson(
      request,
      {
        ok: false,
        error: "Gagal memuat soal latihan dari server saat ini.",
      },
      { status: 503 },
    );
  }
}

import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { PrismaClient } from "@/generated/prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  pgPool: Pool | undefined;
};

function createPrismaClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;
  const isProd = process.env.NODE_ENV === "production";
  const pool =
    globalForPrisma.pgPool ??
    new Pool({
      connectionString,
      connectionTimeoutMillis: isProd ? 10_000 : 3_000,
      query_timeout: isProd ? 15_000 : 10_000,
      max: isProd ? 5 : 10,
      idleTimeoutMillis: 30_000,
    });

  globalForPrisma.pgPool = pool;

  const adapter = new PrismaPg(pool);
  return new PrismaClient({ adapter });
}

export function getPrisma(): PrismaClient {
  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = createPrismaClient();
  }
  return globalForPrisma.prisma;
}

export function logSafeServerError(scope: string, error: unknown): void {
  const name = error instanceof Error ? error.name : typeof error;
  const rawCode = (error as { code?: unknown } | null)?.code;
  const code = typeof rawCode === "string" ? rawCode : undefined;
  const rawMessage = error instanceof Error ? error.message : String(error);
  const firstLine = rawMessage.split(/\r?\n/, 1)[0] ?? "";
  const sanitizedMessage = firstLine
    .replace(/postgres(?:ql)?:\/\/\S+/gi, "[REDACTED_URL]")
    .slice(0, 240);

  console.error(`[${scope}]`, {
    name,
    ...(code ? { code } : {}),
    message: sanitizedMessage,
  });
}

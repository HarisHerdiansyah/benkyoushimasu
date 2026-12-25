import "dotenv/config";
import pg from "pg";

const { Pool } = pg;

const TABLES = [
  "evidence_logs",
  "mastery_transitions",
  "error_patterns",
  "competency_states",
  "unit_progress",
  "daily_activity",
  "auth_sessions",
  "auth_rate_limits",
  "learn_checkpoint_commits",
];

async function main() {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error("DATABASE_URL tidak ditemukan di environment/.env.");
  }

  const pool = new Pool({ connectionString });
  try {
    await pool.query(
      `TRUNCATE TABLE ${TABLES.join(", ")} CASCADE;`,
    );

    console.log("Database berhasil di-reset. Jumlah baris per tabel:");
    for (const table of TABLES) {
      const result = await pool.query(`SELECT COUNT(*)::int AS count FROM ${table};`);
      console.log(`- ${table}: ${result.rows[0].count}`);
    }
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error("Gagal mereset database:", err?.message ?? err);
  process.exit(1);
});

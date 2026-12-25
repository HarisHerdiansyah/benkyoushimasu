import { randomBytes, scrypt as nodeScrypt } from "node:crypto";

const passcode = process.argv[2]?.trim();

if (!passcode) {
  console.error("Penggunaan: pnpm auth:hash <kode-akses-anda>");
  process.exit(1);
}

const salt = randomBytes(16);

nodeScrypt(passcode, salt, 32, { N: 16384, r: 8, p: 1 }, (err, key) => {
  if (err) {
    console.error("Gagal membuat hash kode akses:", err.message);
    process.exit(1);
  }
  console.log(`scrypt$${salt.toString("hex")}$${key.toString("hex")}`);
});

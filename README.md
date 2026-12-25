# Benkyoushimasu (勉強します)

Aplikasi web responsif (PWA) untuk pembelajaran bahasa Jepang personal yang mencakup **Hiragana**, **Katakana**, dan **Kosakata Pemula**, dilengkapi latihan pengenalan, ingatan (*recall*), menulis tangan (*rule-based* berbasis AnimCJK), membaca, dan mendengarkan dengan pelacakan *mastery* bertahap.

## Tech Stack

- **Framework**: Next.js 16 (App Router, Cache Components, Partial Prefetching, Proxy)
- **Bahasa & UI**: TypeScript, Tailwind CSS v4, shadcn/ui (`@base-ui/react`), Dark Mode
- **Database & ORM**: PostgreSQL (NeonDB di produksi) dengan Prisma 7 (`@prisma/adapter-pg` + `pg`)
- **Testing**: Vitest
- **PWA**: Service Worker (`public/sw.js`) & Web App Manifest (`src/app/manifest.ts`)

## Prasyarat

- Node.js 20+ (disarankan 22+)
- `pnpm` 10+
- PostgreSQL lokal (port `5432`) untuk development atau akun [NeonDB](https://neon.tech) untuk produksi

## Environment Variables

Salin `.env.example` menjadi `.env` lalu sesuaikan nilainya (jangan pernah commit `.env`):

| Variabel | Wajib di Produksi | Keterangan |
|---|---|---|
| `DATABASE_URL` | Ya | Connection string PostgreSQL. Di NeonDB produksi, gunakan **pooled URL** dengan `sslmode=verify-full`. |
| `DIRECT_URL` | Ya | Connection string direct/unpooled untuk `pnpm db:push` / migrasi Prisma (gunakan `sslmode=verify-full` di NeonDB). |
| `APP_PASSCODE` | Salah satu* | Kode akses single-user (kosongkan di lokal jika ingin bypass layar kunci). |
| `APP_PASSCODE_HASH` | Salah satu* | Hash `scrypt` dari kode akses (hasil `pnpm auth:hash "kode-anda"`). Diprioritaskan jika keduanya diisi. |
| `APP_AUTH_SECRET` | Ya | String acak minimal **32 karakter** untuk menandatangani token sesi (`openssl rand -hex 32`). |

*\*Mode produksi bersifat fail-closed: aplikasi menolak akses jika `APP_PASSCODE`/`APP_PASSCODE_HASH` belum diisi atau `APP_AUTH_SECRET` kurang dari 32 karakter.*

## Menjalankan Secara Lokal

```bash
# 1. Instal dependensi (otomatis menjalankan prisma generate via postinstall)
pnpm install

# 2. Salin konfigurasi environment
cp .env.example .env

# 3. Sinkronkan skema tabel ke database PostgreSQL
pnpm db:push

# 4. Jalankan server development
pnpm dev
```

Buka [http://localhost:3000](http://localhost:3000).

## Perintah Penting

```bash
pnpm dev          # Server development
pnpm build        # Build produksi Next.js
pnpm start        # Jalankan hasil build produksi
pnpm lint         # Pemeriksaan ESLint
pnpm test         # Unit test Vitest
pnpm db:generate  # Regenerate Prisma Client
pnpm db:push      # Sinkronkan skema Prisma ke database
pnpm db:reset     # Kosongkan seluruh tabel database (hati-hati: menghapus progres)
pnpm auth:hash    # Buat hash scrypt untuk APP_PASSCODE_HASH
```

## Deployment (NeonDB + Vercel)

1. Buat project NeonDB dengan branch terpisah untuk **Production** dan **Preview**.
2. Gunakan `sslmode=verify-full` pada `DATABASE_URL` (pooled) dan `DIRECT_URL` (direct) agar terhindar dari warning SSL `pg` di masa mendatang.
3. Jalankan `DATABASE_URL="..." DIRECT_URL="..." pnpm db:push` setiap kali deployment pertama atau saat skema Prisma berubah.
4. Atur Environment Variables terpisah untuk **Production** dan **Preview** di Vercel.
5. Pastikan **Function Region** di Vercel berdekatan dengan region NeonDB (mis. sama-sama Singapura `sin1` / `ap-southeast-1`) untuk menjaga latency rendah.
6. Seluruh materi kurikulum (Hiragana, Katakana, Kosakata, goresan, panduan) sudah tertanam di kode sehingga database mulai kosong tanpa perlu seed.

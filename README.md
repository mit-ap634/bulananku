# bulananku

Aplikasi web manajemen keuangan rumah tangga (single-user). Migrasi model keuangan Excel multi-sheet (`SRD/money money.xlsx`) menjadi dashboard web modern. Spesifikasi lengkap: [SRD/srd-bulananku.md](SRD/srd-bulananku.md).

## Tech Stack

| Layer | Teknologi |
|---|---|
| Framework | Next.js 16 (App Router, TypeScript) |
| Styling | Tailwind CSS v4, shadcn/ui |
| Database ORM | **Drizzle ORM** (`drizzle-orm/d1`) |
| Database Runtime | SQLite lokal (dev) / **Cloudflare D1** (produksi) |
| Deployment | Cloudflare Pages (`@cloudflare/next-on-pages`) |
| Auth | Cloudflare Zero Trust (network-level, tanpa kode di aplikasi) |

> **Catatan:** ORM telah dimigrasi dari **Prisma** ke **Drizzle ORM** agar kompatibel penuh dengan Cloudflare Edge Runtime tanpa adapter tambahan. Skema database lama (`prisma/schema.prisma`) sudah tidak digunakan.

---

## Fitur

### Pemasukan & Potongan
Dari mana uang masuk — dan apa yang langsung dipotong.

- Item `INCOME` (pemasukan) dan `DEDUCTION` (potongan).
- Potongan mendukung **dua mode**: `FIXED` (nominal tetap) dan `PERCENTAGE` (% dari suatu pemasukan).
- Potongan persentase dapat ditarget ke **satu sumber pemasukan spesifik** (`targetIncomeId`) atau ke total pemasukan kotor (default).
- **Execution Checkbox (`isDone`)**: Di mode non-edit, setiap baris potongan memiliki checkbox selesai/eksekusi dengan visual *strikethrough*.

### Alokasi Dana (Basis Chain)
Sistem alokasi bertingkat sesuai prioritas:

```
Basis A = Σ Pemasukan
Basis B = A − Σ Potongan         ← "Pemasukan Bersih"
Basis C = B − Σ Tabungan         ← Persentase tabungan dihitung dari B
Sisa    = C − Σ Pengeluaran      ← Persentase pengeluaran dihitung dari C
```

- Grup `TABUNGAN`: alokasi dari Basis B.
- Grup `PENGELUARAN`: alokasi dari Basis C (setelah tabungan diamankan).
- Tipe `PERCENTAGE` atau `FIXED` per item.
- **Execution Checkbox (`isDone`)**: Di mode non-edit, setiap baris tabungan & pengeluaran memiliki checkbox mandiri untuk memantau pos yang telah dieksekusi / ditransfer.

### Simulasi Keuangan (What-If Playground)
Area sandbox interaktif untuk bereksperimen dengan skenario keuangan masa depan tanpa memengaruhi data riil.

- **Multi-Skenario**: Buat dan simpan banyak skenario (contoh: *"Gaji Naik 20%"*, *"Skenario Hemat"*, *"Beli Rumah"*).
- **Inisialisasi Cepat**: Mulai dari salinan periode terakhir atau form kosong (blank).
- **Live Calculation**: Kalkulasi realtime kartu metrik (Pemasukan, Potongan, Tabungan, Pengeluaran, Free Cash).
- **Side-by-Side Comparison**: Bandingkan skenario simulasi langsung dengan periode aktif riil lengkap dengan delta selisih (+/- nominal & persentase).
- **Jadikan Bulan Baru**: Satu klik untuk menerapkan komposisi simulasi menjadi periode bulan baru di Dashboard.

### Kasbon Tabungan & Riwayat Pembayaran
Fitur untuk melacak pinjaman internal dari pos tabungan sendiri.

- `sourceName`: nama wadah tabungan (dropdown dari pos alokasi tabungan aktif, atau tambah baru secara manual).
- `itemName`: nama barang/keperluan (contoh: iPhone, Skuter).
- `totalAmount`, `termMonths`, `monthlyInstallment`: detail cicilan.
- **Riwayat Pembayaran (`LoanPaymentHistory`)**: Pencatatan riwayat setiap pembayaran cicilan beserta tanggal & catatan.
- **Loan Highlight Card**: Menampilkan ringkasan kasbon aktif dan total sisa tanggungan langsung di dashboard utama.
- Status `LUNAS` dihitung otomatis: `remaining ≤ 0` atau `paidMonths ≥ termMonths`.

### Periode Aktif & Navigasi Cepat
- Sidebar selalu menampilkan info **Periode Aktif Terakhir** (`periods[0]`).
- Area periode aktif di sidebar interaktif (dapat diklik) untuk **kembali cepat (Quick Jump)** saat user sedang menjelajah bulan-bulan historis.

### To-Do Awal Bulan
Checklist operasional per periode (SRD 3.5). Tugas dari **Template To-Do** aktif otomatis disalin ke setiap periode baru; fokus untuk tugas-tugas non-transaksi (misal: cek tagihan, transfer orang tua).

---

## Setup Lokal & Database Migration

```bash
npm install
npm run dev      # http://localhost:3000
```

### Skrip Database (D1 & Drizzle)

| Script | Deskripsi |
|---|---|
| `npm run db:generate` | Generate migrasi Drizzle baru dari `schema.ts` |
| `npm run db:migrate:local` | Terapkan migrasi ke database lokal D1 |
| `npm run db:migrate:remote` | Terapkan migrasi ke database remote Cloudflare D1 |
| `npm run db:studio` | Buka Drizzle Studio GUI di `http://localhost:4983` |

Untuk update database manual langsung ke Cloudflare D1 remote:
```bash
npx wrangler d1 execute bulananku-db --remote --file=scripts/update-remote-db.sql
```

---

## Database Schema (Drizzle ORM)

Skema berada di [`src/db/schema.ts`](src/db/schema.ts). Tabel-tabel:

| Tabel | Keterangan |
|---|---|
| `MonthlyPeriod` | Header periode bulanan (`YYYY-MM`) |
| `IncomeItem` | Item pemasukan & potongan (`isDone` untuk tracking eksekusi) |
| `BudgetAllocation` | Alokasi tabungan & pengeluaran (`isDone` untuk tracking eksekusi) |
| `InternalLoan` | Kasbon tabungan |
| `LoanPaymentHistory` | Riwayat pembayaran cicilan kasbon per item |
| `MonthlyTodo` | Checklist to-do operasional bulanan |
| `TodoTemplate` | Master template tugas awal bulan |

---

## Struktur Direktori

```text
├── SRD/                        # Dokumen spesifikasi + file Excel sumber
│   ├── srd-bulananku.md        # Software Requirement Document
│   └── money money.xlsx        # Sumber data historis
├── drizzle/
│   └── migrations/             # File SQL migrasi Drizzle
├── drizzle.config.ts           # Konfigurasi Drizzle Kit
├── wrangler.jsonc              # Konfigurasi Cloudflare Pages + D1 binding
├── scripts/
│   ├── update-remote-db.sql    # Script SQL update tabel & kolom baru
│   └── backfill-loan-payments.sql # Backfill payment history untuk loan lunas
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── periods/[monthYear]/route.ts
│   │   │   ├── periods/route.ts
│   │   │   ├── incomes/[id]/route.ts
│   │   │   ├── allocations/[id]/route.ts
│   │   │   ├── todos/route.ts
│   │   │   ├── todo-template/[id]/route.ts
│   │   │   ├── todo-template/route.ts
│   │   │   └── loans/[id]/route.ts
│   │   └── page.tsx
│   ├── components/
│   │   ├── Dashboard.tsx        # Komponen utama + state management
│   │   ├── AppSidebar.tsx       # Navigasi sidebar + quick jump periode aktif
│   │   ├── IncomeSection.tsx    # Tabel pemasukan & potongan (dengan checkbox isDone)
│   │   ├── AllocationTable.tsx  # Tabel alokasi tabungan & pengeluaran (dengan checkbox isDone)
│   │   ├── SimulationView.tsx   # Playground simulasi keuangan & side-by-side comparison
│   │   ├── LoanTracker.tsx      # Kasbon tabungan card, modal, & payment history
│   │   ├── LoanHighlightCard.tsx# Widget ringkasan kasbon di dashboard utama
│   │   ├── TodoChecklist.tsx    # Checklist to-do awal bulan
│   │   └── NewPeriodDialog.tsx  # Modal tambah periode baru
│   ├── db/
│   │   ├── schema.ts            # Drizzle schema (semua tabel & relasi)
│   │   └── index.ts             # createDb() + getDb() helpers
│   └── lib/
│       ├── calculation.ts       # Logika SRD 3.2–3.4, format helpers
│       ├── recompute.ts         # Recompute snapshot setelah edit
│       └── types.ts             # Shared TypeScript types
```
